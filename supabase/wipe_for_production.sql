-- ============================================================================
-- NACOSS E-Voting Portal — Clean Production Reset
-- Wipes all test/dummy data from every table and leaves the database ready
-- for real election data (positions, candidates, and real student register).
-- ============================================================================

-- 1. Wipe all tables cleanly
TRUNCATE TABLE
  public.votes,
  public.ballot_receipts,
  public.candidates,
  public.positions,
  public.voters,
  public.election_settings,
  public.audit_logs
RESTART IDENTITY CASCADE;

-- 2. Re-insert the single required election_settings row (needed by the app)
INSERT INTO public.election_settings (title, current_phase, closes_at)
VALUES (
  'NACOSS FUW 2026 Executive Council Elections',
  'ACCREDITATION',
  now() + interval '8 hours'
);

-- 3. Record fresh initialization in audit_logs
INSERT INTO public.audit_logs (event_type, details)
VALUES (
  'PRODUCTION_RESET',
  'Wiped all test/dummy data. Database is clean and ready for real election setup.'
);

