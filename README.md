# Greeting Card Game — Two-Player Real-Time Multiplayer

A full-stack, real-time two-player digital greeting card game built with React, TypeScript, Tailwind CSS, Express, Socket.IO, PostgreSQL, and Prisma ORM.

Each player starts with an independently shuffled 50-card pack featuring **Tollywood Heroes**, **Tollywood Heroines**, and **Animated Characters**. Players take turns drawing cards onto their bench. When a player places a card whose character matches the opponent's active bench card, they win the round, collect **only the two displayed bench cards**, and both benches clear for the next draw.

---

## Prerequisites

- **Node.js** `>= 20.x` (tested on Node 24)
- **npm** `>= 10.x`
- **PostgreSQL** `>= 15.x` running locally on port `5432`
- **Git**

---

## Project Structure

```text
GreetingCard/
├── client/                  # React + TypeScript + Vite + Tailwind CSS + Socket.IO Client
│   ├── public/cards/        # Local SVG character card illustrations
│   └── src/
│       ├── components/      # PlayerZone, CardPackStack, GreetingCardView, WaitingRoom, MatchNotification
│       ├── hooks/           # useGameRoom real-time Socket.IO & reconnection hook
│       ├── pages/           # HomePage, GameRoomPage
│       ├── services/        # REST API client & Socket.IO singleton
│       ├── store/           # React Context game store
│       ├── styles/          # Tailwind CSS + card/match animations
│       └── types/           # Shared frontend TypeScript types
├── server/                  # Node.js + Express + TypeScript + Socket.IO + Prisma
│   ├── prisma/
│   │   ├── schema.prisma    # PostgreSQL schema (GameRoom, GamePlayer, Card, GameMatch, PlayerCard)
│   │   └── seed.ts          # Seeds 50 greeting cards across 10 iconic characters
│   ├── src/
│   │   ├── controllers/     # REST route handlers
│   │   ├── game/            # Pure game engine (deck, rules, turn validation, matching)
│   │   ├── middleware/      # Centralized error handling
│   │   ├── prisma/          # Prisma client singleton
│   │   ├── routes/          # Express routers
│   │   ├── services/        # Room & transactional game state services
│   │   ├── socket/          # Socket.IO server & event handlers
│   │   ├── types/           # Socket event payload types
│   │   └── utils/           # Room code generator & custom error classes
│   └── tests/               # Vitest unit & multiplayer integration tests
├── .env.example
└── package.json
```

---

## Installation

1. Install dependencies for both backend and frontend:

```bash
npm run install:all
```

Or individually:

```bash
npm --prefix server install
npm --prefix client install
```

---

## Environment Variables

Copy `.env.example` into `server/.env` (never commit `.env` with real credentials):

```env
PORT=3001
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/greeting_card_game?schema=public"
```

Optionally copy `client/.env.example` to `client/.env` if running on non-default ports:

```env
VITE_API_URL=http://localhost:3001
VITE_SOCKET_URL=http://localhost:3001
```

---

## PostgreSQL Setup & Migrations

1. Ensure PostgreSQL is running locally and create the database:

```sql
CREATE DATABASE greeting_card_game;
```

2. Generate the Prisma client, run database migrations, and seed the 50-card catalog:

```bash
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate
npm --prefix server run prisma:seed
```

---

## Running Locally

Start the **backend** in terminal 1:

```bash
npm run dev:server
```

The backend runs on `http://localhost:3001`.

Start the **frontend** in terminal 2:

```bash
npm run dev:client
```

The frontend runs on `http://localhost:5173` (with Vite proxying `/api` and `/socket.io` to port `3001`).

---

## Testing Multiplayer Gameplay in Two Browser Sessions

1. Open **Browser Window 1** (normal Chrome/Edge window) and visit `http://localhost:5173`.
2. Click **Create Room**. Copy the 6-character room code shown on the Waiting Room screen (e.g., `AB1234`).
3. Open **Browser Window 2** in an **Incognito / Private window** (so it has an independent `localStorage` session token) and visit `http://localhost:5173`.
4. Click **Join Room**, enter the 6-character room code, and click **Join**.
5. Both windows immediately transition into the synchronized game board:
   - Each player sees their 50-card pack (`Pack: 50`, `Collected: 0`).
   - **Player 1** starts by clicking/tapping their card pack.
   - Turns strictly alternate between Player 1 and Player 2.
   - When a drawn card matches the character on the opponent's bench, a **Match Detected** banner appears, **only the 2 displayed bench cards** are collected into the winner's `Collected` pile, both benches clear, and remaining packs remain untouched.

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

## Game Rules & Assumptions (Phase 1)

- Configurable rules live in `server/src/game/rules.ts`.
- **Bench Comparison (`continuous_bench`)**: Turns alternate strictly (`1 -> 2 -> 1 -> 2`). Drawing a card moves any prior unmatched card on that player's own bench to `DISCARDED`, places the newly drawn card on the bench, and compares its `characterId` against the opponent's displayed bench card. This allows either Player 1 or Player 2 to win rounds by placing a matching card.
- **Bench-Only Collection**: On a match, an atomic Prisma transaction moves **only** the 2 displayed bench cards to `COLLECTED` (`collectedByPlayerId = roundWinnerId`), clears both benches, and never transfers cards from either player's remaining pack.
