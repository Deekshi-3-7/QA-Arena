# New Member Onboarding

Exact steps for adding a new team member to the QA-Arena dashboard. Follow these steps in order. Do not skip the verification step before pushing.

---

## Step 1: Choose the member ID

The member ID is a lowercase kebab-case slug. It must:
- Contain only lowercase letters (a–z), digits (0–9), and hyphens (`-`)
- Contain no spaces, underscores, uppercase letters, or special characters
- Be unique — it must not match any existing `id` in `data/members.json`

Convention: use the member's first name and last initial, lowercase. Examples:
- Alice Mathews → `alice-m`
- Priya Krishnan → `priya-k`
- Dev Sharma → `dev-s`

If the natural slug would collide with an existing ID (e.g., two people with the same first name and last initial), append a digit: `dev-s2`.

---

## Step 2: Prepare and place the avatar image

**File location:** `assets/img/avatars/`

**Filename convention:** `{member-id}.{ext}` where `{ext}` is one of `jpg`, `png`, or `webp`. The base filename must exactly match the member's ID chosen in Step 1.

Examples:
- ID `alice-m` → filename `alice-m.jpg`
- ID `priya-k` → filename `priya-k.png`

**Requirements:**
- The image must be a real photo or avatar — no placeholder images
- Recommended dimensions: square, at least 200×200 pixels
- Keep file size reasonable for web delivery: under 200 KB is ideal

Place the file at: `assets/img/avatars/{member-id}.{ext}`

Note the full filename (including extension) — you will need it for the `avatarFile` field in Step 3.

---

## Step 3: Add the member entry to `data/members.json`

Open `data/members.json`. It is a JSON array. Append a new object to the end of the array.

Required fields:

| Field | Value to set |
|---|---|
| `id` | The slug chosen in Step 1. Example: `"priya-k"` |
| `name` | The member's full display name. Example: `"Priya Krishnan"` |
| `designation` | Their role title. Examples: `"SDET I"`, `"SDET II"`, `"Senior SDET"`, `"Lead SDET"` |
| `avatarFile` | The full filename from Step 2, including extension. Example: `"priya-k.png"` |

Example of a complete new entry:
```json
{
  "id": "priya-k",
  "name": "Priya Krishnan",
  "designation": "SDET II",
  "avatarFile": "priya-k.png"
}
```

The updated `data/members.json` must remain valid JSON: properly comma-separated entries, no trailing comma after the last entry, 2-space indentation throughout.

---

## Step 4: Verify before pushing

Run the validation script locally to confirm the addition is valid before committing. This is the same logic the GitHub Actions workflow runs.

From the repository root, run:

```bash
python3 - <<'EOF'
import json, sys

def load(path):
    with open(path) as f:
        return json.load(f)

members     = load('data/members.json')
sprints     = load('data/sprints.json')
metrics     = load('data/metrics.json')
bugs        = load('data/bugs.json')
initiatives = load('data/initiatives.json')

member_ids = set()
errors = []

for i, m in enumerate(members):
    for field in ('id', 'name', 'designation', 'avatarFile'):
        if not m.get(field, '').strip():
            errors.append(f"members.json[{i}]: '{field}' is missing or empty")
    mid = m.get('id', '')
    if mid in member_ids:
        errors.append(f"members.json[{i}]: duplicate id '{mid}'")
    member_ids.add(mid)

sprint_ids = {s['id'] for s in sprints}

for filename, data in [('metrics.json', metrics), ('bugs.json', bugs), ('initiatives.json', initiatives)]:
    for i, entry in enumerate(data):
        mid = entry.get('memberId')
        if mid not in member_ids:
            errors.append(f"{filename}[{i}]: memberId '{mid}' not found in members.json")
        sid = entry.get('sprintId')
        if sid not in sprint_ids:
            errors.append(f"{filename}[{i}]: sprintId '{sid}' not found in sprints.json")

if errors:
    for e in errors:
        print(f"ERROR: {e}", file=sys.stderr)
    sys.exit(1)
else:
    print("Validation passed.")
EOF
```

If this prints `Validation passed.`, proceed to Step 5. If it prints any errors, fix them before committing.

Also confirm the avatar file exists at the expected path:

```bash
ls assets/img/avatars/
```

The new avatar file must appear in the listing.

---

## Step 5: Commit and push

Stage only the two changed/added files:

```bash
git add data/members.json assets/img/avatars/{member-id}.{ext}
```

Replace `{member-id}.{ext}` with the actual filename (e.g., `priya-k.png`).

Commit with the `data:` prefix:

```bash
git commit -m "data: add {member name} to team roster"
```

Push to main:

```bash
git push origin main
```

---

## Step 6: Confirm in GitHub Actions

1. Go to the **Actions** tab in the repository on GitHub.
2. Find the most recent run of **Validate data files**.
3. Confirm it shows a green check (passed).

If it fails, click into the run to read the error message. The error will identify the file, array index, and field that failed — fix it locally, re-run Step 4, commit the fix, and push again.

---

## What happens on the dashboard after adding a member

Once the push passes validation and GitHub Pages redeploys (within ~2 minutes):

- The new member appears on all five member cards in `index.html` and `sprint.html`
- Their member profile page is accessible at `pages/member.html?id={member-id}`
- They appear on the leaderboard with a composite score of 0 until data entries are added for them in `metrics.json` and `initiatives.json`
- They are ranked last on the leaderboard (tied with any other zero-score members, resolved alphabetically)

The new member will show zero counts everywhere until the team lead adds their sprint data. This is expected and correct — the dashboard shows zero, not an error.
