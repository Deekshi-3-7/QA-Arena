# Dashboard Rendering

How to render team data from `data/` JSON files into each page view. Read this before implementing any page or member card.

## Data loading contract

All data access goes through `data.js`. No other file calls `fetch()` directly. `data.js` fetches all six JSON files in parallel on the first call and caches the results in module-scoped variables for the lifetime of the page load. Every renderer calls `data.js` exports — never `fetch()` directly.

The six files fetched: `data/config.json`, `data/members.json`, `data/sprints.json`, `data/metrics.json`, `data/bugs.json`, `data/initiatives.json`.

If any fetch fails, `data.js` must reject with a structured error that includes the filename. Every renderer must catch this error and render a visible error state in the DOM — a styled error message inside the target container. Never silently swallow a fetch failure.

---

## Member card — always-required structure

A member card is used on `index.html`, `sprint.html`, and as the top section of `member.html`. The same card component is used in all three places; context determines the data scope (all-time vs sprint-scoped).

**Fields always visible on every card, in this order:**

1. Avatar — `<img src="assets/img/avatars/{member.avatarFile}" alt="{member.name} avatar">`. If the avatar file cannot be loaded, display the member's initials in a styled fallback element — do not show a broken image icon.
2. Member name — `member.name`, rendered as a heading.
3. Designation — `member.designation`, rendered directly below the name in a visually distinct style (smaller, lighter weight). Examples: `SDET I`, `Senior SDET`. Never omit this field.
4. Four stat counters, always all four visible even when zero:
   - Manual tasks completed
   - Automation scripts written
   - Production bugs (count only on the card — detail list is on the profile page)
   - Initiatives completed (count only on the card — detail list is on the profile page)
5. Project breakdown — see below.

**Project breakdown on a card:**

Group `metrics.json` entries for the member (and the sprint, if in sprint context) by `projectName`. For each distinct project, display:
- Project name
- Manual tasks for that project
- Automation scripts for that project

If a member has metrics entries across three projects in a sprint, their card shows three project rows. The project breakdown is always visible on the card — it is not hidden behind an expand/collapse.

**Bugs on a card:**

Show the total count of production bugs for the member (scoped to sprint or all-time depending on context). The card does not list individual bugs — that detail belongs on `member.html`.

**Initiatives on a card:**

Show the total count. The card does not list individual initiatives — that detail belongs on `member.html`.

**Zero-data members — authoritative rule:**

A member with no entries in `metrics.json`, `bugs.json`, or `initiatives.json` for a given sprint is still shown. Their card renders with:
- All four stat counters showing `0`
- No project breakdown rows (the project breakdown section is empty or absent)
- The avatar, name, and designation always visible

Never hide, skip, or filter out a member because they have no data.

---

## `index.html` — main landing page

The main page has two sections rendered in this order:

### Section 1: Leaderboard summary

A ranked list of all 5 members using the all-time composite score (manual tasks + automation scripts + initiatives, all sprints combined). Display:
- Rank number (1-indexed, ties share a rank)
- Member avatar (small)
- Member name
- Composite score total

This is a compact leaderboard strip, not the full leaderboard page. It does not include a toggle or sprint selector. Link the member name or the row to `pages/member.html?id={member.id}`.

### Section 2: Member cards grid

All 5 member cards rendered in a responsive grid. Cards show all-time totals — sum every `metrics.json` entry for the member across all sprints and projects. Sprint context is not applied here.

The page title (`<title>`) must be: `{config.teamName} — QA Dashboard`.

---

## `pages/leaderboard.html` — leaderboard page

### Toggle control

A toggle with exactly two states: **All-Time** and a sprint selector. The toggle and sprint selector are the only controls on the page — no search, no filter.

- When **All-Time** is active: compute composite from all sprints combined.
- When a sprint is selected: compute composite from that sprint only.

The sprint selector must only list sprints that have at least one entry in `metrics.json`, `bugs.json`, or `initiatives.json`. Sprints with `status: upcoming` are excluded entirely. Sprints that exist in `sprints.json` but have zero data entries across all three files do not appear in the selector.

Default state on page load: **All-Time** view.

### Ranking list

Render all 5 members in rank order. For each member row:
- Rank number (large, prominent)
- Avatar (small)
- Member name and designation
- Individual counts for manual tasks, automation scripts, and initiatives (so the composite can be understood at a glance)
- Composite score total

Ties share a rank number. The member with higher initiative count is listed first within a tie group. If initiative counts also tie, order alphabetically by `member.name` ascending.

The page title (`<title>`) must be: `Leaderboard — {config.teamName}`.

---

## `pages/member.html` — individual member profile

The page receives the member ID via query string: `member.html?id={member.id}`. On load, read `id` from `location.search`, look up the member in `members.json`, and render the page for that member. If the `id` param is missing or does not match any member, render a clear "Member not found" error state — do not redirect.

The page has four sections rendered in this order:

### Section 1: Member card (all-time)

The standard member card component scoped to all-time totals — exactly as described in the member card spec above, showing cumulative totals across all sprints. Project breakdown shows all-time task counts grouped by project.

### Section 2: Sprint-by-sprint history

A table or structured list — one row per sprint the member has any data in. Sprints with `status: upcoming` are excluded. Sprints where the member has zero data are not shown in this history table (unlike the sprint view, which shows zero-data members — the history table only lists sprints where the member actually did something).

For each sprint row, display:
- Sprint name
- Sprint velocity: `manualTasksCompleted + automationScriptsWritten` for that sprint (sum across all projects for that sprint)
- Manual tasks for that sprint
- Automation scripts for that sprint
- Production bugs for that sprint (count)
- Initiatives for that sprint (count)

Order rows by sprint chronologically, most recent first.

### Section 3: Full production bug list

Every production bug attributed to this member across all sprints, not filtered to any specific sprint. For each bug entry from `bugs.json`:
- Bug title
- Project name
- Sprint name (resolve `sprintId` to the sprint's `name` from `sprints.json`)

If the member has zero bugs, render a section with a zero state message — do not omit the section entirely.

### Section 4: Full initiative list

Every initiative completed by this member across all sprints. For each entry from `initiatives.json`:
- Initiative title
- Initiative description (full text — never truncate on this page)
- Sprint name (resolve `sprintId` to the sprint's `name`)

If the member has zero initiatives, render a zero state message — do not omit the section.

The page title (`<title>`) must be: `{member.name} — {config.teamName}`.

---

## `pages/sprint.html` — sprint detail view

### Sprint selector

A dropdown populated with all sprints that have at least one entry in `metrics.json`, `bugs.json`, or `initiatives.json`. Sprints with `status: upcoming` are excluded. Sprints with zero entries are excluded.

Default selection on page load: the most recent sprint with `status: active`. If no sprint is active, fall back to the most recent sprint with `status: completed` (most recent by `endDate`).

When the user changes the sprint selector, re-render the member grid without a page reload.

### Member cards grid

All 5 members rendered as cards scoped to the selected sprint. Stats on each card are filtered to entries where `sprintId` matches the selected sprint. Members with no data for the selected sprint are shown with zero counts — never omitted.

The page title (`<title>`) must be: `{sprint.name} — {config.teamName}`.

---

## CSS-based visual elements

`charts.js` renders progress bars and stat visuals using pure CSS — no `<canvas>`, no external library.

Progress bars are implemented by setting a CSS custom property on the element (e.g., `--bar-fill: 73%`) and using that property as a `width` or `background` value in CSS. The JS calculates the percentage relative to the team maximum for that metric (e.g., a member with 9 manual tasks when the team max is 12 gets `--bar-fill: 75%`), sets it via `element.style.setProperty('--bar-fill', pct + '%')`, and CSS handles the rendering.

The team maximum used for scaling is always the highest value among all 5 members for that metric in the current view scope (all-time or sprint). A member who is the sole non-zero member gets 100%. If all members are zero, no bars are rendered (all are 0%).
