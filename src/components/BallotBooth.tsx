import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  FileText,
  LogOut,
  X,
} from 'lucide-react';
import type { Candidate, Position, VoterProfile } from '../types/election';

interface BallotBoothProps {
  voter: VoterProfile;
  sessionExpiresAt: string;
  positions: Position[];
  candidates: Candidate[];
  selections: Record<string, string>;
  initialPositionIndex?: number;
  onSelectCandidate: (positionId: string, candidateId: string) => void;
  onProceedToReview: () => void;
  onLogoutAndBurn: () => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatSessionRemaining(expiresAt: string): { text: string; expired: boolean } {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return { text: '00:00', expired: true };
  const mins = Math.floor(diff / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return {
    text: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: false,
  };
}

export function BallotBooth({
  voter,
  sessionExpiresAt,
  positions,
  candidates,
  selections,
  initialPositionIndex = 0,
  onSelectCandidate,
  onProceedToReview,
  onLogoutAndBurn,
}: BallotBoothProps) {
  const [activeIndex, setActiveIndex] = useState(initialPositionIndex);
  const [manifestoCandidate, setManifestoCandidate] = useState<Candidate | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [sessionTimer, setSessionTimer] = useState(() =>
    formatSessionRemaining(sessionExpiresAt)
  );

  useEffect(() => {
    setSessionTimer(formatSessionRemaining(sessionExpiresAt));
    const timer = setInterval(() => {
      setSessionTimer(formatSessionRemaining(sessionExpiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [sessionExpiresAt]);

  const activePosition = positions[activeIndex];
  const positionCandidates = candidates.filter(
    (c) => c.position_id === activePosition?.id
  );
  const selectedCount = Object.keys(selections).length;
  const hasAnySelection = selectedCount > 0;

  if (!activePosition) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-[#64748B]">
        No electoral positions configured.
      </div>
    );
  }

  return (
    <div className="pb-28">
      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
        {/* Accredited Voter & 5-Minute Session Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EDF7EE] font-display text-xs font-bold text-[#1B7A28]">
              {getInitials(voter.full_name)}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">{voter.full_name}</p>
              <p className="font-mono-tabular text-xs text-[#64748B]">
                {voter.matric_number} · {voter.level}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono-tabular text-xs font-bold ${
                sessionTimer.expired
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-[#1B7A28]/25 bg-[#EDF7EE] text-[#1B7A28]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Session: {sessionTimer.text}</span>
            </div>

            <div className="text-right">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
                Progress
              </p>
              <p className="font-mono-tabular text-xs font-bold text-[#0F172A]">
                {selectedCount} / {positions.length}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log Out
            </button>
          </div>
        </div>

        {sessionTimer.expired && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">5-Minute Voting Session Expired</p>
              <p className="mt-0.5 text-xs">
                Your session window has elapsed. Contact ELECO for assistance if you did not submit your ballot.
              </p>
            </div>
          </div>
        )}

        {/* Underlined Position Tabs */}
        <div className="mb-8 border-b border-[#E2E8F0]">
          <div className="-mb-px flex gap-1 overflow-x-auto pb-0.5">
            {positions.map((pos, idx) => {
              const isActive = idx === activeIndex;
              const isDone = Boolean(selections[pos.id]);
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'border-[#1B7A28] text-[#1B7A28]'
                      : 'border-transparent text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                  }`}
                >
                  <span>{pos.title}</span>
                  {isDone && (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1B7A28] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Office Header */}
        <div className="mb-5 flex items-baseline justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Office {activeIndex + 1} of {positions.length}
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-[#0F172A]">
              {activePosition.title}
            </h2>
          </div>
          <p className="text-xs text-[#64748B]">Select one (1) candidate</p>
        </div>

        {/* Candidate Cards Grid */}
        {positionCandidates.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center">
            <p className="font-display text-base font-bold text-[#0F172A]">
              No candidates contesting for {activePosition.title}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              You can skip this office and continue to the next office or review your ballot.
            </p>
          </div>
        ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {positionCandidates.map((cand) => {
            const isSelected = selections[activePosition.id] === cand.id;
            return (
              <div
                key={cand.id}
                onClick={() => onSelectCandidate(activePosition.id, cand.id)}
                role="radio"
                aria-checked={isSelected}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCandidate(activePosition.id, cand.id);
                  }
                }}
                className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border transition-all duration-200 ${
                  isSelected
                    ? 'border-[#1B7A28] bg-[#EDF7EE]/50 shadow-sm'
                    : 'border-[#E2E8F0] bg-white hover:-translate-y-0.5 hover:border-[#94A3B8] hover:shadow-sm'
                }`}
              >
                {/* Full Candidate Photo (un-cropped across portrait & landscape) */}
                <div className="relative flex h-72 w-full items-center justify-center overflow-hidden border-b border-[#E2E8F0] bg-[#F1F5F9] sm:h-64">
                  {cand.photo_url ? (
                    <img
                      src={cand.photo_url}
                      alt={cand.full_name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center font-display text-3xl font-bold ${
                        isSelected
                          ? 'bg-[#1B7A28] text-white'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {getInitials(cand.full_name)}
                    </div>
                  )}

                  {/* Radio Indicator */}
                  <div
                    className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full border shadow-sm ${
                      isSelected
                        ? 'border-[#1B7A28] bg-[#1B7A28]'
                        : 'border-[#CBD5E1] bg-white'
                    }`}
                  >
                    {isSelected && <div className="h-2.5 w-2.5 rounded-full bg-white" />}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="font-display text-base font-bold leading-snug text-[#0F172A]">
                      {cand.full_name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {cand.nickname && (
                        <span className="font-mono-tabular rounded border border-[#E2E8F0] bg-[#F8F9FA] px-1.5 py-0.5 text-[11px] font-medium text-[#475569]">
                          &quot;{cand.nickname}&quot;
                        </span>
                      )}
                      <span className="text-xs text-[#64748B]">{cand.level}</span>
                    </div>

                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#475569]">
                      {cand.manifesto.replace(/\\n/g, ' ')}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManifestoCandidate(cand);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B7A28] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Read Manifesto
                    </button>
                    <span
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-[#1B7A28]' : 'text-[#64748B]'
                      }`}
                    >
                      {isSelected ? 'Selected' : 'Tap to select'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* Sticky Navigation Footer */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA] disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-2">
            {activeIndex < positions.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveIndex((i) => Math.min(positions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] sm:px-5 sm:text-sm"
              >
                <span>Next Office</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={onProceedToReview}
              disabled={!hasAnySelection || sessionTimer.expired}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A28] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#156120] disabled:cursor-not-allowed disabled:opacity-45 sm:px-5 sm:text-sm"
            >
              <span>Review Ballot</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Manifesto Modal */}
      {manifestoCandidate && (
        <div
          className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setManifestoCandidate(null)}
        >
          <div
            className="animate-modal-enter w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div className="flex items-center gap-3">
                {manifestoCandidate.photo_url ? (
                  <img
                    src={manifestoCandidate.photo_url}
                    alt={manifestoCandidate.full_name}
                    className="h-20 w-20 rounded-lg border border-[#E2E8F0] object-cover object-top"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#EDF7EE] font-display text-lg font-bold text-[#1B7A28]">
                    {getInitials(manifestoCandidate.full_name)}
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
                    {activePosition.title} Manifesto
                  </p>
                  <h3 className="mt-0.5 font-display text-xl font-bold text-[#0F172A]">
                    {manifestoCandidate.full_name}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {manifestoCandidate.nickname ? `"${manifestoCandidate.nickname}" · ` : ''}
                    {manifestoCandidate.level}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setManifestoCandidate(null)}
                className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-[#334155]">
              {manifestoCandidate.manifesto.replace(/\\n/g, '\n')}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => setManifestoCandidate(null)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8F9FA]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectCandidate(activePosition.id, manifestoCandidate.id);
                  setManifestoCandidate(null);
                }}
                className="rounded-lg bg-[#1B7A28] px-4 py-2 text-sm font-semibold text-white hover:bg-[#156120]"
              >
                Select Candidate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout & Burn Session Confirmation Modal */}
      {confirmLogout && (
        <div
          className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setConfirmLogout(false)}
        >
          <div
            className="animate-modal-enter w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  Forfeit Voting Session?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  Logging out permanently burns your single 5-minute voting session. You will not be able to log back in without an ELECO emergency override.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
              >
                Stay in Booth
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLogout(false);
                  onLogoutAndBurn();
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Log Out &amp; Burn Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
