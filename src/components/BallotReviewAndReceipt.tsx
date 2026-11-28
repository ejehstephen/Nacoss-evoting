import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  BarChart3,
} from 'lucide-react';
import type {
  BallotReceipt,
  Candidate,
  Position,
  VoterProfile,
} from '../types/election';

interface BallotReviewAndReceiptProps {
  mode: 'review' | 'receipt';
  voter: VoterProfile;
  positions: Position[];
  candidates: Candidate[];
  selections: Record<string, string>;
  receipt: BallotReceipt | null;
  submitting: boolean;
  error: string | null;
  onChangeOffice: (positionIndex: number) => void;
  onSubmitBallot: () => void;
  onViewResults: () => void;
  onFinish: () => void;
}

export function BallotReviewAndReceipt({
  mode,
  voter,
  positions,
  candidates,
  selections,
  receipt,
  submitting,
  error,
  onChangeOffice,
  onSubmitBallot,
  onViewResults,
  onFinish,
}: BallotReviewAndReceiptProps) {
  const [copied, setCopied] = useState(false);

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

  const handleCopy = async () => {
    if (!receipt?.receipt_hash) return;
    await navigator.clipboard.writeText(receipt.receipt_hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (mode === 'receipt' && receipt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#1B7A28]/25 bg-[#EDF7EE] text-[#1B7A28]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
              Ballot Officially Recorded
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
              Digital Ballot Slip
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Save this verification hash to confirm your vote on the public ledger.
            </p>
          </div>

          {/* Receipt Hash Box */}
          <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] p-5 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Unique Verification Hash
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <code className="font-mono-tabular break-all text-base font-bold tracking-wide text-[#0F172A] sm:text-2xl">
                {receipt.receipt_hash}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#1B7A28]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 font-mono-tabular text-xs text-[#64748B]">
              Timestamp: {new Date(receipt.created_at).toLocaleString()}
            </p>
          </div>

          {/* Anonymity Notice */}
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-white p-3.5 text-xs text-[#475569]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1B7A28]" />
            <span>
              In compliance with NACOSS electoral secrecy rules, your candidate choices are not printed on this slip and cannot be traced back to{' '}
              <strong className="font-mono-tabular text-[#0F172A]">{voter.matric_number}</strong>.
            </span>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onViewResults}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#156120]"
            >
              <BarChart3 className="h-4 w-4" />
              View Live Results
            </button>
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
            >
              Return to Portal Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Review Mode
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <button
          type="button"
          onClick={() => onChangeOffice(0)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Ballot Booth
        </button>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0F172A]">
          Review Your Ballot
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Verify your selections for each office before final submission.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
        {positions.map((pos, idx) => {
          const selectedId = selections[pos.id];
          const cand = candidates.find((c) => c.id === selectedId);
          return (
            <div
              key={pos.id}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                {cand?.photo_url ? (
                  <img
                    src={cand.photo_url}
                    alt={cand.full_name}
                    className="h-11 w-11 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#EDF7EE] font-display text-xs font-bold text-[#1B7A28]">
                    {cand ? getInitials(cand.full_name) : '—'}
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    {pos.title}
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-[#0F172A]">
                    {cand ? cand.full_name : 'No candidate selected'}
                  </p>
                  {cand?.nickname && (
                    <p className="text-xs text-[#475569]">&quot;{cand.nickname}&quot; · {cand.level}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChangeOffice(idx)}
                className="shrink-0 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#1B7A28] hover:text-[#1B7A28]"
              >
                Change
              </button>
            </div>
          );
        })}
      </div>

      {/* Final Confirmation Warning */}
      <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Final Confirmation Required</p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
            Once you cast your ballot, your matriculation number ({voter.matric_number}) will be marked as voted and your selections cannot be modified or retracted.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => onChangeOffice(0)}
          disabled={submitting}
          className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
        >
          Return & Edit
        </button>
        <button
          type="button"
          onClick={onSubmitBallot}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#156120] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Recording Ballot...' : 'Cast Official Ballot'}
        </button>
      </div>
    </div>
  );
}

