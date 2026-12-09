# Brandon Hall spa dashboard: rules for every refresh

The dashboard at https://brandon.hospro.co.uk/clubright/ is served from `clubright/` in the GitHub repo
**orngroup/hospro** (branch `main`). It reads four sealed files, `clubright/sealed/live.json`, `people.json`,
`pay.json` and `risk.json`. Each one is built by its own scheduled task from the **Clubright MCP** connector,
following the recipe named in the task (LIVE.md, PEOPLE.md, PAY.md or RISK.md in this folder).

## Hard rules
- **Read-only in ClubRight.** Use only read actions (`*_read`, `report_run`). Never call a `*_write` tool,
  `membership_export`, any export option, or anything that sends, books, changes or queues something.
- **Never commit unsealed data.** The plain JSON is built only in `/tmp/cr/` and never leaves the machine except
  as the sealed file. Do not print member names, phones or emails in messages.
- **Touch nothing else in the repo.** The only file a run writes is `clubright/sealed/<part>.json`.
- The run is unattended: never ask a question. Send a message only if a step fails (one short line naming the step).

## Steps
1. Set up (shell):
   ```
   mkdir -p /tmp/cr && cd /tmp/cr
   for f in refresh/seal.py keys/public.json; do curl -fsSL -o "$(basename $f)" "https://raw.githubusercontent.com/orngroup/hospro/main/clubright/$f"; done
   python3 -c "import cryptography" 2>/dev/null || pip install --quiet --break-system-packages cryptography
   ```
   If raw.githubusercontent.com fails, fetch the same paths with
   `gh api -H "Accept: application/vnd.github.raw" "repos/orngroup/hospro/contents/clubright/<path>?ref=main" > <name>`.
2. Make the ClubRight calls in the recipe. Dates are the club's local time (Europe/London); "today" is the
   run date there. Pass dates as `yyyy-MM-dd`.
3. Write `/tmp/cr/<part>.json` exactly in the recipe's shape. Use the Write tool or a short Python script.
   - `part` is the part name; `at` is the time of this run in UTC ISO form, e.g. `2026-12-09T14:00:00Z`.
   - Tables are `{"cols": [...], "rows": [[...], ...]}` with the columns in the order given. Lists of pairs
     are plain arrays, e.g. `[["Monday", 14.3], ...]`.
   - Numbers are plain JSON numbers (no £, commas or %), dates are `yyyy-MM-dd` or `yyyy-MM-dd HH:mm`,
     a missing value is `null` or `""`. Copy figures exactly as ClubRight gives them; never estimate.
   - If a call fails, leave that key out (the page then shows "not loaded") and carry on.
   - Page through lists until you have every row the recipe asks for (`skip` / `nextSkip`), unless it gives a cap.
4. Check and seal:
   ```
   cd /tmp/cr && python3 -I seal.py public.json <part>.json <part>.sealed.json
   ```
   seal.py refuses a file that isn't valid JSON or has no `part`/`at`; fix the file and run it again.
5. Commit `/tmp/cr/<part>.sealed.json` to `clubright/sealed/<part>.json` on `main`, message
   `Spa dashboard <part> refresh <at>`.
   - First choice (shell, no need to paste the file):
     ```
     cd /tmp/cr && P=clubright/sealed/<part>.json
     SHA=$(gh api "repos/orngroup/hospro/contents/$P?ref=main" --jq .sha 2>/dev/null || true)
     python3 -I -c "import base64,json,sys; d={'message':sys.argv[1],'branch':'main','content':base64.b64encode(open(sys.argv[2],'rb').read()).decode()}; d.update({'sha':sys.argv[3]} if sys.argv[3] else {}); json.dump(d,open('put.json','w'))" "Spa dashboard <part> refresh <at>" <part>.sealed.json "$SHA"
     gh api -X PUT "repos/orngroup/hospro/contents/$P" --input put.json --jq .commit.sha
     ```
   - If that is refused, use the GitHub connector's `create_or_update_file` (owner orngroup, repo hospro,
     branch main, path `clubright/sealed/<part>.json`, the current file's sha if it exists, content = the text of
     `/tmp/cr/<part>.sealed.json`).
6. Check: read `clubright/sealed/<part>.json` back from `main` and confirm its `"at"` is this run's `at`.
   If it isn't, send one line saying the commit for <part> did not land.
