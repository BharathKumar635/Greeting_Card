# Greeting Card Game — Two-Player Real-Time Multiplayer

A full-stack, real-time two-player digital greeting card game built with React, TypeScript, Tailwind CSS, Express, Socket.IO, PostgreSQL, and Prisma ORM.

Each player starts with an independently shuffled 50-card pack featuring **Tollywood Heroes**, **Tollywood Heroines**, and **Animated Characters**. Players take turns clicking **NEXT CARD** to place cards onto one shared central overlapping card stack. When a newly played card matches the character of the opponent's most recently played card in the round, a synchronized **MATCH FOUND!** popup appears on both screens and only the round winner can click **GET** to collect the opponent's accumulated pile and return their own played cards to their pack.

---

## Prerequisites

**Local Node.js Development**
- **Node.js** `>= 20.x` (tested on Node 24; Docker images use Node 22 LTS)
- **npm** `>= 10.x`
- **PostgreSQL** `>= 15.x`
- **Git**

**Docker Setup**
- **Docker** (`>= 24.x`)
- **Docker Compose** (`v2+`)

---

## Project Architecture

```text
GreetingCard/
├── .github/
│   └── workflows/
│       └── ci-cd.yml        # GitHub Actions CI pipeline (tests, typecheck, build, Docker build)
├── client/                  # React + TypeScript + Vite + Tailwind CSS + Socket.IO Client
│   ├── Dockerfile           # Multi-stage Vite build -> Nginx production server
│   ├── .dockerignore
│   ├── nginx.conf           # Serves SPA + proxies /api/ and /socket.io/ (WebSockets) to backend
│   ├── public/cards/        # Local SVG character card illustrations
│   └── src/
│       ├── components/      # SharedCardStack, GreetingCardView, PlayerZone, WaitingRoom, MatchFoundModal, MatchNotification
│       ├── hooks/           # useGameRoom real-time Socket.IO & reconnection hook
│       ├── pages/           # HomePage, GameRoomPage
│       ├── services/        # REST API client & Socket.IO singleton
│       ├── store/           # React Context game store
│       ├── styles/          # Tailwind CSS + card stack & match animations
│       └── types/           # Shared frontend TypeScript types
├── server/                  # Node.js + Express + TypeScript + Socket.IO + Prisma
│   ├── Dockerfile           # Multi-stage TS build -> slim Node production image (no devDeps)
│   ├── .dockerignore
│   ├── prisma/
│   │   ├── schema.prisma    # PostgreSQL schema (GameRoom, GamePlayer, Card, GameMatch, PlayerCard)
│   │   ├── migrations/      # Prisma SQL migrations
│   │   └── seed.ts          # Seeds 50 greeting cards across 10 iconic characters
│   ├── src/
│   │   ├── controllers/     # REST route handlers
│   │   ├── game/            # Pure game engine (deck, rules, turn validation, matching, GET collection)
│   │   ├── middleware/      # Centralized error handling
│   │   ├── prisma/          # Prisma client singleton
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Room & transactional game state services
│   │   ├── socket/          # Socket.IO server & event handlers
│   │   ├── types/           # Socket event payload types
│   │   └── utils/           # Room code generator & custom error classes
│   └── tests/               # Vitest unit & multiplayer integration tests
├── .dockerignore
├── .env.example
├── docker-compose.yml
└── package.json
```

### Container Communication Architecture

1. **`postgres` (`postgres:16-alpine`)**: Persists PostgreSQL data in the `postgres_data` Docker volume and exposes health checks via `pg_isready`.
2. **`migrate` (`server/Dockerfile`, target `builder`)**: Waits until `postgres` is healthy, runs `npx prisma migrate deploy` and `node dist/prisma/seed.js`, and exits.
3. **`backend` (`server/Dockerfile`, target `production`)**: Starts `node dist/src/index.js` only after `postgres` is healthy and `migrate` succeeds. Exposes REST `/api/*`, Socket.IO `/socket.io/*`, and `/api/health`.
4. **`frontend` (`client/Dockerfile`, Nginx)**: Serves the compiled React SPA and proxies `/api/` and `/socket.io/` (including WebSocket `Upgrade` headers) to `http://backend:3001` over the internal `greeting-card-net` bridge network.

---

## Required Environment Variables

Create a root `.env` file from `.env.example` before running Docker Compose (never commit `.env` with real credentials):

```bash
cp .env.example .env
```

| Variable | Description | Example Placeholder |
|---|---|---|
| `POSTGRES_USER` | PostgreSQL username for Compose | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password for Compose | `change_me_local_password` |
| `POSTGRES_DB` | PostgreSQL database name | `greeting_card_game` |
| `POSTGRES_PORT` | Host port mapped to container `5432` | `5432` |
| `PORT` | Backend server port | `3001` |
| `BACKEND_PORT` | Host port mapped to backend `3001` | `3001` |
| `CLIENT_URL` | Allowed CORS origin matching browser URL | `http://localhost:5173` |
| `FRONTEND_URL` | Deployed frontend base URL for CORS & email links | `http://localhost:5173` |
| `SESSION_SECRET` | Secret key for HMAC token & session hashing | `replace_with_32+_char_random_secret` |
| `EMAIL_USER` | Gmail address used for SMTP authentication | `yourgmail@gmail.com` |
| `EMAIL_APP_PASSWORD` | 16-character Google App Password (with 2FA enabled) | `your_google_app_password` |
| `EMAIL_FROM` | Sender display name and Gmail address | `Greeting Card Game <yourgmail@gmail.com>` |
| `EMAIL_VERIFICATION_URL` | Frontend email verification route URL | `http://localhost:5173/verify-email` |
| `PASSWORD_RESET_URL` | Frontend password reset route URL | `http://localhost:5173/reset-password` |
| `DATABASE_URL` | Local Node dev PostgreSQL connection string | `postgresql://postgres:change_me_local_password@localhost:5432/greeting_card_game?schema=public` |
| `FRONTEND_PORT` | Host port mapped to Nginx `80` | `5173` |
| `VITE_API_URL` | Optional API base URL (empty for Nginx proxy) | `` |
| `VITE_SOCKET_URL` | Optional Socket.IO URL (empty for Nginx proxy) | `` |

For standalone local Node.js development (without Docker), also configure `server/.env` from `server/.env.example`.

---

## Running with Docker Compose

1. Create `.env` from `.env.example` and set `POSTGRES_PASSWORD` (and adjust `FRONTEND_PORT` / `POSTGRES_PORT` if local ports are already in use; keep `CLIENT_URL` matched to `http://localhost:<FRONTEND_PORT>`).

2. Build and start all services (`postgres`, `migrate`, `backend`, `frontend`):

```bash
docker compose up --build -d
```

3. Open `http://localhost:5173` (or your configured `FRONTEND_PORT`) in two separate browser tabs or windows to test multiplayer gameplay.

4. **View container logs**:

```bash
docker compose logs -f
docker compose logs -f backend frontend
```

5. **Run Prisma migrations manually (if needed)**:

```bash
docker compose run --rm migrate
```

6. **Stop containers**:

```bash
docker compose down
```

To stop and also remove the persistent PostgreSQL volume:

```bash
docker compose down -v
```

---

## Running Locally Without Docker

1. Install dependencies:

```bash
npm run install:all
```

2. Ensure PostgreSQL is running locally, create `greeting_card_game`, configure `server/.env`, and run migrations + seed:

```bash
npm --prefix server run prisma:generate
npx --prefix server prisma migrate deploy
npm --prefix server run prisma:seed
```

3. Start backend and frontend in separate terminals:

```bash
npm run dev:server
npm run dev:client
```

---

## Running Automated Tests

Unit tests (pure game engine):

```bash
npm --prefix server exec -- vitest run tests/engine.test.ts
```

Full test suite (unit + PostgreSQL + Socket.IO integration tests):

```bash
npm --prefix server test
```

---

## GitHub Actions CI/CD Pipeline

The workflow in `.github/workflows/ci-cd.yml` runs automatically on every `push` to `main` and every `pull_request` targeting `main`:

1. **`test-and-build` job**:
   - Provisions a `postgres:16-alpine` service container with health checks.
   - Restores cached `npm` dependencies for `server/` and `client/`.
   - Runs `npm ci` in both `server/` and `client/`.
   - Generates Prisma Client, applies `prisma migrate deploy`, and seeds the 50 greeting cards.
   - Runs strict TypeScript checks (`tsc --noEmit` on `server`, `tsc -b` on `client`).
   - Executes all Vitest unit and Socket.IO/PostgreSQL integration tests (`npm test`).
   - Builds both backend and frontend production bundles (`npm run build`).
2. **`docker-build` job** (runs after `test-and-build` succeeds):
   - Validates `docker compose config -q`.
   - Builds both `server/Dockerfile` (`target: production`) and `client/Dockerfile` (`target: production`) using Docker Buildx and GitHub Actions layer caching (`type=gha`).

---

## Deploying to Render

This repository includes [render.yaml](render.yaml) and production-ready backend/frontend configurations for Render.

### 1. PostgreSQL Database (Render Postgres)

Create a Render PostgreSQL instance (e.g. `greeting-card-db`) and copy its **Internal Database URL** (for the backend service).

### 2. Backend Service (Render Docker Web Service)

- **Environment / Runtime**: `Docker`
- **Root Directory**: `server`
- **Dockerfile Path**: `./Dockerfile`
- **Health Check Path**: `/api/health`
- **Migrations**: `RUN_MIGRATIONS=true` (default in container) runs `npx prisma migrate deploy` and `node dist/prisma/seed.js` automatically on startup via `server/docker-entrypoint.sh`. If you configure a separate Render Pre-Deploy Command (`npx prisma migrate deploy && node dist/prisma/seed.js`), set `RUN_MIGRATIONS=false`.
- **Environment Variables**:
  - `NODE_ENV=production`
  - `DATABASE_URL=<Render Postgres Internal Connection String>`
  - `FRONTEND_URL=<Your Render Static Site URL, e.g. https://greeting-card-frontend.onrender.com>`
  - `CLIENT_URL=<Your Render Static Site URL, e.g. https://greeting-card-frontend.onrender.com>`
  - `SESSION_SECRET=<Strong random secret string>`
  - `EMAIL_USER=<Your Gmail address, e.g. yourgmail@gmail.com>`
  - `EMAIL_APP_PASSWORD=<Your 16-character Google App Password>`
  - `EMAIL_FROM=<Greeting Card Game <yourgmail@gmail.com>>`
  - `EMAIL_VERIFICATION_URL=https://greeting-card-frontend.onrender.com/verify-email`
  - `PASSWORD_RESET_URL=https://greeting-card-frontend.onrender.com/reset-password`
  - `RUN_MIGRATIONS=true`
  - *(Render automatically injects `PORT`; the server binds `0.0.0.0:$PORT`.)*

### 3. Frontend Service (Render Static Site)

- **Root Directory**: `client`
- **Build Command**: `npm ci && npm run build`
- **Publish Directory**: `dist`
- **Environment Variables** (set before building):
  - `VITE_API_URL=<Your Render Backend URL, e.g. https://greeting-card-backend.onrender.com>`
  - `VITE_SOCKET_URL=<Your Render Backend URL, e.g. https://greeting-card-backend.onrender.com>`
- **SPA Routing (Rewrite Rule)**:
  Add a Rewrite rule in Render Dashboard (**Redirects/Rewrites**):
  - **Source**: `/*`
  - **Destination**: `/index.html`
  - **Action**: `Rewrite`
  *(Already configured in `render.yaml` so direct links and page refreshes on `/room/:roomCode`, `/verify-email`, and `/reset-password` work.)*

### 4. Email Provider Setup (Gmail SMTP with Nodemailer)

1. Enable **2-Step Verification** on the Google/Gmail account you want to send emails from.
2. Open your Google Account **Security → App passwords**, generate a new App Password (16 characters), and store it in `EMAIL_APP_PASSWORD`.
3. Set `EMAIL_USER=yourgmail@gmail.com` and `EMAIL_FROM=Greeting Card Game <yourgmail@gmail.com>`.
4. The backend connects via Nodemailer to `smtp.gmail.com` on port `465` with `secure: true` (TLS). Never commit `EMAIL_APP_PASSWORD` or `.env` files to GitHub.
