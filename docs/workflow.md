# Agentic Development Workflow Guide
## How to Build Effectively with LLM Agents

This guide captures the working methodology for building the Deals4Africa Auction Platform using AI coding agents. It reflects lessons learned during active development and should be updated as the process evolves.

---

## Core Philosophy

> **One plan = one verifiable outcome.**

The most productive sessions follow a tight feedback loop:

```
Plan (narrow scope) → Approve → Execute → Verify → Commit → Repeat
```

Large, sweeping plans introduce compounding risk: an error in step 3 silently corrupts steps 4–10. Tight, verified increments build trust in the codebase sprint by sprint.

---

## The Session Lifecycle

### Phase 1 — Define the Scope
**Trigger**: `"Let's plan :) [topic]"`

The agent researches the codebase, reads relevant files, and proposes an implementation plan. No code is written during this phase. The plan is reviewed by you before anything is touched.

**Good scope examples:**
- "Fix the Contact Modal positioning on screen"
- "Add the auto-ban sweep for overdue invoices to the expiration worker"
- "Wire the real PostgreSQL provider in Program.cs"

**Scope that's too broad (split these up):**
- "Implement RBAC + visual locks + database strategy" → 3 separate plans
- "Redesign the dashboard and fix all modal bugs" → 2+ separate plans

**Rule of thumb:** If a plan touches more than 3–4 files or spans more than 2 subsystems, split it into sub-plans.

---

### Phase 2 — Review the Plan
Read the `implementation_plan.md` carefully. Check:
- Does the proposed approach make sense architecturally?
- Are there business rules the agent might have missed?
- Are the verification steps testable?

Push back on anything that doesn't match your intent. The agent will revise.

---

### Phase 3 — Approve & Execute
**Trigger**: `"GO!"` or `"Proceed"` on the plan artifact.

For **small, well-scoped plans** (1–3 files): just say `"GO!"` and let the agent run autonomously.

For **larger plans** (4+ files or multi-phase): use **sub-plans**. After approving the big plan structure, ask the agent to break it into chunks:
> *"Create a sub-plan for Phase 1 only and let's verify that before moving to Phase 2."*

Use `/goal` for long-running autonomous tasks where you want the agent to keep working until the goal is fully verified without stopping for approval:
> *"The goal is to add the overdue invoice sweep end-to-end including tests and ESLint clean."*

---

### Phase 4 — Verify
After every sprint, run the full verification suite:

```bash
# Backend
dotnet build backend
dotnet test backend.tests

# Frontend
npx vitest run
npm run lint
```

If any check fails, do **not** move to the next plan. Fix the failure first.

---

### Phase 5 — Commit
```bash
git add .
git commit -m "Plan NN: [short description of what changed]"
```

Examples:
- `git commit -m "Plan 21: Fix admin modal access control + overdue ban sweep"`
- `git commit -m "Plan 22: Multi-photo gallery on item detail page"`

A commit after every verified sprint means you can always roll back cleanly.

---

### Phase 6 — Document
If the sprint changed the architecture, data model, or a business rule, update:
- **`docs/system_design.md`**: Living source of truth for architecture and business logic.
- **`docs/UnitTests.md`**: Update test counts and add gap analysis notes for new features.
- **`docs/walkthrough.md`**: Update the "how to run" and feature summary.
- **`docs/plans/NN_plan_name.md`**: The plan itself serves as the change history.

---

## Big Plans → Sub-Plans Strategy

It is **absolutely fine** to write a large strategic plan first. Use it as a **roadmap document**, not an execution directive.

```
Big Plan (roadmap)
├── Sub-Plan A: Backend changes only → GO! → Verify → Commit
├── Sub-Plan B: Frontend changes only → GO! → Verify → Commit
└── Sub-Plan C: Tests + cleanup → GO! → Verify → Commit
```

When asking the agent to break a big plan into sub-plans:
> *"Break Plan 21 into 3 sub-plans: first the backend fix, then the frontend fix, then the test coverage. Create the sub-plan for part 1 now."*

This pattern works especially well for full-stack features that span both the ASP.NET Core backend and the Next.js frontend.

---

## What Agents Are Best At (Leverage These)

| Task | Effectiveness |
|---|---|
| Searching the codebase for patterns (`grep_search`) | ⭐⭐⭐⭐⭐ |
| Writing boilerplate code following existing patterns | ⭐⭐⭐⭐⭐ |
| Targeted single-file edits with a clear spec | ⭐⭐⭐⭐⭐ |
| Writing unit tests for specified behavior | ⭐⭐⭐⭐ |
| Proposing architecture given business requirements | ⭐⭐⭐⭐ |
| Multi-file refactors with tight verification | ⭐⭐⭐ |
| Making ambiguous design decisions without your input | ⭐⭐ |

**Agents are tools, not decision-makers.** Your domain knowledge about the business (consignment model, drop-off hours, commission rules) is irreplaceable. The agent executes your intent precisely — so the clearer your intent, the better the output.

---

## Common Pitfalls & How to Avoid Them

### ❌ Saying `"GO!"` on an underspecified plan
If the plan has open questions or unclear scope, answer them before executing. Ambiguous execution produces ambiguous results.

### ❌ Skipping the verify step
Every sprint that skips `dotnet test` / `vitest run` risks silently breaking something. Make verification non-negotiable.

### ❌ Letting duplicate files accumulate
When the agent creates a `.jsx` version of a `.js` file (or vice versa), explicitly ask at the end of the sprint: *"Confirm what files were deleted."* Remove stale duplicates immediately.

### ❌ Not updating the system design doc
`system_design.md` drifts from the implementation over time if it's not maintained. Treat a doc update as the last step of any sprint that changes architecture.

### ❌ Plans that bundle unrelated concerns
A plan titled "Fix modal bug + add database provider + implement photo upload" is three separate plans dressed as one. Each concern gets its own plan, its own commit, and its own verification step.

---

## Recommended Conversation Starters

| Intent | What to Say |
|---|---|
| Start a new feature | `"Let's plan :) [feature name]"` |
| Fix a bug | `"There's a bug in [component] — let's hatch a plan to fix it"` |
| Big architectural change | `"Let's think about [topic] in detail"` |
| Review current state | `"Review the current project and give an accurate articulation"` |
| Long-running autonomous goal | Use `/goal [description]` |
| Recurring task | Use `/schedule [command]` |
| Keep process improvements | Use `/learn [what the agent should remember]` |

---

## Project-Specific Conventions

- **Plans are numbered** (`NN_plan_name.md`) and stored in `docs/plans/`. Always save a new plan before execution.
- **The current plan is always at** `implementation_plan.md` in the agent's artifact directory.
- **Test counts**: After any feature addition, update `docs/UnitTests.md` with new test names and the updated total count.
- **Port assignments**: Backend → `5000` (HTTP), `5001` (HTTPS). Frontend → `3000`. Never change these without updating CORS settings.
- **Database**: SQLite (`auction.db`) for MVP development. PostgreSQL migration is planned for production. Never commit `auction.db` to git.
- **Background workers**: The `AuctionExpirationWorker` runs continuously inside the ASP.NET Core host process. It is always running when `dotnet run` is active. See the Background Workers section below.

---

## Background Workers: How They Work in ASP.NET Core

The `AuctionExpirationWorker` is registered as an `IHostedService` (via `BackgroundService`). This means:

**Yes — it runs continuously, 24/7, for as long as the host process is alive.**

```
Host Process starts → Worker.StartAsync() called → ExecuteAsync loop begins
Host Process stops  → CancellationToken is signalled → loop exits cleanly
```

### What this means for deployment:

| Deployment Target | Worker Behavior |
|---|---|
| **Local dev** (`dotnet run`) | Runs while terminal is open. Stops when you Ctrl+C. |
| **Windows Service** (`sc create`) | Runs continuously as a Windows Service. Restarts on reboot. |
| **Docker Container** | Runs as long as the container is alive. |
| **Azure App Service / AWS / Railway** | Runs continuously in the cloud process. |
| **IIS** | Requires Application Initialization + Always Running mode. |

### Resource Cost
The worker uses a `Task.Delay(5 seconds)` between sweeps — it is **not** a tight spin loop. Between sweeps the thread is released back to the thread pool. CPU cost is minimal (a few ms of DB query time every 5 seconds).

### What the worker does every 5 seconds:
1. **Sweep 1**: Finds `active` listings with `EndTime <= now` → closes them, generates buyer invoices + seller payout records, broadcasts `AuctionClosed` via SignalR.
2. **Sweep 2** *(planned — Plan 21)*: Finds `unpaid` invoices older than 7 days → sets `User.AccountStatus = "Banned"`, broadcasts `UserBanned` via SignalR.

---

## Next Planned Sprints (Ordered by Priority)

| # | Sprint | Sub-Plans | Status |
|---|---|---|---|
| 21 | Bug fixes: modal access control, ContactModal, PostgreSQL stub, auto-ban sweep, duplicate cleanup | None — 5 small targeted fixes | 🔵 Planned |
| 22 | Admin lot form image upload (MVP: `wwwroot/uploads/`) + item detail page photo gallery | A: Backend upload endpoint → B: Frontend gallery component | 🔵 Planned |
| 23 | Unit test coverage for new features (admin consignment, commission rates, RBAC locks) | None | 🔵 Planned |
| 24 | Production: Switch to PostgreSQL, generate EF migrations, test against Postgres | None | ⏳ Future |
| 25 | Authentication: Replace `LiveConfig.CurrentUserId` with JWT Bearer + NextAuth.js | A: Backend JWT → B: Frontend NextAuth → C: Test | ⏳ Future |
