# Recipe: people (every member, and when each usually comes in) — once a day

Follow COMMON.md. Build `/tmp/cr/people.json`:

```
{"part":"people","at":"<UTC ISO>",
 "members":{"cols":["id","name","plan","status","monthly","started","lastSeen","age","phone","email","source"],"rows":[...]},
 "usual":{"cols":["id","band"],"rows":[...]}}
```

This is the biggest list (about 650 members). To keep it accurate, write each page of results to its own file
as you go (`/tmp/cr/people-1.json`, `-2`, …) with a short Python script or the Write tool, then join them.

## Calls
1. `members_read` action `query` fields {view: "members", sortBy: "surname", take: 100}, then the same with
   `skip` 100, 200, … until you have `totalCount` rows. For each member write one row:
   - `id` = member id, `name`, `plan` = the plans' names joined with ", ",
   - `status` = "Overdue" if the member is overdue, otherwise membershipStatuses joined with ", ",
   - `monthly` = the first plan's regularCharge as a number (or null),
   - `started` = membershipStarted, `lastSeen` = lastSeen, both as `yyyy-MM-dd` ("9 Dec 2026" → "2026-12-09"), "" if none,
   - `age` (number or null), `phone`, `email`, `source` (marketing source, "" if none).
2. `dashboard_read` action `visits` three times with sinceDate today−29, untilDate today, top 100 and
   fromTime/toTime 05:00–08:59 ("Early morning"), 09:00–15:59 ("Daytime"), 16:00–22:59 ("Evening");
   page each with `skip` 100 if membersWhoVisited is over 100. For each member keep the band where they
   had the most visits (ties: the earlier band) → `usual` rows `[memberId, band]`.

Then seal and commit as COMMON.md steps 4–6.
