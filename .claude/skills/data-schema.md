# Data Schema

Authoritative field-level specification for every file in `data/`. These schemas are the source of truth for both the JS renderers and the GitHub Actions validator. Any conflict between this document and code must be resolved in favour of this document — fix the code.

All JSON files must be valid JSON, pretty-printed with 2-space indentation. Date fields use ISO 8601 format: `YYYY-MM-DD`. IDs use lowercase kebab-case slugs (letters, digits, hyphens only — no underscores, no spaces).

---

## `data/config.json`

A single JSON object (not an array). Both fields are required.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `teamName` | string | yes | Non-empty. Displayed in page titles and dashboard header. |
| `sprintLengthDays` | number | yes | Positive integer. Informational — not used in any calculation currently. |

Example:
```json
{
  "teamName": "QA Arena",
  "sprintLengthDays": 14
}
```

**Validation rule:** File must be a JSON object with exactly these two keys. Extra keys are not permitted.

---

## `data/members.json`

A JSON array of member objects. Each object represents one team member. The team has 5 members; the array must have at least 1 entry and should have exactly 5 for a full team.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `id` | string | yes | Lowercase kebab-case slug. Must be unique across all entries. Used as the primary key referenced by `memberId` in `metrics.json`, `bugs.json`, and `initiatives.json`. Example: `"alice-m"`. |
| `name` | string | yes | Non-empty. The member's display name as it appears in the UI. |
| `designation` | string | yes | Non-empty. Displayed under the member's name on all cards and the profile page. Valid examples: `"SDET I"`, `"SDET II"`, `"SDET III"`, `"Senior SDET"`, `"Lead SDET"`, `"QA Engineer"`. Free-text — not restricted to these exact values. |
| `avatarFile` | string | yes | Filename (including extension) of the member's avatar image located at `assets/img/avatars/`. Convention: `{member-id}.png`. Example: `"alice-m.png"`. The file must exist in the repo. |

Example:
```json
[
  {
    "id": "alice-m",
    "name": "Alice Mathews",
    "designation": "Senior SDET",
    "avatarFile": "alice-m.png"
  }
]
```

**Validation rules:**
- All `id` values must be unique within the array.
- No `id` may contain spaces or uppercase letters.
- `avatarFile` must not be an empty string.

---

## `data/sprints.json`

A JSON array of sprint objects. One object per sprint.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `id` | string | yes | Lowercase kebab-case slug. Must be unique across all entries. Referenced by `sprintId` in `metrics.json`, `bugs.json`, and `initiatives.json`. Example: `"sprint-42"`. |
| `name` | string | yes | Non-empty. Human-readable display name. Example: `"Sprint 42"`. |
| `startDate` | string | yes | ISO 8601: `YYYY-MM-DD`. |
| `endDate` | string | yes | ISO 8601: `YYYY-MM-DD`. Must be on or after `startDate`. |
| `status` | string | yes | Exactly one of three literal values: `"active"`, `"completed"`, or `"upcoming"`. At most one sprint may have `status: "active"` at any time. |

Example:
```json
[
  {
    "id": "sprint-42",
    "name": "Sprint 42",
    "startDate": "2024-11-01",
    "endDate": "2024-11-14",
    "status": "completed"
  },
  {
    "id": "sprint-43",
    "name": "Sprint 43",
    "startDate": "2024-11-15",
    "endDate": "2024-11-28",
    "status": "active"
  }
]
```

**Validation rules:**
- All `id` values must be unique within the array.
- `status` must be exactly `"active"`, `"completed"`, or `"upcoming"` — no other value is valid.
- At most one entry may have `"status": "active"`.
- `endDate` must be greater than or equal to `startDate` (lexicographic comparison is safe for ISO 8601 dates).

---

## `data/metrics.json`

A JSON array. The primary data entry file. One entry per member per sprint per project. A member who worked across multiple projects in a single sprint has one entry per project — not one combined entry.

This file is append-only: once a sprint reaches `status: completed`, its entries in this file must not be modified.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `memberId` | string | yes | Must match an `id` in `members.json`. |
| `sprintId` | string | yes | Must match an `id` in `sprints.json`. |
| `projectName` | string | yes | Non-empty free-text project name. Case-sensitive — `"Payments"` and `"payments"` are treated as two different projects. Use consistent casing across entries. |
| `manualTasksCompleted` | number | yes | Non-negative integer. The count of manual testing tasks completed by this member on this project in this sprint. |
| `automationScriptsWritten` | number | yes | Non-negative integer. The count of automation scripts written by this member on this project in this sprint. |
| `notes` | string | no | Optional free-text team lead commentary. May be empty string or omitted entirely. Not displayed in the UI in the current implementation. |

Example:
```json
[
  {
    "memberId": "alice-m",
    "sprintId": "sprint-42",
    "projectName": "Payments",
    "manualTasksCompleted": 8,
    "automationScriptsWritten": 3,
    "notes": "Covered the new checkout flow regression suite."
  },
  {
    "memberId": "alice-m",
    "sprintId": "sprint-42",
    "projectName": "Onboarding",
    "manualTasksCompleted": 2,
    "automationScriptsWritten": 0
  }
]
```

**Validation rules:**
- Every `memberId` must match an `id` in `members.json`.
- Every `sprintId` must match an `id` in `sprints.json`.
- `manualTasksCompleted` and `automationScriptsWritten` must be numbers, not strings, and must be ≥ 0.
- `projectName` must not be an empty string.

---

## `data/bugs.json`

A JSON array. One entry per production bug. Production bugs only — bugs that escaped to production and were not caught before release. There is no field for pre-production bugs, developer bugs, or caught bugs. Those concepts do not exist in this system.

This file is append-only: once a sprint is completed, its bug entries must not be modified.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `memberId` | string | yes | Must match an `id` in `members.json`. The member accountable for the missed catch. |
| `sprintId` | string | yes | Must match an `id` in `sprints.json`. The sprint in which the bug was discovered in production. |
| `projectName` | string | yes | Non-empty. The project the bug belongs to. |
| `title` | string | yes | Non-empty. A short, specific description of the bug. Not a generic placeholder like "Bug fix" — must describe the actual issue. |
| `description` | string | no | Optional additional context. May be omitted or empty. |

Example:
```json
[
  {
    "memberId": "bob-t",
    "sprintId": "sprint-42",
    "projectName": "Payments",
    "title": "Payment confirmation email not sent for guest checkouts",
    "description": "Regression introduced in the v2.4 release. Affected guest checkout flow only."
  }
]
```

**Validation rules:**
- Every `memberId` must match an `id` in `members.json`.
- Every `sprintId` must match an `id` in `sprints.json`.
- `title` must not be an empty string.
- `projectName` must not be an empty string.

---

## `data/initiatives.json`

A JSON array. One entry per initiative. An initiative is something a team member has taken ownership of and completed — it is not a task from a sprint ticket. Examples of valid initiatives: wrote a test strategy document, set up a new automation framework, gave a team demo, onboarded a new tool, created a shared test data library. Vague descriptions are not acceptable.

| Field | Type | Required | Constraints |
|---|---|---|---|
| `memberId` | string | yes | Must match an `id` in `members.json`. |
| `sprintId` | string | yes | Must match an `id` in `sprints.json`. The sprint in which the initiative was completed. |
| `title` | string | yes | Non-empty. A short name for the initiative. Example: `"Set up Playwright framework for the mobile web suite"`. |
| `description` | string | yes | Non-empty. A specific description of what was delivered. Must not be vague — `"Worked on automation"` is not acceptable. Example: `"Configured Playwright 1.40 with parallel test execution, wrote 12 baseline tests for the login flow, and documented the setup steps in the team wiki."` |

Example:
```json
[
  {
    "memberId": "priya-k",
    "sprintId": "sprint-43",
    "title": "Wrote test strategy for the Notifications service",
    "description": "Produced a 6-page test strategy document covering functional, integration, and regression test scope for the new Notifications microservice. Reviewed with the dev team and merged into Confluence."
  }
]
```

**Validation rules:**
- Every `memberId` must match an `id` in `members.json`.
- Every `sprintId` must match an `id` in `sprints.json`.
- `title` must not be an empty string.
- `description` must not be an empty string.

---

## Cross-file referential integrity summary

The GitHub Actions validator enforces these foreign key relationships:

| Field | In file | Must match | In file |
|---|---|---|---|
| `memberId` | `metrics.json` | `id` | `members.json` |
| `memberId` | `bugs.json` | `id` | `members.json` |
| `memberId` | `initiatives.json` | `id` | `members.json` |
| `sprintId` | `metrics.json` | `id` | `sprints.json` |
| `sprintId` | `bugs.json` | `id` | `sprints.json` |
| `sprintId` | `initiatives.json` | `id` | `sprints.json` |

`config.json`, `members.json`, and `sprints.json` have no foreign key references — they are the root tables.
