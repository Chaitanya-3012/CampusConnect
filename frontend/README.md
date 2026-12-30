# CampusConnect frontend

## Run locally

1. Start the Flask API from `backend/` with the existing `.env` values set:
   `gunicorn app:app` (or `flask --app app run --debug`). The backend also needs
   a server-only Supabase secret key (`SUPABASE_SERVICE_ROLE_KEY`, or the newer
   `SUPABASE_SECRET_KEY`); the publishable key only has read access because
   row-level security blocks writes. Never put the secret key in the frontend.
2. In this folder, copy `.env.example` to `.env` and set `VITE_API_URL` to the Flask API origin. The default is `http://localhost:5000`.
3. Run `npm install`, then `npm run dev`.

## Deploy to Vercel

Create a Vercel project from this repository with these settings:

- Framework preset: **Vite**
- Root directory: `frontend`
- Install command: `npm install`
- Build command: `npm run build`
- Output directory: `dist`
- Production environment variable: `VITE_API_URL=https://campusconnect-chlo.onrender.com`

Add the same `VITE_API_URL` to Preview if Vercel preview deployments should use the same Render backend. Vite embeds `VITE_` values at build time, so redeploy after changing this value. `vercel.json` routes browser-side paths back to `index.html`.

The backend is the existing Render web service. Its URL is HTTPS, and its Flask API currently sends CORS headers for JSON requests and the GET/POST/PATCH/DELETE methods used by this frontend. The browser client sends `Accept` and `Content-Type: application/json`, parses JSON responses, surfaces API errors, and rejects an insecure HTTP API URL when the page is served over HTTPS.

## Live API smoke check

Run `npm run check:api -- https://campusconnect-chlo.onrender.com` to check the live HTTPS health endpoint, all three read-only API routes, atomic registration RPC availability using IDs that cannot exist, and a PATCH CORS preflight. The RPC probe is rejected before any write, so the check does not modify production records.

For a separately deployed Render service, use `backend/` as its root directory, build command `pip install -r requirements.txt`, and start command `gunicorn app:app`. Set `SUPABASE_URL` and a server-side `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) in the Render environment variables as well, and run `backend/atomic_event_operations.sql` in Supabase.

## Atomic registration setup

Before using registration, event capacity editing, or event deletion, run `backend/atomic_event_operations.sql` in the Supabase SQL Editor. It adds invoker-security functions over the existing `events` and `registrations` tables. The registration function locks the event row, checks status, duplicates and capacity, and inserts in the same transaction. Deregistration, capacity updates, and deleting an event use the same event lock. Event update and delete also require the acting organizer's user id and return `forbidden` unless it matches the event's `organizer_id`; the frontend sends the selected organizer profile's id on PATCH and DELETE requests. Student roles may be stored as either `student` or `attendee`.

The current schema contains only `events.title`, `events.capacity`, `events.status`, and `events.organizer_id`, so the UI only edits and displays those fields plus live registration counts. Student records are selected or created through the existing `users` table; roster details show each registered user's email.

The role switch is a UI convenience because this project intentionally has no authentication. It selects a student or organizer row from `users`; it does not prove that the visitor owns that record. The organizer ownership check therefore prevents cross-organizer edits through the normal UI/API flow, but it is not a security boundary until real authentication is added.
