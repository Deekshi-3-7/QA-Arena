# Leaderboard Ranking

Authoritative specification for how leaderboard rankings are computed and rendered. The implementation in `leaderboard.js` must match this exactly.

---

## Composite score formula

The composite score for a member is:

```
score = manualTasksCompleted + automationScriptsWritten + initiativesCompleted
```

All three counts are weighted equally — no multipliers. Production bugs do not contribute to or subtract from the composite score. The score is a plain integer sum.

**All-time composite:**
Sum every `metrics.json` entry where `memberId` matches the member across all sprints:
- `manualTasksCompleted` — sum across all entries for this member
- `automationScriptsWritten` — sum across all entries for this member

Count every `initiatives.json` entry where `memberId` matches the member across all sprints:
- `initiativesCompleted` — count of matching entries

```
allTimeScore(member) =
  sum(metrics where memberId === member.id, entry => entry.manualTasksCompleted) +
  sum(metrics where memberId === member.id, entry => entry.automationScriptsWritten) +
  initiatives.filter(i => i.memberId === member.id).length
```

**Sprint-specific composite:**
Same formula, but filtered to a single sprint:

```
sprintScore(member, sprintId) =
  sum(metrics where memberId === member.id AND sprintId === sprintId, entry => entry.manualTasksCompleted) +
  sum(metrics where memberId === member.id AND sprintId === sprintId, entry => entry.automationScriptsWritten) +
  initiatives.filter(i => i.memberId === member.id && i.sprintId === sprintId).length
```

A member with no entries for the sprint gets a score of 0 — they are still included in the ranking.

---

## Tiebreaker order

When two or more members have the same composite score, apply tiebreakers in this order:

1. **Higher initiative count wins.** The member with more `initiatives.json` entries (all-time or sprint-scoped, matching the current view) is ranked higher.
2. **Alphabetical by name ascending.** If initiative counts also tie, sort by `member.name` in ascending alphabetical order (A before Z). This is a stable, deterministic tiebreaker — it will always produce the same order.

No further tiebreakers exist. Two members who tie on score, initiatives, and name order cannot occur (names are unique).

---

## Rank number assignment

Ranks are 1-indexed. Members with the same composite score share the same rank number. The next rank after a tie group skips the occupied positions.

Example with 5 members:

| Member | Score | Rank |
|---|---|---|
| Alice | 24 | 1 |
| Bob | 19 | 2 |
| Carol | 19 | 2 |
| Dev | 15 | 4 |
| Eve | 11 | 5 |

Bob and Carol both have score 19 — they share rank 2. Dev is rank 4 (not rank 3) because ranks 2 and 3 are both occupied by the tie group.

**Implementation:** Sort the array of scored members descending by composite score (with tiebreakers applied). Then assign rank numbers by iterating: a member's rank equals their array index + 1 if their score differs from the previous member, or the previous member's rank if their score is the same.

---

## All-time view computation

1. Load all `metrics.json` entries and all `initiatives.json` entries.
2. For each member in `members.json`, compute `allTimeScore(member)` as defined above.
3. Sort all 5 members by score descending, applying tiebreakers.
4. Assign rank numbers using the rank-sharing algorithm above.
5. Render the sorted, ranked list.

The all-time view uses all entries regardless of sprint status. Completed, active, and any other sprints all count. Only `status: upcoming` sprints are irrelevant here — but since `metrics.json` and `initiatives.json` entries should not exist for upcoming sprints (the team lead adds data after work is done), this is not a filtering concern in practice. Do not add a filter for sprint status in the all-time score computation.

---

## Sprint-specific view computation

1. Determine the selected sprint ID from the sprint selector.
2. Filter `metrics.json` to entries where `sprintId === selectedSprintId`.
3. Filter `initiatives.json` to entries where `sprintId === selectedSprintId`.
4. For each member in `members.json`, compute `sprintScore(member, selectedSprintId)`.
5. Sort and assign ranks using the same algorithm as all-time.
6. Render the sorted, ranked list.

Members with no data for the selected sprint receive a score of 0 and are ranked at the bottom (or tied with other zero-score members, resolved by tiebreakers).

---

## Sprint selector — which sprints appear

The sprint selector on the leaderboard page and sprint detail page must only list sprints that meet both conditions:

1. The sprint's `status` is `"active"` or `"completed"` — never `"upcoming"`.
2. The sprint has at least one entry in `metrics.json`, `bugs.json`, or `initiatives.json`.

A sprint that exists in `sprints.json` but has zero entries across all three data files does not appear in the selector, even if its status is `"active"` or `"completed"`.

**Constructing the eligible sprint list:**

```
eligibleSprintIds = new Set([
  ...metrics.map(e => e.sprintId),
  ...bugs.map(e => e.sprintId),
  ...initiatives.map(e => e.sprintId)
])

eligibleSprints = sprints.filter(s =>
  s.status !== 'upcoming' && eligibleSprintIds.has(s.id)
)
```

Sort the eligible sprints for display: most recent `endDate` first (descending).

**Default selection on page load:** The sprint with `status: "active"` in the eligible list. If no sprint is active, the most recent sprint by `endDate` with `status: "completed"`. Resolve "most recent" by lexicographic comparison of `endDate` strings (valid because dates are ISO 8601).

---

## Toggle control behaviour

The leaderboard page has a toggle between **All-Time** and **Sprint** views:

- The toggle renders two mutually exclusive states. Only one is active at a time.
- Default on page load: **All-Time** is active.
- When the user activates **Sprint**: show the sprint selector and render the sprint-specific ranking for the default selected sprint.
- When the user activates **All-Time**: hide the sprint selector and render the all-time ranking.
- When the user changes the sprint in the selector: re-rank and re-render without a page reload. Do not reset the toggle state.

The toggle state and selected sprint are held in `leaderboard.js` module state — not in `localStorage`, not in the URL, not in the DOM. They reset to defaults on every page load.
