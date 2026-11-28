-- ============================================================================
-- NACOSS E-Voting Portal (Federal University Wukari Chapter)
-- Seed Data: Election Settings, 6 Positions, Candidates & 15 Test Voters
-- ============================================================================

-- Clear existing seed data safely (for re-runs)
TRUNCATE TABLE public.votes, public.ballot_receipts, public.candidates, public.positions, public.voters, public.election_settings, public.audit_logs CASCADE;

-- 1. Election Settings
INSERT INTO public.election_settings (title, current_phase, closes_at)
VALUES (
  'NACOSS FUW 2026 Executive Council Elections',
  'ACCREDITATION',
  now() + interval '8 hours'
);

-- 2. Positions (6 Core Offices)
INSERT INTO public.positions (id, title, display_order) VALUES
  ('11111111-1111-4111-8111-111111111101', 'President', 1),
  ('11111111-1111-4111-8111-111111111102', 'Vice President', 2),
  ('11111111-1111-4111-8111-111111111103', 'General Secretary', 3),
  ('11111111-1111-4111-8111-111111111104', 'Financial Secretary', 4),
  ('11111111-1111-4111-8111-111111111105', 'Director of Software', 5),
  ('11111111-1111-4111-8111-111111111106', 'Director of Socials', 6);

-- 3. Candidates
INSERT INTO public.candidates (id, position_id, full_name, nickname, level, photo_url, manifesto) VALUES
  -- President
  (
    '22222222-2222-4222-8222-222222222101',
    '11111111-1111-4111-8111-111111111101',
    'Ibrahim Danjuma Yakubu',
    'Byte',
    '400 Level',
    NULL,
    '1. Establish a 24/7 NACOSS Innovation & Co-Working Hub with reliable backup power in the Computer Science complex.\n2. Partner with tech firms in Abuja and Lagos for paid SIWES placements and graduate internships.\n3. Publish quarterly financial and project progress reports for complete transparency.'
  ),
  (
    '22222222-2222-4222-8222-222222222102',
    '11111111-1111-4111-8111-111111111101',
    'Chidinma Grace Okafor',
    'AdaTech',
    '400 Level',
    NULL,
    '1. Launch the FUW Peer-to-Peer Code Clinic for 100L–300L students struggling with Data Structures and Algorithms.\n2. Subsidize cloud certifications and hackathon travel grants for NACOSS teams.\n3. Modernize departmental dues payment and digital ID issuance.'
  ),
  (
    '22222222-2222-4222-8222-222222222103',
    '11111111-1111-4111-8111-111111111101',
    'Tersoo Emmanuel Agbo',
    'Kernel',
    '400 Level',
    NULL,
    '1. Upgrade departmental lab workstations and negotiate campus-wide high-speed Wi-Fi access for CSC students.\n2. Organize an annual Wukari Tech Summit featuring alumni engineers.\n3. Strengthen student welfare representation with faculty leadership.'
  ),

  -- Vice President
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111102',
    'Amina Bello Suleiman',
    'Mina',
    '300 Level',
    NULL,
    '1. Coordinate inclusive Women-in-Computing mentorship circles across all levels.\n2. Oversee academic tutorial schedules ahead of mid-semester and final exams.\n3. Bridge communication between class governors and the executive council.'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4111-8111-111111111102',
    'Samuel Opeyemi Adeyemi',
    'SammyC',
    '300 Level',
    NULL,
    '1. Revamp freshman orientation with hands-on Git, Linux, and Python bootcamps.\n2. Build a centralized past-questions and lecture-notes repository for FUW CSC.\n3. Support inter-departmental sports and wellness activities.'
  ),

  -- General Secretary
  (
    '22222222-2222-4222-8222-222222222301',
    '11111111-1111-4111-8111-111111111103',
    'Miracle Onyinyechi Nwosu',
    'Mimi',
    '300 Level',
    NULL,
    '1. Digitize all executive meeting minutes and publish resolutions within 48 hours.\n2. Maintain an automated SMS/email bulletin for departmental deadlines and scholarships.\n3. Streamline correspondence with national NACOSS secretariat.'
  ),
  (
    '22222222-2222-4222-8222-222222222302',
    '11111111-1111-4111-8111-111111111103',
    'Usman Faruk Abdullahi',
    'Scribe',
    '300 Level',
    NULL,
    '1. Create a searchable digital archive of NACOSS constitutions, memos, and event records.\n2. Ensure prompt notice of general congresses and town-hall meetings.\n3. Establish a transparent suggestion box for student feedback.'
  ),

  -- Financial Secretary
  (
    '22222222-2222-4222-8222-222222222401',
    '11111111-1111-4111-8111-111111111104',
    'Joy Ekaette Bassey',
    'Ledger',
    '300 Level',
    NULL,
    '1. Implement real-time digital receipts for all NACOSS dues and levies.\n2. Publish monthly income-and-expenditure statements on the NACOSS noticeboard and portal.\n3. Enforce strict dual-signatory budget approvals.'
  ),
  (
    '22222222-2222-4222-8222-222222222402',
    '11111111-1111-4111-8111-111111111104',
    'Kelechi Victor Eze',
    'KV',
    '300 Level',
    NULL,
    '1. Introduce transparent vendor bidding for departmental souvenirs and events.\n2. Reconcile all outstanding departmental accounts within the first 30 days.\n3. Secure corporate sponsorships to reduce student financial burden.'
  ),

  -- Director of Software
  (
    '22222222-2222-4222-8222-222222222501',
    '11111111-1111-4111-8111-111111111105',
    'David Oluwaseun Babatunde',
    'DevDave',
    '400 Level',
    NULL,
    '1. Maintain and open-source the NACOSS FUW E-Voting Portal and Student Directory.\n2. Host bi-weekly Web, Mobile, and AI engineering workshops led by senior students.\n3. Form a competitive programming & ICPC/NACOSS hackathon squad.'
  ),
  (
    '22222222-2222-4222-8222-222222222502',
    '11111111-1111-4111-8111-111111111105',
    'Zainab Sadiq Mohammed',
    'ZeeCode',
    '300 Level',
    NULL,
    '1. Build an open-source FUW GPA calculator and course registration helper.\n2. Run UI/UX, Cybersecurity, and Cloud DevOps study jams every month.\n3. Partner with GDG Wukari for joint campus demo days.'
  ),

  -- Director of Socials
  (
    '22222222-2222-4222-8222-222222222601',
    '11111111-1111-4111-8111-111111111106',
    'Kelvin Terhemba Orseer',
    'Vibe',
    '300 Level',
    NULL,
    '1. Organize an unforgettable NACOSS Week featuring Tech Expo, Cultural Night, and FIFA/eSports Tournament.\n2. Coordinate the annual NACOSS Dinner & Awards Night with alumni recognition.\n3. Launch NACOSS FC inter-level football and chess leagues.'
  ),
  (
    '22222222-2222-4222-8222-222222222602',
    '11111111-1111-4111-8111-111111111106',
    'Blessing Ngozi Okonkwo',
    'Breezy',
    '200 Level',
    NULL,
    '1. Curate balanced social events that blend entertainment, networking, and mental wellness.\n2. Partner with photography and media clubs to document every departmental milestone.\n3. Host movie & game nights after exam periods.'
  );

-- 4. 15 Pre-Seeded Accredited Voters (Ready for ACCREDITATION phase)
INSERT INTO public.voters (matric_number, full_name, level, phone_last4, is_registered, has_voted) VALUES
  ('FUW/CSC/21/0001', 'Ejeh Stephen Oche', '400 Level', '1001', false, false),
  ('FUW/CSC/21/0002', 'Adebayo Oluwafemi Tunde', '400 Level', '1002', false, false),
  ('FUW/CSC/21/0003', 'Hauwa Musa Garba', '400 Level', '1003', false, false),
  ('FUW/CSC/22/0004', 'Chukwuemeka Obioma Nnadi', '300 Level', '1004', false, false),
  ('FUW/CSC/22/0005', 'Fatima Abubakar Bello', '300 Level', '1005', false, false),
  ('FUW/CSC/22/0006', 'Terkimbi Joshua Iorliam', '300 Level', '1006', false, false),
  ('FUW/CSC/22/0007', 'Ngozi Esther Okoro', '300 Level', '1007', false, false),
  ('FUW/CSC/23/0008', 'Yusuf Ibrahim Lawal', '200 Level', '1008', false, false),
  ('FUW/CSC/23/0009', 'Grace Msendoo Tyokyaa', '200 Level', '1009', false, false),
  ('FUW/CSC/23/0010', 'Oluwatobi Daniel Ogunleye', '200 Level', '1010', false, false),
  ('FUW/CSC/23/0011', 'Rahma Abdulkadir Sani', '200 Level', '1011', false, false),
  ('FUW/CSC/24/0012', 'Victor Chibuzo Udeh', '100 Level', '1012', false, false),
  ('FUW/CSC/24/0013', 'Deborah Ene Audu', '100 Level', '1013', false, false),
  ('FUW/CSC/24/0014', 'Sadiq Umar Farouk', '100 Level', '1014', false, false),
  ('FUW/CSC/24/0015', 'Precious Akpan Udoh', '100 Level', '1015', false, false);

-- Initial Audit Log
INSERT INTO public.audit_logs (event_type, details)
VALUES ('ELECTION_INITIALIZED', 'Seeded 6 executive positions, 13 candidates, and 15 pre-seeded voters.');

