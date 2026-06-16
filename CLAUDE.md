# QA-Arena — SDET Team Performance Dashboard

## Project Overview

QA-Arena is a production-grade SDET team performance dashboard for a team of 5. It is a fully static site deployed on GitHub Pages. The team lead (repo owner) has full push access and is the sole data editor. Team members have read-only access via the GitHub Pages URL — they never log in, never push, never edit anything.

**Goal:** Boost team energy by showing progress visibly. Focus on what people have accomplished. Keep it simple and motivating.

The dashboard tracks sprint-by-sprint metrics per team member per project: manual testing tasks, automation scripts written, production bugs, and initiatives completed. All data lives in version-controlled JSON files inside the repo.

## Access Model

| Role | Access |
|---|---|
| Team lead (repo owner) | Full git push access; edits all JSON data files; deploys via push to `main` |
| Team members (×4) | View-only via the GitHub Pages URL; no GitHub account required |

There is no authentication, no login page, no write API, and no backend.

## Project Structure

```
QA-Arena/
├── index.html                  # Dashboard entry point — single-page app shell
├── pages/
│   ├── leaderboard.html        # Leaderboard view
│   ├── member.html             # Individual member profile view
│   └── sprint.html             # Sprint detail view
├── assets/
│   ├── css/
│   │   ├── main.css            # Global styles, CSS custom properties, layout
│   │   ├── components.css      # Reusable component styles (cards, charts)
│   │   └── themes.css          # Light theme design tokens — motivating, energetic palette
│   ├── js/
│   │   ├── data.js             # Data loading, caching, and normalization layer
│   │   ├── leaderboard.js      # Leaderboard ranking and rendering
│   │   ├── charts.js           # CSS-based progress bars and visual data elements — no external chart library
│   │   ├── member.js           # Individual member profile rendering
│   │   ├── sprint.js           # Sprint summary rendering
│   │   └── main.js             # App initialization, routing, event wiring
│   └── img/
│       └── avatars/            # Team member avatar images (named by member id)
├── data/
│   ├── config.json             # Dashboard-wide configuration (team name, sprint length)
│   ├── members.json            # Team member profiles (id, name, designation, avatar, join date)
│   ├── sprints.json            # Sprint definitions (id, name, start date, end date, status)
│   ├── metrics.json            # Per-member per-sprint per-project task counts (primary data entry file)
│   ├── bugs.json               # Production bugs per member per project per sprint
│   └── initiatives.json        # Initiatives per member per sprint (title + description of what was delivered)
└── .github/
    └── workflows/
        └── validate.yml        # GitHub Actions: validates JSON schema and referential integrity on every push to main
```

## Data Flow

```
Team lead edits data/*.json
        │
        ▼
git push to main
        │
        ├──▶ GitHub Actions: validate JSON schema + referential integrity → fail push if invalid
        │
        ▼
GitHub Pages serves static files
        │
        ▼
Browser loads index.html
        │
        ▼
data.js fetches all JSON files in parallel via fetch()
        │
        ▼
Renderers (charts.js, leaderboard.js, member.js, sprint.js)
aggregate raw counts and produce DOM output
```

All computation happens client-side in the browser on each page load. There is no build step, no bundler, no server-side rendering, and no database.

## Data Schemas

### `data/config.json`
Controls dashboard-wide parameters. **Never hardcode these values in JS — always read from config.**

```json
{
  "teamName": "string",
  "sprintLengthDays": "number"
}
```

### `data/members.json`
```json
[
  {
    "id": "string (slug, e.g. 'alice-m')",
    "name": "string",
    "designation": "string (e.g. 'SDET I', 'SDET II', 'Senior SDET', 'Lead SDET')",
    "avatarFile": "string (filename under assets/img/avatars/)",
    "joinDate": "YYYY-MM-DD"
  }
]
```

`designation` is displayed under the member's name on all cards and profile views.

### `data/sprints.json`
```json
[
  {
    "id": "string (e.g. 'sprint-42')",
    "name": "string (e.g. 'Sprint 42')",
    "startDate": "YYYY-MM-DD",
    "endDate": "YYYY-MM-DD",
    "status": "active | completed | upcoming"
  }
]
```

### `data/metrics.json`
The primary data entry file. One entry per member per sprint per project. A single member working across multiple projects in a sprint has one entry per project.

```json
[
  {
    "memberId": "string (references members.json id)",
    "sprintId": "string (references sprints.json id)",
    "projectName": "string (free-text project name, e.g. 'Payments', 'Onboarding')",
    "manualTasksCompleted": "number",
    "automationScriptsWritten": "number",
    "notes": "string (optional, team lead commentary)"
  }
]
```

### `data/bugs.json`
Production bugs only — bugs that escaped to production and were not caught before release. One entry per bug. There is no concept of pre-production or developer bugs in this system.

```json
[
  {
    "memberId": "string (references members.json id — the member accountable for the missed catch)",
    "sprintId": "string (references sprints.json id — sprint in which the bug was discovered in production)",
    "projectName": "string (project the bug belongs to)",
    "title": "string (short description of the bug)",
    "description": "string (optional, additional context)"
  }
]
```

Member cards display the total production bug count and list each bug with its project name and title.

### `data/initiatives.json`
An initiative is something a team member has taken ownership of and completed. Examples: wrote a test strategy doc, set up a new automation framework, gave a demo, onboarded a new tool, created a shared test data library. One entry per initiative.

```json
[
  {
    "memberId": "string (references members.json id)",
    "sprintId": "string (references sprints.json id)",
    "title": "string (short name of the initiative)",
    "description": "string (what was delivered — must be specific, not vague)"
  }
]
```

Member cards display the total initiative count and list each initiative with its title and description.

## What the Dashboard Displays

The dashboard shows raw counts. There are no derived scores, no XP totals, no weighted calculations in this phase.

**Per member (all-time and per sprint):**
- Manual tasks completed — total and breakdown by project
- Automation scripts written — total and breakdown by project
- Production bugs — count and list (bug title + project name for each)
- Initiatives completed — count and list (title + description for each)

**Member cards** always show the member's name, designation, avatar, and a project-level breakdown of tasks and bugs.

**Sprint velocity** is tracked as task count only: `manualTasksCompleted + automationScriptsWritten` combined for the sprint. No story points. Display as a single number per member per sprint.

**Leaderboard** has two toggle views — all-time and sprint-specific — selectable by the user with a toggle control on the leaderboard page:
- *All-time view*: ranks members by the sum of their all-time manual tasks + all-time automation scripts + all-time initiatives completed. All counts weighted equally (no multipliers). Ties broken by highest initiative count, then by alphabetical name order.
- *Sprint-specific view*: ranks members by the same composite (manual tasks + automation scripts + initiatives) for the selected sprint only. Sprint selector shows only sprints that have at least one entry in `metrics.json`, `bugs.json`, or `initiatives.json` — sprints with no data at all do not appear.
- Rank numbers are 1-indexed with ties sharing a rank (two members at rank 2 means the next rank is 4).

**Sprint view** shows all members' counts side-by-side for the selected sprint. Members with no data for a sprint are still shown with zero counts on all metrics — they are never omitted from the view.

## Edge Case Behavior

These rules are authoritative. Implement them exactly as stated — do not invent alternative behavior.

| Situation | Behavior |
|---|---|
| Member has no entries in `metrics.json` for a sprint | Show their card with 0 manual tasks, 0 automation scripts. Still display their card — never hide or skip a member. |
| Member has no entries in `bugs.json` for a sprint | Show 0 production bugs. |
| Member has no entries in `initiatives.json` for a sprint | Show 0 initiatives. |
| Sprint exists in `sprints.json` but has zero entries across all three data files | Exclude it from the sprint selector dropdown entirely. |
| Sprint is `status: upcoming` | Exclude it from all views — upcoming sprints are not shown anywhere in the UI. |
| Two members have identical composite scores on the leaderboard | They share a rank. Tiebreaker: higher initiative count first, then alphabetical by name. |

## Coding Standards

### Non-negotiable rules

1. **No placeholder code.** Every function, component, and file must be fully implemented. If the full implementation requires a decision that hasn't been made, stop and ask.
2. **No TODO comments.** Do not write `// TODO`, `// FIXME`, `// HACK`, `// placeholder`, or equivalent. If something is incomplete, do not ship it.
3. **No lorem ipsum.** Never use placeholder text in any HTML or JS template.
4. **No hardcoded fake data.** Do not embed member names, sprint names, project names, metric values, or any business data directly in JS or HTML. All data must come from the `data/` JSON files via `data.js`.
5. **No assumptions about business logic.** If there is any ambiguity about how a metric should be aggregated, how a view should handle an edge case, or how the leaderboard should be ranked — stop and ask the team lead before writing the code.
6. **Always write complete, production-ready implementations.** No stub functions, no empty catch blocks that swallow errors silently, no `console.log` left in production code.

### JavaScript

- Vanilla JS only — no frameworks (React, Vue, etc.), no build tools, no bundler. The site must work by opening `index.html` directly or via GitHub Pages with no build step.
- ES modules (`type="module"` on script tags). Use `import`/`export` throughout.
- All data access goes through `data.js` — no other file should call `fetch()` directly.
- `data.js` must cache fetched JSON in memory so subsequent calls within the same page load do not re-fetch.
- All async operations must have explicit error handling that renders a visible error state in the UI — never silently fail.
- No global variables. Expose only what is needed via ES module exports.
- Functions must be named clearly enough that comments are not needed to explain what they do.

### CSS

- Use CSS custom properties (variables) for all colors, spacing, font sizes, and border radii. Define them in `themes.css`.
- No inline styles in HTML.
- Mobile-responsive by default. The dashboard must be usable on a phone screen (team members check it on mobile).
- No external CSS frameworks (Bootstrap, Tailwind). Write purpose-built CSS.
- **Light theme only.** The design must feel clean, modern, impressive, and energetic. Avoid dull corporate grays. Use a motivating color palette — vivid but not garish. All color tokens live in `themes.css`.
- **No external chart libraries** (no Chart.js, D3, Recharts, or similar). All data visualizations — progress bars, bar charts, stat rings — must be implemented in pure CSS using techniques such as CSS custom properties for dynamic widths, `clip-path`, or `conic-gradient`. No `<canvas>`.
- One Google Font may be loaded via a `<link>` in the HTML `<head>` if it meaningfully improves the visual quality. Choose a single font family that is clean and modern. Do not load multiple font families.

### HTML

- Semantic HTML. Use `<main>`, `<nav>`, `<section>`, `<article>`, `<header>`, `<footer>` appropriately.
- All images must have meaningful `alt` text.
- `<title>` tags must reflect the current page, not a generic app name.

### JSON data files

- All JSON files must be valid and pretty-printed (2-space indent).
- Date fields must use ISO 8601 format: `YYYY-MM-DD`.
- IDs must be lowercase kebab-case slugs.
- `metrics.json` and `bugs.json` are append-only in normal operation — new sprint entries are added; old entries for completed sprints are never modified.

### Git

- Commit messages follow Conventional Commits: `feat:`, `fix:`, `data:`, `docs:`, `style:`, `refactor:`, `chore:`.
- Data-only updates to `data/` files use the `data:` prefix.
- Never force-push `main`.

## GitHub Actions

The `validate.yml` workflow must:
1. Run on every push to `main` and on every pull request targeting `main`.
2. Validate that all files in `data/` are valid JSON.
3. Validate that all `memberId` references in `metrics.json`, `bugs.json`, and `initiatives.json` resolve to existing entries in `members.json`.
4. Validate that all `sprintId` references in `metrics.json`, `bugs.json`, and `initiatives.json` resolve to existing entries in `sprints.json`.
5. Fail the workflow (exit non-zero) if any validation fails, with a clear error message identifying the offending file and field.

## Key Decisions That Require Team Lead Input

All previously open questions are resolved. If a new ambiguity arises during implementation — any behavior not covered by this document — stop and ask the team lead before writing the code. Do not invent behavior.

## Out of Scope

- User authentication or login
- Server-side code or APIs
- Direct editing by team members
- Real-time data updates (the dashboard is point-in-time as of the last push)
- Integration with Jira, GitHub Issues, or any external tool (data entry is manual via JSON)
- **XP system, levels, streaks, and badge system** — deferred to a future phase; do not implement or reference these in the current codebase
