import type {
  AuditLogEntry,
  Candidate,
  ElectionSettings,
  Position,
  VoterProfile,
} from '../types/election';

export const MOCK_ELECTION_SETTINGS: ElectionSettings = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'NACOSS FUW 2026 Executive Council Elections',
  current_phase: 'ACCREDITATION',
  closes_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
};

export const MOCK_POSITIONS: Position[] = [
  { id: '11111111-1111-4111-8111-111111111101', title: 'President', display_order: 1 },
  { id: '11111111-1111-4111-8111-111111111102', title: 'Vice President', display_order: 2 },
  { id: '11111111-1111-4111-8111-111111111103', title: 'General Secretary', display_order: 3 },
  { id: '11111111-1111-4111-8111-111111111104', title: 'Financial Secretary', display_order: 4 },
  { id: '11111111-1111-4111-8111-111111111105', title: 'Director of Software', display_order: 5 },
  { id: '11111111-1111-4111-8111-111111111106', title: 'Director of Socials', display_order: 6 },
];

export const MOCK_CANDIDATES: Candidate[] = [
  {
    id: '22222222-2222-4222-8222-222222222101',
    position_id: '11111111-1111-4111-8111-111111111101',
    full_name: 'Ibrahim Danjuma Yakubu',
    nickname: 'Byte',
    level: '400 Level',
    photo_url: null,
    manifesto:
      '1. Establish a 24/7 NACOSS Innovation & Co-Working Hub with reliable backup power in the Computer Science complex.\n2. Partner with tech firms in Abuja and Lagos for paid SIWES placements and graduate internships.\n3. Publish quarterly financial and project progress reports for complete transparency.',
  },
  {
    id: '22222222-2222-4222-8222-222222222102',
    position_id: '11111111-1111-4111-8111-111111111101',
    full_name: 'Chidinma Grace Okafor',
    nickname: 'AdaTech',
    level: '400 Level',
    photo_url: null,
    manifesto:
      '1. Launch the FUW Peer-to-Peer Code Clinic for 100L–300L students struggling with Data Structures and Algorithms.\n2. Subsidize cloud certifications and hackathon travel grants for NACOSS teams.\n3. Modernize departmental dues payment and digital ID issuance.',
  },
  {
    id: '22222222-2222-4222-8222-222222222103',
    position_id: '11111111-1111-4111-8111-111111111101',
    full_name: 'Tersoo Emmanuel Agbo',
    nickname: 'Kernel',
    level: '400 Level',
    photo_url: null,
    manifesto:
      '1. Upgrade departmental lab workstations and negotiate campus-wide high-speed Wi-Fi access for CSC students.\n2. Organize an annual Wukari Tech Summit featuring alumni engineers.\n3. Strengthen student welfare representation with faculty leadership.',
  },
  {
    id: '22222222-2222-4222-8222-222222222201',
    position_id: '11111111-1111-4111-8111-111111111102',
    full_name: 'Amina Bello Suleiman',
    nickname: 'Mina',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Coordinate inclusive Women-in-Computing mentorship circles across all levels.\n2. Oversee academic tutorial schedules ahead of mid-semester and final exams.\n3. Bridge communication between class governors and the executive council.',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    position_id: '11111111-1111-4111-8111-111111111102',
    full_name: 'Samuel Opeyemi Adeyemi',
    nickname: 'SammyC',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Revamp freshman orientation with hands-on Git, Linux, and Python bootcamps.\n2. Build a centralized past-questions and lecture-notes repository for FUW CSC.\n3. Support inter-departmental sports and wellness activities.',
  },
  {
    id: '22222222-2222-4222-8222-222222222301',
    position_id: '11111111-1111-4111-8111-111111111103',
    full_name: 'Miracle Onyinyechi Nwosu',
    nickname: 'Mimi',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Digitize all executive meeting minutes and publish resolutions within 48 hours.\n2. Maintain an automated SMS/email bulletin for departmental deadlines and scholarships.\n3. Streamline correspondence with national NACOSS secretariat.',
  },
  {
    id: '22222222-2222-4222-8222-222222222302',
    position_id: '11111111-1111-4111-8111-111111111103',
    full_name: 'Usman Faruk Abdullahi',
    nickname: 'Scribe',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Create a searchable digital archive of NACOSS constitutions, memos, and event records.\n2. Ensure prompt notice of general congresses and town-hall meetings.\n3. Establish a transparent suggestion box for student feedback.',
  },
  {
    id: '22222222-2222-4222-8222-222222222401',
    position_id: '11111111-1111-4111-8111-111111111104',
    full_name: 'Joy Ekaette Bassey',
    nickname: 'Ledger',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Implement real-time digital receipts for all NACOSS dues and levies.\n2. Publish monthly income-and-expenditure statements on the NACOSS noticeboard and portal.\n3. Enforce strict dual-signatory budget approvals.',
  },
  {
    id: '22222222-2222-4222-8222-222222222402',
    position_id: '11111111-1111-4111-8111-111111111104',
    full_name: 'Kelechi Victor Eze',
    nickname: 'KV',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Introduce transparent vendor bidding for departmental souvenirs and events.\n2. Reconcile all outstanding departmental accounts within the first 30 days.\n3. Secure corporate sponsorships to reduce student financial burden.',
  },
  {
    id: '22222222-2222-4222-8222-222222222501',
    position_id: '11111111-1111-4111-8111-111111111105',
    full_name: 'David Oluwaseun Babatunde',
    nickname: 'DevDave',
    level: '400 Level',
    photo_url: null,
    manifesto:
      '1. Maintain and open-source the NACOSS FUW E-Voting Portal and Student Directory.\n2. Host bi-weekly Web, Mobile, and AI engineering workshops led by senior students.\n3. Form a competitive programming & ICPC/NACOSS hackathon squad.',
  },
  {
    id: '22222222-2222-4222-8222-222222222502',
    position_id: '11111111-1111-4111-8111-111111111105',
    full_name: 'Zainab Sadiq Mohammed',
    nickname: 'ZeeCode',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Build an open-source FUW GPA calculator and course registration helper.\n2. Run UI/UX, Cybersecurity, and Cloud DevOps study jams every month.\n3. Partner with GDG Wukari for joint campus demo days.',
  },
  {
    id: '22222222-2222-4222-8222-222222222601',
    position_id: '11111111-1111-4111-8111-111111111106',
    full_name: 'Kelvin Terhemba Orseer',
    nickname: 'Vibe',
    level: '300 Level',
    photo_url: null,
    manifesto:
      '1. Organize an unforgettable NACOSS Week featuring Tech Expo, Cultural Night, and FIFA/eSports Tournament.\n2. Coordinate the annual NACOSS Dinner & Awards Night with alumni recognition.\n3. Launch NACOSS FC inter-level football and chess leagues.',
  },
  {
    id: '22222222-2222-4222-8222-222222222602',
    position_id: '11111111-1111-4111-8111-111111111106',
    full_name: 'Blessing Ngozi Okonkwo',
    nickname: 'Breezy',
    level: '200 Level',
    photo_url: null,
    manifesto:
      '1. Curate balanced social events that blend entertainment, networking, and mental wellness.\n2. Partner with photography and media clubs to document every departmental milestone.\n3. Host movie & game nights after exam periods.',
  },
];

export interface MockVoterRecord extends VoterProfile {
  code_hash: string | null;
  active_session_token: string | null;
}

export const INITIAL_MOCK_VOTERS: MockVoterRecord[] = [
  { id: 'v-01', matric_number: 'FUW/CSC/21/0001', full_name: 'Ejeh Stephen Oche', level: '400 Level', phone_last4: '1001', date_of_birth: '13/11/2004', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-02', matric_number: 'FUW/CSC/21/0002', full_name: 'Adebayo Oluwafemi Tunde', level: '400 Level', phone_last4: '1002', is_registered: true, code_hash: 'demo-voted', code_attempts: 0, registered_device_fp: 'seed-fp-1', registered_ip: '10.0.0.2', registered_at: new Date(Date.now() - 4200000).toISOString(), session_burned: true, session_started_at: new Date(Date.now() - 3700000).toISOString(), active_session_token: null, has_voted: true, voted_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 'v-03', matric_number: 'FUW/CSC/21/0003', full_name: 'Hauwa Musa Garba', level: '400 Level', phone_last4: '1003', is_registered: true, code_hash: 'demo-voted', code_attempts: 0, registered_device_fp: 'seed-fp-2', registered_ip: '10.0.0.3', registered_at: new Date(Date.now() - 3800000).toISOString(), session_burned: true, session_started_at: new Date(Date.now() - 3200000).toISOString(), active_session_token: null, has_voted: true, voted_at: new Date(Date.now() - 3100000).toISOString() },
  { id: 'v-04', matric_number: 'FUW/CSC/22/0004', full_name: 'Chukwuemeka Obioma Nnadi', level: '300 Level', phone_last4: '1004', is_registered: true, code_hash: 'demo-voted', code_attempts: 0, registered_device_fp: 'seed-fp-3', registered_ip: '10.0.0.4', registered_at: new Date(Date.now() - 3300000).toISOString(), session_burned: true, session_started_at: new Date(Date.now() - 2600000).toISOString(), active_session_token: null, has_voted: true, voted_at: new Date(Date.now() - 2500000).toISOString() },
  { id: 'v-05', matric_number: 'FUW/CSC/22/0005', full_name: 'Fatima Abubakar Bello', level: '300 Level', phone_last4: '1005', is_registered: true, code_hash: 'demo-voted', code_attempts: 0, registered_device_fp: 'seed-fp-4', registered_ip: '10.0.0.5', registered_at: new Date(Date.now() - 2900000).toISOString(), session_burned: true, session_started_at: new Date(Date.now() - 2000000).toISOString(), active_session_token: null, has_voted: true, voted_at: new Date(Date.now() - 1900000).toISOString() },
  { id: 'v-06', matric_number: 'FUW/CSC/22/0006', full_name: 'Terkimbi Joshua Iorliam', level: '300 Level', phone_last4: '1006', is_registered: true, code_hash: 'demo-voted', code_attempts: 0, registered_device_fp: 'seed-fp-5', registered_ip: '10.0.0.6', registered_at: new Date(Date.now() - 2400000).toISOString(), session_burned: true, session_started_at: new Date(Date.now() - 1500000).toISOString(), active_session_token: null, has_voted: true, voted_at: new Date(Date.now() - 1400000).toISOString() },
  { id: 'v-07', matric_number: 'FUW/CSC/22/0007', full_name: 'Ngozi Esther Okoro', level: '300 Level', phone_last4: '1007', date_of_birth: '15/05/2005', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-08', matric_number: 'FUW/CSC/23/0008', full_name: 'Yusuf Ibrahim Lawal', level: '200 Level', phone_last4: '1008', date_of_birth: '20/08/2006', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-09', matric_number: 'FUW/CSC/23/0009', full_name: 'Grace Msendoo Tyokyaa', level: '200 Level', phone_last4: '1009', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-10', matric_number: 'FUW/CSC/23/0010', full_name: 'Oluwatobi Daniel Ogunleye', level: '200 Level', phone_last4: '1010', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-11', matric_number: 'FUW/CSC/23/0011', full_name: 'Rahma Abdulkadir Sani', level: '200 Level', phone_last4: '1011', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-12', matric_number: 'FUW/CSC/24/0012', full_name: 'Victor Chibuzo Udeh', level: '100 Level', phone_last4: '1012', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-13', matric_number: 'FUW/CSC/24/0013', full_name: 'Deborah Ene Audu', level: '100 Level', phone_last4: '1013', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-14', matric_number: 'FUW/CSC/24/0014', full_name: 'Sadiq Umar Farouk', level: '100 Level', phone_last4: '1014', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
  { id: 'v-15', matric_number: 'FUW/CSC/24/0015', full_name: 'Precious Akpan Udoh', level: '100 Level', phone_last4: '1015', is_registered: false, code_hash: null, code_attempts: 0, registered_device_fp: null, registered_ip: null, registered_at: null, session_burned: false, session_started_at: null, active_session_token: null, has_voted: false, voted_at: null },
];

export const INITIAL_MOCK_VOTES: Array<{ position_id: string; candidate_id: string }> = [
  { position_id: '11111111-1111-4111-8111-111111111101', candidate_id: '22222222-2222-4222-8222-222222222101' },
  { position_id: '11111111-1111-4111-8111-111111111101', candidate_id: '22222222-2222-4222-8222-222222222102' },
  { position_id: '11111111-1111-4111-8111-111111111101', candidate_id: '22222222-2222-4222-8222-222222222101' },
  { position_id: '11111111-1111-4111-8111-111111111101', candidate_id: '22222222-2222-4222-8222-222222222103' },
  { position_id: '11111111-1111-4111-8111-111111111101', candidate_id: '22222222-2222-4222-8222-222222222102' },

  { position_id: '11111111-1111-4111-8111-111111111102', candidate_id: '22222222-2222-4222-8222-222222222201' },
  { position_id: '11111111-1111-4111-8111-111111111102', candidate_id: '22222222-2222-4222-8222-222222222201' },
  { position_id: '11111111-1111-4111-8111-111111111102', candidate_id: '22222222-2222-4222-8222-222222222202' },
  { position_id: '11111111-1111-4111-8111-111111111102', candidate_id: '22222222-2222-4222-8222-222222222201' },
  { position_id: '11111111-1111-4111-8111-111111111102', candidate_id: '22222222-2222-4222-8222-222222222202' },

  { position_id: '11111111-1111-4111-8111-111111111103', candidate_id: '22222222-2222-4222-8222-222222222301' },
  { position_id: '11111111-1111-4111-8111-111111111103', candidate_id: '22222222-2222-4222-8222-222222222302' },
  { position_id: '11111111-1111-4111-8111-111111111103', candidate_id: '22222222-2222-4222-8222-222222222301' },
  { position_id: '11111111-1111-4111-8111-111111111103', candidate_id: '22222222-2222-4222-8222-222222222301' },
  { position_id: '11111111-1111-4111-8111-111111111103', candidate_id: '22222222-2222-4222-8222-222222222302' },

  { position_id: '11111111-1111-4111-8111-111111111104', candidate_id: '22222222-2222-4222-8222-222222222401' },
  { position_id: '11111111-1111-4111-8111-111111111104', candidate_id: '22222222-2222-4222-8222-222222222401' },
  { position_id: '11111111-1111-4111-8111-111111111104', candidate_id: '22222222-2222-4222-8222-222222222402' },
  { position_id: '11111111-1111-4111-8111-111111111104', candidate_id: '22222222-2222-4222-8222-222222222402' },
  { position_id: '11111111-1111-4111-8111-111111111104', candidate_id: '22222222-2222-4222-8222-222222222401' },

  { position_id: '11111111-1111-4111-8111-111111111105', candidate_id: '22222222-2222-4222-8222-222222222501' },
  { position_id: '11111111-1111-4111-8111-111111111105', candidate_id: '22222222-2222-4222-8222-222222222501' },
  { position_id: '11111111-1111-4111-8111-111111111105', candidate_id: '22222222-2222-4222-8222-222222222502' },
  { position_id: '11111111-1111-4111-8111-111111111105', candidate_id: '22222222-2222-4222-8222-222222222501' },
  { position_id: '11111111-1111-4111-8111-111111111105', candidate_id: '22222222-2222-4222-8222-222222222502' },

  { position_id: '11111111-1111-4111-8111-111111111106', candidate_id: '22222222-2222-4222-8222-222222222601' },
  { position_id: '11111111-1111-4111-8111-111111111106', candidate_id: '22222222-2222-4222-8222-222222222602' },
  { position_id: '11111111-1111-4111-8111-111111111106', candidate_id: '22222222-2222-4222-8222-222222222601' },
  { position_id: '11111111-1111-4111-8111-111111111106', candidate_id: '22222222-2222-4222-8222-222222222601' },
  { position_id: '11111111-1111-4111-8111-111111111106', candidate_id: '22222222-2222-4222-8222-222222222602' },
];

export const INITIAL_MOCK_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'log-1',
    event_type: 'ELECTION_INITIALIZED',
    matric_number: null,
    device_fp: null,
    ip_address: null,
    details: 'Seeded 6 executive positions, 13 candidates, and 15 pre-seeded voters.',
    created_at: new Date(Date.now() - 4000000).toISOString(),
  },
  {
    id: 'log-2',
    event_type: 'PHASE_CHANGED',
    matric_number: null,
    device_fp: null,
    ip_address: null,
    details: 'ELECO switched election phase to ACCREDITATION',
    created_at: new Date(Date.now() - 3800000).toISOString(),
  },
];
