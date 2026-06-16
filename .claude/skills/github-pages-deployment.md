# GitHub Pages Deployment

Step-by-step configuration for deploying QA-Arena on GitHub Pages, including the complete `validate.yml` workflow and all required GitHub repo settings.

---

## Repository structure requirement

GitHub Pages serves from the root of the `main` branch. The `index.html` at the root of the `QA-Arena/` repo must be at `index.html` (not inside a subdirectory). Static assets, pages, and data files are served relative to the repo root. No build step, no `dist/` folder.

---

## Step 1: Enable GitHub Pages in repo settings

1. Go to the repository on GitHub.
2. Click **Settings** → **Pages** (left sidebar).
3. Under **Source**, select **Deploy from a branch**.
4. Set the branch to `main` and the folder to `/ (root)`.
5. Click **Save**.
6. GitHub will provide the Pages URL in the format: `https://{owner}.github.io/{repo}/`

The site is live once the first push to `main` completes and the Pages deployment succeeds (typically 1–3 minutes after push).

---

## Step 2: Create the validation workflow

Create the file at `.github/workflows/validate.yml` in the repository with exactly this content:

```yaml
name: Validate data files

on:
  push:
    branches:
      - main
  pull_request:
    branches:
      - main

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Validate JSON syntax and referential integrity
        run: |
          python3 - <<'EOF'
          import json
          import sys
          import os

          errors = []

          def load(path):
              try:
                  with open(path, 'r') as f:
                      return json.load(f)
              except json.JSONDecodeError as e:
                  errors.append(f"{path}: invalid JSON — {e}")
                  return None
              except FileNotFoundError:
                  errors.append(f"{path}: file not found")
                  return None

          config      = load('data/config.json')
          members     = load('data/members.json')
          sprints     = load('data/sprints.json')
          metrics     = load('data/metrics.json')
          bugs        = load('data/bugs.json')
          initiatives = load('data/initiatives.json')

          if errors:
              for e in errors:
                  print(f"ERROR: {e}", file=sys.stderr)
              sys.exit(1)

          # config.json — must be a dict with exactly teamName and sprintLengthDays
          if not isinstance(config, dict):
              errors.append("data/config.json: must be a JSON object, not an array")
          else:
              for key in ('teamName', 'sprintLengthDays'):
                  if key not in config:
                      errors.append(f"data/config.json: missing required field '{key}'")
              if not isinstance(config.get('teamName', ''), str) or not config.get('teamName', '').strip():
                  errors.append("data/config.json: 'teamName' must be a non-empty string")
              if not isinstance(config.get('sprintLengthDays'), (int, float)):
                  errors.append("data/config.json: 'sprintLengthDays' must be a number")

          # members.json — build id set, check uniqueness and required fields
          member_ids = set()
          if not isinstance(members, list):
              errors.append("data/members.json: must be a JSON array")
          else:
              for i, m in enumerate(members):
                  for field in ('id', 'name', 'designation', 'avatarFile', 'joinDate'):
                      if field not in m:
                          errors.append(f"data/members.json[{i}]: missing required field '{field}'")
                      elif not isinstance(m[field], str) or not m[field].strip():
                          errors.append(f"data/members.json[{i}]: field '{field}' must be a non-empty string")
                  mid = m.get('id', '')
                  if mid in member_ids:
                      errors.append(f"data/members.json[{i}]: duplicate id '{mid}'")
                  member_ids.add(mid)

          # sprints.json — build id set, check uniqueness, status values, active count
          sprint_ids = set()
          active_count = 0
          valid_statuses = {'active', 'completed', 'upcoming'}
          if not isinstance(sprints, list):
              errors.append("data/sprints.json: must be a JSON array")
          else:
              for i, s in enumerate(sprints):
                  for field in ('id', 'name', 'startDate', 'endDate', 'status'):
                      if field not in s:
                          errors.append(f"data/sprints.json[{i}]: missing required field '{field}'")
                  sid = s.get('id', '')
                  if sid in sprint_ids:
                      errors.append(f"data/sprints.json[{i}]: duplicate id '{sid}'")
                  sprint_ids.add(sid)
                  status = s.get('status', '')
                  if status not in valid_statuses:
                      errors.append(f"data/sprints.json[{i}]: 'status' must be one of active/completed/upcoming, got '{status}'")
                  if status == 'active':
                      active_count += 1
              if active_count > 1:
                  errors.append(f"data/sprints.json: {active_count} sprints have status 'active' — at most 1 is allowed")

          # Helper: check memberId and sprintId references
          def check_refs(data, filename):
              if not isinstance(data, list):
                  errors.append(f"{filename}: must be a JSON array")
                  return
              for i, entry in enumerate(data):
                  mid = entry.get('memberId')
                  if mid is None:
                      errors.append(f"{filename}[{i}]: missing required field 'memberId'")
                  elif mid not in member_ids:
                      errors.append(f"{filename}[{i}]: memberId '{mid}' does not match any id in data/members.json")
                  sid = entry.get('sprintId')
                  if sid is None:
                      errors.append(f"{filename}[{i}]: missing required field 'sprintId'")
                  elif sid not in sprint_ids:
                      errors.append(f"{filename}[{i}]: sprintId '{sid}' does not match any id in data/sprints.json")

          check_refs(metrics,     'data/metrics.json')
          check_refs(bugs,        'data/bugs.json')
          check_refs(initiatives, 'data/initiatives.json')

          # metrics.json — additional field validation
          if isinstance(metrics, list):
              for i, entry in enumerate(metrics):
                  for field in ('projectName', 'manualTasksCompleted', 'automationScriptsWritten'):
                      if field not in entry:
                          errors.append(f"data/metrics.json[{i}]: missing required field '{field}'")
                  pn = entry.get('projectName', '')
                  if not isinstance(pn, str) or not pn.strip():
                      errors.append(f"data/metrics.json[{i}]: 'projectName' must be a non-empty string")
                  for num_field in ('manualTasksCompleted', 'automationScriptsWritten'):
                      val = entry.get(num_field)
                      if not isinstance(val, (int, float)) or val < 0:
                          errors.append(f"data/metrics.json[{i}]: '{num_field}' must be a non-negative number")

          # bugs.json — additional field validation
          if isinstance(bugs, list):
              for i, entry in enumerate(bugs):
                  for field in ('projectName', 'title'):
                      val = entry.get(field, '')
                      if not isinstance(val, str) or not val.strip():
                          errors.append(f"data/bugs.json[{i}]: '{field}' must be a non-empty string")

          # initiatives.json — additional field validation
          if isinstance(initiatives, list):
              for i, entry in enumerate(initiatives):
                  for field in ('title', 'description'):
                      val = entry.get(field, '')
                      if not isinstance(val, str) or not val.strip():
                          errors.append(f"data/initiatives.json[{i}]: '{field}' must be a non-empty string")

          if errors:
              print(f"\n{len(errors)} validation error(s) found:\n", file=sys.stderr)
              for e in errors:
                  print(f"  ERROR: {e}", file=sys.stderr)
              sys.exit(1)
          else:
              print(f"All data files valid.")
          EOF
```

This workflow:
- Runs on every push to `main` and every pull request targeting `main`
- Validates JSON syntax for all six data files
- Validates all required fields exist and have the correct types
- Validates `memberId` references in `metrics.json`, `bugs.json`, and `initiatives.json` against `members.json`
- Validates `sprintId` references in `metrics.json`, `bugs.json`, and `initiatives.json` against `sprints.json`
- Checks that at most one sprint has `status: "active"`
- Fails with exit code 1 and prints each error with the filename and array index on failure
- Uses only Python 3 standard library — no `pip install` step needed

---

## Step 3: Configure branch protection on `main`

After the first successful workflow run, enable branch protection to prevent invalid data from being pushed directly:

1. Go to **Settings** → **Branches**.
2. Click **Add rule** (or **Add branch protection rule**).
3. Set **Branch name pattern** to `main`.
4. Check **Require status checks to pass before merging**.
5. In the status check search box, type `validate` and select the `validate` job from the `Validate data files` workflow.
6. Check **Require branches to be up to date before merging**.
7. Check **Do not allow bypassing the above settings** — this prevents the repo owner from accidentally force-pushing invalid data.
8. Leave **Restrict who can push to matching branches** unchecked — the team lead (repo owner) pushes directly to `main`.
9. Click **Save changes**.

With this in place, any push to `main` that fails validation will be blocked.

---

## Step 4: Verify the deployment

After pushing to `main` for the first time with all files present:

1. Go to the **Actions** tab in the repository. Confirm the `Validate data files` workflow passed (green check).
2. Go to **Settings** → **Pages**. Confirm the deployment status shows as active and the URL is listed.
3. Open the GitHub Pages URL in a browser. Confirm `index.html` loads without a 404.
4. Open the browser console. Confirm there are no fetch errors for the `data/*.json` files.

If the Pages URL returns a 404, wait 2–3 minutes and reload. GitHub Pages deployment is asynchronous and can take a few minutes on the first push.

---

## Subsequent deploys

Every `git push origin main` triggers both the validation workflow and a Pages redeploy automatically. There is no manual deploy step. The team lead's workflow for updating data is:

```
1. Edit one or more files in data/
2. git add data/<filename>.json
3. git commit -m "data: <describe what was updated>"
4. git push origin main
5. Check Actions tab — if validation passes, the site updates within ~2 minutes
```

If the push fails validation, the Pages site is not updated — it continues serving the previous valid version.
