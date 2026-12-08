# SyntaxType

[![CI](https://github.com/Wel1332/syntaxtypepromax/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Wel1332/syntaxtypepromax/actions/workflows/ci.yml)

A typing-based, gamified e-learning platform for C programming. Students practise C syntax in three study games, take a Pre-Test and a Post-Test, and climb the leaderboards. Teachers run classes, author game content, and export the results for analysis.

SyntaxType v2 continues an earlier falling-block typing engine. It is the capstone project of Team 63, College of Computer Studies, Cebu Institute of Technology – University.

- **Live app:** https://syntaxtypepromax.vercel.app
- **Backend API:** https://syntaxtype-backend.onrender.com (smoke check: `GET /api/leaderboards/global`)
- **Requirements and design:** [docs/SRS.md](docs/SRS.md), [docs/SDD.md](docs/SDD.md)

> **The first request after a quiet spell can take up to two minutes.** The backend runs on Render's free plan, which puts the service to sleep after about 15 minutes without traffic. If sign-in seems to hang, wait and try again.

## Contents

- [Features](#features)
- [Trying it out](#trying-it-out)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Running it locally](#running-it-locally)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Known limitations](#known-limitations)
- [Team](#team)

## Features

### Study games

| Game | What the student does | What is measured |
|---|---|---|
| **Falling Code** (Bug Smasher) | Types falling C lines before they land. Some lines carry a bug that must be typed correctly, not copied. | WPM, accuracy, and missed bugs by error category |
| **Syntax Sniper** | Fills punctuation blanks (`;`, `{`, `(`, `,` …) in C code, one keystroke each, against the clock. Four difficulty tiers with automatic promotion. | Keystroke accuracy, keystrokes per minute, time per blank |
| **Translation Terminal** | Writes C code from a plain-English prompt in an RPG battle. Answers are checked on the server and never sent to the browser. Practice shows the first mismatched token. | Correct prompts, time per prompt (20-second limit) |

### Study flow (Pre-Test → Practice → Post-Test)

- Each study game has a **Pre-Test**, **Practice** rounds and a **Post-Test**.
- The Post-Test unlocks after 10 Practice rounds. The server enforces the order, not just the browser.
- The Pre-Test and Post-Test use a **fixed, labelled item set**, so every student sees the same test.
- Each session stores its number, time, correct and wrong counts, and game-specific measures.
- Scores that fail to send (offline, server asleep) are **kept on the device and resent**. A resend never saves a session twice.
- The typing input **keeps keyboard focus** during a round, so keys are not lost when focus slips.

### For teachers

- **My Classes:** create a class and share its code. Students join with the code.
- **Class challenges:** set items for one class, with an optional attempt limit. Results download as CSV.
- **Class dashboard:** filter by class and date. Export progress, sessions, drills and Translation answers as CSV, or a summary as PDF.
- **Content Manager:** edit Falling Code lines, Syntax Sniper drills and Translation prompts, including other accepted answers, without changing code.
- **Student accounts:** reset a forgotten password. The student gets a temporary one and must change it at sign-in.

### For everyone

- Global and per-game **leaderboards**, ranked by a Combined Score built from WPM and accuracy (Syntax Sniper ranks by raw score).
- **Achievements**, a **profile** with personal statistics, **dark and light themes**, and **change password**.
- Admins manage all accounts in **Manage Users** (create teachers, view and edit profiles, reset passwords, delete).

The inherited games (Typing Test, Galaxy, Logic Puzzles, Grid, Bookworm, Quiz) are still in the code but are **locked** for the study. Delete a game's entry from `LOCKED_GAMES` in [`frontend/src/shared/games/gameLocks.js`](frontend/src/shared/games/gameLocks.js) to unlock it.

## Trying it out

1. Open https://syntaxtypepromax.vercel.app and choose **Sign up**. Every new sign-up is a student account.
2. Fill in the profile form (name, course, year, class and section).
3. On the dashboard, open a study game and take its **Pre-Test**, then play Practice rounds.

Teacher and admin accounts can't sign up. An admin creates a teacher account in **Manage Users** with a temporary password, and the teacher sets their own at first sign-in. To try the teacher side, ask the team for an account.

The live site holds the research study's data. If you explore as a student, use a section name such as `DEMO`, so the team can leave your sessions out of the analysis.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 7, Material UI 7, Axios (Create React App) |
| Backend | Java 17, Spring Boot 3.4 (Web, Security, Data JPA, Cache), JJWT 0.12, Caffeine, OpenPDF, springdoc-openapi |
| Database | PostgreSQL on Supabase (production), H2 in memory (tests) |
| Auth | Stateless JWT (HMAC-SHA256), BCrypt password hashes, role-based access (STUDENT, TEACHER, ADMIN) |
| Hosting | Vercel (frontend), Render web service from a Docker image (backend), Supabase (database) |
| CI | GitHub Actions: backend tests, frontend tests and production build on every push and pull request |

## Architecture

```text
 Browser ── HTTPS ──▶ Vercel: React single-page app (static build)
    │
    └──── HTTPS + JWT ──▶ Render: Spring Boot API (Docker, port $PORT)
                               │   JwtAuthFilter → controllers → services → JPA
                               │   Caffeine cache (leaderboards, 30 s)
                               └── JDBC (TLS) ──▶ Supabase PostgreSQL
```

- The frontend is a static build. It calls the API at `REACT_APP_API_BASE_URL`, or at the URL in `public/config.js` when that is set. Changing `config.js` on the deployed site repoints it without a rebuild.
- The backend is stateless. Every request carries a JWT, which is checked against the account on each request, so a password change signs out old sessions.
- Gameplay runs in the browser. Only Translation Terminal calls the server during a round, to show and check each prompt.

## Project structure

```text
.
├── backend/                     Spring Boot API (Maven)
│   ├── Dockerfile               Two-stage build used by Render
│   └── src/main/java/com/syntaxtype/demo/
│       ├── core/                config, security (JWT filter, CORS), enums, errors, utils
│       └── features/            auth, user, classroom, statistics (scores, leaderboards,
│                                analytics), gamecontent, translation, lesson, junction
├── frontend/                    React app (Create React App)
│   ├── public/config.js         Runtime API URL override (no rebuild needed)
│   ├── vercel.json              SPA rewrites for Vercel
│   └── src/
│       ├── app/                 routes and layout (navbar, route guards, locked games)
│       ├── features/            one folder per feature: auth, falling-code, syntax-sniper,
│       │                        translation-terminal, teacher, admin, leaderboard, …
│       └── shared/              API clients and score outbox, assessment rules, auth, theme
├── docs/                        SRS and SDD
├── render.yaml                  Render blueprint (backend service and its variables)
└── .github/workflows/ci.yml     CI pipeline
```

## Running it locally

### Prerequisites

- Java 17 (the Maven wrapper is included, so Maven itself is optional)
- Node.js 18 or later (CI uses Node 24)
- A PostgreSQL database **you can afford to lose**: a local Postgres or a separate Supabase project

> **Never point a local backend at the production database.** It holds the study's research data, and a local run writes to whatever `DB_URL` names.

### 1. Clone

```bash
git clone https://github.com/Wel1332/syntaxtypepromax.git
cd syntaxtypepromax
```

### 2. Backend (http://localhost:8080)

```bash
cd backend
cp src/main/resources/secret.properties.example src/main/resources/secret.properties
# Fill in DB_URL, DB_PASSWORD, JWT_SECRET and ADMIN_PASSWORD (see Configuration).
# secret.properties is gitignored. Environment variables with the same names work too.
./mvnw spring-boot:run          # Windows: mvnw.cmd spring-boot:run
```

Hibernate creates and updates the tables on start (`ddl-auto=update`). On the first start the app creates an admin account from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Sign in with that email and password.

### 3. Frontend (http://localhost:3000)

```bash
cd frontend
npm ci
npm start
```

`frontend/.env` already sets `REACT_APP_API_BASE_URL=http://localhost:8080`.

## Configuration

Set these as environment variables (Render) or in `backend/src/main/resources/secret.properties` (local). Never commit real values.

### Backend

| Variable | Required | Purpose |
|---|---|---|
| `DB_URL` | Yes | JDBC URL of the PostgreSQL database |
| `DB_USERNAME` | Yes | Database user |
| `DB_PASSWORD` | Yes | Database password |
| `JWT_SECRET` | Yes | JWT signing key, at least 32 bytes (`openssl rand -base64 48`). Changing it signs everyone out. |
| `ADMIN_PASSWORD` | Yes | Password of the bootstrap admin. Used only when that admin does not exist yet. |
| `ADMIN_USERNAME`, `ADMIN_EMAIL` | No | Bootstrap admin's username and sign-in email |
| `FRONTEND_URL` | Production | Frontend origin(s) allowed by CORS, comma-separated, no trailing slash |
| `JWT_EXPIRATION` | No | Token lifetime in ms (default 12 hours) |
| `PORT` | No | HTTP port (Render sets it; default 8080) |
| `LOG_LEVEL_APP`, `LOG_LEVEL_SECURITY`, `LOG_LEVEL_WEB_FILTER`, `LOG_LEVEL_CATALINA` | No | Log levels |

### Frontend

| Variable | Purpose |
|---|---|
| `REACT_APP_API_BASE_URL` | Backend origin, baked in at build time (no trailing slash) |
| `apiBaseUrl` in `public/config.js` | Optional runtime override of the above; leave empty to use the build value |

## Testing

```bash
cd backend && ./mvnw test                          # JUnit 5 + MockMvc on in-memory H2; no database needed
cd frontend && npm test -- --watchAll=false        # Jest + React Testing Library
cd frontend && npm run build                       # production build, as CI runs it
```

The backend tests run under the `test` profile on in-memory H2, so they never touch a real database. CI runs all three commands on every push and pull request.

## Deployment

Merging to `main` deploys automatically: the frontend on every merge, and the backend when files under `backend/` change.

| Part | Host | How it deploys |
|---|---|---|
| Frontend | Vercel project, root directory `frontend` | Vercel's GitHub integration builds every push. `main` goes to production, and other branches get preview URLs. Set `REACT_APP_API_BASE_URL` in the project's environment variables. |
| Backend | Render web service `syntaxtype-backend` | Defined in [`render.yaml`](render.yaml): Docker build from `backend/`, region Singapore, health check `/api/leaderboards/global`. Auto-deploys when a push to `main` changes `backend/`. Set the secret variables in the Render dashboard. |
| Database | Supabase PostgreSQL | Managed. The schema is updated by Hibernate when the backend starts. |

**Release checklist**

1. Open a pull request, and wait for CI to pass and for the Vercel preview to build.
2. Merge to `main`.
3. When a change touches both halves, let Render finish deploying the backend before relying on the new frontend. New columns are nullable, so an older frontend keeps working with a newer backend.
4. Smoke check: open the live app, sign in, and make sure `GET /api/leaderboards/global` returns 200.
5. Roll back by redeploying the previous deployment in Vercel or Render, or by reverting the merge commit.

## Contributing

1. Branch from `main`: `feat/…`, `fix/…` or `docs/…`.
2. Keep each pull request to one change, with tests.
3. Open the pull request against **this** repository: `https://github.com/Wel1332/syntaxtypepromax/compare/main...<branch>`. The repository is a fork, so GitHub's default "pull/new" link opens it against the upstream repository instead.
4. CI must pass before merging.

## Known limitations

- **Cold starts:** the free Render plan sleeps the backend when idle (see the note at the top).
- **Locked games:** the inherited games are locked for the study, and some of them are not maintained.
- **Bug Smasher class challenges** can be created but not yet played.
- **Measures changed in December 2026:** Falling Code WPM and Syntax Sniper accuracy are now calculated differently. Data saved before that cannot be compared directly with newer data.
- **Translation tests can be restarted** before saving. There is no resume yet, and no cap on rounds started.
- **Admins can't reset another admin's password.** Each admin changes their own at `/account/password`.

## Team

Team 63, College of Computer Studies, Cebu Institute of Technology – University

- Abalorio, Noel Keth V.
- Ano-os, Iesus Rey A.
- Cararag, Trisha Raye
- Lapina, Honey Fate
- Labajo, Cris Angelo

SyntaxType v2 builds on the original SyntaxType platform by its earlier contributors, whose work is kept in this repository's history.
