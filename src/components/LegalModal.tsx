import { useEffect, useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  initialTab: LegalTab;
  onClose: () => void;
}

export function LegalModal({ initialTab, onClose }: LegalModalProps) {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-enter flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header & Tabs */}
        <div className="border-b border-[#E2E8F0] px-5 pt-4 sm:px-6">
          <div className="flex items-center justify-between gap-4 pb-3">
            <div>
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#1B7A28]">
                NACOSS FUWukari E-Voting Portal
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-[#0F172A]">
                {tab === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions of Use'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="-mb-px flex gap-4">
            <button
              type="button"
              onClick={() => setTab('terms')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                tab === 'terms'
                  ? 'border-[#1B7A28] text-[#1B7A28]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                tab === 'privacy'
                  ? 'border-[#1B7A28] text-[#1B7A28]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy Policy
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs leading-relaxed text-[#334155] sm:px-6 sm:text-sm">
          {tab === 'privacy' ? (
            <>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8F9FA] p-3.5 text-xs text-[#475569]">
                <p>
                  <strong className="text-[#0F172A]">Effective Date:</strong> December 2026
                </p>
                <p className="mt-1">
                  <strong className="text-[#0F172A]">Data Controller:</strong> Nigeria Association of
                  Computing Students (NACOSS) Electoral Committee (ELECO), Department of Computer
                  Science, Federal University Wukari.
                </p>
              </div>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  1. Information We Collect
                </h3>
                <p className="mt-1">
                  To verify voter eligibility and prevent electoral malpractice, this portal
                  processes the following information from the official departmental student register
                  and your browser session:
                </p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong className="text-[#0F172A]">Identity &amp; Academic Records:</strong>{' '}
                    Matriculation number, full name, academic level, and date of birth.
                  </li>
                  <li>
                    <strong className="text-[#0F172A]">Technical &amp; Security Telemetry:</strong>{' '}
                    Browser/device hardware fingerprint, IP address, accreditation timestamps, and
                    session status flags (<code className="font-mono-tabular">is_registered</code>,{' '}
                    <code className="font-mono-tabular">session_burned</code>,{' '}
                    <code className="font-mono-tabular">has_voted</code>).
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  2. Ballot Secrecy (How Your Vote is Stored)
                </h3>
                <p className="mt-1">
                  Your vote is strictly anonymous. When you submit your ballot, the system records
                  only your candidate selections and updates your voter profile status to{' '}
                  <code className="font-mono-tabular">has_voted = true</code>. There is no database
                  link or foreign key connecting your matriculation number or name to the candidates
                  you selected. Neither ELECO officials nor system administrators can see how any
                  individual student voted.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  3. Purpose of Data Processing
                </h3>
                <p className="mt-1">Your data is used exclusively to:</p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>
                    Confirm your eligibility as a registered Computer Science student at Federal
                    University Wukari.
                  </li>
                  <li>
                    Enforce the One-Student, One-Vote rule and block automated or multi-account
                    registration attempts.
                  </li>
                  <li>
                    Generate an anonymized cryptographic receipt code so you can confirm your ballot
                    was counted.
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  4. Data Retention &amp; Deletion
                </h3>
                <p className="mt-1">
                  All technical security logs (IP addresses, device fingerprints, and accreditation
                  codes) and personal voter register records hosted on this portal will be
                  permanently purged within 14 days after the official election results are ratified
                  and any electoral petitions are resolved.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  5. Your Rights &amp; Contact
                </h3>
                <p className="mt-1">
                  If your departmental record contains an error (such as an incorrect date of birth)
                  or you have questions regarding your data, please visit the NACOSS Electoral
                  Committee (ELECO) Physical Desk at the Department of Computer Science with your
                  valid Student ID card.
                </p>
              </section>
            </>
          ) : (
            <>
              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  1. Acceptance of Election Rules
                </h3>
                <p className="mt-1">
                  By accessing and using the NACOSS E-Voting Portal (
                  <span className="font-mono-tabular">nacoss-evoting.vercel.app</span>), you agree
                  to abide by these Terms &amp; Conditions and the Electoral Guidelines of the
                  Nigeria Association of Computing Students (NACOSS), Federal University Wukari
                  Chapter.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  2. Voter Eligibility
                </h3>
                <p className="mt-1">
                  Only duly registered undergraduate students of the Department of Computer Science
                  (100 Level – 400 Level) whose matriculation numbers appear on the official
                  departmental register are permitted to accredit and vote.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  3. Two-Phase Accreditation &amp; Single-Session Rules
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>
                    <strong className="text-[#0F172A]">Accreditation Window:</strong> You must verify
                    your matriculation number and date of birth during the designated accreditation
                    window to generate your one-time 6-digit voting code. You are solely responsible
                    for saving or screenshotting your 6-digit code; the system will not display it a
                    second time.
                  </li>
                  <li>
                    <strong className="text-[#0F172A]">Device Limit:</strong> To prevent mass
                    registration, a maximum of two (2) student accreditations is permitted per
                    physical device.
                  </li>
                  <li>
                    <strong className="text-[#0F172A]">Burn-After-Login Voting Session:</strong>{' '}
                    During the live voting window, logging in with your 6-digit code initiates a
                    single, non-renewable 5-minute voting session. Logging out, closing the browser
                    until the timer expires, or attempting to open a second session on another
                    device will permanently lock your session.
                  </li>
                  <li>
                    <strong className="text-[#0F172A]">Finality of Ballot:</strong> Once you click
                    &quot;Submit Official Ballot,&quot; your vote is final and cannot be altered,
                    cancelled, or re-cast.
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  4. Prohibited Conduct &amp; Electoral Malpractice
                </h3>
                <p className="mt-1">You strictly agree not to:</p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5">
                  <li>
                    Use another student&apos;s matriculation number or date of birth to claim a
                    voting code or cast a ballot on their behalf.
                  </li>
                  <li>
                    Attempt to bypass rate limits, spoof device fingerprints, run automated
                    scripts/bots, or probe the portal&apos;s backend APIs.
                  </li>
                  <li>
                    Sell, trade, or share your 6-digit voting code with any candidate or third
                    party.
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  5. Enforcement &amp; Disciplinary Action
                </h3>
                <p className="mt-1">
                  All failed verification attempts, device-limit violations, and suspicious network
                  activities are logged in the ELECO Security Audit Log. Any student found
                  attempting to rig, disrupt, or manipulate the portal will have their ballot
                  disqualified and will be referred to the NACOSS Electoral Committee and
                  Departmental Disciplinary Board.
                </p>
              </section>

              <section>
                <h3 className="font-display text-sm font-bold text-[#0F172A]">
                  6. Technical Issues &amp; ELECO Override
                </h3>
                <p className="mt-1">
                  If you experience a genuine network drop or technical failure before casting your
                  ballot, you must report in person to the ELECO Accreditation Desk with your valid
                  Student ID card before polls close. ELECO reserves the sole discretion to verify
                  your unvoted status and authorize a one-time session reset.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[#E2E8F0] bg-[#F8F9FA] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
