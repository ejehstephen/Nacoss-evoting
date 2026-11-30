# Nacoss-evoting

NACOSS E-Voting Portal (Nigeria Association of Computing Students, Federal University Wukari Chapter).

## Stack
- **Frontend**: React (TypeScript), Vite, Tailwind CSS, Lucide Icons
- **Backend**: Supabase (PostgreSQL, Realtime, Row-Level Security, SECURITY DEFINER RPCs)

## Setup
1. Copy `.env.example` to `.env` and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Run `supabase/schema.sql` and `supabase/seed.sql` in the Supabase SQL Editor.
3. Run `npm install && npm run dev`.

