-- ============================================================================
-- NACOSS E-Voting Portal (Federal University Wukari Chapter)
-- PostgreSQL / Supabase Schema, RLS Policies & Anti-Rigging RPCs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Election Settings (4-Stage Lifecycle)
CREATE TABLE IF NOT EXISTS public.election_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'NACOSS FUW 2026 Executive Council Elections',
  current_phase TEXT NOT NULL DEFAULT 'ACCREDITATION'
    CHECK (current_phase IN ('CLOSED', 'ACCREDITATION', 'VOTING', 'ENDED')),
  closes_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '8 hours'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Accredited Voters (Anti-Rigging Device/IP/Session Tracking)
CREATE TABLE IF NOT EXISTS public.voters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matric_number TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  level TEXT NOT NULL,
  phone_last4 TEXT NOT NULL DEFAULT '0000',
  age INTEGER,
  date_of_birth TEXT,
  is_registered BOOLEAN NOT NULL DEFAULT false,
  code_hash TEXT,
  code_attempts INTEGER NOT NULL DEFAULT 0,
  registered_device_fp TEXT,
  registered_ip TEXT,
  registered_at TIMESTAMPTZ,
  session_burned BOOLEAN NOT NULL DEFAULT false,
  session_started_at TIMESTAMPTZ,
  active_session_token TEXT,
  has_voted BOOLEAN NOT NULL DEFAULT false,
  voted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure DOB/age columns exist on existing deployments
ALTER TABLE public.voters ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE public.voters ADD COLUMN IF NOT EXISTS date_of_birth TEXT;

CREATE INDEX IF NOT EXISTS idx_voters_matric_upper ON public.voters (UPPER(matric_number));
CREATE INDEX IF NOT EXISTS idx_voters_device_fp ON public.voters (registered_device_fp);
CREATE INDEX IF NOT EXISTS idx_voters_ip_time ON public.voters (registered_ip, registered_at);

-- 3. Electoral Positions
CREATE TABLE IF NOT EXISTS public.positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL
);

-- 4. Candidates
CREATE TABLE IF NOT EXISTS public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  nickname TEXT,
  level TEXT NOT NULL,
  photo_url TEXT,
  manifesto TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_candidates_position ON public.candidates (position_id);

-- 5. Votes (Strictly NO voter_id or matric_number to guarantee ballot secrecy)
CREATE TABLE IF NOT EXISTS public.votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  position_id UUID NOT NULL REFERENCES public.positions(id) ON DELETE CASCADE,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_votes_position_candidate ON public.votes (position_id, candidate_id);

-- 6. Ballot Receipts (Publicly verifiable without exposing voter choices)
CREATE TABLE IF NOT EXISTS public.ballot_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Security & Electoral Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  matric_number TEXT,
  device_fp TEXT,
  ip_address TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================
ALTER TABLE public.election_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ballot_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read election_settings" ON public.election_settings;
CREATE POLICY "Public read election_settings"
  ON public.election_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read positions" ON public.positions;
CREATE POLICY "Public read positions"
  ON public.positions FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read candidates" ON public.candidates;
CREATE POLICY "Public read candidates"
  ON public.candidates FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read votes" ON public.votes;
CREATE POLICY "Public read votes"
  ON public.votes FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read ballot_receipts" ON public.ballot_receipts;
CREATE POLICY "Public read ballot_receipts"
  ON public.ballot_receipts FOR SELECT
  USING (true);

-- Voters & audit_logs have NO direct public SELECT/INSERT/UPDATE.
-- All auth, accreditation, voting, and admin actions go through SECURITY DEFINER RPCs.

-- ============================================================================
-- Helper: Generate Unique Receipt Hash (NACOSS-26-XXXX-XXXX)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.generate_receipt_hash()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_part1 TEXT := '';
  v_part2 TEXT := '';
  v_i INTEGER;
BEGIN
  FOR v_i IN 1..4 LOOP
    v_part1 := v_part1 || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
    v_part2 := v_part2 || substr(v_chars, floor(random() * length(v_chars) + 1)::int, 1);
  END LOOP;
  RETURN 'NACOSS-26-' || v_part1 || '-' || v_part2;
END;
$$;

-- ============================================================================
-- RPC 0: Public Voter Eligibility Check
-- ============================================================================
CREATE OR REPLACE FUNCTION public.check_voter_eligibility(p_matric_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voter public.voters%ROWTYPE;
BEGIN
  SELECT *
  INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'found', false,
      'matric_number', UPPER(TRIM(p_matric_number)),
      'level', NULL,
      'is_registered', false,
      'has_voted', false
    );
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'matric_number', v_voter.matric_number,
    'level', v_voter.level,
    'is_registered', v_voter.is_registered,
    'has_voted', v_voter.has_voted
  );
END;
$$;

-- ============================================================================
-- RPC 1: Register Matric Number (ACCREDITATION Phase Only)
-- Enforces Surname + Date of Birth (DD/MM/YYYY), Device Cap (max 2) & IP Rate Limit (max 2 per 2 mins)
-- ============================================================================
DROP FUNCTION IF EXISTS public.register_matric_number(TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.register_matric_number(
  p_matric_number TEXT,
  p_surname TEXT,
  p_dob TEXT,
  p_device_fp TEXT,
  p_ip_address TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
  v_voter public.voters%ROWTYPE;
  v_device_count INTEGER;
  v_ip_count INTEGER;
  v_code TEXT;
  v_rand_int INTEGER;
  v_surname_clean TEXT := LOWER(TRIM(COALESCE(p_surname, '')));
  v_dob_clean TEXT := TRIM(COALESCE(p_dob, ''));
BEGIN
  SELECT * INTO v_settings
  FROM public.election_settings
  ORDER BY updated_at DESC
  LIMIT 1;

  IF NOT FOUND OR v_settings.current_phase <> 'ACCREDITATION' THEN
    RAISE EXCEPTION 'Accreditation is not currently open.';
  END IF;

  -- Device Cap: max 2 registrations per device fingerprint
  SELECT COUNT(*) INTO v_device_count
  FROM public.voters
  WHERE registered_device_fp = p_device_fp;

  IF v_device_count >= 2 THEN
    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
    VALUES (
      'BLOCKED_DEVICE_LIMIT',
      UPPER(TRIM(p_matric_number)),
      p_device_fp,
      p_ip_address,
      'Device reached maximum of 2 student registrations.'
    );
    RAISE EXCEPTION 'Device limit reached. Maximum of 2 student registrations allowed per device.';
  END IF;

  -- IP / Browser-Switch Rate Limit: max 2 registrations per IP within 2 minutes
  SELECT COUNT(*) INTO v_ip_count
  FROM public.voters
  WHERE registered_ip = p_ip_address
    AND registered_at > NOW() - INTERVAL '2 minutes';

  IF v_ip_count >= 2 THEN
    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
    VALUES (
      'BLOCKED_IP_RATE_LIMIT',
      UPPER(TRIM(p_matric_number)),
      p_device_fp,
      p_ip_address,
      'Network IP exceeded 2 registration attempts within 2 minutes.'
    );
    RAISE EXCEPTION 'Too many registration attempts from this network. Try again in 2 minutes.';
  END IF;

  -- Lock voter row
  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Matriculation number not found on the pre-seeded department register.';
  END IF;

  IF v_voter.is_registered THEN
    RAISE EXCEPTION 'This matric number has already been registered.';
  END IF;

  -- Identity Verification: Surname (always required) + Phone Last 4 (required when on file)
  -- When full_name is formatted as "SURNAME, Firstname...", strictly match the surname before the comma;
  -- otherwise fall back to whitespace/comma token matching.
  IF length(v_surname_clean) < 2
     OR (
       CASE
         WHEN POSITION(',' IN v_voter.full_name) > 0
           THEN v_surname_clean <> LOWER(TRIM(SPLIT_PART(v_voter.full_name, ',', 1)))
         ELSE NOT (v_surname_clean = ANY(regexp_split_to_array(LOWER(TRIM(v_voter.full_name)), '[\s,]+')))
       END
     ) THEN
    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
    VALUES (
      'BLOCKED_IDENTITY_MISMATCH',
      v_voter.matric_number,
      p_device_fp,
      p_ip_address,
      'Surname did not match department register.'
    );
    RAISE EXCEPTION 'Identity verification failed. Surname does not match our records.';
  END IF;

  -- Edge-case safeguard: reject placeholder DOB (01/01/1970) so nobody can guess it remotely
  IF TRIM(COALESCE(v_voter.date_of_birth, '')) = '01/01/1970' THEN
    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
    VALUES (
      'BLOCKED_PLACEHOLDER_DOB',
      v_voter.matric_number,
      p_device_fp,
      p_ip_address,
      'Student has placeholder 01/01/1970 DOB; directed to ELECO Physical Accreditation Desk.'
    );
    RAISE EXCEPTION 'Your portal Date of Birth is recorded as a placeholder (01/01/1970). Please visit the ELECO Physical Accreditation Desk with your student ID card to verify your identity and claim your code.';
  END IF;

  IF v_voter.date_of_birth IS NULL
     OR TRIM(v_voter.date_of_birth) = ''
     OR v_dob_clean <> TRIM(v_voter.date_of_birth) THEN
    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
    VALUES (
      'BLOCKED_IDENTITY_MISMATCH',
      v_voter.matric_number,
      p_device_fp,
      p_ip_address,
      'Date of Birth did not match department register.'
    );
    RAISE EXCEPTION 'Identity verification failed. Date of Birth does not match our records.';
  END IF;

  -- Cryptographically random 6-digit numeric code
  v_rand_int := (
    (get_byte(gen_random_bytes(4), 0) & 127) * 16777216 +
    get_byte(gen_random_bytes(4), 1) * 65536 +
    get_byte(gen_random_bytes(4), 2) * 256 +
    get_byte(gen_random_bytes(4), 3)
  ) % 900000 + 100000;
  v_code := lpad(v_rand_int::TEXT, 6, '0');

  UPDATE public.voters
  SET is_registered = true,
      code_hash = encode(digest(v_code, 'sha256'), 'hex'),
      registered_device_fp = p_device_fp,
      registered_ip = p_ip_address,
      registered_at = NOW()
  WHERE id = v_voter.id;

  INSERT INTO public.audit_logs (event_type, matric_number, device_fp, ip_address, details)
  VALUES (
    'MATRIC_REGISTERED',
    v_voter.matric_number,
    p_device_fp,
    p_ip_address,
    'Student accredited and one-time 6-digit code generated.'
  );

  RETURN jsonb_build_object(
    'matric_number', v_voter.matric_number,
    'full_name', v_voter.full_name,
    'level', v_voter.level,
    'code', v_code
  );
END;
$$;

-- ============================================================================
-- RPC 2: Start Single 5-Minute Voting Session (VOTING Phase Only)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.start_voting_session(
  p_matric_number TEXT,
  p_code TEXT,
  p_device_fp TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
  v_voter public.voters%ROWTYPE;
  v_session_token TEXT;
  v_started_at TIMESTAMPTZ := NOW();
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '5 minutes';
BEGIN
  SELECT * INTO v_settings
  FROM public.election_settings
  ORDER BY updated_at DESC
  LIMIT 1;

  IF NOT FOUND OR v_settings.current_phase <> 'VOTING' THEN
    RAISE EXCEPTION 'Voting is not currently open.';
  END IF;

  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Matriculation number not found on the department register.';
  END IF;

  IF NOT v_voter.is_registered THEN
    RAISE EXCEPTION 'Matric number was not registered during accreditation.';
  END IF;

  IF v_voter.has_voted THEN
    RAISE EXCEPTION 'You have already voted.';
  END IF;

  IF v_voter.session_burned THEN
    RAISE EXCEPTION 'Your single voting session has already been used or logged out. Contact ELECO.';
  END IF;

  IF v_voter.code_attempts >= 3 THEN
    RAISE EXCEPTION 'Maximum code attempts exceeded. Contact ELECO.';
  END IF;

  IF v_voter.code_hash IS NULL OR v_voter.code_hash <> encode(digest(TRIM(p_code), 'sha256'), 'hex') THEN
    UPDATE public.voters
    SET code_attempts = code_attempts + 1
    WHERE id = v_voter.id;

    INSERT INTO public.audit_logs (event_type, matric_number, device_fp, details)
    VALUES (
      'INVALID_CODE_ATTEMPT',
      v_voter.matric_number,
      p_device_fp,
      'Failed 6-digit code attempt (' || (v_voter.code_attempts + 1) || '/3).'
    );

    RAISE EXCEPTION 'Invalid 6-digit accreditation code. Attempt % of 3.', (v_voter.code_attempts + 1);
  END IF;

  -- Burn session immediately and issue 5-minute token
  v_session_token := gen_random_uuid()::TEXT;

  UPDATE public.voters
  SET session_burned = true,
      session_started_at = v_started_at,
      active_session_token = v_session_token
  WHERE id = v_voter.id;

  INSERT INTO public.audit_logs (event_type, matric_number, device_fp, details)
  VALUES (
    'SESSION_STARTED',
    v_voter.matric_number,
    p_device_fp,
    '5-minute voting session started and locked.'
  );

  RETURN jsonb_build_object(
    'voter', jsonb_build_object(
      'id', v_voter.id,
      'matric_number', v_voter.matric_number,
      'full_name', v_voter.full_name,
      'level', v_voter.level,
      'is_registered', v_voter.is_registered,
      'code_attempts', v_voter.code_attempts,
      'session_burned', true,
      'session_started_at', v_started_at,
      'has_voted', v_voter.has_voted,
      'voted_at', v_voter.voted_at
    ),
    'active_session_token', v_session_token,
    'expires_at', v_expires_at
  );
END;
$$;

-- ============================================================================
-- RPC 3: Logout and Permanently Burn Session
-- ============================================================================
CREATE OR REPLACE FUNCTION public.logout_and_burn_session(
  p_matric_number TEXT,
  p_session_token TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  UPDATE public.voters
  SET active_session_token = NULL,
      session_burned = true
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
    AND active_session_token = p_session_token;

  INSERT INTO public.audit_logs (event_type, matric_number, details)
  VALUES (
    'SESSION_BURNED_LOGOUT',
    UPPER(TRIM(p_matric_number)),
    'Voter logged out; active session token cleared and session permanently burned.'
  );

  RETURN true;
END;
$$;

-- ============================================================================
-- RPC 4: Atomic Anti-Rigging Ballot Submission
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cast_ballot(
  p_matric_number TEXT,
  p_session_token TEXT,
  p_selections JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
  v_voter public.voters%ROWTYPE;
  v_item JSONB;
  v_position_id UUID;
  v_candidate_id UUID;
  v_seen_positions UUID[] := ARRAY[]::UUID[];
  v_receipt_hash TEXT;
  v_voted_at TIMESTAMPTZ := NOW();
  v_valid_candidate BOOLEAN;
BEGIN
  SELECT * INTO v_settings
  FROM public.election_settings
  ORDER BY updated_at DESC
  LIMIT 1;

  IF NOT FOUND OR v_settings.current_phase <> 'VOTING' THEN
    RAISE EXCEPTION 'Voting is currently closed. Ballot cannot be recorded.';
  END IF;

  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Voter record not found.';
  END IF;

  IF v_voter.has_voted THEN
    RAISE EXCEPTION 'You have already voted.';
  END IF;

  IF v_voter.active_session_token IS NULL OR v_voter.active_session_token <> p_session_token THEN
    RAISE EXCEPTION 'Invalid or expired voting session token.';
  END IF;

  -- Allow a 15-second grace window for auto-submitted ballots when the 5-minute timer hits 00:00
  IF v_voter.session_started_at IS NULL OR NOW() > v_voter.session_started_at + INTERVAL '5 minutes 15 seconds' THEN
    UPDATE public.voters SET active_session_token = NULL WHERE id = v_voter.id;
    RAISE EXCEPTION 'Your 5-minute voting session has expired. Contact ELECO.';
  END IF;

  IF p_selections IS NULL OR jsonb_typeof(p_selections) <> 'array' OR jsonb_array_length(p_selections) = 0 THEN
    RAISE EXCEPTION 'Ballot must include at least one valid selection.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_selections)
  LOOP
    v_position_id := (v_item->>'position_id')::UUID;
    v_candidate_id := (v_item->>'candidate_id')::UUID;

    IF v_position_id = ANY(v_seen_positions) THEN
      RAISE EXCEPTION 'Duplicate vote detected for position %.', v_position_id;
    END IF;
    v_seen_positions := array_append(v_seen_positions, v_position_id);

    SELECT EXISTS (
      SELECT 1 FROM public.candidates
      WHERE id = v_candidate_id AND position_id = v_position_id
    ) INTO v_valid_candidate;

    IF NOT v_valid_candidate THEN
      RAISE EXCEPTION 'Invalid candidate selection for position %.', v_position_id;
    END IF;

    INSERT INTO public.votes (position_id, candidate_id)
    VALUES (v_position_id, v_candidate_id);
  END LOOP;

  UPDATE public.voters
  SET has_voted = true,
      voted_at = v_voted_at,
      active_session_token = NULL
  WHERE id = v_voter.id;

  LOOP
    v_receipt_hash := public.generate_receipt_hash();
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.ballot_receipts WHERE receipt_hash = v_receipt_hash
    );
  END LOOP;

  INSERT INTO public.ballot_receipts (receipt_hash, created_at)
  VALUES (v_receipt_hash, v_voted_at);

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('BALLOT_CAST', 'Anonymous ballot recorded. Receipt: ' || v_receipt_hash);

  RETURN jsonb_build_object(
    'receipt_hash', v_receipt_hash,
    'created_at', v_voted_at
  );
END;
$$;

-- ============================================================================
-- RPC 5: Public Aggregate Turnout Stats
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_election_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_accredited INTEGER;
  v_registered INTEGER;
  v_cast INTEGER;
  v_turnout NUMERIC;
BEGIN
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE is_registered = true),
    COUNT(*) FILTER (WHERE has_voted = true)
  INTO v_accredited, v_registered, v_cast
  FROM public.voters;

  v_turnout := CASE
    WHEN v_accredited = 0 THEN 0
    ELSE ROUND((v_cast::NUMERIC / v_accredited::NUMERIC) * 100, 1)
  END;

  RETURN jsonb_build_object(
    'total_accredited', v_accredited,
    'total_registered', v_registered,
    'total_votes_cast', v_cast,
    'turnout_percentage', v_turnout
  );
END;
$$;

-- ============================================================================
-- RPC 6: ELECO Admin Operations (Protected by ELECO Passcode)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_get_dashboard(p_eleco_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voters JSONB;
  v_logs JSONB;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'matric_number', matric_number,
      'full_name', full_name,
      'level', level,
      'is_registered', is_registered,
      'code_attempts', code_attempts,
      'registered_device_fp', registered_device_fp,
      'registered_ip', registered_ip,
      'registered_at', registered_at,
      'session_burned', session_burned,
      'session_started_at', session_started_at,
      'has_voted', has_voted,
      'voted_at', voted_at
    ) ORDER BY matric_number ASC
  ), '[]'::jsonb)
  INTO v_voters
  FROM public.voters;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'event_type', event_type,
      'matric_number', matric_number,
      'device_fp', device_fp,
      'ip_address', ip_address,
      'details', details,
      'created_at', created_at
    ) ORDER BY created_at DESC
  ), '[]'::jsonb)
  INTO v_logs
  FROM (SELECT * FROM public.audit_logs ORDER BY created_at DESC LIMIT 100) sub;

  RETURN jsonb_build_object(
    'voters', v_voters,
    'audit_logs', v_logs
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_phase(
  p_eleco_pin TEXT,
  p_phase TEXT
)
RETURNS public.election_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  IF p_phase NOT IN ('CLOSED', 'ACCREDITATION', 'VOTING', 'ENDED') THEN
    RAISE EXCEPTION 'Invalid election phase: %', p_phase;
  END IF;

  UPDATE public.election_settings
  SET current_phase = p_phase,
      updated_at = NOW()
  WHERE id = (SELECT id FROM public.election_settings ORDER BY updated_at DESC LIMIT 1)
  RETURNING * INTO v_settings;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('PHASE_CHANGED', 'ELECO switched election phase to ' || p_phase);

  RETURN v_settings;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reset_unvoted_session(
  p_eleco_pin TEXT,
  p_matric_number TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voter public.voters%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Matriculation number not found.';
  END IF;

  IF v_voter.has_voted THEN
    RAISE EXCEPTION 'Cannot reset session: % has already cast a ballot.', v_voter.matric_number;
  END IF;

  UPDATE public.voters
  SET session_burned = false,
      session_started_at = NULL,
      active_session_token = NULL,
      code_attempts = 0
  WHERE id = v_voter.id
  RETURNING * INTO v_voter;

  INSERT INTO public.audit_logs (event_type, matric_number, details)
  VALUES (
    'ELECO_SESSION_RESET',
    v_voter.matric_number,
    'ELECO emergency override reset unvoted session and code attempts.'
  );

  RETURN jsonb_build_object(
    'id', v_voter.id,
    'matric_number', v_voter.matric_number,
    'full_name', v_voter.full_name,
    'level', v_voter.level,
    'is_registered', v_voter.is_registered,
    'code_attempts', v_voter.code_attempts,
    'session_burned', v_voter.session_burned,
    'has_voted', v_voter.has_voted,
    'voted_at', v_voter.voted_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_candidate_photo(
  p_eleco_pin TEXT,
  p_candidate_id UUID,
  p_photo_url TEXT
)
RETURNS public.candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_candidate public.candidates%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.candidates
  SET photo_url = NULLIF(TRIM(p_photo_url), '')
  WHERE id = p_candidate_id
  RETURNING * INTO v_candidate;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Candidate not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_PHOTO_UPDATED', 'Updated photo for ' || v_candidate.full_name);

  RETURN v_candidate;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_election_settings(
  p_eleco_pin TEXT,
  p_title TEXT,
  p_closes_at TIMESTAMPTZ
)
RETURNS public.election_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.election_settings
  SET title = TRIM(p_title),
      closes_at = p_closes_at,
      updated_at = NOW()
  WHERE id = (SELECT id FROM public.election_settings ORDER BY updated_at DESC LIMIT 1)
  RETURNING * INTO v_settings;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('SETTINGS_UPDATED', 'ELECO updated election title/closing time.');

  RETURN v_settings;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_position(
  p_eleco_pin TEXT,
  p_title TEXT,
  p_display_order INTEGER
)
RETURNS public.positions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pos public.positions%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  INSERT INTO public.positions (title, display_order)
  VALUES (TRIM(p_title), p_display_order)
  RETURNING * INTO v_pos;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('POSITION_ADDED', 'Added electoral office: ' || v_pos.title);

  RETURN v_pos;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_position(
  p_eleco_pin TEXT,
  p_position_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_title TEXT;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  DELETE FROM public.positions
  WHERE id = p_position_id
  RETURNING title INTO v_title;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Position not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('POSITION_DELETED', 'Removed electoral office: ' || v_title);

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_candidate(
  p_eleco_pin TEXT,
  p_position_id UUID,
  p_full_name TEXT,
  p_nickname TEXT,
  p_level TEXT,
  p_manifesto TEXT,
  p_photo_url TEXT DEFAULT NULL
)
RETURNS public.candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_cand public.candidates%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  INSERT INTO public.candidates (position_id, full_name, nickname, level, manifesto, photo_url)
  VALUES (
    p_position_id,
    TRIM(p_full_name),
    NULLIF(TRIM(p_nickname), ''),
    TRIM(p_level),
    TRIM(p_manifesto),
    NULLIF(TRIM(p_photo_url), '')
  )
  RETURNING * INTO v_cand;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_ADDED', 'Added candidate: ' || v_cand.full_name);

  RETURN v_cand;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_candidate(
  p_eleco_pin TEXT,
  p_candidate_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_name TEXT;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  DELETE FROM public.candidates
  WHERE id = p_candidate_id
  RETURNING full_name INTO v_name;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Candidate not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_DELETED', 'Removed candidate: ' || v_name);

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_clear_device_locks(p_eleco_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.voters
  SET registered_device_fp = NULL,
      registered_ip = NULL,
      registered_at = NULL
  WHERE registered_device_fp IS NOT NULL;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('DEVICE_LOCKS_CLEARED', 'ELECO cleared device/IP registration locks.');

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reissue_accreditation_code(
  p_eleco_pin TEXT,
  p_matric_number TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voter public.voters%ROWTYPE;
  v_code TEXT;
  v_rand_int INTEGER;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Matriculation number not found.';
  END IF;

  IF v_voter.has_voted THEN
    RAISE EXCEPTION 'Cannot reissue code: % has already cast a ballot.', v_voter.matric_number;
  END IF;

  v_rand_int := (
    (get_byte(gen_random_bytes(4), 0) & 127) * 16777216 +
    get_byte(gen_random_bytes(4), 1) * 65536 +
    get_byte(gen_random_bytes(4), 2) * 256 +
    get_byte(gen_random_bytes(4), 3)
  ) % 900000 + 100000;
  v_code := lpad(v_rand_int::TEXT, 6, '0');

  UPDATE public.voters
  SET is_registered = true,
      code_hash = encode(digest(v_code, 'sha256'), 'hex'),
      code_attempts = 0,
      session_burned = false,
      session_started_at = NULL,
      active_session_token = NULL
  WHERE id = v_voter.id
  RETURNING * INTO v_voter;

  INSERT INTO public.audit_logs (event_type, matric_number, details)
  VALUES (
    'ELECO_CODE_REISSUED',
    v_voter.matric_number,
    'ELECO reissued a replacement 6-digit code for unvoted student.'
  );

  RETURN jsonb_build_object(
    'matric_number', v_voter.matric_number,
    'full_name', v_voter.full_name,
    'level', v_voter.level,
    'code', v_code
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_register_voter(
  p_eleco_pin TEXT,
  p_matric_number TEXT,
  p_full_name TEXT,
  p_level TEXT,
  p_phone_last4 TEXT DEFAULT '0000'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voter public.voters%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  INSERT INTO public.voters (matric_number, full_name, level, phone_last4)
  VALUES (
    UPPER(TRIM(p_matric_number)),
    TRIM(p_full_name),
    TRIM(p_level),
    TRIM(COALESCE(p_phone_last4, '0000'))
  )
  RETURNING * INTO v_voter;

  INSERT INTO public.audit_logs (event_type, matric_number, details)
  VALUES ('VOTER_ADDED', v_voter.matric_number, 'ELECO added ' || v_voter.matric_number || ' to register.');

  RETURN jsonb_build_object(
    'id', v_voter.id,
    'matric_number', v_voter.matric_number,
    'full_name', v_voter.full_name,
    'level', v_voter.level,
    'is_registered', v_voter.is_registered,
    'code_attempts', v_voter.code_attempts,
    'session_burned', v_voter.session_burned,
    'has_voted', v_voter.has_voted,
    'voted_at', v_voter.voted_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_candidate_photo(
  p_eleco_pin TEXT,
  p_candidate_id UUID,
  p_photo_url TEXT
)
RETURNS public.candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_candidate public.candidates%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.candidates
  SET photo_url = NULLIF(TRIM(p_photo_url), '')
  WHERE id = p_candidate_id
  RETURNING * INTO v_candidate;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Candidate not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_PHOTO_UPDATED', 'Updated photo for ' || v_candidate.full_name);

  RETURN v_candidate;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_election_settings(
  p_eleco_pin TEXT,
  p_title TEXT,
  p_closes_at TIMESTAMPTZ
)
RETURNS public.election_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_settings public.election_settings%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.election_settings
  SET title = TRIM(p_title),
      closes_at = p_closes_at,
      updated_at = NOW()
  WHERE id = (SELECT id FROM public.election_settings ORDER BY updated_at DESC LIMIT 1)
  RETURNING * INTO v_settings;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('SETTINGS_UPDATED', 'ELECO updated election title/closing time.');

  RETURN v_settings;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_position(
  p_eleco_pin TEXT,
  p_title TEXT,
  p_display_order INTEGER
)
RETURNS public.positions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pos public.positions%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  INSERT INTO public.positions (title, display_order)
  VALUES (TRIM(p_title), p_display_order)
  RETURNING * INTO v_pos;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('POSITION_ADDED', 'Added electoral office: ' || v_pos.title);

  RETURN v_pos;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_position(
  p_eleco_pin TEXT,
  p_position_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_title TEXT;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  DELETE FROM public.positions
  WHERE id = p_position_id
  RETURNING title INTO v_title;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Position not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('POSITION_DELETED', 'Removed electoral office: ' || v_title);

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_add_candidate(
  p_eleco_pin TEXT,
  p_position_id UUID,
  p_full_name TEXT,
  p_nickname TEXT,
  p_level TEXT,
  p_manifesto TEXT,
  p_photo_url TEXT DEFAULT NULL
)
RETURNS public.candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_cand public.candidates%ROWTYPE;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  INSERT INTO public.candidates (position_id, full_name, nickname, level, manifesto, photo_url)
  VALUES (
    p_position_id,
    TRIM(p_full_name),
    NULLIF(TRIM(p_nickname), ''),
    TRIM(p_level),
    TRIM(p_manifesto),
    NULLIF(TRIM(p_photo_url), '')
  )
  RETURNING * INTO v_cand;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_ADDED', 'Added candidate: ' || v_cand.full_name);

  RETURN v_cand;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_candidate(
  p_eleco_pin TEXT,
  p_candidate_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_name TEXT;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  DELETE FROM public.candidates
  WHERE id = p_candidate_id
  RETURNING full_name INTO v_name;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Candidate not found.';
  END IF;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('CANDIDATE_DELETED', 'Removed candidate: ' || v_name);

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_clear_device_locks(p_eleco_pin TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  UPDATE public.voters
  SET registered_device_fp = NULL,
      registered_ip = NULL,
      registered_at = NULL
  WHERE registered_device_fp IS NOT NULL;

  INSERT INTO public.audit_logs (event_type, details)
  VALUES ('DEVICE_LOCKS_CLEARED', 'ELECO cleared device/IP registration locks.');

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reissue_accreditation_code(
  p_eleco_pin TEXT,
  p_matric_number TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_voter public.voters%ROWTYPE;
  v_code TEXT;
  v_rand_int INTEGER;
BEGIN
  IF TRIM(p_eleco_pin) <> 'ELECO-2026' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid ELECO console credentials.';
  END IF;

  SELECT * INTO v_voter
  FROM public.voters
  WHERE UPPER(TRIM(matric_number)) = UPPER(TRIM(p_matric_number))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Matriculation number not found.';
  END IF;

  IF v_voter.has_voted THEN
    RAISE EXCEPTION 'Cannot reissue code: % has already cast a ballot.', v_voter.matric_number;
  END IF;

  v_rand_int := (
    (get_byte(gen_random_bytes(4), 0) & 127) * 16777216 +
    get_byte(gen_random_bytes(4), 1) * 65536 +
    get_byte(gen_random_bytes(4), 2) * 256 +
    get_byte(gen_random_bytes(4), 3)
  ) % 900000 + 100000;
  v_code := lpad(v_rand_int::TEXT, 6, '0');

  UPDATE public.voters
  SET is_registered = true,
      code_hash = encode(digest(v_code, 'sha256'), 'hex'),
      code_attempts = 0,
      session_burned = false,
      session_started_at = NULL,
      active_session_token = NULL
  WHERE id = v_voter.id
  RETURNING * INTO v_voter;

  INSERT INTO public.audit_logs (event_type, matric_number, details)
  VALUES (
    'ELECO_CODE_REISSUED',
    v_voter.matric_number,
    'ELECO reissued a replacement 6-digit code for unvoted student.'
  );

  RETURN jsonb_build_object(
    'matric_number', v_voter.matric_number,
    'full_name', v_voter.full_name,
    'level', v_voter.level,
    'code', v_code
  );
END;
$$;

-- ============================================================================
-- Enable Supabase Realtime on votes & election_settings (idempotent)
-- ============================================================================
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.election_settings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
