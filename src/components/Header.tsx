import { useEffect, useState } from 'react';
import { BarChart3, Clock, Lock, Menu, ShieldCheck, Sparkles, Vote, X } from 'lucide-react';
import type { AppView, ElectionPhase, ElectionSettings, VoterProfile } from '../types/election';
import { isSupabaseConfigured } from '../lib/supabaseClient';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  settings: ElectionSettings | null;
  voter: VoterProfile | null;
  sessionExpiresAt: string | null;
}

function formatMiniTimer(expiresAt: string): string {
  const diff = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const mins = Math.floor(diff / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Header({
  currentView,
  onNavigate,
  settings,
  voter,
  sessionExpiresAt,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [miniTimer, setMiniTimer] = useState(() =>
    sessionExpiresAt ? formatMiniTimer(sessionExpiresAt) : null
  );

  useEffect(() => {
    if (!sessionExpiresAt) {
      setMiniTimer(null);
      return;
    }
    setMiniTimer(formatMiniTimer(sessionExpiresAt));
    const id = setInterval(() => {
      setMiniTimer(formatMiniTimer(sessionExpiresAt));
    }, 1000);
    return () => clearInterval(id);
  }, [sessionExpiresAt]);

  const phase: ElectionPhase = settings?.current_phase ?? 'CLOSED';
  const isPhaseActive = phase === 'ACCREDITATION' || phase === 'VOTING';

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    if (currentView !== 'landing') {
      onNavigate('landing');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNav(voter ? 'booth' : 'landing')}
          className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
        >
          <img
            src="/nacoss-logo.png"
            alt="NACOSS Logo"
            className="h-9 w-9 shrink-0 rounded-lg border border-[#E2E8F0] bg-white object-cover sm:h-10 sm:w-10"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-sm font-bold tracking-tight text-[#0F172A] sm:text-base">
                NACOSS FUWUKARI
              </span>
              <span className="hidden rounded border border-[#E2E8F0] bg-[#F8F9FA] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#475569] sm:inline-block">
                2026
              </span>
            </div>
            <p className="truncate text-[11px] text-[#64748B]">
              E-VOTING PORTAL
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <button
            type="button"
            onClick={() => scrollToSection('about-election')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              currentView === 'landing'
                ? 'font-semibold text-[#0F172A]'
                : 'text-[#475569] hover:bg-[#F8F9FA] hover:text-[#0F172A]'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => handleNav('accreditation')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              currentView === 'accreditation'
                ? 'bg-[#EDF7EE] font-semibold text-[#1B7A28]'
                : 'text-[#475569] hover:bg-[#F8F9FA] hover:text-[#0F172A]'
            }`}
          >
            Accreditation
          </button>
          <button
            type="button"
            onClick={() => handleNav('results')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              currentView === 'results'
                ? 'bg-[#EDF7EE] font-semibold text-[#1B7A28]'
                : 'text-[#475569] hover:bg-[#F8F9FA] hover:text-[#0F172A]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Results
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              currentView === 'admin'
                ? 'bg-[#EDF7EE] font-semibold text-[#1B7A28]'
                : 'text-[#475569] hover:bg-[#F8F9FA] hover:text-[#0F172A]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            ELECO
          </button>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold lg:inline-flex ${
              isPhaseActive
                ? 'border-[#1B7A28]/25 bg-[#EDF7EE] text-[#1B7A28]'
                : 'border-amber-300 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isPhaseActive ? 'animate-status-dot bg-[#1B7A28]' : 'bg-amber-500'
              }`}
            />
            {phase}
          </span>

          {!isSupabaseConfigured && (
            <span
              title="Running with local mock data until Supabase .env keys are configured"
              className="hidden items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8F9FA] px-2 py-1 text-[11px] font-medium text-[#64748B] xl:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#1B7A28]" />
              Demo
            </span>
          )}

          {voter && miniTimer ? (
            <button
              type="button"
              onClick={() => handleNav('booth')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B7A28]/30 bg-[#EDF7EE] px-3 py-1.5 font-mono-tabular text-xs font-bold text-[#1B7A28]"
            >
              <Clock className="h-3.5 w-3.5" />
              {miniTimer}
            </button>
          ) : phase === 'ACCREDITATION' ? (
            <button
              type="button"
              onClick={() => handleNav('accreditation')}
              className="hidden rounded-lg bg-[#1B7A28] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#156120] sm:inline-flex sm:items-center sm:gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Claim Code
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav(phase === 'ENDED' ? 'results' : 'login')}
              className="hidden rounded-lg bg-[#1B7A28] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#156120] sm:inline-flex sm:items-center sm:gap-1.5"
            >
              <Vote className="h-3.5 w-3.5" />
              {phase === 'ENDED' ? 'Final Results' : 'Voter Login'}
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] hover:bg-[#F8F9FA] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8F9FA]"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => handleNav('accreditation')}
              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8F9FA]"
            >
              Accreditation (Claim Code)
            </button>
            <button
              type="button"
              onClick={() => handleNav('results')}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8F9FA]"
            >
              <BarChart3 className="h-4 w-4 text-[#1B7A28]" />
              Live Results
            </button>
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#0F172A] hover:bg-[#F8F9FA]"
            >
              <Lock className="h-4 w-4 text-[#64748B]" />
              ELECO Console
            </button>

            {!voter && (
              <button
                type="button"
                onClick={() =>
                  handleNav(
                    phase === 'ACCREDITATION'
                      ? 'accreditation'
                      : phase === 'ENDED'
                      ? 'results'
                      : 'login'
                  )
                }
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#156120]"
              >
                <Vote className="h-4 w-4" />
                {phase === 'ACCREDITATION'
                  ? 'Claim Accreditation Code'
                  : phase === 'ENDED'
                  ? 'View Final Results'
                  : 'Voter Login'}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
