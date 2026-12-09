# TutorConnect Frontend

Web app for TutorConnect, a management app for tuition centres. Built with React 19, TypeScript, Vite 8 and Tailwind CSS 4, with a responsive layout for phones, tablets and desktops.

It talks to the [TutorConnect backend](https://github.com/Aditya-Naresh/TutorConnect-backend). See that README for roles, features and the demo accounts.

## Getting started

Prerequisites:

- Node.js 22.22 or newer
- The backend running on `http://localhost:8000`. The quickest route is the backend's "Quick start", which needs no Redis.

```sh
npm install
cp .env.example .env.development   # points the app at http://localhost:8000
npm run dev
```

Open `http://localhost:5173` and sign in with a demo account, for example `admin@demo.tutorconnect.app` with password `Demo@12345` after running the backend's `seed_demo`. Keep port 5173: the backend's invite and password-reset emails link to it.

There is no sign-up page. Admins create every kind of account, and sales staff create students. New users get an email link to `/set-password/<uid>/<token>`.

## Environment variables

`npm run dev` loads `.env.development`. Every env file except [.env.example](.env.example) is git-ignored, so copy the template and adjust it. Production builds read these variables from the hosting environment.

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_SERVER_URL` | Backend origin, without a trailing slash | `https://tutorconnect-backend-p8dk.onrender.com` |
| `VITE_WEBSOCKET_URL` | WebSocket base | `VITE_SERVER_URL` with `ws(s)://` and `/ws` |
| `VITE_ICE_SERVERS` | JSON list of STUN/TURN servers for session video | Google STUN |
| `VITE_ANDROID_APK_URL` | Android APK link on the sign-in page | newest release of [TutorConnect-mobileapp](https://github.com/Aditya-Naresh/TutorConnect-mobileapp/releases/latest/download/TutorConnect.apk) |

For production video calls, add a TURN server so that users behind strict firewalls can still connect.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run typecheck` | Run TypeScript checks |
| `npm run lint` | Run ESLint |
| `npm run build` | Typecheck, then build the production bundle into `dist/` |
| `npm run preview` | Serve the production build |

## Structure

```plaintext
src/
├── main.tsx, router.tsx        # entry point and routes (role-gated; pages are lazy-loaded)
├── lib/                        # api client (JWT refresh), query hooks, types, websocket hook, formatting
├── store/auth.ts               # persisted session (zustand)
├── components/
│   ├── ui/                     # Button, Form, Modal (bottom sheet on phones), DataTable (cards on phones), …
│   └── layout/                 # app shell, navigation per role, realtime provider, guards
└── features/
    ├── auth/                   # sign in, forgot password, set/reset password
    ├── dashboard/              # one dashboard per role
    ├── users/                  # students, tutors and staff; create account; assignments; my students
    ├── sessions/               # calendar, session detail, live room (WebRTC + whiteboard)
    ├── tests/                  # list, builder, take a test, results
    ├── notes/, exams/          # note sharing; exam paper upload and review
    ├── performance/            # category overview, student report with charts
    ├── fees/                   # coordinator fee desk (due-date flips with history), student fees
    ├── chat/, notifications/, profile/
```

Server state is handled by TanStack Query, forms by react-hook-form + zod, and charts by recharts. Icons come from lucide-react and toasts from sonner.

## Deployment

The app is deployed on Vercel ([live site](https://tutor-connect-aditya.vercel.app/)). [vercel.json](vercel.json) rewrites every path to the SPA. In the Vercel project, set `VITE_SERVER_URL` (and `VITE_ICE_SERVERS` if you use TURN), and add the site's origin to the backend's `CORS_ALLOWED_ORIGINS` and `FRONTEND`.
