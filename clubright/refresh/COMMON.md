# Brandon Hall spa dashboard: how every refresh run works

The page https://brandon.hospro.co.uk/clubright/ shows ClubRight data to three people who sign in.
It reads four encrypted files in the GitHub repo orngroup/hospro (branch main), folder clubright/:

| file          | written by          | recipe             |
|---------------|---------------------|--------------------|
| live.txt      | hourly at :49       | refresh/LIVE.md    |
| people*.txt   | hourly at :07       | refresh/PEOPLE.md  |
| pay*.txt      | hourly at :22       | refresh/PAY.md     |
| risk*.txt     | hourly at :34       | refresh/RISK.md    |

## Rules
- Read-only calls to the ClubRight connector ("Clubright MCP"). Never call a *_write tool, never send a message to a member, never export.
- Unattended: never ask a question. If a call fails, retry it once; if it still fails, write an empty value for that part ([] or null) and carry on. (The previous file is encrypted, so it cannot be reused.) In people, pay and risk, a failed page means the list is incomplete: then do not commit at all, so the page keeps the last complete list.
- Dates you pass are club-local (Europe/London). "today" is the run date. Dates you write are ISO: 2026-12-09, or "2026-12-09 18:30" with a time. A ClubRight date like "8 Dec 2026" becomes "2026-12-08".
- Money and counts are plain numbers (no £, no commas). Missing values are null.
- Copy names, emails, phone numbers and ids exactly as ClubRight gives them. Never invent or guess a row.
- updatedAt is the run time in UTC ISO, e.g. "2026-12-09T10:49:00Z".

## Steps for every run
1. In the shell:
   mkdir -p /tmp/cr/out && cd /tmp/cr
   curl -fsSL -o seal.mjs https://raw.githubusercontent.com/orngroup/hospro/main/clubright/tools/seal.mjs
   curl -fsSL -o keys.json https://raw.githubusercontent.com/orngroup/hospro/main/clubright/keys.json
2. Make the ClubRight calls your recipe lists and build the JSON it describes. Write it with the Write tool to /tmp/cr/<name>.json (name = live, people, pay or risk). ClubRight answers are long, so never hold them all: after EACH call, add that call's rows to the JSON file straight away with a short python snippet (load the file or start from {}, extend the list or set the key, save), keeping only the fields the recipe lists. The final file must be one JSON object.
3. Seal it:  cd /tmp/cr && node seal.mjs keys.json <name>.json <name> out
   It prints one line per file: "<file> <chars> <gitBlobSha>". It refuses bad JSON: fix and re-run.
4. Commit with git (this keeps the sealed text byte-exact):
   - Call the tool add_repo (load it with ToolSearch: mcp__claude-code-remote__add_repo) with owner "orngroup", repo "hospro", access "push".
   - Then in the shell:
     cd /tmp/cr && rm -rf repo && git clone --depth 1 --filter=blob:none --sparse https://github.com/orngroup/hospro repo
     cd repo && git sparse-checkout set clubright
     rm -f clubright/<name>.txt clubright/<name>-*.txt && cp ../out/* clubright/
     git add -A clubright && git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "Spa dashboard <name> refresh <updatedAt>"
     git -c push.negotiate=true push origin HEAD:main
   - If the push is rejected because main moved on: git pull --rebase --depth 1 origin main, then push again (up to 3 tries).
   - Only if git cannot push at all: use the GitHub connector instead, create_or_update_file once per file (get each file's current sha with get_file_contents first), committing the "-2", "-3" parts before the main <name>.txt, content = the file's text exactly.
5. Check the pushed file against the local one, using the commit sha (git rev-parse HEAD):
   node seal.mjs --verify out/<name>.txt https://raw.githubusercontent.com/orngroup/hospro/<commitSha>/clubright/<name>.txt
   It prints MATCH or MISMATCH. On MISMATCH, push again once.
6. Finish without a message if everything matched. If the connector, the seal or the commit failed, send one short line saying which.

Never commit the plain JSON. Never put member data anywhere except inside the sealed files.
