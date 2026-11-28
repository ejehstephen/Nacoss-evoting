import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  ListPlus,
  Lock,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldOff,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AuditLogEntry,
  Candidate,
  ElectionPhase,
  ElectionSettings,
  Position,
  VoterProfile,
} from '../types/election';
import {
  adminAddCandidate,
  adminAddPosition,
  adminClearDeviceLocks,
  adminDeleteCandidate,
  adminDeletePosition,
  adminFetchDashboard,
  adminRegisterVoter,
  adminReissueAccreditationCode,
  adminResetUnvotedSession,
  adminSetPhase,
  adminUpdateCandidatePhoto,
  adminUpdateElectionSettings,
  fetchLiveResults,
  fetchPositionsAndCandidates,
} from '../lib/supabaseClient';

interface AdminDashboardProps {
  settings: ElectionSettings | null;
  onSettingsChanged: (next: ElectionSettings) => void;
  onCatalogUpdated?: () => void;
}

type AdminTab = 'phases' | 'catalog' | 'voters' | 'audit';

const PHASES: ElectionPhase[] = ['CLOSED', 'ACCREDITATION', 'VOTING', 'ENDED'];

function resizeImageToDataUrl(file: File, maxSize = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable.'));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminDashboard({
  settings,
  onSettingsChanged,
  onCatalogUpdated,
}: AdminDashboardProps) {
  const [elecoPin, setElecoPin] = useState('');
  const [authenticatedPin, setAuthenticatedPin] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('phases');
  const [voters, setVoters] = useState<VoterProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [voterSearch, setVoterSearch] = useState('');

  // Settings form
  const [editTitle, setEditTitle] = useState(settings?.title ?? '');
  const [editClosesAt, setEditClosesAt] = useState(
    toDatetimeLocalValue(settings?.closes_at)
  );

  // Position form
  const [posTitle, setPosTitle] = useState('');
  const [posOrder, setPosOrder] = useState('7');

  // Candidate form
  const [candPositionId, setCandPositionId] = useState('');
  const [candName, setCandName] = useState('');
  const [candNickname, setCandNickname] = useState('');
  const [candLevel, setCandLevel] = useState('400 Level');
  const [candManifesto, setCandManifesto] = useState('');
  const [candPhotoDataUrl, setCandPhotoDataUrl] = useState<string | null>(null);
  const [savingPhotoId, setSavingPhotoId] = useState<string | null>(null);

  // Override search
  const [overrideQuery, setOverrideQuery] = useState('');
  const [overrideVoter, setOverrideVoter] = useState<VoterProfile | null>(null);
  const [overrideChecked, setOverrideChecked] = useState(false);
  const [reissuedCode, setReissuedCode] = useState<{
    matric_number: string;
    code: string;
  } | null>(null);

  // Add Voter Form
  const [newMatric, setNewMatric] = useState('');
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState('300 Level');
  const [newPhone4, setNewPhone4] = useState('');

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedWinners, setCopiedWinners] = useState(false);

  const loadDashboard = async (pin: string) => {
    const [data, catalog] = await Promise.all([
      adminFetchDashboard(pin),
      fetchPositionsAndCandidates(),
    ]);
    setVoters(data.voters);
    setAuditLogs(data.audit_logs);
    setPositions(catalog.positions);
    setCandidates(catalog.candidates);
    if (!candPositionId && catalog.positions.length > 0) {
      setCandPositionId(catalog.positions[0].id);
    }
    setPosOrder(String(catalog.positions.length + 1));
    if (overrideVoter) {
      const updated = data.voters.find(
        (v) => v.matric_number.toUpperCase() === overrideVoter.matric_number.toUpperCase()
      );
      if (updated) setOverrideVoter(updated);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      await loadDashboard(elecoPin);
      setAuthenticatedPin(elecoPin.trim());
      setEditTitle(settings?.title ?? '');
      setEditClosesAt(toDatetimeLocalValue(settings?.closes_at));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetPhase = async (nextPhase: ElectionPhase) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await adminSetPhase(authenticatedPin, nextPhase);
      onSettingsChanged(updated);
      await loadDashboard(authenticatedPin);
      setActionMessage(`Election phase switched to ${nextPhase}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update phase.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await adminUpdateElectionSettings(
        authenticatedPin,
        editTitle,
        editClosesAt
      );
      onSettingsChanged(updated);
      await loadDashboard(authenticatedPin);
      setActionMessage('Election settings saved.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleClearDeviceLocks = async () => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await adminClearDeviceLocks(authenticatedPin);
      await loadDashboard(authenticatedPin);
      setActionMessage('Cleared all device and IP registration locks.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to clear locks.');
    }
  };

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const created = await adminAddPosition(
        authenticatedPin,
        posTitle,
        Number(posOrder) || positions.length + 1
      );
      setPosTitle('');
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Added office: ${created.title}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add position.');
    }
  };

  const handleDeletePosition = async (positionId: string, title: string) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await adminDeletePosition(authenticatedPin, positionId);
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Removed office: ${title}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove position.');
    }
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const targetPosId = candPositionId || positions[0]?.id;
      if (!targetPosId) throw new Error('Create a position first.');
      const created = await adminAddCandidate(authenticatedPin, {
        position_id: targetPosId,
        full_name: candName,
        nickname: candNickname,
        level: candLevel,
        manifesto: candManifesto,
        photo_url: candPhotoDataUrl,
      });
      setCandName('');
      setCandNickname('');
      setCandManifesto('');
      setCandPhotoDataUrl(null);
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Added candidate: ${created.full_name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add candidate.');
    }
  };

  const handleDeleteCandidate = async (candidateId: string, fullName: string) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await adminDeleteCandidate(authenticatedPin, candidateId);
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Removed candidate: ${fullName}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove candidate.');
    }
  };

  const handlePhotoFileChange = async (candidateId: string, file: File | undefined) => {
    if (!authenticatedPin || !file) return;
    setActionError(null);
    setActionMessage(null);
    setSavingPhotoId(candidateId);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 512);
      const updated = await adminUpdateCandidatePhoto(authenticatedPin, candidateId, dataUrl);
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Updated photo for ${updated.full_name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to upload photo.');
    } finally {
      setSavingPhotoId(null);
    }
  };

  const handleClearPhoto = async (candidateId: string) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    setSavingPhotoId(candidateId);
    try {
      const updated = await adminUpdateCandidatePhoto(authenticatedPin, candidateId, null);
      await loadDashboard(authenticatedPin);
      onCatalogUpdated?.();
      setActionMessage(`Removed photo for ${updated.full_name}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove photo.');
    } finally {
      setSavingPhotoId(null);
    }
  };

  const handleOverrideLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionMessage(null);
    const clean = overrideQuery.trim().toUpperCase();
    const match = voters.find((v) => v.matric_number.toUpperCase() === clean) ?? null;
    setOverrideVoter(match);
    setOverrideChecked(true);
  };

  const handleResetSession = async (matricNumber: string) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    setReissuedCode(null);
    try {
      const updated = await adminResetUnvotedSession(authenticatedPin, matricNumber);
      setOverrideVoter(updated);
      await loadDashboard(authenticatedPin);
      setActionMessage(`Session reset for ${updated.matric_number}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reset session.');
    }
  };

  const handleReissueCode = async (matricNumber: string) => {
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    setReissuedCode(null);
    try {
      const res = await adminReissueAccreditationCode(authenticatedPin, matricNumber);
      setReissuedCode({ matric_number: res.matric_number, code: res.code });
      await loadDashboard(authenticatedPin);
      setActionMessage(`Issued new replacement 6-digit code for ${res.matric_number}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reissue code.');
    }
  };

  const handleRegisterVoter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticatedPin) return;
    setActionError(null);
    setActionMessage(null);
    try {
      const created = await adminRegisterVoter(authenticatedPin, {
        matric_number: newMatric,
        full_name: newName,
        level: newLevel,
        phone_last4: newPhone4,
      });
      setNewMatric('');
      setNewName('');
      setNewPhone4('');
      await loadDashboard(authenticatedPin);
      setActionMessage(`Added ${created.matric_number} (${created.full_name}) to register.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add voter.');
    }
  };

  const buildOfficialReportHtml = async () => {
    const { stats, results } = await fetchLiveResults();
    const exportedAt = new Date().toLocaleString();
    const electionTitle = settings?.title ?? 'NACOSS FUW 2026 Executive Council Elections';

    const winnerRows = results
      .map((pos) => {
        const topVotes = pos.candidates[0]?.votes ?? 0;
        const winners =
          topVotes > 0 ? pos.candidates.filter((c) => c.votes === topVotes) : [];
        const winnerText =
          winners.length === 0
            ? 'No votes recorded'
            : winners
                .map(
                  (w) =>
                    `${w.full_name}${w.nickname ? ` ("${w.nickname}")` : ''} — ${w.votes} votes (${w.percentage}%)`
                )
                .join(' / TIE: ');
        return `
          <tr>
            <td style="padding:8px 10px;border:1px solid #cbd5e1;font-weight:600;">${pos.position_title}</td>
            <td style="padding:8px 10px;border:1px solid #cbd5e1;">${winnerText}</td>
            <td style="padding:8px 10px;border:1px solid #cbd5e1;text-align:center;">${
              winners.length > 1 ? 'TIE' : winners.length === 1 ? 'ELECTED' : 'PENDING'
            }</td>
          </tr>`;
      })
      .join('');

    const fullTallySections = results
      .map((pos) => {
        const topVotes = pos.candidates[0]?.votes ?? 0;
        const rows = pos.candidates
          .map((c) => {
            const isWinner = topVotes > 0 && c.votes === topVotes;
            return `
              <tr>
                <td style="padding:7px 10px;border:1px solid #cbd5e1;">${c.full_name}${
                  c.nickname ? ` ("${c.nickname}")` : ''
                }</td>
                <td style="padding:7px 10px;border:1px solid #cbd5e1;">${c.level}</td>
                <td style="padding:7px 10px;border:1px solid #cbd5e1;text-align:right;">${c.votes}</td>
                <td style="padding:7px 10px;border:1px solid #cbd5e1;text-align:right;">${c.percentage}%</td>
                <td style="padding:7px 10px;border:1px solid #cbd5e1;text-align:center;font-weight:600;color:${
                  isWinner ? '#1B7A28' : '#64748B'
                };">${isWinner ? 'WINNER' : 'CONTESTANT'}</td>
              </tr>`;
          })
          .join('');

        return `
          <h3 style="margin:18px 0 6px;font-size:14px;color:#0F172A;">${pos.position_title} (Total Votes: ${pos.total_votes})</h3>
          <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:10px;">
            <thead>
              <tr style="background:#F8F9FA;">
                <th style="padding:7px 10px;border:1px solid #cbd5e1;text-align:left;">Candidate</th>
                <th style="padding:7px 10px;border:1px solid #cbd5e1;text-align:left;">Level</th>
                <th style="padding:7px 10px;border:1px solid #cbd5e1;text-align:right;">Votes</th>
                <th style="padding:7px 10px;border:1px solid #cbd5e1;text-align:right;">Share</th>
                <th style="padding:7px 10px;border:1px solid #cbd5e1;text-align:center;">Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${electionTitle} — Official Results</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;margin:32px;line-height:1.45;">
  <div style="border-bottom:2px solid #1B7A28;padding-bottom:12px;margin-bottom:18px;">
    <p style="margin:0;font-size:11px;font-weight:700;color:#1B7A28;text-transform:uppercase;letter-spacing:1px;">
      Nigeria Association of Computing Students (NACOSS) · Federal University Wukari
    </p>
    <h1 style="margin:4px 0 0;font-size:20px;">${electionTitle} — Official Results Report</h1>
    <p style="margin:4px 0 0;font-size:12px;color:#475569;">
      Generated: ${exportedAt} · Phase: ${settings?.current_phase ?? 'UNKNOWN'}
    </p>
  </div>

  <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:20px;">
    <tr style="background:#F8F9FA;">
      <td style="padding:8px 10px;border:1px solid #cbd5e1;"><strong>Electorate:</strong> ${stats.total_accredited}</td>
      <td style="padding:8px 10px;border:1px solid #cbd5e1;"><strong>Accredited:</strong> ${stats.total_registered}</td>
      <td style="padding:8px 10px;border:1px solid #cbd5e1;"><strong>Votes Cast:</strong> ${stats.total_votes_cast}</td>
      <td style="padding:8px 10px;border:1px solid #cbd5e1;"><strong>Turnout:</strong> ${stats.turnout_percentage}%</td>
    </tr>
  </table>

  <h2 style="font-size:16px;color:#1B7A28;margin:0 0 8px;">1. Official List of Winners</h2>
  <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">
    <thead>
      <tr style="background:#EDF7EE;">
        <th style="padding:8px 10px;border:1px solid #cbd5e1;text-align:left;">Office</th>
        <th style="padding:8px 10px;border:1px solid #cbd5e1;text-align:left;">Winner</th>
        <th style="padding:8px 10px;border:1px solid #cbd5e1;text-align:center;">Outcome</th>
      </tr>
    </thead>
    <tbody>${winnerRows}</tbody>
  </table>

  <h2 style="font-size:16px;color:#1B7A28;margin:0 0 8px;">2. Full Contestants &amp; Vote Breakdown</h2>
  ${fullTallySections}

  <div style="margin-top:36px;display:flex;justify-content:space-between;gap:24px;font-size:12px;">
    <div style="flex:1;border-top:1px solid #0F172A;padding-top:6px;">ELECO Chairman Signature &amp; Date</div>
    <div style="flex:1;border-top:1px solid #0F172A;padding-top:6px;">HOD Computer Science / Staff Adviser</div>
  </div>
</body>
</html>`;
  };

  const handleExportWord = async () => {
    const html = await buildOfficialReportHtml();
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nacoss-fuw-2026-official-results.doc';
    a.click();
    URL.revokeObjectURL(url);
    setActionMessage('Downloaded Word document (nacoss-fuw-2026-official-results.doc).');
  };

  const handlePrintPdf = async () => {
    const html = await buildOfficialReportHtml();
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      setActionError('Popup blocked. Allow popups to print or save as PDF.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const handleCopyWinners = async () => {
    const { stats, results } = await fetchLiveResults();
    const lines: string[] = [
      `${settings?.title ?? 'NACOSS FUW 2026'} — OFFICIAL WINNERS`,
      `Votes Cast: ${stats.total_votes_cast}/${stats.total_accredited} (${stats.turnout_percentage}%)`,
      '',
    ];
    results.forEach((pos) => {
      const topVotes = pos.candidates[0]?.votes ?? 0;
      const winners =
        topVotes > 0 ? pos.candidates.filter((c) => c.votes === topVotes) : [];
      const summary =
        winners.length === 0
          ? 'No votes yet'
          : winners
              .map(
                (w) =>
                  `${w.full_name}${w.nickname ? ` ("${w.nickname}")` : ''} — ${w.votes} votes (${w.percentage}%)`
              )
              .join(' / TIE: ');
      lines.push(`${pos.position_title}: ${summary}`);
    });
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedWinners(true);
    setActionMessage('Copied official winners list to clipboard.');
    setTimeout(() => setCopiedWinners(false), 2000);
  };

  const handleExportCsv = async () => {
    const { stats, results } = await fetchLiveResults();
    const lines: string[] = [
      'NACOSS FUW 2026 Official Election Results',
      `Exported At,${new Date().toISOString()}`,
      `Phase,${settings?.current_phase ?? 'UNKNOWN'}`,
      `Electorate,${stats.total_accredited}`,
      `Accredited,${stats.total_registered}`,
      `Total Votes Cast,${stats.total_votes_cast}`,
      `Turnout %,${stats.turnout_percentage}%`,
      '',
      'Office,Candidate Name,Nickname,Level,Votes,Percentage',
    ];

    results.forEach((pos) => {
      pos.candidates.forEach((c) => {
        lines.push(
          `"${pos.position_title}","${c.full_name}","${c.nickname ?? ''}","${c.level}",${c.votes},${c.percentage}%`
        );
      });
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nacoss-fuw-2026-results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authenticatedPin) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] text-[#0F172A]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#0F172A]">
            ELECO Committee Console
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Enter the ELECO master key to control phases, candidates, voters, and audit logs.
          </p>

          {authError && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="eleco-pin"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
              >
                ELECO Master Passcode
              </label>
              <input
                id="eleco-pin"
                type="password"
                placeholder="Enter master passcode"
                value={elecoPin}
                onChange={(e) => setElecoPin(e.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Unlock ELECO Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredVoters = voters.filter(
    (v) =>
      v.matric_number.toLowerCase().includes(voterSearch.toLowerCase()) ||
      v.full_name.toLowerCase().includes(voterSearch.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Top Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
            Electoral Committee Control
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            ELECO Administration Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-tabular rounded-md border border-[#1B7A28]/25 bg-[#EDF7EE] px-2.5 py-1.5 text-xs font-bold text-[#1B7A28]">
            PHASE: {settings?.current_phase ?? 'CLOSED'}
          </span>
          <button
            type="button"
            onClick={handleCopyWinners}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
          >
            {copiedWinners ? (
              <Check className="h-3.5 w-3.5 text-[#1B7A28]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedWinners ? 'Copied' : 'Copy Winners'}
          </button>
          <button
            type="button"
            onClick={handleExportWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
          >
            <FileText className="h-3.5 w-3.5 text-[#1B7A28]" />
            Word (.doc)
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF / Print
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Console Navigation Tabs */}
      <div className="mb-6 border-b border-[#E2E8F0]">
        <div className="-mb-px flex gap-1 overflow-x-auto">
          {[
            { id: 'phases' as const, label: 'Phases & Settings', icon: Settings2 },
            { id: 'catalog' as const, label: 'Positions & Candidates', icon: ListPlus },
            { id: 'voters' as const, label: 'Voters & Overrides', icon: Users },
            { id: 'audit' as const, label: 'Security & Audit', icon: ShieldAlert },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors sm:text-sm ${
                  isActive
                    ? 'border-[#1B7A28] text-[#1B7A28]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {actionMessage && (
        <div className="mb-5 rounded-lg border border-[#1B7A28]/25 bg-[#EDF7EE] px-4 py-3 text-sm font-medium text-[#1B7A28]">
          {actionMessage}
        </div>
      )}
      {actionError && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {actionError}
        </div>
      )}

      {/* TAB 1: PHASES & SETTINGS */}
      {activeTab === 'phases' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Election Lifecycle Phase Control
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Switch the active stage enforced by PostgreSQL RPCs.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {PHASES.map((phase) => {
                  const isCurrent = settings?.current_phase === phase;
                  return (
                    <button
                      key={phase}
                      type="button"
                      onClick={() => handleSetPhase(phase)}
                      className={`rounded-lg border px-3 py-3 font-mono-tabular text-xs font-bold transition-colors ${
                        isCurrent
                          ? 'border-[#1B7A28] bg-[#1B7A28] text-white'
                          : 'border-[#E2E8F0] bg-[#F8F9FA] text-[#0F172A] hover:border-[#1B7A28] hover:text-[#1B7A28]'
                      }`}
                    >
                      {phase}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Election Title &amp; Closing Window
              </h2>
              <form onSubmit={handleSaveSettings} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Election Title
                  </label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-sm text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    Countdown Target (Closes At)
                  </label>
                  <input
                    type="datetime-local"
                    value={editClosesAt}
                    onChange={(e) => setEditClosesAt(e.target.value)}
                    className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-sm text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1B7A28] px-5 py-2 text-xs font-semibold text-white hover:bg-[#156120]"
                >
                  Save Settings
                </button>
              </form>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center gap-2">
                <ShieldOff className="h-4 w-4 text-amber-600" />
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  Device &amp; Network Lock Controls
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                Clear recorded device fingerprints and IP rate-limit timestamps (useful during testing or if multiple students legitimately shared a campus Wi-Fi desk).
              </p>
              <button
                type="button"
                onClick={handleClearDeviceLocks}
                className="mt-4 w-full rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Clear All Device &amp; IP Registration Locks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: POSITIONS & CANDIDATES */}
      {activeTab === 'catalog' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Add Position + Add Candidate */}
          <div className="space-y-6 lg:col-span-5">
            {/* Add Position */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Add Electoral Office
              </h2>
              <form onSubmit={handleAddPosition} className="mt-3 space-y-3">
                <input
                  type="text"
                  placeholder="e.g., Public Relations Officer"
                  value={posTitle}
                  onChange={(e) => setPosTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="Order"
                    value={posOrder}
                    onChange={(e) => setPosOrder(e.target.value)}
                    className="font-mono-tabular w-24 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
                  >
                    Add Office
                  </button>
                </div>
              </form>

              <div className="mt-4 divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                {positions.map((pos) => (
                  <div
                    key={pos.id}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span>
                      <span className="font-mono-tabular mr-2 text-[#64748B]">
                        #{pos.display_order}
                      </span>
                      <span className="font-semibold text-[#0F172A]">{pos.title}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeletePosition(pos.id, pos.title)}
                      className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                      title="Delete office"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Candidate */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Add Contestant
              </h2>
              <form onSubmit={handleAddCandidate} className="mt-3 space-y-3">
                <select
                  value={candPositionId}
                  onChange={(e) => setCandPositionId(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                >
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Full Name"
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Nickname (optional)"
                    value={candNickname}
                    onChange={(e) => setCandNickname(e.target.value)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  />
                  <select
                    value={candLevel}
                    onChange={(e) => setCandLevel(e.target.value)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  >
                    <option>100 Level</option>
                    <option>200 Level</option>
                    <option>300 Level</option>
                    <option>400 Level</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  placeholder="Candidate manifesto..."
                  value={candManifesto}
                  onChange={(e) => setCandManifesto(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2">
                  <span className="text-xs text-[#475569]">
                    {candPhotoDataUrl ? 'Photo ready' : 'Portrait photo (optional)'}
                  </span>
                  <label className="cursor-pointer rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] border border-[#E2E8F0] hover:border-[#1B7A28]">
                    Choose Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          const url = await resizeImageToDataUrl(file, 512);
                          setCandPhotoDataUrl(url);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#1B7A28] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#156120]"
                >
                  Add Contestant
                </button>
              </form>
            </div>
          </div>

          {/* Right: Candidates & Photos */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="mb-3 flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-[#1B7A28]" />
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  Contestants &amp; Photos ({candidates.length})
                </h2>
              </div>

              <div className="max-h-[44rem] space-y-4 overflow-y-auto pr-1">
                {positions.map((pos) => {
                  const posCands = candidates.filter((c) => c.position_id === pos.id);
                  return (
                    <div key={pos.id}>
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        {pos.title} ({posCands.length})
                      </p>
                      <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                        {posCands.length === 0 ? (
                          <p className="p-3 text-xs text-[#94A3B8]">No contestants yet.</p>
                        ) : (
                          posCands.map((cand) => {
                            const initials = cand.full_name
                              .split(' ')
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((p) => p[0]?.toUpperCase() ?? '')
                              .join('');
                            const isSaving = savingPhotoId === cand.id;
                            return (
                              <div
                                key={cand.id}
                                className="flex flex-wrap items-center justify-between gap-3 p-3"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  {cand.photo_url ? (
                                    <img
                                      src={cand.photo_url}
                                      alt={cand.full_name}
                                      className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] font-display text-xs font-bold text-[#0F172A]">
                                      {initials}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                                      {cand.full_name}
                                    </p>
                                    <p className="text-[11px] text-[#64748B]">
                                      {cand.nickname ? `"${cand.nickname}" · ` : ''}
                                      {cand.level}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <label className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:border-[#1B7A28] hover:text-[#1B7A28]">
                                    {isSaving ? 'Saving...' : cand.photo_url ? 'Change Photo' : 'Upload Photo'}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      disabled={isSaving}
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        e.target.value = '';
                                        handlePhotoFileChange(cand.id, file);
                                      }}
                                      className="hidden"
                                    />
                                  </label>
                                  {cand.photo_url && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleClearPhoto(cand.id)}
                                      title="Remove photo"
                                      className="rounded-lg border border-[#E2E8F0] px-2 py-1.5 text-[11px] font-medium text-[#64748B] hover:bg-[#F8F9FA]"
                                    >
                                      Clear
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCandidate(cand.id, cand.full_name)}
                                    title="Delete candidate"
                                    className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: VOTERS & OVERRIDES */}
      {activeTab === 'voters' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            {/* ELECO Emergency Override */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="mb-3 flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#1B7A28]" />
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  ELECO Emergency Override
                </h2>
              </div>
              <p className="mb-3 text-xs text-[#64748B]">
                Inspect any student&apos;s session state or reset an unvoted burned session.
              </p>

              <form onSubmit={handleOverrideLookup} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="FUW/CSC/21/0001"
                  value={overrideQuery}
                  onChange={(e) => {
                    setOverrideQuery(e.target.value.toUpperCase());
                    setOverrideChecked(false);
                  }}
                  className="font-mono-tabular flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
                >
                  Inspect
                </button>
              </form>

              {overrideChecked && !overrideVoter && (
                <p className="mt-3 text-xs text-red-700">
                  No student found with matric number{' '}
                  <strong className="font-mono-tabular">{overrideQuery}</strong>.
                </p>
              )}

              {overrideVoter && (
                <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] p-4">
                  <p className="font-display text-sm font-bold text-[#0F172A]">
                    {overrideVoter.full_name}
                  </p>
                  <p className="font-mono-tabular text-xs text-[#64748B]">
                    {overrideVoter.matric_number} · {overrideVoter.level}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono-tabular text-[11px] font-semibold">
                    <span
                      className={`rounded px-2 py-0.5 ${
                        overrideVoter.is_registered
                          ? 'bg-[#EDF7EE] text-[#1B7A28]'
                          : 'bg-slate-200 text-[#475569]'
                      }`}
                    >
                      {overrideVoter.is_registered ? 'Registered' : 'Unregistered'}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 ${
                        overrideVoter.session_burned
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-[#475569]'
                      }`}
                    >
                      {overrideVoter.session_burned ? 'Session Burned' : 'Session Ready'}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 ${
                        overrideVoter.has_voted
                          ? 'bg-[#1B7A28] text-white'
                          : 'bg-slate-200 text-[#475569]'
                      }`}
                    >
                      {overrideVoter.has_voted ? 'Voted' : 'Not Voted'}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                    <span className="font-mono-tabular text-[11px] text-[#64748B]">
                      Attempts: {overrideVoter.code_attempts}/3
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={overrideVoter.has_voted}
                        onClick={() => handleReissueCode(overrideVoter.matric_number)}
                        className="rounded-lg bg-[#1B7A28] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#156120] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Reissue 6-Digit Code
                      </button>
                      <button
                        type="button"
                        disabled={overrideVoter.has_voted}
                        onClick={() => handleResetSession(overrideVoter.matric_number)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Reset Unvoted Session
                      </button>
                    </div>
                  </div>

                  {reissuedCode && reissuedCode.matric_number === overrideVoter.matric_number && (
                    <div className="mt-3 rounded-lg border border-[#1B7A28]/30 bg-[#EDF7EE] p-3">
                      <p className="text-[11px] font-semibold text-[#1B7A28]">
                        New Replacement Code (hand to verified student):
                      </p>
                      <code className="font-mono-tabular mt-1 block text-xl font-extrabold tracking-[0.25em] text-[#0F172A]">
                        {reissuedCode.code}
                      </code>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Add Student */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="mb-3 flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#1B7A28]" />
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  Add Student to Register
                </h2>
              </div>
              <form onSubmit={handleRegisterVoter} className="space-y-3">
                <input
                  type="text"
                  placeholder="FUW/CSC/24/0099"
                  value={newMatric}
                  onChange={(e) => setNewMatric(e.target.value.toUpperCase())}
                  className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />
                <input
                  type="text"
                  placeholder="Student Full Name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value)}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  >
                    <option>100 Level</option>
                    <option>200 Level</option>
                    <option>300 Level</option>
                    <option>400 Level</option>
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Phone last 4 (optional)"
                    value={newPhone4}
                    onChange={(e) => setNewPhone4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="font-mono-tabular rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#1B7A28] px-4 py-2 text-xs font-semibold text-white hover:bg-[#156120]"
                >
                  Add Student
                </button>
              </form>
            </div>
          </div>

          {/* Right: Department Register Table */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-[#E2E8F0] bg-white">
              <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0F172A]">
                    Department Register ({voters.length})
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    {voters.filter((v) => v.is_registered).length} accredited ·{' '}
                    {voters.filter((v) => v.has_voted).length} voted
                  </p>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    placeholder="Filter matric or name..."
                    value={voterSearch}
                    onChange={(e) => setVoterSearch(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="max-h-[34rem] overflow-x-auto overflow-y-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F8F9FA] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2.5">Matric No.</th>
                      <th className="px-4 py-2.5">Full Name</th>
                      <th className="px-4 py-2.5">Accredited</th>
                      <th className="px-4 py-2.5 text-right">Ballot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredVoters.map((v) => (
                      <tr key={v.id} className="hover:bg-[#F8F9FA]">
                        <td className="font-mono-tabular px-4 py-2.5 font-medium text-[#0F172A]">
                          {v.matric_number}
                        </td>
                        <td className="px-4 py-2.5 text-[#334155]">{v.full_name}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              v.is_registered
                                ? 'bg-[#EDF7EE] text-[#1B7A28]'
                                : 'bg-slate-100 text-[#64748B]'
                            }`}
                          >
                            {v.is_registered ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              v.has_voted
                                ? 'bg-[#1B7A28] text-white'
                                : v.session_burned
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-[#64748B]'
                            }`}
                          >
                            {v.has_voted ? 'Voted' : v.session_burned ? 'Burned' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SECURITY & AUDIT */}
      {activeTab === 'audit' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-5">
            <ShieldAlert className="h-4 w-4 text-[#1B7A28]" />
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Live Security &amp; Audit Log ({auditLogs.length})
            </h2>
          </div>
          <div className="max-h-[42rem] divide-y divide-[#E2E8F0] overflow-y-auto">
            {auditLogs.map((log) => {
              const isSecurityBlock =
                log.event_type === 'BLOCKED_DEVICE_LIMIT' ||
                log.event_type === 'BLOCKED_IP_RATE_LIMIT' ||
                log.event_type === 'BLOCKED_IDENTITY_MISMATCH' ||
                log.event_type === 'INVALID_CODE_ATTEMPT';

              return (
                <div
                  key={log.id}
                  className={`p-4 text-xs ${isSecurityBlock ? 'bg-red-50/60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono-tabular rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                        isSecurityBlock
                          ? 'border-red-300 bg-red-100 text-red-800'
                          : 'border-[#E2E8F0] bg-[#F8F9FA] text-[#0F172A]'
                      }`}
                    >
                      {log.event_type}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#64748B]">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#334155]">{log.details}</p>
                  {(log.matric_number || log.ip_address || log.device_fp) && (
                    <p className="font-mono-tabular mt-1 text-[10px] text-[#64748B]">
                      {log.matric_number ? `Matric: ${log.matric_number} ` : ''}
                      {log.ip_address ? `· IP: ${log.ip_address} ` : ''}
                      {log.device_fp ? `· FP: ${log.device_fp.slice(0, 10)}…` : ''}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
