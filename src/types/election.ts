export type ElectionPhase = 'CLOSED' | 'ACCREDITATION' | 'VOTING' | 'ENDED';

export type AppView =
  | 'landing'
  | 'accreditation'
  | 'login'
  | 'booth'
  | 'review'
  | 'receipt'
  | 'results'
  | 'admin';

export interface ElectionSettings {
  id: string;
  title: string;
  current_phase: ElectionPhase;
  closes_at: string;
  updated_at?: string;
}

export interface VoterProfile {
  id: string;
  matric_number: string;
  full_name: string;
  level: string;
  phone_last4?: string | null;
  date_of_birth?: string | null;
  is_registered: boolean;
  code_attempts: number;
  registered_device_fp?: string | null;
  registered_ip?: string | null;
  registered_at?: string | null;
  session_burned: boolean;
  session_started_at?: string | null;
  has_voted: boolean;
  voted_at: string | null;
}

export interface VotingSession {
  voter: VoterProfile;
  active_session_token: string;
  expires_at: string;
}

export interface Position {
  id: string;
  title: string;
  display_order: number;
}

export interface Candidate {
  id: string;
  position_id: string;
  full_name: string;
  nickname: string | null;
  level: string;
  photo_url: string | null;
  manifesto: string;
}

export interface BallotSelection {
  position_id: string;
  candidate_id: string;
}

export interface BallotReceipt {
  receipt_hash: string;
  created_at: string;
}

export interface CandidateResult {
  candidate_id: string;
  full_name: string;
  nickname: string | null;
  level: string;
  photo_url: string | null;
  votes: number;
  percentage: number;
}

export interface PositionResults {
  position_id: string;
  position_title: string;
  display_order: number;
  total_votes: number;
  candidates: CandidateResult[];
}

export interface ElectionStats {
  total_accredited: number;
  total_registered: number;
  total_votes_cast: number;
  turnout_percentage: number;
}

export interface AuditLogEntry {
  id: string;
  event_type: string;
  matric_number: string | null;
  device_fp: string | null;
  ip_address: string | null;
  details: string;
  created_at: string;
}
