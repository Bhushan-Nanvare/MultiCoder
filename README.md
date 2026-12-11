<h1 align="center">MultiCoder</h1>

<p align="center">
  A real-time collaborative code editor — multi-file projects, a live shell, sandboxed execution in 13 languages, and a full GitHub round trip.
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-18-087EA4?logo=react&logoColor=white">
  <img alt="Node" src="https://img.shields.io/badge/Node-20-5FA04E?logo=nodedotjs&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-Prisma-4169E1?logo=postgresql&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-76%20passing-success">
</p>

---

Open a room URL in two browsers and you are editing the same project: both carets move, the file tree stays in sync, the terminal is live, and pressing **Run** streams the same output to everyone. Conflicts are resolved by Operational Transformation, not by last-write-wins — and every keystroke a client sends is re-validated on the server before it is allowed into the document.

Roughly **12,500 lines of strict TypeScript**, no scaffolding template, built as a single full-stack project.

**30-second tour of the interesting parts:** [realtime access control](backend/src/realtime/shareDbAccess.ts) · [multi-file OT document](backend/src/realtime/documentHelpers.ts) · [per-room terminal sessions](backend/src/services/terminalService.ts) · [fast-forward-only GitHub push](backend/src/github/commitService.ts) · [Monaco ↔ ShareDB binding](frontend/src/realtime/monacoShareDbBinding.ts)

## What it does

| | |
| --- | --- |
| **Live multi-file editing** | Each room is a real project — hierarchical file tree, tabs, entry-point selector, add/rename/delete — synced as a single ShareDB JSON0 document, so structural changes compose cleanly with concurrent text edits |
| **Multi-cursor presence** | Remote carets and selections, with the room's participants shown in a presence bar |
| **Integrated terminal** | A real PTY per user per room, streamed to [xterm.js](https://xtermjs.org) over its own authenticated WebSocket; the room's files are materialised into a workspace directory first, so `ls`, `git`, `python main.py` all behave. Local development only — see [limitations](#known-limitations) |
| **Sandboxed execution, 13 runtimes** | Node, Python, TypeScript, Java, C, C++, Go, Rust, PHP, Ruby, C#, Swift, Kotlin via self-hosted [Piston](https://github.com/engineer-man/piston). Run the whole project or just the open file; output is broadcast to every peer with a "Run by @user" attribution |
| **GitHub import** | Connect your account (separate `public_repo` consent, not bundled into sign-in), pick a repo, and its files replace the room's project live in every open window |
| **GitHub push** | Commits the room back to its linked branch through the Git Data API. Fast-forward only: if the branch moved, the push is refused instead of clobbering someone's work |
| **Room chat** | A per-room message panel carried by a second ShareDB collection — it persists, needs no extra endpoints, and cannot be spoofed (the server rejects any message whose author isn't the sender) |
| **Roles & visibility** | Owner sets `private` / `link-edit` / `link-view` and invites editors by GitHub username; enforced on REST, WebSocket upgrade *and* every OT op |
| **History** | Manual snapshot save and restore, broadcast to all open editors, with retention pruning |
| **Export** | Download the whole room as a ZIP, built client-side |

## Engineering highlights

These are the problems that took the longest to get right.

- **A collaborative editor is a security surface.** Anyone with a link can send ops, so the ShareDB [`commit` middleware](backend/src/realtime/shareDbAccess.ts) re-validates the resulting document on *every* op — file count, path shape, byte size, entry point, `meta` size, run attribution — and refuses client-side document creation or deletion. Presence channels require read access, presence payloads must match the signed-in user, and client queries are rejected outright. The UI hides buttons; the server is what actually says no.
- **Multi-file OT, not a shared textarea.** One JSON0 document per room (`{ version, entryPoint, files: { path: { content, language? } }, meta? }`). Adding, renaming and deleting files are atomic JSON0 ops, which means they compose with in-flight text edits instead of fighting them. The [Monaco binding](frontend/src/realtime/monacoShareDbBinding.ts) detects structural ops and reloads the affected buffer, which is what makes snapshot restore visible to everyone instantly.
- **Pushing to GitHub without losing work.** [`commitService`](backend/src/github/commitService.ts) reads the ref, compares it to the SHA the room was synced from, and bails with a `409` *before* writing anything; only then does it create blobs → tree (on `base_tree`) → commit → `updateRef`. If the tree is unchanged it short-circuits rather than making an empty commit.
- **A terminal per person, per room.** Each session gets its own PTY on a second authenticated WebSocket, and the room's ShareDB document is materialised into a workspace directory first, so the shell sees real files rather than a simulation. Sessions are keyed `roomId:userId`, reused on reconnect, and reaped after inactivity.
- **Third-party tokens are encrypted at rest.** GitHub access tokens are stored AES-256-GCM (`iv.tag.ciphertext`) under a key from the environment; losing the database does not leak anyone's repositories.
- **One command to run everything.** `docker compose up` brings up Postgres, the API, the Vite dev server and the Piston sandbox with hot reload intact — bind mounts for source, named volumes for `node_modules`, migrations on boot.

## Architecture

```mermaid
flowchart TD
    subgraph browser["Browser — React 18 + Vite"]
        UI[Dashboard & room UI]
        MON[Monaco editor]
        XT[xterm.js]
    end

    subgraph api["Node 20 — Express + ShareDB"]
        REST["REST routes → services → repositories"]
        SDB["ShareDB backend<br/>json0 OT + access middleware"]
        PTY["PTY session manager"]
    end

    PG[("PostgreSQL<br/>app tables + OT ops/snapshots")]
    PIS["Piston<br/>sandboxed execution"]
    GH["GitHub REST + Git Data API"]

    UI -->|"HTTPS /api"| REST
    MON <-->|"WS /sharedb"| SDB
    XT <-->|"WS /terminal"| PTY
    REST --> PG
    SDB --> PG
    REST --> PIS
    REST --> GH
    PTY -.->|"room files → workspace"| SDB
```

Both WebSocket endpoints authenticate on upgrade from the HTTP-only session cookie and check the browser `Origin` against the CORS allowlist.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React 18, Vite, TypeScript, Monaco, xterm.js, react-router | Monaco is the editor VS Code uses; xterm.js is the terminal VS Code uses |
| Realtime | ShareDB (json0 OT) over `ws`, `reconnecting-websocket` | OT gives correct convergence for structured documents, not just plain text |
| Backend | Node 20, Express, TypeScript (strict, ES2022, NodeNext) | Layered: routes → services → repositories, no business logic in handlers |
| Database | PostgreSQL via Prisma, `sharedb-postgres` for OT storage | One database for app tables and OT history; restarts don't wipe projects |
| Auth | GitHub OAuth 2.0 (hand-rolled, no Passport) + JWT in an HTTP-only cookie | Verified on REST calls *and* WebSocket upgrades |
| Execution | Self-hosted Piston + `node-pty` for interactive shells | Piston for one-shot runs, PTY for a real terminal |
| Hardening | helmet, CORS allowlist, zod on every body, pino with redaction, per-user rate limits | — |
| Tooling | Docker Compose (dev + prod), Vitest, Prisma Migrate, Render/Vercel blueprints | — |

## Run it

**Prerequisites:** Docker Desktop and a [GitHub OAuth app](https://github.com/settings/developers) with callback `http://localhost:8080/auth/github/callback`.

```bash
git clone https://github.com/Bhushan-Nanvare/MultiCoder.git
cd MultiCoder
cp backend/.env.example backend/.env    # fill in the four required values
docker compose up --build
```

Open **http://localhost:5173**, sign in with GitHub, create a room, and share the URL. The API is on `http://localhost:8080`; `backend/src` and `frontend/src` are mounted into the containers, so hot reload works as if you had run the dev servers yourself. Migrations run automatically on boot.

```bash
docker compose up -d --build               # background
docker compose logs -f backend             # follow one service
docker compose up postgres backend frontend  # skip the Piston image (large first pull)
docker compose down                        # stop
docker compose down -v                     # stop and wipe the local database
```

<details>
<summary><b>Without Docker (two terminals)</b></summary>

You'll need Node 20+, npm 10+, and a Postgres — a free [Neon](https://neon.tech) project is the quickest.

```bash
(cd backend && npm install)
(cd frontend && npm install)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cd backend && npx prisma migrate dev
```

Generate a JWT secret with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`, then:

```bash
cd backend  && npm run dev    # → http://localhost:8080
cd frontend && npm run dev    # → http://localhost:5173
docker compose up -d piston   # optional, enables the Run button
```

The in-browser terminal spawns a PTY on the machine running the backend, so outside Docker it is your own shell. Treat that as a local-development convenience, not a sandbox.

</details>

## Tests

```bash
npm test        # repo root — forwards into both packages
```

76 tests, 9 files, no network or database required:

| Suite | Covers |
| --- | --- |
| [`access.test.ts`](backend/tests/access.test.ts) | visibility, roles, room-mode gating |
| [`documentHelpers.test.ts`](backend/tests/documentHelpers.test.ts) | OT document validation — the rules the commit middleware enforces |
| [`chat.test.ts`](backend/tests/chat.test.ts) | chat ACLs and impersonation (asserts on stored state, because a rejected op rolls back silently) |
| [`githubImport.test.ts`](backend/tests/githubImport.test.ts) · [`githubPush.test.ts`](backend/tests/githubPush.test.ts) | file selection, binary detection, entry-point choice, fast-forward refusal |
| [`secrets.test.ts`](backend/tests/secrets.test.ts) | AES-256-GCM round trip, tamper detection |
| [`pistonFiles.test.ts`](backend/tests/pistonFiles.test.ts) | execution payload, including basename collisions |
| [`monacoShareDbBinding.test.ts`](frontend/tests/monacoShareDbBinding.test.ts) · [`exportZip.test.ts`](frontend/tests/exportZip.test.ts) | editor binding incl. snapshot restore, ZIP export |

The root `package.json` has no dependencies — it only forwards `test`, `typecheck`, `build`, `migrate` and `migrate:status` into `backend/` and `frontend/`, which stay independent npm projects. Run `npm run migrate` after pulling changes that add a migration — it applies them with the backend's own Prisma, which `npx prisma` at the repo root does not.

## Project layout

```
MultiCoder/
├── backend/                    Express API + ShareDB realtime server
│   ├── prisma/                 schema + migrations (app tables and OT tables)
│   └── src/
│       ├── auth/               OAuth, JWT, cookies, user repo/service
│       ├── execution/          Piston client + ExecutionService
│       ├── github/             OAuth connect, import, commit/push
│       ├── http/               app, routes, middleware
│       ├── realtime/           ShareDB backend, access middleware, ws server
│       ├── rooms/              rooms, members, access rules
│       ├── services/           terminal sessions + workspace file sync
│       ├── websocket/          terminal WebSocket server
│       └── index.ts            composition root
├── frontend/                   React + Vite + Monaco client
│   └── src/
│       ├── components/         editor, project (file tree/tabs), terminal, chat, history
│       ├── realtime/           ShareDB connection, Monaco binding, project ops
│       ├── pages/              Login, Dashboard, Room
│       └── utils/              file tree builder, file icons, language detection
├── docs/                       PRD, engineering rules, implementation roadmap
├── docker-compose.yml          local dev stack (Postgres, API, Vite, Piston)
├── docker-compose.prod.yml     self-hosted production stack (adds nginx)
└── render.yaml                 Render blueprint for the backend
```

<details>
<summary><b>API reference</b></summary>

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/health` | — | Liveness probe |
| `GET` | `/auth/github` | — | Starts OAuth (302 + state cookie) |
| `GET` | `/auth/github/callback` | — | Sets the session cookie, redirects to the dashboard |
| `POST` | `/auth/logout` | — | Clears the session cookie |
| `GET` | `/api/user/me` | ✅ | Current user |
| `POST` | `/api/rooms` | ✅ | Create a room (`name`, `language`, `templateId`, `visibility`) |
| `GET` | `/api/rooms/templates` | ✅ | Starter project templates |
| `GET` | `/api/rooms` | ✅ | Rooms you own or were invited to |
| `GET` | `/api/rooms/:id` | optional | `private` is owner/editors only; `link-view` allows anonymous reads |
| `PATCH` | `/api/rooms/:id` | ✅ | Owner updates visibility |
| `DELETE` | `/api/rooms/:id` | ✅ | Owner deletes the room |
| `GET` `POST` | `/api/rooms/:id/members` | ✅ | List / invite editors by GitHub username |
| `DELETE` | `/api/rooms/:id/members/:userId` | ✅ | Owner removes an editor |
| `POST` `GET` | `/api/rooms/:id/snapshots` | ✅ | Snapshot the live document / list snapshots |
| `GET` `DELETE` | `/api/rooms/:id/snapshots/:sid` | ✅ | Snapshot detail / delete |
| `POST` | `/api/rooms/:id/snapshots/:sid/restore` | ✅ | Restore into the live document (broadcast) |
| `POST` | `/api/execute` | ✅ 10/min | Run the project or a single file |
| `GET` | `/api/github/status` | ✅ | Whether a repository scope is connected |
| `GET` | `/api/github/connect` | ✅ | Redirects for `public_repo` consent |
| `DELETE` | `/api/github/connection` | ✅ | Forgets the stored token |
| `GET` | `/api/github/repos` | ✅ 20/min | Your repositories |
| `POST` | `/api/github/import` | ✅ 20/min | Replace a room's project from a repo (owner only) |
| `POST` | `/api/github/push` | ✅ 20/min | Commit the room to its branch (owner only, `409` if the branch moved) |
| WS | `/sharedb` | optional | Anonymous reads for `link-view`; invalid JWT still `401`; `Origin` must be allowlisted |
| `GET` | `/api/config` | — | Which optional features this server has on |
| WS | `/terminal?roomId=` | ✅ edit | One PTY per user per room; `403` without edit access or when the terminal is off |

Every error response is `{ error: { code, message, details? } }`.

</details>

<details>
<summary><b>Environment variables</b></summary>

### `backend/.env`

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | **yes** | — | Postgres connection string |
| `JWT_SECRET` | **yes** | — | 32+ chars; rotating it invalidates every session |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | **yes** | — | From your GitHub OAuth app |
| `NODE_ENV` | no | `development` | `development` / `test` / `production` |
| `PORT` / `HOST` | no | `8080` / `0.0.0.0` | HTTP + WS listener |
| `LOG_LEVEL` | no | `info` | pino level |
| `CORS_ORIGINS` | no | `http://localhost:5173` | Comma-separated allowlist, also applied to WS upgrades |
| `FRONTEND_URL` | no | `http://localhost:5173` | Post-OAuth redirect target |
| `JWT_EXPIRES_IN` | no | `7d` | ms-format duration |
| `OAUTH_CALLBACK_URL` | no | `http://localhost:8080/auth/github/callback` | Must match the OAuth app exactly |
| `PISTON_BASE_URL` | no | `http://localhost:2000/api/v2` | Piston v2 API base |
| `TOKEN_ENCRYPTION_KEY` | no | — | 32 random bytes, base64. Unset disables GitHub import/push |
| `SHAREDB_STORAGE` | no | `postgres` | `memory` is a throwaway store wiped on restart |
| `TERMINAL_ENABLED` | no | on in dev, **off** in production | The terminal is an unsandboxed shell on the API host |

### `frontend/.env`

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8080` | REST base URL |
| `VITE_WS_URL` | `ws://localhost:8080/sharedb` | ShareDB endpoint |

</details>

<details>
<summary><b>Deploying</b></summary>

**Managed (free tiers):** the terminal and the Run button are both off here — Render can't host Piston or a sandboxed shell. Backend on Render via [`render.yaml`](render.yaml) (**New → Blueprint**), frontend on Vercel with **Root Directory = `frontend`**, Postgres on Neon. Set `VITE_API_URL` and `VITE_WS_URL` (`wss://`, no trailing slash) on Vercel, and the `sync: false` secrets on Render — including a second GitHub OAuth app whose callback points at the Render URL.

Cookies are `sameSite: 'none'; secure: true` automatically when `NODE_ENV=production`, which is required because the frontend and API are on different origins.

**Self-hosted:** [`docker-compose.prod.yml`](docker-compose.prod.yml) runs Postgres, the API, an nginx-served frontend build, Piston and a proxy on one host. [`deploy-production.sh`](deploy-production.sh) builds the images (including the terminal sandbox image from [`backend/Dockerfile.terminal`](backend/Dockerfile.terminal)), applies migrations and brings the stack up. This is the only setup where the Run button and the terminal work in production, since Render can't host Piston or privileged containers.

</details>

## Known limitations

Written down so they aren't a surprise in a code review:

- **The terminal is off in production, deliberately.** Sessions are plain `node-pty` shells on the API host, which inherit the server's environment — fine on your own machine, a full compromise on a public URL. So `TERMINAL_ENABLED` defaults to off whenever `NODE_ENV=production`, and the WebSocket upgrade additionally requires edit access to the room. A container-per-session manager with memory/CPU caps and `NetworkMode: none` is written ([`dockerTerminalService.ts`](backend/src/services/dockerTerminalService.ts)) but not wired up; finishing it is what the hosted terminal is waiting on, and it needs a host that gives the API a Docker socket, which Render does not.
- **Terminal edits don't flow back into the document.** Files are synced room → workspace at session start; the reverse watcher is written but disabled, so a file you create in the shell won't appear in the editor.
- **Pushing never deletes.** Commits are built on the repository's existing tree, so files deleted in a room stay in the repo and a rename leaves both copies. Deliberate — it keeps binaries and never-imported files safe — but a room is not a mirror of its branch.
- **A moved branch means re-importing.** There is no merge; if someone pushes first, the room's push is refused.
- **Rate limits are per process.** They live in an in-memory map, so a second instance doubles the effective limit.
- **Sign-in needs one shared domain.** On Vercel + Render the session cookie is third-party, so Safari and strict-mode Firefox drop it. Serving both from subdomains of one domain fixes it.
- **No replay.** Every op is stored with a timestamp, so stepping through how a solution was written is possible, but it isn't built.
- **Mobile is untested.** The room layout assumes a desktop-width screen.
- **Tests cover logic, not wiring.** Access rules, document validation, chat ACLs, the GitHub paths and the editor binding are tested; HTTP routes and React components are not.

## Docs

- [`docs/prd.txt`](docs/prd.txt) — the original product requirements this was built against
- [`docs/engineering-rules.txt`](docs/engineering-rules.txt) — the engineering rules the codebase follows
- [`docs/plan-b-implementation.md`](docs/plan-b-implementation.md) — multi-file project roadmap
