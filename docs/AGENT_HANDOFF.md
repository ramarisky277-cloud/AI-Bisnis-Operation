# AIBO — Agent Operational Handoff Guide (`AGENT_HANDOFF.md`)

- **Document Status:** Draft v1.0 *(Operational Handoff — Aligned with `LCK-01`–`LCK-39`)*
- **Product:** AIBO — Artificial Intelligence Bisnis Operasional
- **Audience:** All 4 team members and every Google Antigravity AI coding agent session collaborating in the AIBO repository
**Relationship to `docs/AI_AGENT_GUIDELINE.md`:** This document is the **operational collaboration and execution playbook** (team workflow, Human-in-the-Loop gates, Git/PR rules, and reporting standards). It **complements** `docs/AI_AGENT_GUIDELINE.md` (which defines detailed domain constraints, coding standards, and feature-level prohibitions) and does **not** replace or duplicate it.

---

## A. Project Identity

### 1. Product Overview
**AIBO (Artificial Intelligence Bisnis Operasional)** is a multi-tenant SaaS operational assistant powered by Artificial Intelligence for supermarket operations. Its core loop follows three non-negotiable product principles:
- **Data Before AI (`LCK-05`):** All KPIs, sales totals, stock balances, and 7-day/30-day/days-of-supply calculations are computed deterministically by the backend. Gemini interprets summaries and drafts recommendations—never invents numbers.
- **Human in the Loop (`LCK-06`):** High-impact operational actions (such as Purchase Order approval/sending, voiding completed sales, return approvals, and stock adjustments) require explicit approval from an authorized human role.
- **Closed Loop Execution (`LCK-06`, `LCK-31`):** Approved actions are tracked through Missions (`missions` & `mission_actions`) until confirmed or explicitly closed. Outbound WhatsApp delivery never equals supplier confirmation.

### 2. Locked MVP Scope & Baseline Metrics
- **Tenancy Model (`LCK-12`, `LCK-13`, `LCK-14`):** Strictly `1 tenant = 1 supermarket location` (no multi-branch) and `1 tenant user account = 1 tenant` (no tenant switcher). `System Administrator` uses separate authentication, separate platform schema (`platform.*`), and controlled audited break-glass only.
- **Core Modules (`LCK-09`):** 7 primary tenant navigation areas (`Dashboard`, `Inventory`, `Kasir`, `Sales`, `Missions`, `Reports`, `Settings`), plus contextual AI Chat, Morning Brief, onboarding/imports, subscriptions (`Basic`/`Pro`/`Enterprise`, 7-day grace period), and per-tenant WhatsApp Business Cloud API.
- **Technical Baseline (`LCK-01`–`LCK-39`):**
  - **Stack:** Next.js `16.5.3` (App Router + `proxy.ts`), TypeScript `5.9.3`, Tailwind CSS `4.3.5`, Supabase PostgreSQL + Supabase Auth (Server-Managed Pola A via `@supabase/ssr@0.12.7`) + Supabase Storage (4 private buckets, 0 public bucket), `postgres@4.3.0` (`aibo_app` `NOBYPASSRLS`), `@google/genai@3.12.0` (`gemini-3.8-flash` / `gemini-3.5-flash-lite`), `zod@4.6.7`, Upstash Redis HTTP/REST, `tus-js-client@4.3.1` (`> 6 MB`).
  - **Locked Footprint:** **41 MVP database tables** (`38` in `public`, `3` in `platform`), **100 REST endpoints** under `/api/v1/*`, **4 private Storage buckets** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`), and **0 mandatory pre-coding blockers**.
- **Explicit Out-of-Scope (Do Not Build):** Multi-branch management, multi-tenant user switching, cashier shifts (`cashier_shifts` / `shift_id`), POS split payments, automated POS payment gateway integration (QRIS is manual non-cash per `LCK-22`), accounting integrations, public Storage buckets, and automatic AI tool/function calling to DB/POS/PO/WhatsApp.

### 3. Development & Competition Context
- **Delivery Mode:** Web development competition built via structured **agent-assisted development (vibe coding)**.
- **Team Topology:** **4 human developers**, each using **Google Antigravity**, collaborating inside **one existing shared private GitHub repository** managed by the Team Lead (Repository Administrator).
- **Competition Discipline:** Speed never overrides security, multi-tenant isolation, or locked product contracts. Mocked shortcuts may never be presented as completed production functionality.

---

## B. Documentation Authority

### 1. Domain-Based Documentation Authority
Authority across AIBO documentation is organized **by domain**, not by a linear hierarchy that allows one technical document to override another:

- **Locked Cross-Cutting Decisions:**
  - `drafts/DECISION_LOG_DRAFT.md` — Authoritative source for all locked decisions (`LCK-01`–`LCK-39`) and explicit latest Product Owner approvals. **Locked `LCK` decisions bind every document in the repository.**
- **Product & Architecture Foundations:**
  - `docs/PRD.md` — Authoritative source for product requirements, MVP scope, and acceptance criteria.
  - `docs/AIBO_ARCHITECTURE_Draft_v1.0.md` — Authoritative source for system architecture boundaries and core data flows.
- **Domain-Specific Technical Specifications (each authoritative within its own domain):**
  - `docs/TECH_SPEC.md` — Runtime, exact dependencies, and technical implementation standards.
  - `docs/DATABASE_SCHEMA.md` — Database schema (41 MVP tables), constraints, and RLS specifications.
  - `docs/API_SPEC.md` — REST `/api/v1` API contracts (100 endpoints), Zod DTO standards, pagination, rate limits, and upload presign contracts.
  - `docs/SECURITY.md` — Security architecture, authentication, authorization, tenant isolation, Storage/Redis security, secrets, and audit logging.
  - `docs/UI_UX_GUIDELINE.md` — UI/UX design, Bahasa Indonesia copy conventions (`LCK-11`), layouts, states, and accessibility.
  - `docs/DEPLOYMENT.md` — Environments, prerequisites, environment variables, and deployment procedures.
  - `docs/AI_AGENT_GUIDELINE.md` — Coding constraints and domain-specific prohibitions for AI coding agents.
  - `docs/AGENT_HANDOFF.md` — Team collaboration workflow, approval authority, and agent operational protocol.

**Binding Authority Rules:**
- Locked `LCK-01`–`LCK-39` decisions bind all documents without exception.
- Domain documents **must not** replace or override the authority of another domain document.
- The order in which documents are listed above is **not** permission to ignore any other domain specification.

> **Filename Stability Rule:** `drafts/DECISION_LOG_DRAFT.md` and `docs/AIBO_ARCHITECTURE_Draft_v1.0.md` carry `Baseline v1.0` status despite `"Draft"` in their filenames. **Do not rename them**—cross-document references depend on their exact paths.

### 2. Conflict Handling Protocol
- Never silently pick one document over another when a contradiction appears.
- Stop affected work immediately, cite the exact file names, sections, and conflicting statements, explain the impact, and request human clarification before proceeding.
- No technical specification may override locked `LCK-01`–`LCK-39` decisions.

### 3. Status of Locked & Open Decisions
- **Locked (`39` items — `LCK-01`–`LCK-39`):** Binding and final. Agents may **not** reopen, weaken, or alter their substance without explicit Owner approval.
- **Open (`18` items — `0` Mandatory Pre-Coding, `18` Deferrable):**
  - Remaining open items (`PBR-06`–`PBR-12`, `URT-05`, `DBM-07`, `DBM-08`, `API-04`, `API-06`, `AIB-03`, `AIB-04`, `INF-03`–`INF-06`) are **deferrable** and **must not** be treated as blockers for foundational scaffolding or core MVP modules.
  - Agents must **not** silently convert any `OPEN` item into a permanent business, legal, or commercial decision (e.g., never invent legal retention periods for `DBM-08` or commercial package pricing/quotas for `PBR-12`). Where a temporary technical default is needed to build an unrelated module, isolate it behind configuration, document the assumption, and flag it in the task report.

---

## C. Agent Responsibilities and Authority Boundaries

### 1. What Antigravity Agents Own
- Reading all relevant specification files before proposing or editing code.
- Designing small, reviewable, spec-compliant implementation plans for assigned tasks.
- Writing clean, strictly typed TypeScript, Zod DTO schemas, SQL migrations (when explicitly tasked and approved), Route Handlers, UI components, and automated tests aligned with `docs/AI_AGENT_GUIDELINE.md`.
- Running verification checks (lint, typecheck, unit/integration/RLS/security tests, build) and reporting exact factual results.
- Flagging regressions, spec gaps, missing environment variables, or cross-branch conflicts immediately.

### 2. Strict Authority Boundaries
Agents act strictly as **engineering assistants**, never as product owners or security approvers. An agent **must never**:
- Invent product features, extra tables beyond the 41 MVP tables, extra endpoints beyond the 100 documented endpoints, or alternative business workflows.
- Modify `LCK-01`–`LCK-39` or edit source specification documents unless the assigned task explicitly requests documentation synchronization.
- Install, upgrade, downgrade, or replace pinned dependencies (`LCK-38`, `LCK-39`) or use semver ranges (`^` / `~`).
- Bypass RLS, RBAC, CSRF, rate limiting, `now < quotaReleaseAt` upload checks, or tenant isolation to "make a demo work faster."
- Run destructive Git or database operations without explicit human confirmation.

### 3. Human Approval Authority
Agents must respect the distinct human approval authorities within the project and must **never** treat approval from one role as automatically substituting for another required role:

- **Product Owner:** Authorized to approve changes to product scope, business rules, acceptance criteria, and product decisions (including `PO` / `PO + Tech` open items).
- **Technical Lead:** Responsible for technical review of architecture, implementation, database, API contracts, and code quality.
- **Security, Sensitive Database, & Production-Impact Changes:** Any change affecting security, tenant isolation, authentication, authorization, sensitive database structures, or production data requires **both technical review and approval from the authorized human(s)**.
- **Repository Administrator (Team Lead or designated delegate):** Manages the GitHub repository, access permissions, branch protection, and GitHub settings.

*(For the complete list of feature-level prohibitions—including POS, Inventory, Gemini, WhatsApp, and Storage bans—refer to `docs/AI_AGENT_GUIDELINE.md` §15.)*

---

## D. Standard Development Workflow (8 Mandatory Steps)

Every coding task assigned to an Antigravity agent must execute in this exact sequence:

1. **Read Relevant Documentation:** Inspect `drafts/DECISION_LOG_DRAFT.md` (relevant `LCK-*` entries), the domain sections of `PRD.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`, `SECURITY.md`, `TECH_SPEC.md`, `UI_UX_GUIDELINE.md`, and `AI_AGENT_GUIDELINE.md`, plus existing repository code. Never assume file contents from filenames.
2. **Analyze the Task:** Define exact scope, acceptance criteria, affected roles (`Owner`, `Manager`, `Cashier`, `System Administrator`), tenant boundaries, and whether any `OPEN` decision touches the task.
3. **Check Dependencies & Impact:** Identify impacted tables, RLS policies, Zod DTO schemas, API routes, shared UI components, Redis keys, Storage buckets, and potential overlap with other team members' active branches.
4. **Produce an Implementation Plan:** Present a concise plan listing files to create/modify, schema/contract impact, security/tenant checks, test strategy, and any assumptions or risks.
5. **Request Human Approval:** Wait for explicit approval from the appropriate human authority (Sections C.3 and E) before executing wide changes or any action listed in Section E (Human-in-the-Loop).
6. **Implement Incrementally:** Build in small, cohesive steps on a dedicated task branch. Keep diffs focused strictly on the assigned task; avoid opportunistic refactoring of unrelated modules.
7. **Run Verification & Tests:** Execute relevant lint, `tsc --noEmit`, unit/integration/security tests, and build commands. Inspect `git status` and `git diff` to confirm zero unintended changes or leaked secrets.
8. **Report Results & Limitations:** Deliver the structured Task Report (Section I) stating exact commands run, observed outcomes, unresolved items, and any behavior still `BELUM DIUJI LIVE` (*Not Yet Live-Tested*).

---

## E. Human-in-the-Loop (HITL) Mandatory Stop Gates

An Antigravity agent **must pause and obtain explicit review/approval from the required human authority** before proceeding whenever a task involves any of the following. Approval from one authority **never** substitutes for another required authority:

| Gate Category | Mandatory Stop Triggers | Required Review / Approval Authority |
|---|---|---|
| **1. Product Scope & Business Rules** | Adding/removing MVP features, altering locked business workflows (POS, void, returns/exchange, FEFO, PO approvals, Missions, cold-start AI), changing acceptance criteria, or deciding any `PO` / `PO + Tech` `OPEN` item. | **Product Owner** *(plus Technical Lead review for `PO + Tech` items)* |
| **2. Database & API Contracts** | Creating or modifying SQL migrations, altering any of the 41 MVP tables/constraints/indexes, adding/removing/changing any of the 100 `/api/v1/*` endpoints, or changing shared Zod DTO response shapes. | **Technical Lead** *(plus Product Owner if business behavior/scope changes, and authorized human approval for sensitive DB structures)* |
| **3. Security & Tenant Isolation** | Touching PostgreSQL RLS policies (`public.*` or `storage.objects`), `current_tenant_id()`, `current_user_role()`, `can_access_return_evidence()`, `aibo_app` privileges, `withTenantTransaction`, Data API grants, sensitive cost-column projections (`purchase_price`, `unit_cost`, `unit_cost_snapshot`), or Storage cleanup logic. | **Technical Lead review + authorized human approval** |
| **4. Authentication & Authorization** | Modifying Pola A `@supabase/ssr` `HttpOnly` cookie handling, `proxy.ts`, MFA rules (`LCK-21`), RBAC permission matrices (`LCK-26`), `System Administrator` isolation, or break-glass flows (`LCK-14`). | **Technical Lead review + authorized human approval** *(plus Product Owner if RBAC policy changes)* |
| **5. External Integrations & Dependencies** | Changing Gemini adapter models/budgets/Zod `.strict()` schemas (`LCK-37`, `LCK-38`), WhatsApp webhook verification/encryption (`LCK-15`), Upstash Redis rate-limit/Lua scripts (`LCK-36`, `LCK-39`), Supabase Storage bucket configs, or adding/changing any npm package (`LCK-38`, `LCK-39`). | **Technical Lead review + authorized human approval** *(plus Product Owner for cost/scope impact)* |
| **6. Destructive, Data-Mutating, or Repository-Admin Operations** | Dropping tables/columns, resetting databases, deleting Storage objects outside verified automated test fixtures, touching production data, altering GitHub repository settings/branch protection, or running `rebase`, `merge`, `force-push`, history `reset`, or risky conflict resolution. | **Technical Lead + authorized human approval** *(and **Repository Administrator** for GitHub settings, permissions, and branch protection)* |

---

## F. Git Collaboration Protocol (4-Member Private Repository)

All 4 team members and their Antigravity sessions collaborate inside the **existing private GitHub repository managed by the Team Lead (Repository Administrator)**:

- **Existing Central Repository Only:** Do **not** create a new repository or replace/alter the configured Git remote. This existing private repository is the single collaboration hub for all team members.
- **Repository Governance:** The **Repository Administrator** (Team Lead or designated delegate) is solely responsible for configuring GitHub branch protection, repository settings, and access permissions. **Agents must never modify repository settings or branch protection.**
- **Protected Stable Baseline (`main`):** `main` is the stable baseline and must remain buildable, type-safe, and passing core tests. **Never commit, push, or force-push directly to `main`.**
- **Separate Branch per Task & Pull Request Review:** Every task must be developed on a separate branch, and all changes must enter `main` through a Pull Request with **human review** before merge. Agents do not merge PRs, push, or commit unless explicitly instructed by their human operator.
- **Team-Defined Conventions (Do Not Impose Unilaterally):** Exact branch naming conventions, minimum reviewer counts, and merge strategy (e.g., squash vs. merge commit) are to be agreed upon by the team—agents must follow the team's agreed convention and must **not** establish or enforce new Git conventions unilaterally.
- **Pre-Work Sync & Teammate Work Protection:**
  - Always inspect local uncommitted changes (`git status`, `git diff`) and check the latest state from the remote repository before starting work.
  - **Never delete or overwrite another team member's work.** Coordinate ownership before editing shared hot spots (`supabase/migrations/*`, `src/contracts/*`, `proxy.ts`, `package.json`, `package-lock.json`).
  - Operations that carry history or overwrite risk—specifically **`rebase`, `merge`, `force-push`, history `reset`, and resolving merge conflicts that could overwrite teammate changes**—require **explicit human approval** before execution.
- **Strict Repository Hygiene:**
  - Never commit `.env`, `.env.local`, API keys, service-role keys, database URLs, WhatsApp tokens, certificates, build artifacts, or scratch logs.
  - Update `.env.example` with variable names and safe empty placeholders only.
  - Always inspect `git status` and `git diff` before concluding a task.

---

## G. Security, Tenant Isolation, and Secrets

All implementation tasks must preserve the locked security architecture (`docs/SECURITY.md`, `LCK-33`–`LCK-39`):

- **Server-Only Secrets:** `DATABASE_URL` (`aibo_app`), `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `INTEGRATION_ENCRYPTION_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CURSOR_SIGNING_SECRET`, and `CRON_SECRET` must exist **only** in server-side environment variables—never prefixed with `NEXT_PUBLIC_`, never hardcoded, and never logged.
- **Zero Fake Credentials:** Never fabricate dummy tokens, bypass flags, or mock JWTs disguised as valid production credentials. If required environment credentials are absent in local dev, report the exact missing variables and stop live verification cleanly.
- **Defense-in-Depth Tenant Isolation:**
  - Derive `tenant_id` and `role` exclusively on the server from verified Supabase Auth sessions (`createServerClient`, `HttpOnly` cookie Pola A; never `createBrowserClient` for auth cookies).
  - Execute multi-table operational mutations via `withTenantTransaction` (`postgres@4.3.0`, role `aibo_app` `NOBYPASSRLS`, `SET LOCAL`, deterministic `SELECT ... FOR UPDATE`, **zero external HTTP calls inside open PostgreSQL transactions**).
  - Never weaken or disable `FORCE ROW LEVEL SECURITY`, Data API `REVOKE ALL` on cost/server-only tables, or Storage `0 INSERT/UPDATE/DELETE` policies to speed up competition development.
- **Storage & Upload Safety (`LCK-39`):** Enforce 4 private buckets (0 public bucket), immutable UUIDv4 object paths, strict exclusive commit window **`now < quotaReleaseAt`**, magic-byte + `actualSizeBytes === declaredSizeBytes` validation, Disjoint Time-Epoch cleanup via Storage API `remove()` (never raw SQL `DELETE` on `storage.objects`), and query-string `?token=` redaction in logs.

---

## H. Code Quality, Acceptance Gates, and Testing

### 1. Engineering Standards
- **TypeScript Strict Mode:** Keep `strict: true`; avoid `any` unless justified and isolated at untrusted boundaries immediately parsed by Zod.
- **Shared Zod DTO Contracts (`MED-03`):** Validate every request (params, query, body) and enforce role-safe response projections (e.g., excluding `purchase_price`, `unit_cost`, `unit_cost_snapshot` for `Cashier`) across all 100 endpoints.
- **Explicit Error Handling & Auditability:** Return consistent API error envelopes (`API_SPEC.md` §2.3) without stack traces or internal SQL details. Record append-only `audit_logs` / `platform.platform_audit_logs` and `inventory_movements` for every required state change.
- **UI Consistency:** Follow `docs/UI_UX_GUIDELINE.md` (Bahasa Indonesia UI copy, `IDR`, `Asia/Jakarta`, explicit loading/empty/error/success states, `preload="metadata"` on return videos).

### 2. Mandatory Verification & Scaffolding Acceptance Gates
All runtime dependencies and integrations (`LCK-38`, `LCK-39`) remain **`BELUM DIUJI LIVE` (*Not Yet Live-Tested*)** until the foundation scaffolding acceptance gates (`docs/TECH_SPEC.md` §16.1–§16.2) are executed and pass 100%:
1. **Runtime & Build Gate:** `npm ci`, `tsc --noEmit`, lint, and `next build` with Next.js `16.5.3` + `proxy.ts`.
2. **Database & RLS Gate:** Ordered Supabase migrations + **100% pass on 2-tenant automated RLS suite `RLS-T01`–`RLS-T18`** (`DATABASE_SCHEMA.md` §9) + `postgres@4.3.0` (`aibo_app`) concurrency/deadlock verification.
3. **Storage & Redis Gate:** Upstash Redis sliding-window + atomic Lua scripts (`now < quotaReleaseAt` `ZSET`, onboarding lock) + `tus-js-client@4.3.1` live TUS `HEAD`/`PATCH` expiry + **10 Storage security tests `STG-T01`–`STG-T10`** (`can_access_return_evidence` `SET search_path = ''`, `0 INSERT` RLS).
4. **Gemini Live Contract Gate:** Live structured-output smoke tests for `gemini-3.8-flash` and `gemini-3.5-flash-lite` (`ThinkingConfig`, no `temperature`/`top_p`/`top_k`, `attempts = 1`, `automaticContinuation: false`, Zod `.strict()`).

### 3. Testing Honesty Rule
- **Never claim a test, lint, typecheck, migration, or build passed unless it was actually executed in the current state.**
- Always include exact commands run and observed outcomes. When a check cannot run (e.g., missing credentials or runtime), state the exact blocker explicitly and mark the behavior as unverified.

---

## I. Mandatory Task Reporting Format

Every Antigravity agent must close every completed or paused task with a structured report using the template below:

```markdown
### Task Report — <Short Task Title>

1. **Task Worked On:** <Task ID / objective and branch name>
2. **Files Created or Modified:**
   - `<path/to/file>` — <concise purpose of change>
3. **Documentation & Locked Decisions Referenced:**
   - `<LCK-XX>`, `<docs/FILE.md §section>`
4. **Tests & Verification Executed:**
   - `<command>` → `PASS` / `FAIL` / `NOT RUN (reason)`
   - Observed summary: <exact counts, warnings, or error excerpts>
5. **Issues or Anomalies Found:**
   - <Bugs, spec ambiguities, dependency/runtime findings, or "None">
6. **Remaining / Unfinished Work:**
   - <Explicit list of pending steps or behaviors still `BELUM DIUJI LIVE`>
7. **Risks & Human Approvals Required:**
   - <HITL decisions needed, PR review focus areas, or open questions for the team/Owner>
```
