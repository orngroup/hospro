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
2. Make the ClubRight calls your recipe lists and build the JSON it describes. Write it with the Write tool to /tmp/cr/<name>.json (name = live, people, pay or risk). Build it in pieces if it is long, but the final file must be one JSON object.
3. Seal it:  cd /tmp/cr && node seal.mjs keys.json <name>.json <name> out
   It prints one line per file: "<file> <chars> <gitBlobSha>". It refuses bad JSON: fix and re-run.
4. Commit ALL the printed files in ONE commit with the GitHub tool push_files:
   owner orngroup, repo hospro, branch main, message "Spa dashboard <name> refresh <updatedAt>",
   files: one entry per printed file, path "clubright/<file>", content = the file's text exactly (read it with cat out/<file>; copy every character, keep the line breaks).
   If push_files is not available, use create_or_update_file once per file (get each file's current sha with get_file_contents first), committing the "-2", "-3" parts before the main <name>.txt.
5. Check each committed file against the local one, using the commit sha that the commit returned:
   node seal.mjs --verify out/<file> https://raw.githubusercontent.com/orngroup/hospro/<commitSha>/clubright/<file>
   It prints MATCH or MISMATCH. On MISMATCH commit that file again (with its new sha) and check again, once.
6. Finish without a message if everything matched. If the connector, the seal or the commit failed, send one short line saying which.

Never commit the plain JSON. Never put member data anywhere except inside the sealed files.
