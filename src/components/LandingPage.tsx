import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Search,
  XCircle,
} from 'lucide-react';
import type { ElectionPhase, ElectionSettings, ElectionStats } from '../types/election';
import { checkVoterEligibility, fetchLiveResults } from '../lib/supabaseClient';
import { LegalModal, type LegalTab } from './LegalModal';

interface LandingPageProps {
  settings: ElectionSettings | null;
  positionsCount: number;
  candidatesCount: number;
  onGoToAccreditation: () => void;
  onGoToLogin: () => void;
  onGoToResults: () => void;
  onGoToAdmin: () => void;
}

function formatRemaining(closesAt: string): string {
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return '00h 00m 00s';
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

const PHASE_COPY: Record<
  ElectionPhase,
  { badge: string; statusText: string; ctaLabel: string }
> = {
  CLOSED: {
    badge: 'Polls Closed · Pre-Accreditation',
    statusText: 'Accreditation opens in',
    ctaLabel: 'Check Eligibility',
  },
  ACCREDITATION: {
    badge: 'Phase 1 · Accreditation Open',
    statusText: 'Accreditation window',
    ctaLabel: 'Claim Accreditation Code',
  },
  VOTING: {
    badge: 'Phase 2 · Voting Open',
    statusText: 'Polls close in',
    ctaLabel: 'Enter Voting Booth',
  },
  ENDED: {
    badge: 'Election Concluded',
    statusText: 'Final results published',
    ctaLabel: 'View Final Results',
  },
};

export function LandingPage({
  settings,
  positionsCount,
  candidatesCount,
  onGoToAccreditation,
  onGoToLogin,
  onGoToResults,
  onGoToAdmin,
}: LandingPageProps) {
  const phase: ElectionPhase = settings?.current_phase ?? 'CLOSED';
  const phaseInfo = PHASE_COPY[phase] ?? PHASE_COPY.CLOSED;

  const [remaining, setRemaining] = useState(() =>
    settings?.closes_at ? formatRemaining(settings.closes_at) : '08h 00m 00s'
  );
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [stats, setStats] = useState<ElectionStats>({
    total_accredited: 15,
    total_registered: 5,
    total_votes_cast: 5,
    turnout_percentage: 33.3,
  });

  const [matricQuery, setMatricQuery] = useState('');
  const [checking, setChecking] = useState(false);
  const [eligibility, setEligibility] = useState<{
    found: boolean;
    matric_number: string;
    level: string | null;
    is_registered: boolean;
    has_voted: boolean;
  } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings?.closes_at) return;
    setRemaining(formatRemaining(settings.closes_at));
    const timer = setInterval(() => {
      setRemaining(formatRemaining(settings.closes_at));
    }, 1000);
    return () => clearInterval(timer);
  }, [settings?.closes_at]);

  useEffect(() => {
    fetchLiveResults()
      .then((res) => setStats(res.stats))
      .catch(() => {});
  }, [phase]);

  const handleCheckEligibility = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckError(null);
    setEligibility(null);
    const clean = matricQuery.trim().toUpperCase();
    if (!clean) return;
    setChecking(true);
    try {
      const res = await checkVoterEligibility(clean);
      setEligibility(res);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : 'Unable to check status.');
    } finally {
      setChecking(false);
    }
  };

  const scrollToAccreditation = () => {
    document.getElementById('accreditation-check')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePrimaryCta = () => {
    if (phase === 'ACCREDITATION') return onGoToAccreditation();
    if (phase === 'VOTING') return onGoToLogin();
    if (phase === 'ENDED') return onGoToResults();
    return scrollToAccreditation();
  };

  return (
    <div className="bg-[#F8F9FA] text-[#0F172A]">
      {/* Hero */}
      <section id="about-election" className="border-b border-[#E2E8F0] bg-[#F8F9FA]">
        <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16">
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
            NACOSS FUW · {phaseInfo.badge}
          </p>

          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl">
            Secure Student E-Voting
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm text-[#475569] sm:text-base">
            Cast your confidential ballot and verify your vote receipt in real time.
          </p>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#156120]"
            >
              {phaseInfo.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={scrollToAccreditation}
              className="inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
            >
              Check Eligibility
            </button>
          </div>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 font-mono-tabular text-xs font-medium text-[#475569]">
            <span
              className={`h-2 w-2 rounded-full ${
                phase === 'ACCREDITATION' || phase === 'VOTING'
                  ? 'animate-status-dot bg-[#1B7A28]'
                  : 'bg-amber-500'
              }`}
            />
            {phase === 'ENDED'
              ? 'Election Ended · Final Results Available'
              : `${phaseInfo.statusText}: ${remaining}`}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-5xl grid-cols-2 divide-x divide-y divide-[#E2E8F0] lg:grid-cols-4 lg:divide-y-0">
          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Electorate
            </p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {stats.total_accredited}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Accredited
            </p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {stats.total_registered}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Offices / Candidates
            </p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {positionsCount || 6} / {candidatesCount || 13}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Votes Cast
            </p>
            <p className="font-mono-tabular mt-1 text-2xl font-bold text-[#1B7A28] sm:text-3xl">
              {stats.total_votes_cast}
            </p>
          </div>
        </div>
      </section>

      {/* 3 Simple Steps */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h2 className="font-display text-xl font-bold text-[#0F172A] sm:text-2xl">
          How to Vote
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <span className="font-mono-tabular text-xs font-semibold text-[#1B7A28]">
              01
            </span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F172A]">
              Get Accreditation Code
            </h3>
            <p className="mt-1 text-sm text-[#475569]">
              During Accreditation, enter your matric number once to receive a 6-digit code.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <span className="font-mono-tabular text-xs font-semibold text-[#1B7A28]">
              02
            </span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F172A]">
              Vote in 5 Minutes
            </h3>
            <p className="mt-1 text-sm text-[#475569]">
              Sign in during Voting with your 6-digit code for a single 5-minute booth session.
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <span className="font-mono-tabular text-xs font-semibold text-[#1B7A28]">
              03
            </span>
            <h3 className="mt-2 font-display text-base font-bold text-[#0F172A]">
              Save Receipt
            </h3>
            <p className="mt-1 text-sm text-[#475569]">
              Copy your <code className="font-mono-tabular text-xs">NACOSS-26-...</code> hash to verify your vote.
            </p>
          </div>
        </div>
      </section>

      {/* Eligibility Check */}
      <section id="accreditation-check" className="border-y border-[#E2E8F0] bg-white py-12">
        <div className="mx-auto max-w-xl px-4 sm:px-6">
          <h2 className="font-display text-lg font-bold text-[#0F172A] sm:text-xl">
            Check Voter Eligibility
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Verify your matriculation number is on the department register.
          </p>

          <form
            onSubmit={handleCheckEligibility}
            className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                placeholder="FUW/CSC/21/0001"
                value={matricQuery}
                onChange={(e) => {
                  setMatricQuery(e.target.value.toUpperCase());
                  setEligibility(null);
                  setCheckError(null);
                }}
                className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={checking}
              className="rounded-lg bg-[#1B7A28] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#156120] disabled:opacity-50"
            >
              {checking ? 'Checking...' : 'Verify'}
            </button>
          </form>

          {checkError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {checkError}
            </div>
          )}

          {eligibility && (
            <div
              className={`mt-3 flex flex-col gap-2 rounded-lg border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                !eligibility.found
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : eligibility.has_voted
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-[#1B7A28]/25 bg-[#EDF7EE] text-[#1B7A28]'
              }`}
            >
              <div className="flex items-center gap-2">
                {eligibility.found ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {!eligibility.found ? (
                    <>
                      <strong className="font-mono-tabular">{eligibility.matric_number}</strong> is not on the register.
                    </>
                  ) : eligibility.has_voted ? (
                    <>
                      <strong className="font-mono-tabular">{eligibility.matric_number}</strong> ({eligibility.level}) has already voted.
                    </>
                  ) : eligibility.is_registered ? (
                    <>
                      <strong className="font-mono-tabular">{eligibility.matric_number}</strong> ({eligibility.level}) is accredited &amp; ready for Voting.
                    </>
                  ) : (
                    <>
                      <strong className="font-mono-tabular">{eligibility.matric_number}</strong> ({eligibility.level}) is eligible — claim your code during Accreditation.
                    </>
                  )}
                </span>
              </div>

              {eligibility.found && !eligibility.has_voted && phase === 'ACCREDITATION' && !eligibility.is_registered && (
                <button
                  type="button"
                  onClick={onGoToAccreditation}
                  className="shrink-0 rounded-md bg-[#1B7A28] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#156120]"
                >
                  Claim Code
                </button>
              )}

              {eligibility.found && !eligibility.has_voted && phase === 'VOTING' && eligibility.is_registered && (
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="shrink-0 rounded-md bg-[#1B7A28] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#156120]"
                >
                  Vote Now
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Compact Timeline */}
      <section id="guidelines" className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
          <h2 className="font-display text-xl font-bold text-[#0F172A] sm:text-2xl">
            Election Lifecycle
          </h2>
          <span className="font-mono-tabular text-xs text-[#64748B]">WAT (UTC+1)</span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div
            className={`rounded-xl bg-white p-5 ${
              phase === 'ACCREDITATION'
                ? 'border-2 border-[#1B7A28]'
                : 'border border-[#E2E8F0]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-semibold text-[#64748B]">
                Stage 01
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
                  phase === 'ACCREDITATION'
                    ? 'bg-[#EDF7EE] text-[#1B7A28]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {phase === 'ACCREDITATION' ? 'Active' : phase === 'CLOSED' ? 'Pending' : 'Done'}
              </span>
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#0F172A]">
              Accreditation
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Students claim their one-time 6-digit voting code.
            </p>
          </div>

          <div
            className={`rounded-xl bg-white p-5 ${
              phase === 'VOTING'
                ? 'border-2 border-[#1B7A28]'
                : 'border border-[#E2E8F0]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-semibold text-[#64748B]">
                Stage 02
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
                  phase === 'VOTING'
                    ? 'bg-[#EDF7EE] text-[#1B7A28]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {phase === 'VOTING' ? 'Active' : phase === 'ENDED' ? 'Done' : 'Next'}
              </span>
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#0F172A]">
              Electronic Voting
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Single 5-minute ballot session across {positionsCount || 6} offices.
            </p>
          </div>

          <div
            className={`rounded-xl bg-white p-5 ${
              phase === 'ENDED'
                ? 'border-2 border-[#1B7A28]'
                : 'border border-[#E2E8F0]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-semibold text-[#64748B]">
                Stage 03
              </span>
              <span
                className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
                  phase === 'ENDED'
                    ? 'bg-[#EDF7EE] text-[#1B7A28]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {phase === 'ENDED' ? 'Final' : 'Scheduled'}
              </span>
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-[#0F172A]">
              Tally &amp; Declaration
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Final count and ELCOM certification.
            </p>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:px-6">
          <span>© 2026 NACOSS FUWukari Chapter</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button type="button" onClick={() => setLegalTab('terms')} className="hover:text-[#1B7A28]">
              Terms &amp; Conditions
            </button>
            <button type="button" onClick={() => setLegalTab('privacy')} className="hover:text-[#1B7A28]">
              Privacy Policy
            </button>
            <button type="button" onClick={onGoToResults} className="hover:text-[#1B7A28]">
              Live Results
            </button>
            <button type="button" onClick={onGoToAdmin} className="hover:text-[#1B7A28]">
              ELECO Console
            </button>
          </div>
        </div>
      </footer>

      {legalTab && <LegalModal initialTab={legalTab} onClose={() => setLegalTab(null)} />}
    </div>
  );
}
