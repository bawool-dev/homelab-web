# AGENTS.md — BW.lab (`homelab-web`) Engineering & Verification Guide

This file defines repository-wide rules, invariants, and verification commands for AI coding agents and contributors working on `BW.lab`.

## 1. Project Overview & Stack
- **Architecture:** Self-hosted portfolio, IT Lab tech blog, public RAG AI buddies (`buggy`, `lumo`, `pip`), and an isolated private admin AI assistant (`루이`) running on Proxmox VE (`VM 100` web stack + private LAN `CT 101` local LLM).
- **Backend (`backend/`):** Java 21 LTS (`eclipse-temurin:21-noble`), Spring Boot `4.2.1` (Spring Framework 7 · Spring Security 7 · Hibernate 7 · Jackson 3 `tools.jackson.*`), Flyway (`V1~V4`, 10 tables), MariaDB `11.4`, Gradle `9.9.4`.
- **Frontend (`frontend/`):** React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, React Markdown (`rehype-sanitize`), Vitest.
- **Infra / Edge (`infra/`, `docker-compose*.yml`):** Nginx 1.27, Cloudflare Proxy (`Full strict`) · Access · Workers (`offline-fallback-worker.js`), GitHub Actions CI + GHCR unidirectional Pull CD (`docker-compose.ghcr.yml`, `infra/scripts/pull-deploy.sh`).

## 2. Non-Negotiable Engineering & Security Invariants
1. **Public vs Private AI Isolation (Zero-Leak):**
   - Public RAG (`HomelabRagContextBuilder`) may only query `PUBLISHED` posts, `visible=true` projects, and public profile fields. Never inject `Diary`, `Schedule`, or `Todo` repositories into public AI paths.
   - Admin private AI (`/api/v1/admin/ai/**`) must never write to public `ai_query_log`, must remain behind Spring Security + CSRF, and must clear `sessionStorage` (`bwlab:louis-chat:v1`) on logout and 401 expiration.
   - In `AdminAiAssistantService`, keep Louis's display name as `루이` and address the admin using positive Korean phrasing (`형` / `형아`).
2. **SSE & Concurrency Safety:**
   - Never hold `@Transactional` across LLM HTTP streaming calls.
   - Always reserve the initial `:open` SSE comment on `SseEmitter` before submitting virtual-thread workers so headers commit synchronously on the request thread, and register `onTimeout`/`onError`/`onCompletion` before `submit()`.
   - Keep `Semaphore` permit release guaranteed in `finally` blocks and guard `sendMeta`/`sendDelta` with `cancelled || finished`.
3. **Database & Schema Discipline:**
   - Manage all DDL strictly via Flyway (`backend/src/main/resources/db/migration/V*__*.sql`) with `ddl-auto: validate` in production.
   - Use explicit `columnDefinition` (no `@Lob`) and `@Enumerated(EnumType.STRING)` on JPA entities so H2 and MariaDB 11.4 stay aligned.
   - Use half-open ranges (`>= start AND < end + 1 day`) for `DATETIME(0)` date filtering, `@Modifying` queries for `view_count` updates (preserving `updated_at`), and `@Lock(PESSIMISTIC_WRITE)` for login failure lockouts.
4. **Frontend & Markdown Safety:**
   - Preserve `rehype-sanitize` and block `javascript:`, `data:`, `vbscript:`, and protocol-relative (`//`) URLs in `MarkdownViewer`.
   - Validate restored `sessionStorage` schemas defensively before rendering links or citations.
5. **Shell Scripts & Secrets Hygiene:**
   - Never commit `.env`, private keys, certificates, or real home/LAN IP addresses.
   - Never use `source .env` in `infra/scripts/*.sh`; use the safe `read_env_var` parser, `umask 077` for backups, and **LF** line endings (no CRLF) on all `.sh` files and `backend/gradlew`.
6. **Public-Repo CD Security:**
   - Never attach `packages: write` or self-hosted runners to `pull_request` triggers. Keep `publish-images` strictly gated on `push` to `main` after all CI test jobs pass.

## 3. Required Verification Commands
Run the affected suite(s) before committing. On Windows PowerShell with restricted script policy, use `npm.cmd` and `.\gradlew.bat`.

```bash
# Backend integration tests (48 tests, matching GitHub Actions locale/timezone)
cd backend
JAVA_TOOL_OPTIONS="-Duser.timezone=UTC -Duser.language=en -Duser.country=US" ./gradlew test --no-daemon

# Frontend type-check, Vitest regression tests (51 tests), and production build
cd frontend
npm run typecheck && npm test && npm run build

# Cloudflare Workers edge fallback tests (12 tests)
node --test infra/cloudflare/offline-fallback-worker.test.mjs
```

## 4. Context & Multi-PC Handoff Workflow
- Read `docs/CONTEXT.md` and `docs/HANDOFF.md` at the start of a new session to restore architecture context and pending tasks.
- Reference `docs/ERD.md` (10 tables) and `docs/OPERATIONS.md` when touching schema or deployment configs.
- When finishing a milestone or multi-file change, update `docs/CONTEXT.md` / `docs/HANDOFF.md` (and sync the Notion `HomeLab` workspace when Notion MCP is connected), clearly separating completed code changes from pending home-server deployment steps.
