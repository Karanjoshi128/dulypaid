# UI audits

Playwright audits that load every screen the way a user would and check what
they'd see. Run them after any UI change, and review the screenshots: a
check passing is not the same as the page looking right.

| Script | What it does |
| --- | --- |
| `audit_pages.py` | Every route, light and dark, at 360 / 390 / 768 / 1024 / 1440 px. Checks status, console errors, failed requests, horizontal overflow, content cut off by its card or squeezed to nothing, `<select>` popup colours, and axe-core WCAG 2 A/AA. Full-page screenshot per page. |
| `audit_interactions.py` | Opens every dialog, menu, sheet and the command menu on every page. Checks the overlay fits the screen (or scrolls inside), focus moves in and returns to the trigger on Escape, fields are labelled, and axe passes inside it. Never clicks destructive actions and never submits. |
| `audit_validation.py` | Submits each form empty or invalid and checks the user is told why, the message is on screen, and no row was written. |
| `summary.py` | Groups the unique findings of an `audit_pages.py` report. |

## Setup

- Python 3.11+ with `pip install playwright` and `python -m playwright install chromium`.
- The local database from the README (Postgres on 127.0.0.1:55432, database `bahi_dev`), seeded with `pnpm db:seed`.
- `psql` on the PATH, or set `PSQL` to its full path. Set `QA_PG` to change the connection arguments.
- The app running with Supabase unconfigured, so the dev login cookie works:
  `pnpm dev`, or for the final pass a production build:

  ```sh
  source scripts/local-env.sh
  APP_URL=http://localhost:3100 pnpm next build
  APP_URL=http://localhost:3100 UNSAFE_DEV_AUTH=1 pnpm next start -p 3100
  ```

## Run

```sh
python -I scripts/qa/audit_pages.py qa-out/pages light,dark
python -I scripts/qa/summary.py qa-out/pages/report.json
python -I scripts/qa/audit_interactions.py qa-out/interactions light:desktop,dark:phone
python -I scripts/qa/audit_validation.py qa-out/validation light:desktop,dark:small
```

Set `QA_BASE=http://localhost:3100` to point them at the production build. In
Git Bash, prefix commands that pass a path regex with `MSYS_NO_PATHCONV=1`.

Run the final pass against the production build: the dev server adds Fast
Refresh noise and the Next.js dev badge to screenshots.
