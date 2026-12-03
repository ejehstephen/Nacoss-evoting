import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import type { ElectionSettings } from '../types/election';
import { getClientIpAddress, getDeviceFingerprint } from '../lib/fingerprint';
import { isSupabaseConfigured, registerMatricNumber } from '../lib/supabaseClient';
import { LegalModal, type LegalTab } from './LegalModal';

interface VoterAccreditationProps {
  settings: ElectionSettings | null;
  onBackHome: () => void;
  onGoToResults: () => void;
}

export function VoterAccreditation({
  settings,
  onBackHome,
  onGoToResults,
}: VoterAccreditationProps) {
  const [matric, setMatric] = useState('');
  const [surname, setSurname] = useState('');
  const [dob, setDob] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [issued, setIssued] = useState<{
    matric_number: string;
    full_name: string;
    level: string;
    code: string;
  } | null>(null);

  const isAccreditationOpen = settings?.current_phase === 'ACCREDITATION';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIssued(null);

    if (!isAccreditationOpen) {
      setError('Accreditation is not currently open.');
      return;
    }

    const cleanMatric = matric.trim().toUpperCase();
    const cleanSurname = surname.trim();
    const cleanDob = dob.trim();

    if (!/^[A-Z0-9]+\/[A-Z0-9]+\/\d{2}\/\d{3,5}$/i.test(cleanMatric)) {
      setError('Enter a valid matriculation number (e.g., CIS/CSC/22/033).');
      return;
    }
    if (cleanSurname.length < 2) {
      setError('Enter your surname as registered with the department.');
      return;
    }
    if (!/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/(19|20)\d{2}$/.test(cleanDob)) {
      setError('Enter your Date of Birth in DD/MM/YYYY format (e.g., 16/11/2007).');
      return;
    }

    setLoading(true);
    try {
      const [deviceFp, ipAddress] = await Promise.all([
        getDeviceFingerprint(),
        getClientIpAddress(),
      ]);
      const res = await registerMatricNumber(
        cleanMatric,
        cleanSurname,
        cleanDob,
        deviceFp,
        ipAddress
      );
      setIssued(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete accreditation.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!issued) return;
    await navigator.clipboard.writeText(issued.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={onBackHome}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Portal Home
      </button>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
        <div className="border-b border-[#E2E8F0] pb-5">
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#1B7A28]">
            Phase 2 · Student Accreditation
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            Claim Your Accreditation Code
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Verify your matriculation number, surname, and date of birth to generate your one-time 6-digit code.
          </p>
        </div>

        {!isAccreditationOpen && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Accreditation is currently {settings?.current_phase ?? 'CLOSED'}.
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Registration is only permitted when ELECO sets the election phase to ACCREDITATION.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {!issued ? (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="accred-matric"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
              >
                Matriculation Number
              </label>
              <div className="relative">
                <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="accred-matric"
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="accred-surname"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  Surname
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="accred-surname"
                    type="text"
                    autoComplete="off"
                    placeholder="e.g., Ejeh"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="accred-dob"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]"
                >
                  Date of Birth (as registered on your FUW Portal)
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="accred-dob"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM/YYYY"
                    value={dob}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                      let formatted = digits;
                      if (digits.length > 4) {
                        formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
                      } else if (digits.length > 2) {
                        formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
                      }
                      setDob(formatted);
                    }}
                    className="font-mono-tabular w-full rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] py-2.5 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1B7A28] focus:bg-white focus:outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isAccreditationOpen}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#156120] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loading ? 'Verifying & Registering...' : 'Generate One-Time 6-Digit Code'}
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
        ) : (
          <div className="mt-6 space-y-4">
            {/* High-Contrast One-Time 6-Digit Code Card */}
            <div className="rounded-xl border-2 border-[#1B7A28] bg-[#EDF7EE] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#1B7A28]">
                  Accreditation Complete
                </span>
                <span className="font-mono-tabular rounded border border-[#1B7A28]/30 bg-white px-2 py-0.5 text-xs font-semibold text-[#0F172A]">
                  {issued.matric_number}
                </span>
              </div>

              <p className="mt-2 font-display text-base font-bold text-[#0F172A]">
                {issued.full_name} · {issued.level}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                    One-Time 6-Digit Voting Code
                  </p>
                  <code className="font-mono-tabular mt-1 block text-3xl font-extrabold tracking-[0.3em] text-[#0F172A]">
                    {issued.code}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Prominent Warning */}
            <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <p className="text-xs font-semibold leading-relaxed sm:text-sm">
                Screenshot or write down this code immediately. Once you leave this screen, it cannot be viewed again.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onBackHome}
                className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8F9FA]"
              >
                Done — Return Home
              </button>
              <button
                type="button"
                onClick={onGoToResults}
                className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] px-4 py-2.5 text-xs font-semibold text-[#475569] hover:bg-[#E2E8F0]/50"
              >
                View Election Status
              </button>
            </div>
          </div>
        )}

        {!isSupabaseConfigured && !issued && (
          <div className="mt-6 border-t border-[#E2E8F0] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#1B7A28]">
              Demo Unregistered Students
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                { m: 'FUW/CSC/21/0001', s: 'Ejeh', d: '13/11/2004' },
                { m: 'FUW/CSC/22/0007', s: 'Okoro', d: '15/05/2005' },
                { m: 'FUW/CSC/23/0008', s: 'Lawal', d: '20/08/2006' },
              ].map((d) => (
                <button
                  key={d.m}
                  type="button"
                  onClick={() => {
                    setMatric(d.m);
                    setSurname(d.s);
                    setDob(d.d);
                    setError(null);
                  }}
                  className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8F9FA] px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#1B7A28] hover:text-[#1B7A28]"
                >
                  {d.m} ({d.s} · {d.d})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {legalTab && <LegalModal initialTab={legalTab} onClose={() => setLegalTab(null)} />}
    </div>
  );
}
