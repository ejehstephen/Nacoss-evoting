import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  KeyRound,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { ElectionSettings, VotingSession } from '../types/election';
import { getDeviceFingerprint } from '../lib/fingerprint';
import { startVotingSession } from '../lib/supabaseClient';
import { LegalModal, type LegalTab } from './LegalModal';

interface VoterLoginProps {
  settings: ElectionSettings | null;
  onSessionStarted: (session: VotingSession) => void;
  onBackHome: () => void;
  onViewResults: () => void;
}

function formatCountdown(closesAt: string): string {
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return '00:00:00';
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function VoterLogin({
  settings,
  onSessionStarted,
  onBackHome,
  onViewResults,
}: VoterLoginProps) {
  const [matric, setMatric] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [countdown, setCountdown] = useState(() =>
    settings?.closes_at ? formatCountdown(settings.closes_at) : '--:--:--'
  );

  const isVotingOpen = settings?.current_phase === 'VOTING';

  useEffect(() => {
    if (!settings?.closes_at) return;
    setCountdown(formatCountdown(settings.closes_at));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(settings.closes_at));
    }, 1000);
    return () => clearInterval(timer);
  }, [settings?.closes_at]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isVotingOpen) {
      setError('Voting is not currently open.');
      return;
    }

    const cleanMatric = matric.trim().toUpperCase();
    const cleanCode = code.trim();

    if (!/^[A-Z0-9]+\/[A-Z0-9]+\/\d{2}\/\d{3,5}$/i.test(cleanMatric)) {
      setError('Enter a valid matriculation number (e.g., CIS/CSC/22/033).');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Accreditation code must be exactly 6 digits.');
      return;
    }

    setLoading(true);
    try {
      const deviceFp = await getDeviceFingerprint();
      const session = await startVotingSession(cleanMatric, cleanCode, deviceFp);
      onSessionStarted(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start voting session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={onBackHome}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Portal Home
      </button>

      {/* Top Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
            Phase 3 · Voting Booth Sign-In
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {settings?.title ?? 'NACOSS FUW General Elections'}
          </h1>
        </div>

        <div className="inline-flex items-center gap-2.5 self-start rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 sm:self-auto">
          <Clock className="h-4 w-4 text-[#1B7A28]" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              {isVotingOpen ? 'Polls Close In' : 'Current Phase'}
            </p>
            <p className="font-mono-tabular text-sm font-bold text-[#0F172A]">
              {isVotingOpen ? countdown : settings?.current_phase ?? 'CLOSED'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Login Card */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Enter Voting Booth
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Sign in with your matriculation number and the 6-digit code claimed during accreditation.
            </p>

            {!isVotingOpen && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Voting is currently locked (Phase: <strong>{settings?.current_phase ?? 'CLOSED'}</strong>). Only ELECO can open the VOTING phase.
                </span>
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSignIn} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="matric-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  Matriculation Number
                </label>
                <div className="relative">
                  <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="matric-input"
                    type="text"
                    autoComplete="off"
                    placeholder="CIS/CSC/22/033"
                    value={matric}
                    onChange={(e) => setMatric(e.target.value.toUpperCase())}
                    className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="code-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  6-Digit Accreditation Code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="code-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="••••••"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2.5 pl-10 pr-4 text-sm tracking-[0.25em] text-[#0F172A] placeholder:tracking-normal placeholder:text-[#94A3B8] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !isVotingOpen}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#156120] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? 'Starting 5-Minute Session...' : 'Start Voting Session'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="pt-1 text-center text-[11px] leading-relaxed text-[#64748B]">
                By proceeding, you agree to the NACOSS E-Voting{' '}
                <button
                  type="button"
                  onClick={() => setLegalTab('terms')}
                  className="font-semibold text-[#1B7A28] hover:underline"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalTab('privacy')}
                  className="font-semibold text-[#1B7A28] hover:underline"
                >
                  Privacy Policy
                </button>
                .
              </p>
            </form>
          </div>
        </div>

        {/* Session Rules */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 text-[#1B7A28]" />
              <span>Single-Session Rules</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[#475569]">
              <li>• You get <strong>one 5-minute session</strong> to cast your ballot.</li>
              <li>• Logging out or exceeding 3 wrong code attempts locks the session.</li>
              <li>• Votes are anonymized and cannot be linked to your matric number.</li>
            </ul>

            <button
              type="button"
              onClick={onViewResults}
              className="mt-4 w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#E2E8F0]/50"
            >
              View Live Results
            </button>
          </div>
        </div>
      </div>

      {legalTab && <LegalModal initialTab={legalTab} onClose={() => setLegalTab(null)} />}
    </div>
  );
}
