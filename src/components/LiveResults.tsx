import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  RefreshCw,
  Search,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import type {
  Candidate,
  ElectionSettings,
  ElectionStats,
  Position,
  PositionResults,
} from '../types/election';
import {
  fetchLiveResults,
  subscribeToElectionUpdates,
  verifyReceiptHash,
} from '../lib/supabaseClient';

interface LiveResultsProps {
  settings: ElectionSettings | null;
  positions?: Position[];
  candidates?: Candidate[];
}

export function LiveResults({
  settings,
  positions = [],
  candidates = [],
}: LiveResultsProps) {
  const [stats, setStats] = useState<ElectionStats>({
    total_accredited: 0,
    total_registered: 0,
    total_votes_cast: 0,
    turnout_percentage: 0,
  });
  const [results, setResults] = useState<PositionResults[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Receipt Verifier
  const [receiptQuery, setReceiptQuery] = useState('');
  const [receiptStatus, setReceiptStatus] = useState<{
    checked: boolean;
    exists: boolean;
    created_at: string | null;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const loadResults = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoadError(null);
    try {
      const data = await fetchLiveResults(
        positions.length > 0 ? { positions, candidates } : undefined
      );
      setStats(data.stats);
      setResults(data.results);
      setLastUpdated(new Date());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load election tally.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [positions, candidates]);

  useEffect(() => {
    loadResults();
    const unsubscribe = subscribeToElectionUpdates(
      () => {
        loadResults();
      },
      { includeVotes: true, debounceMs: 4000 }
    );
    return unsubscribe;
  }, [loadResults]);

  const handleVerifyReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptQuery.trim()) return;
    setVerifying(true);
    try {
      const res = await verifyReceiptHash(receiptQuery);
      setReceiptStatus({ checked: true, ...res });
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
            <Activity className="h-3.5 w-3.5" />
            <span>Live Election Tally</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            {settings?.title ?? 'NACOSS FUW 2026 Results'}
          </h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Last synced:{' '}
            <span className="font-mono-tabular text-[#0F172A]">
              {lastUpdated.toLocaleTimeString()}
            </span>{' '}
            · Auto-updates in real time
          </p>
        </div>

        <button
          type="button"
          onClick={loadResults}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Tally
        </button>
      </div>

      {/* KPI Metrics Row */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            <span>Accredited Voters</span>
            <Users className="h-4 w-4 text-[#64748B]" />
          </div>
          <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0F172A]">
            {stats.total_accredited}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Verified FUW CSC students</p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            <span>Votes Cast</span>
            <Vote className="h-4 w-4 text-[#1B7A28]" />
          </div>
          <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#1B7A28]">
            {stats.total_votes_cast}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Anonymized ballots recorded</p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            <span>Voter Turnout</span>
            <Trophy className="h-4 w-4 text-[#1B7A28]" />
          </div>
          <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0F172A]">
            {stats.turnout_percentage}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="h-full bg-[#1B7A28] transition-all duration-500"
              style={{ width: `${Math.min(100, stats.turnout_percentage)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Receipt Verifier */}
      <div className="mb-8 rounded-xl border border-[#E2E8F0] bg-white p-5">
        <form
          onSubmit={handleVerifyReceipt}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="flex-1">
            <label
              htmlFor="receipt-verify"
              className="block text-xs font-semibold uppercase tracking-wide text-[#475569]"
            >
              Verify Receipt Hash
            </label>
            <p className="text-xs text-[#64748B]">
              Check that your ballot was recorded.
            </p>
          </div>
          <div className="flex gap-2 sm:w-96">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                id="receipt-verify"
                type="text"
                placeholder="NACOSS-26-XXXX-XXXX"
                value={receiptQuery}
                onChange={(e) => {
                  setReceiptQuery(e.target.value.toUpperCase());
                  setReceiptStatus(null);
                }}
                className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={verifying}
              className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
            >
              {verifying ? 'Checking...' : 'Verify'}
            </button>
          </div>
        </form>
        {receiptStatus?.checked && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              receiptStatus.exists
                ? 'border-[#1B7A28]/25 bg-[#EDF7EE] text-[#1B7A28]'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {receiptStatus.exists ? (
              <span>
                Verified! Receipt <strong className="font-mono-tabular">{receiptQuery}</strong> was recorded on{' '}
                {new Date(receiptStatus.created_at!).toLocaleString()}.
              </span>
            ) : (
              <span>
                Receipt <strong className="font-mono-tabular">{receiptQuery}</strong> was not found in the ballot ledger.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Results Per Office */}
      {loadError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {loadError}
        </div>
      )}
      {loading ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
          Loading election tally...
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {results.map((pos) => {
            const topVotes = pos.candidates[0]?.votes ?? 0;
            return (
              <div
                key={pos.position_id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-5"
              >
                <div className="mb-4 flex items-baseline justify-between border-b border-[#E2E8F0] pb-3">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    {pos.position_title}
                  </h2>
                  <span className="font-mono-tabular text-xs font-medium text-[#64748B]">
                    {pos.total_votes} {pos.total_votes === 1 ? 'vote' : 'votes'}
                  </span>
                </div>

                <div className="space-y-4">
                  {pos.candidates.map((cand, idx) => {
                    const isLeader = idx === 0 && cand.votes > 0 && cand.votes === topVotes;
                    const initials = cand.full_name
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? '')
                      .join('');
                    return (
                      <div key={cand.candidate_id}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <div className="flex min-w-0 items-center gap-3.5">
                            {cand.photo_url ? (
                              <img
                                src={cand.photo_url}
                                alt={cand.full_name}
                                className="h-16 w-16 shrink-0 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] object-contain sm:h-20 sm:w-20"
                              />
                            ) : (
                              <div
                                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border font-display text-base font-bold sm:h-20 sm:w-20 ${
                                  isLeader
                                    ? 'border-[#1B7A28]/30 bg-[#EDF7EE] text-[#1B7A28]'
                                    : 'border-[#E2E8F0] bg-[#F8F9FA] text-[#475569]'
                                }`}
                              >
                                {initials}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="font-semibold text-[#0F172A]">
                                {cand.full_name}
                              </span>
                              {cand.nickname && (
                                <span className="ml-1.5 text-xs text-[#64748B]">
                                  ({cand.nickname})
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="font-mono-tabular shrink-0 text-xs font-semibold text-[#0F172A]">
                            {cand.votes}{' '}
                            <span className="text-[#64748B]">({cand.percentage}%)</span>
                          </div>
                        </div>

                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                          <div
                            className={`h-full transition-all duration-500 ${
                              isLeader ? 'bg-[#1B7A28]' : 'bg-[#94A3B8]'
                            }`}
                            style={{ width: `${cand.percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

