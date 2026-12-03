import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AuditLogEntry,
  BallotReceipt,
  BallotSelection,
  Candidate,
  ElectionPhase,
  ElectionSettings,
  ElectionStats,
  Position,
  PositionResults,
  VoterProfile,
  VotingSession,
} from '../types/election';
import {
  INITIAL_MOCK_AUDIT_LOGS,
  INITIAL_MOCK_VOTERS,
  INITIAL_MOCK_VOTES,
  MOCK_CANDIDATES,
  MOCK_ELECTION_SETTINGS,
  MOCK_POSITIONS,
  type MockVoterRecord,
} from './mockData';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project') &&
    !supabaseKey.includes('your-anon-key') &&
    !supabaseKey.includes('your-publishable')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!)
  : null;

// ============================================================================
// Mock State (used automatically when .env keys are not yet configured)
// ============================================================================
let mockSettings: ElectionSettings = { ...MOCK_ELECTION_SETTINGS };
let mockVoters: MockVoterRecord[] = INITIAL_MOCK_VOTERS.map((v) => ({ ...v }));
let mockVotes: Array<{ position_id: string; candidate_id: string }> = [...INITIAL_MOCK_VOTES];
let mockReceipts: BallotReceipt[] = [];
let mockAuditLogs: AuditLogEntry[] = [...INITIAL_MOCK_AUDIT_LOGS];
const mockListeners = new Set<() => void>();

function notifyMockListeners() {
  mockListeners.forEach((fn) => fn());
}

function generateMockReceiptHash(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const pick = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `NACOSS-26-${pick(4)}-${pick(4)}`;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `mock-${input}`;
}

function toVoterProfile(v: MockVoterRecord): VoterProfile {
  const { code_hash: _ch, active_session_token: _tok, ...profile } = v;
  return profile;
}

// ============================================================================
// Public Election Data
// ============================================================================
export async function fetchElectionSettings(): Promise<ElectionSettings> {
  if (!supabase) {
    return { ...mockSettings };
  }
  const { data, error } = await supabase
    .from('election_settings')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1)
    .single();

  if (error) throw new Error(error.message);
  return data as ElectionSettings;
}

export async function fetchPositionsAndCandidates(): Promise<{
  positions: Position[];
  candidates: Candidate[];
}> {
  if (!supabase) {
    return {
      positions: [...MOCK_POSITIONS].sort((a, b) => a.display_order - b.display_order),
      candidates: [...MOCK_CANDIDATES],
    };
  }

  const [posRes, candRes] = await Promise.all([
    supabase.from('positions').select('*').order('display_order', { ascending: true }),
    supabase.from('candidates').select('*'),
  ]);

  if (posRes.error) throw new Error(posRes.error.message);
  if (candRes.error) throw new Error(candRes.error.message);

  return {
    positions: posRes.data as Position[],
    candidates: candRes.data as Candidate[],
  };
}

export async function checkVoterEligibility(matricNumber: string): Promise<{
  found: boolean;
  matric_number: string;
  level: string | null;
  is_registered: boolean;
  has_voted: boolean;
}> {
  const cleanMatric = matricNumber.trim().toUpperCase();
  if (!supabase) {
    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) {
      return {
        found: false,
        matric_number: cleanMatric,
        level: null,
        is_registered: false,
        has_voted: false,
      };
    }
    return {
      found: true,
      matric_number: voter.matric_number,
      level: voter.level,
      is_registered: voter.is_registered,
      has_voted: voter.has_voted,
    };
  }

  const { data, error } = await supabase.rpc('check_voter_eligibility', {
    p_matric_number: cleanMatric,
  });
  if (error) throw new Error(error.message);
  return data as {
    found: boolean;
    matric_number: string;
    level: string | null;
    is_registered: boolean;
    has_voted: boolean;
  };
}

// ============================================================================
// Accreditation & Session Anti-Rigging RPCs
// ============================================================================
export async function registerMatricNumber(
  matricNumber: string,
  surname: string,
  dob: string,
  deviceFp: string,
  ipAddress: string
): Promise<{
  matric_number: string;
  full_name: string;
  level: string;
  code: string;
}> {
  const cleanMatric = matricNumber.trim().toUpperCase();
  const cleanSurname = surname.trim().toLowerCase();
  const cleanDob = dob.trim();

  if (!supabase) {
    if (mockSettings.current_phase !== 'ACCREDITATION') {
      throw new Error('Accreditation is not currently open.');
    }

    const deviceCount = mockVoters.filter((v) => v.registered_device_fp === deviceFp).length;
    if (deviceCount >= 2) {
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'BLOCKED_DEVICE_LIMIT',
        matric_number: cleanMatric,
        device_fp: deviceFp,
        ip_address: ipAddress,
        details: 'Device reached maximum of 2 student registrations.',
        created_at: new Date().toISOString(),
      });
      throw new Error('Device limit reached. Maximum of 2 student registrations allowed per device.');
    }

    const twoMinAgo = Date.now() - 2 * 60 * 1000;
    const ipCount = mockVoters.filter(
      (v) =>
        v.registered_ip === ipAddress &&
        v.registered_at &&
        new Date(v.registered_at).getTime() > twoMinAgo
    ).length;
    if (ipCount >= 2) {
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'BLOCKED_IP_RATE_LIMIT',
        matric_number: cleanMatric,
        device_fp: deviceFp,
        ip_address: ipAddress,
        details: 'Network IP exceeded 2 registration attempts within 2 minutes.',
        created_at: new Date().toISOString(),
      });
      throw new Error('Too many registration attempts from this network. Try again in 2 minutes.');
    }

    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) {
      throw new Error('Matriculation number not found on the pre-seeded department register.');
    }
    if (voter.is_registered) {
      throw new Error('This matric number has already been registered.');
    }

    const normalizedFullName = voter.full_name.trim().toLowerCase();
    const surnameMatches = normalizedFullName.includes(',')
      ? cleanSurname === normalizedFullName.split(',')[0].trim()
      : normalizedFullName.split(/[\s,]+/).includes(cleanSurname);

    if (cleanSurname.length < 2 || !surnameMatches) {
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'BLOCKED_IDENTITY_MISMATCH',
        matric_number: voter.matric_number,
        device_fp: deviceFp,
        ip_address: ipAddress,
        details: 'Surname did not match department register.',
        created_at: new Date().toISOString(),
      });
      throw new Error('Identity verification failed. Surname does not match our records.');
    }

    const storedDob = (voter.date_of_birth ?? '').trim();
    if (storedDob === '01/01/1970') {
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'BLOCKED_PLACEHOLDER_DOB',
        matric_number: voter.matric_number,
        device_fp: deviceFp,
        ip_address: ipAddress,
        details: 'Student has placeholder 01/01/1970 DOB; directed to ELECO Physical Accreditation Desk.',
        created_at: new Date().toISOString(),
      });
      throw new Error(
        'Your portal Date of Birth is recorded as a placeholder (01/01/1970). Please visit the ELECO Physical Accreditation Desk with your student ID card to verify your identity and claim your code.'
      );
    }

    if (!storedDob || cleanDob !== storedDob) {
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'BLOCKED_IDENTITY_MISMATCH',
        matric_number: voter.matric_number,
        device_fp: deviceFp,
        ip_address: ipAddress,
        details: 'Date of Birth did not match department register.',
        created_at: new Date().toISOString(),
      });
      throw new Error('Identity verification failed. Date of Birth does not match our records.');
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    voter.is_registered = true;
    voter.code_hash = await sha256Hex(code);
    voter.registered_device_fp = deviceFp;
    voter.registered_ip = ipAddress;
    voter.registered_at = new Date().toISOString();

    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'MATRIC_REGISTERED',
      matric_number: voter.matric_number,
      device_fp: deviceFp,
      ip_address: ipAddress,
      details: 'Student accredited and one-time 6-digit code generated.',
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();

    return {
      matric_number: voter.matric_number,
      full_name: voter.full_name,
      level: voter.level,
      code,
    };
  }

  const { data, error } = await supabase.rpc('register_matric_number', {
    p_matric_number: cleanMatric,
    p_surname: cleanSurname,
    p_dob: cleanDob,
    p_device_fp: deviceFp,
    p_ip_address: ipAddress,
  });
  if (error) throw new Error(error.message);
  return data as {
    matric_number: string;
    full_name: string;
    level: string;
    code: string;
  };
}

export async function startVotingSession(
  matricNumber: string,
  code: string,
  deviceFp: string
): Promise<VotingSession> {
  const cleanMatric = matricNumber.trim().toUpperCase();
  const cleanCode = code.trim();

  if (!supabase) {
    if (mockSettings.current_phase !== 'VOTING') {
      throw new Error('Voting is not currently open.');
    }

    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) {
      throw new Error('Matriculation number not found on the department register.');
    }
    if (!voter.is_registered) {
      throw new Error('Matric number was not registered during accreditation.');
    }
    if (voter.has_voted) {
      throw new Error('You have already voted.');
    }
    if (voter.session_burned) {
      throw new Error('Your single voting session has already been used or logged out. Contact ELECO.');
    }
    if (voter.code_attempts >= 3) {
      throw new Error('Maximum code attempts exceeded. Contact ELECO.');
    }

    const expectedHash = await sha256Hex(cleanCode);
    if (!voter.code_hash || voter.code_hash !== expectedHash) {
      voter.code_attempts += 1;
      mockAuditLogs.unshift({
        id: `log-${Date.now()}`,
        event_type: 'INVALID_CODE_ATTEMPT',
        matric_number: voter.matric_number,
        device_fp: deviceFp,
        ip_address: null,
        details: `Failed 6-digit code attempt (${voter.code_attempts}/3).`,
        created_at: new Date().toISOString(),
      });
      throw new Error(`Invalid 6-digit accreditation code. Attempt ${voter.code_attempts} of 3.`);
    }

    const token = crypto.randomUUID ? crypto.randomUUID() : `tok-${Date.now()}-${Math.random()}`;
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + 5 * 60 * 1000);

    voter.session_burned = true;
    voter.session_started_at = startedAt.toISOString();
    voter.active_session_token = token;

    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'SESSION_STARTED',
      matric_number: voter.matric_number,
      device_fp: deviceFp,
      ip_address: null,
      details: '5-minute voting session started and locked.',
      created_at: startedAt.toISOString(),
    });

    return {
      voter: toVoterProfile(voter),
      active_session_token: token,
      expires_at: expiresAt.toISOString(),
    };
  }

  const { data, error } = await supabase.rpc('start_voting_session', {
    p_matric_number: cleanMatric,
    p_code: cleanCode,
    p_device_fp: deviceFp,
  });
  if (error) throw new Error(error.message);
  return data as VotingSession;
}

export async function logoutAndBurnSession(
  matricNumber: string,
  sessionToken: string
): Promise<void> {
  const cleanMatric = matricNumber.trim().toUpperCase();

  if (!supabase) {
    const voter = mockVoters.find(
      (v) =>
        v.matric_number.toUpperCase() === cleanMatric &&
        v.active_session_token === sessionToken
    );
    if (voter) {
      voter.active_session_token = null;
      voter.session_burned = true;
    }
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'SESSION_BURNED_LOGOUT',
      matric_number: cleanMatric,
      device_fp: null,
      ip_address: null,
      details: 'Voter logged out; active session token cleared and session permanently burned.',
      created_at: new Date().toISOString(),
    });
    return;
  }

  const { error } = await supabase.rpc('logout_and_burn_session', {
    p_matric_number: cleanMatric,
    p_session_token: sessionToken,
  });
  if (error) throw new Error(error.message);
}

export async function castBallot(
  matricNumber: string,
  sessionToken: string,
  selections: BallotSelection[]
): Promise<BallotReceipt> {
  const cleanMatric = matricNumber.trim().toUpperCase();

  if (!supabase) {
    if (mockSettings.current_phase !== 'VOTING') {
      throw new Error('Voting is currently closed. Ballot cannot be recorded.');
    }
    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) throw new Error('Voter record not found.');
    if (voter.has_voted) throw new Error('You have already voted.');
    if (!voter.active_session_token || voter.active_session_token !== sessionToken) {
      throw new Error('Invalid or expired voting session token.');
    }
    if (
      !voter.session_started_at ||
      Date.now() > new Date(voter.session_started_at).getTime() + 5 * 60 * 1000 + 15_000
    ) {
      voter.active_session_token = null;
      throw new Error('Your 5-minute voting session has expired. Contact ELECO.');
    }
    if (selections.length === 0) {
      throw new Error('Ballot must include at least one valid selection.');
    }

    const now = new Date().toISOString();
    selections.forEach((sel) => {
      mockVotes.push({ position_id: sel.position_id, candidate_id: sel.candidate_id });
    });

    voter.has_voted = true;
    voter.voted_at = now;
    voter.active_session_token = null;

    const receipt: BallotReceipt = {
      receipt_hash: generateMockReceiptHash(),
      created_at: now,
    };
    mockReceipts.push(receipt);
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'BALLOT_CAST',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Anonymous ballot recorded. Receipt: ${receipt.receipt_hash}`,
      created_at: now,
    });

    notifyMockListeners();
    return receipt;
  }

  const { data, error } = await supabase.rpc('cast_ballot', {
    p_matric_number: cleanMatric,
    p_session_token: sessionToken,
    p_selections: selections,
  });

  if (error) throw new Error(error.message);
  return data as BallotReceipt;
}

export async function verifyReceiptHash(
  receiptHash: string
): Promise<{ exists: boolean; created_at: string | null }> {
  const clean = receiptHash.trim().toUpperCase();
  if (!supabase) {
    const found = mockReceipts.find((r) => r.receipt_hash === clean);
    return { exists: Boolean(found), created_at: found?.created_at ?? null };
  }

  const { data, error } = await supabase
    .from('ballot_receipts')
    .select('receipt_hash, created_at')
    .eq('receipt_hash', clean)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return { exists: Boolean(data), created_at: data?.created_at ?? null };
}

export async function fetchElectionStats(): Promise<ElectionStats> {
  if (!supabase) {
    const totalAccredited = mockVoters.length;
    const totalRegistered = mockVoters.filter((v) => v.is_registered).length;
    const totalCast = mockVoters.filter((v) => v.has_voted).length;
    const turnout =
      totalAccredited === 0 ? 0 : Math.round((totalCast / totalAccredited) * 1000) / 10;
    return {
      total_accredited: totalAccredited,
      total_registered: totalRegistered,
      total_votes_cast: totalCast,
      turnout_percentage: turnout,
    };
  }

  const { data, error } = await supabase.rpc('get_election_stats');
  if (error) throw new Error(error.message);
  return data as ElectionStats;
}

export async function fetchLiveResults(cachedCatalog?: {
  positions: Position[];
  candidates: Candidate[];
}): Promise<{
  stats: ElectionStats;
  results: PositionResults[];
}> {
  if (!supabase) {
    const totalAccredited = mockVoters.length;
    const totalRegistered = mockVoters.filter((v) => v.is_registered).length;
    const totalCast = mockVoters.filter((v) => v.has_voted).length;
    const turnout =
      totalAccredited === 0 ? 0 : Math.round((totalCast / totalAccredited) * 1000) / 10;

    const results: PositionResults[] = [...MOCK_POSITIONS]
      .sort((a, b) => a.display_order - b.display_order)
      .map((pos) => {
        const posCandidates = MOCK_CANDIDATES.filter((c) => c.position_id === pos.id);
        const posVotes = mockVotes.filter((v) => v.position_id === pos.id);
        const totalPosVotes = posVotes.length;

        const candidateResults = posCandidates
          .map((cand) => {
            const count = posVotes.filter((v) => v.candidate_id === cand.id).length;
            const pct = totalPosVotes === 0 ? 0 : Math.round((count / totalPosVotes) * 1000) / 10;
            return {
              candidate_id: cand.id,
              full_name: cand.full_name,
              nickname: cand.nickname,
              level: cand.level,
              photo_url: cand.photo_url,
              votes: count,
              percentage: pct,
            };
          })
          .sort((a, b) => b.votes - a.votes);

        return {
          position_id: pos.id,
          position_title: pos.title,
          display_order: pos.display_order,
          total_votes: totalPosVotes,
          candidates: candidateResults,
        };
      });

    return {
      stats: {
        total_accredited: totalAccredited,
        total_registered: totalRegistered,
        total_votes_cast: totalCast,
        turnout_percentage: turnout,
      },
      results,
    };
  }

  const hasCachedCatalog = Boolean(cachedCatalog && cachedCatalog.positions.length > 0);

  const [statsRes, posCand, votesRes] = await Promise.all([
    supabase.rpc('get_election_stats'),
    hasCachedCatalog
      ? Promise.resolve(cachedCatalog!)
      : fetchPositionsAndCandidates(),
    supabase.from('votes').select('position_id, candidate_id'),
  ]);

  if (statsRes.error) throw new Error(statsRes.error.message);
  if (votesRes.error) throw new Error(votesRes.error.message);

  const votes = (votesRes.data ?? []) as Array<{ position_id: string; candidate_id: string }>;
  const { positions, candidates } = posCand;

  const results: PositionResults[] = positions.map((pos) => {
    const posCandidates = candidates.filter((c) => c.position_id === pos.id);
    const posVotes = votes.filter((v) => v.position_id === pos.id);
    const totalPosVotes = posVotes.length;

    const candidateResults = posCandidates
      .map((cand) => {
        const count = posVotes.filter((v) => v.candidate_id === cand.id).length;
        const pct = totalPosVotes === 0 ? 0 : Math.round((count / totalPosVotes) * 1000) / 10;
        return {
          candidate_id: cand.id,
          full_name: cand.full_name,
          nickname: cand.nickname,
          level: cand.level,
          photo_url: cand.photo_url,
          votes: count,
          percentage: pct,
        };
      })
      .sort((a, b) => b.votes - a.votes);

    return {
      position_id: pos.id,
      position_title: pos.title,
      display_order: pos.display_order,
      total_votes: totalPosVotes,
      candidates: candidateResults,
    };
  });

  return {
    stats: statsRes.data as ElectionStats,
    results,
  };
}

export function subscribeToElectionUpdates(
  onUpdate: () => void,
  options?: { includeVotes?: boolean; debounceMs?: number }
): () => void {
  const includeVotes = options?.includeVotes ?? true;
  const debounceMs = options?.debounceMs ?? (includeVotes ? 2500 : 500);

  if (!supabase) {
    mockListeners.add(onUpdate);
    return () => {
      mockListeners.delete(onUpdate);
    };
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const triggerDebounced = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onUpdate();
    }, debounceMs);
  };

  const channelName = `nacoss-live-election-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  let channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'election_settings' }, () => {
      triggerDebounced();
    });

  if (includeVotes) {
    channel = channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'votes' },
      () => {
        triggerDebounced();
      }
    );
  }

  channel.subscribe();

  return () => {
    if (timer) clearTimeout(timer);
    supabase.removeChannel(channel);
  };
}

// ============================================================================
// ELECO Admin Service Calls
// ============================================================================
export async function adminFetchDashboard(elecoPin: string): Promise<{
  voters: VoterProfile[];
  audit_logs: AuditLogEntry[];
}> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    return {
      voters: mockVoters.map(toVoterProfile),
      audit_logs: [...mockAuditLogs],
    };
  }

  const { data, error } = await supabase.rpc('admin_get_dashboard', {
    p_eleco_pin: elecoPin.trim(),
  });
  if (error) throw new Error(error.message);
  return data as { voters: VoterProfile[]; audit_logs: AuditLogEntry[] };
}

export async function adminSetPhase(
  elecoPin: string,
  phase: ElectionPhase
): Promise<ElectionSettings> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    mockSettings = { ...mockSettings, current_phase: phase };
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'PHASE_CHANGED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `ELECO switched election phase to ${phase}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return { ...mockSettings };
  }

  const { data, error } = await supabase.rpc('admin_set_phase', {
    p_eleco_pin: elecoPin.trim(),
    p_phase: phase,
  });
  if (error) throw new Error(error.message);
  return data as ElectionSettings;
}

export async function adminResetUnvotedSession(
  elecoPin: string,
  matricNumber: string
): Promise<VoterProfile> {
  const cleanMatric = matricNumber.trim().toUpperCase();
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) throw new Error('Matriculation number not found.');
    if (voter.has_voted) {
      throw new Error(`Cannot reset session: ${voter.matric_number} has already cast a ballot.`);
    }
    voter.session_burned = false;
    voter.session_started_at = null;
    voter.active_session_token = null;
    voter.code_attempts = 0;

    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'ELECO_SESSION_RESET',
      matric_number: voter.matric_number,
      device_fp: null,
      ip_address: null,
      details: 'ELECO emergency override reset unvoted session and code attempts.',
      created_at: new Date().toISOString(),
    });
    return toVoterProfile(voter);
  }

  const { data, error } = await supabase.rpc('admin_reset_unvoted_session', {
    p_eleco_pin: elecoPin.trim(),
    p_matric_number: cleanMatric,
  });
  if (error) throw new Error(error.message);
  return data as VoterProfile;
}

export async function adminRegisterVoter(
  elecoPin: string,
  payload: { matric_number: string; full_name: string; level: string; phone_last4?: string }
): Promise<VoterProfile> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const cleanMatric = payload.matric_number.trim().toUpperCase();
    if (mockVoters.some((v) => v.matric_number.toUpperCase() === cleanMatric)) {
      throw new Error(`Matriculation number ${cleanMatric} is already in the register.`);
    }
    const newVoter: MockVoterRecord = {
      id: `v-${Date.now()}`,
      matric_number: cleanMatric,
      full_name: payload.full_name.trim(),
      level: payload.level.trim(),
      phone_last4: payload.phone_last4?.trim() || '0000',
      is_registered: false,
      code_hash: null,
      code_attempts: 0,
      registered_device_fp: null,
      registered_ip: null,
      registered_at: null,
      session_burned: false,
      session_started_at: null,
      active_session_token: null,
      has_voted: false,
      voted_at: null,
    };
    mockVoters.push(newVoter);
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'VOTER_ADDED',
      matric_number: newVoter.matric_number,
      device_fp: null,
      ip_address: null,
      details: `ELECO added ${newVoter.matric_number} to register.`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return toVoterProfile(newVoter);
  }

  const { data, error } = await supabase.rpc('admin_register_voter', {
    p_eleco_pin: elecoPin.trim(),
    p_matric_number: payload.matric_number,
    p_full_name: payload.full_name,
    p_level: payload.level,
    p_phone_last4: payload.phone_last4 ?? '0000',
  });
  if (error) throw new Error(error.message);
  return data as VoterProfile;
}

export async function adminUpdateCandidatePhoto(
  elecoPin: string,
  candidateId: string,
  photoUrl: string | null
): Promise<Candidate> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const cand = MOCK_CANDIDATES.find((c) => c.id === candidateId);
    if (!cand) throw new Error('Candidate not found.');
    cand.photo_url = photoUrl && photoUrl.trim() ? photoUrl.trim() : null;
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'CANDIDATE_PHOTO_UPDATED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Updated photo for ${cand.full_name}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return { ...cand };
  }

  const { data, error } = await supabase.rpc('admin_update_candidate_photo', {
    p_eleco_pin: elecoPin.trim(),
    p_candidate_id: candidateId,
    p_photo_url: photoUrl ?? '',
  });
  if (error) throw new Error(error.message);
  return data as Candidate;
}

export async function adminUpdateElectionSettings(
  elecoPin: string,
  title: string,
  closesAt: string
): Promise<ElectionSettings> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    mockSettings = {
      ...mockSettings,
      title: title.trim(),
      closes_at: new Date(closesAt).toISOString(),
    };
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'SETTINGS_UPDATED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: 'ELECO updated election title/closing time.',
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return { ...mockSettings };
  }

  const { data, error } = await supabase.rpc('admin_update_election_settings', {
    p_eleco_pin: elecoPin.trim(),
    p_title: title,
    p_closes_at: new Date(closesAt).toISOString(),
  });
  if (error) throw new Error(error.message);
  return data as ElectionSettings;
}

export async function adminAddPosition(
  elecoPin: string,
  title: string,
  displayOrder: number
): Promise<Position> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const newPos: Position = {
      id: `pos-${Date.now()}`,
      title: title.trim(),
      display_order: displayOrder,
    };
    MOCK_POSITIONS.push(newPos);
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'POSITION_ADDED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Added electoral office: ${newPos.title}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return newPos;
  }

  const { data, error } = await supabase.rpc('admin_add_position', {
    p_eleco_pin: elecoPin.trim(),
    p_title: title,
    p_display_order: displayOrder,
  });
  if (error) throw new Error(error.message);
  return data as Position;
}

export async function adminDeletePosition(
  elecoPin: string,
  positionId: string
): Promise<void> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const idx = MOCK_POSITIONS.findIndex((p) => p.id === positionId);
    if (idx === -1) throw new Error('Position not found.');
    const [removed] = MOCK_POSITIONS.splice(idx, 1);
    for (let i = MOCK_CANDIDATES.length - 1; i >= 0; i--) {
      if (MOCK_CANDIDATES[i].position_id === positionId) {
        MOCK_CANDIDATES.splice(i, 1);
      }
    }
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'POSITION_DELETED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Removed electoral office: ${removed.title}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return;
  }

  const { error } = await supabase.rpc('admin_delete_position', {
    p_eleco_pin: elecoPin.trim(),
    p_position_id: positionId,
  });
  if (error) throw new Error(error.message);
}

export async function adminAddCandidate(
  elecoPin: string,
  payload: {
    position_id: string;
    full_name: string;
    nickname: string;
    level: string;
    manifesto: string;
    photo_url?: string | null;
  }
): Promise<Candidate> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const newCand: Candidate = {
      id: `cand-${Date.now()}`,
      position_id: payload.position_id,
      full_name: payload.full_name.trim(),
      nickname: payload.nickname.trim() || null,
      level: payload.level.trim(),
      manifesto: payload.manifesto.trim(),
      photo_url: payload.photo_url?.trim() || null,
    };
    MOCK_CANDIDATES.push(newCand);
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'CANDIDATE_ADDED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Added candidate: ${newCand.full_name}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return newCand;
  }

  const { data, error } = await supabase.rpc('admin_add_candidate', {
    p_eleco_pin: elecoPin.trim(),
    p_position_id: payload.position_id,
    p_full_name: payload.full_name,
    p_nickname: payload.nickname,
    p_level: payload.level,
    p_manifesto: payload.manifesto,
    p_photo_url: payload.photo_url ?? null,
  });
  if (error) throw new Error(error.message);
  return data as Candidate;
}

export async function adminDeleteCandidate(
  elecoPin: string,
  candidateId: string
): Promise<void> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const idx = MOCK_CANDIDATES.findIndex((c) => c.id === candidateId);
    if (idx === -1) throw new Error('Candidate not found.');
    const [removed] = MOCK_CANDIDATES.splice(idx, 1);
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'CANDIDATE_DELETED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: `Removed candidate: ${removed.full_name}`,
      created_at: new Date().toISOString(),
    });
    notifyMockListeners();
    return;
  }

  const { error } = await supabase.rpc('admin_delete_candidate', {
    p_eleco_pin: elecoPin.trim(),
    p_candidate_id: candidateId,
  });
  if (error) throw new Error(error.message);
}

export async function adminClearDeviceLocks(elecoPin: string): Promise<void> {
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    mockVoters.forEach((v) => {
      v.registered_device_fp = null;
      v.registered_ip = null;
      v.registered_at = null;
    });
    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'DEVICE_LOCKS_CLEARED',
      matric_number: null,
      device_fp: null,
      ip_address: null,
      details: 'ELECO cleared device/IP registration locks.',
      created_at: new Date().toISOString(),
    });
    return;
  }

  const { error } = await supabase.rpc('admin_clear_device_locks', {
    p_eleco_pin: elecoPin.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function adminReissueAccreditationCode(
  elecoPin: string,
  matricNumber: string
): Promise<{
  matric_number: string;
  full_name: string;
  level: string;
  code: string;
}> {
  const cleanMatric = matricNumber.trim().toUpperCase();
  if (!supabase) {
    if (elecoPin.trim() !== 'ELECO-2026') {
      throw new Error('Unauthorized: Invalid ELECO console credentials.');
    }
    const voter = mockVoters.find((v) => v.matric_number.toUpperCase() === cleanMatric);
    if (!voter) throw new Error('Matriculation number not found.');
    if (voter.has_voted) {
      throw new Error(`Cannot reissue code: ${voter.matric_number} has already cast a ballot.`);
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    voter.is_registered = true;
    voter.code_hash = await sha256Hex(code);
    voter.code_attempts = 0;
    voter.session_burned = false;
    voter.session_started_at = null;
    voter.active_session_token = null;

    mockAuditLogs.unshift({
      id: `log-${Date.now()}`,
      event_type: 'ELECO_CODE_REISSUED',
      matric_number: voter.matric_number,
      device_fp: null,
      ip_address: null,
      details: 'ELECO reissued a replacement 6-digit code for unvoted student.',
      created_at: new Date().toISOString(),
    });

    return {
      matric_number: voter.matric_number,
      full_name: voter.full_name,
      level: voter.level,
      code,
    };
  }

  const { data, error } = await supabase.rpc('admin_reissue_accreditation_code', {
    p_eleco_pin: elecoPin.trim(),
    p_matric_number: cleanMatric,
  });
  if (error) throw new Error(error.message);
  return data as {
    matric_number: string;
    full_name: string;
    level: string;
    code: string;
  };
}
