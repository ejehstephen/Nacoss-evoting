import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppView,
  BallotReceipt,
  Candidate,
  ElectionSettings,
  Position,
  VoterProfile,
  VotingSession,
} from './types/election';
import {
  castBallot,
  fetchElectionSettings,
  fetchPositionsAndCandidates,
  logoutAndBurnSession,
  subscribeToElectionUpdates,
} from './lib/supabaseClient';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { VoterAccreditation } from './components/VoterAccreditation';
import { VoterLogin } from './components/VoterLogin';
import { BallotBooth } from './components/BallotBooth';
import { BallotReviewAndReceipt } from './components/BallotReviewAndReceipt';
import { LiveResults } from './components/LiveResults';
import { AdminDashboard } from './components/AdminDashboard';

const SESSION_STORAGE_KEY = 'nacoss_voting_session_v1';

interface StoredSession {
  voter: VoterProfile;
  active_session_token: string;
  expires_at: string;
  selections: Record<string, string>;
}

function loadStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed.active_session_token || !parsed.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() <= Date.now()) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function App() {
  const initialSession = loadStoredSession();

  const [view, setView] = useState<AppView>(initialSession ? 'booth' : 'landing');
  const [settings, setSettings] = useState<ElectionSettings | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [bootError, setBootError] = useState<string | null>(null);

  // Active 5-Minute Voting Session
  const [voter, setVoter] = useState<VoterProfile | null>(initialSession?.voter ?? null);
  const [sessionToken, setSessionToken] = useState<string | null>(
    initialSession?.active_session_token ?? null
  );
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(
    initialSession?.expires_at ?? null
  );
  const [selections, setSelections] = useState<Record<string, string>>(
    initialSession?.selections ?? {}
  );
  const [boothPositionIndex, setBoothPositionIndex] = useState(0);
  const [receipt, setReceipt] = useState<BallotReceipt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const autoSubmittedRef = useRef(false);

  // Persist active session & ballot progress in sessionStorage
  useEffect(() => {
    if (voter && sessionToken && sessionExpiresAt) {
      const payload: StoredSession = {
        voter,
        active_session_token: sessionToken,
        expires_at: sessionExpiresAt,
        selections,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [voter, sessionToken, sessionExpiresAt, selections]);

  useEffect(() => {
    let active = true;
    async function init() {
      const settingsPromise = fetchElectionSettings()
        .then((electionSettings) => {
          if (active) setSettings(electionSettings);
        })
        .catch((err) => {
          if (active) {
            setBootError(err instanceof Error ? err.message : 'Failed to load election settings.');
          }
        });

      const catalogPromise = fetchPositionsAndCandidates()
        .then((catalog) => {
          if (!active) return;
          setPositions(catalog.positions);
          setCandidates(catalog.candidates);
        })
        .catch((err) => {
          if (active) {
            setBootError((prev) =>
              prev ?? (err instanceof Error ? err.message : 'Failed to load candidates.')
            );
          }
        });

      await Promise.all([settingsPromise, catalogPromise]);
    }
    init();

    const unsubscribe = subscribeToElectionUpdates(
      async () => {
        try {
          const updated = await fetchElectionSettings();
          if (active) setSettings(updated);
        } catch {
          // Ignore transient background refresh errors
        }
      },
      { includeVotes: false, debounceMs: 1000 }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const clearSessionState = () => {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setVoter(null);
    setSessionToken(null);
    setSessionExpiresAt(null);
    setSelections({});
    setSubmitError(null);
    autoSubmittedRef.current = false;
  };

  const handleSessionStarted = (session: VotingSession) => {
    autoSubmittedRef.current = false;
    setVoter(session.voter);
    setSessionToken(session.active_session_token);
    setSessionExpiresAt(session.expires_at);
    setSelections({});
    setBoothPositionIndex(0);
    setReceipt(null);
    setSubmitError(null);
    setView('booth');
  };

  const handleSelectCandidate = (positionId: string, candidateId: string) => {
    setSelections((prev) => ({ ...prev, [positionId]: candidateId }));
  };

  const handleLogoutAndBurn = async () => {
    if (voter && sessionToken) {
      try {
        await logoutAndBurnSession(voter.matric_number, sessionToken);
      } catch {
        // Proceed with clearing client state even if network fails
      }
    }
    clearSessionState();
    setReceipt(null);
    setView('landing');
  };

  const handleSubmitBallot = useCallback(async () => {
    if (!voter || !sessionToken) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = positions
        .filter((p) => selections[p.id])
        .map((p) => ({ position_id: p.id, candidate_id: selections[p.id] }));

      if (payload.length === 0) return;

      const res = await castBallot(voter.matric_number, sessionToken, payload);
      setReceipt(res);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      setSessionToken(null);
      setSessionExpiresAt(null);
      setView('receipt');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit ballot.');
    } finally {
      setSubmitting(false);
    }
  }, [voter, sessionToken, positions, selections]);

  // Auto-submit ballot when the 5-minute session elapses if at least 1 candidate is selected
  useEffect(() => {
    if (
      (view !== 'booth' && view !== 'review') ||
      !voter ||
      !sessionToken ||
      !sessionExpiresAt ||
      submitting
    ) {
      return;
    }

    const hasSelections = positions.some((p) => Boolean(selections[p.id]));
    if (!hasSelections || autoSubmittedRef.current) return;

    const remainingMs = new Date(sessionExpiresAt).getTime() - Date.now();
    if (remainingMs <= 0) {
      autoSubmittedRef.current = true;
      void handleSubmitBallot();
      return;
    }

    const timer = window.setTimeout(() => {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitBallot();
      }
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [view, voter, sessionToken, sessionExpiresAt, submitting, positions, selections, handleSubmitBallot]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A]">
      <Header
        currentView={view}
        onNavigate={(next) => {
          if (next === 'booth' && !voter) {
            setView('login');
          } else {
            setView(next);
          }
        }}
        settings={settings}
        voter={voter}
        sessionExpiresAt={sessionExpiresAt}
      />

      {bootError && (
        <div className="mx-auto mt-6 max-w-4xl px-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {bootError}
          </div>
        </div>
      )}

      <main key={view} className="animate-view-enter">
        {view === 'landing' && (
          <LandingPage
            settings={settings}
            positionsCount={positions.length}
            candidatesCount={candidates.length}
            onGoToAccreditation={() => setView('accreditation')}
            onGoToLogin={() => setView('login')}
            onGoToResults={() => setView('results')}
            onGoToAdmin={() => setView('admin')}
          />
        )}

        {view === 'accreditation' && (
          <VoterAccreditation
            settings={settings}
            onBackHome={() => setView('landing')}
            onGoToResults={() => setView('results')}
          />
        )}

        {view === 'login' && (
          <VoterLogin
            settings={settings}
            onSessionStarted={handleSessionStarted}
            onBackHome={() => setView('landing')}
            onViewResults={() => setView('results')}
          />
        )}

        {view === 'booth' && voter && sessionExpiresAt && (
          <BallotBooth
            key={boothPositionIndex}
            voter={voter}
            sessionExpiresAt={sessionExpiresAt}
            positions={positions}
            candidates={candidates}
            selections={selections}
            initialPositionIndex={boothPositionIndex}
            onSelectCandidate={handleSelectCandidate}
            onProceedToReview={() => setView('review')}
            onLogoutAndBurn={handleLogoutAndBurn}
          />
        )}

        {(view === 'review' || view === 'receipt') && voter && (
          <BallotReviewAndReceipt
            mode={view}
            voter={voter}
            positions={positions}
            candidates={candidates}
            selections={selections}
            receipt={receipt}
            submitting={submitting}
            error={submitError}
            onChangeOffice={(idx) => {
              setBoothPositionIndex(idx);
              setView('booth');
            }}
            onSubmitBallot={handleSubmitBallot}
            onViewResults={() => {
              clearSessionState();
              setReceipt(null);
              setView('results');
            }}
            onFinish={() => {
              clearSessionState();
              setReceipt(null);
              setView('landing');
            }}
          />
        )}

        {view === 'results' && (
          <LiveResults
            settings={settings}
            positions={positions}
            candidates={candidates}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            settings={settings}
            onSettingsChanged={(next) => setSettings(next)}
            onCatalogUpdated={async () => {
              try {
                const catalog = await fetchPositionsAndCandidates();
                setPositions(catalog.positions);
                setCandidates(catalog.candidates);
              } catch {
                // Ignore transient refresh error
              }
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
