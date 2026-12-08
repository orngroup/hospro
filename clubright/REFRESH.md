# Brandon Hall spa dashboard: hourly data refresh

The page at https://brandon.hospro.co.uk/clubright/ reads `clubright/data.json` from the GitHub repo **orngroup/hospro** (branch `main`).
A Claude scheduled task rebuilds that one file every hour from the **Clubright MCP** connector. Nothing else in the repo is touched.

## Rules
- Read-only calls to ClubRight. Never write, message, book or change anything in ClubRight.
- data.json holds **club-level figures only**: no member names, phone numbers, emails or payment details. The page is public behind a simple shared password, so personal data must never go in. Instructor names on the timetable are fine.
- Keep the exact shape below. Numbers are plain numbers, not text. If a call fails, keep that part's values from the current data.json and still update `updatedAt`.
- `updatedAt` is the time of this run in UTC ISO format, e.g. `2026-12-08T23:00:00Z`.
- Commit with `mcp__github__create_or_update_file` (owner orngroup, repo hospro, branch main, path clubright/data.json), passing the current file's sha. Commit message: `Spa dashboard data refresh <updatedAt>`.

## Calls and where each figure comes from (dates are Europe/London; "today" is the run date)
1. `dashboard_read` action `tiles` -> kpi.activeMembers (tiles.activeMembers), kpi.activeMemberships, kpi.tillToday (tiles.tillTakingsToday), kpi.newToday (kpis.newMembers "Today"), kpi.cancelledToday (kpis.cancelledMembers "Today"), kpi.recurringCurrent / kpi.recurringPrevious (kpis.recurringIncome "Current Month" / "Previous Month").
2. `report_run` report `member_health` -> kpi.redAlert (quickFilters.redAlert), kpi.amberAlert, kpi.sleeping, kpi.frozen (status.frozen). These count memberships.
3. `dashboard_read` action `in_club_now` -> kpi.inClub (count), kpi.doorToday (doorCheckInsToday).
4. `memberships_read` action `overdue` -> kpi.overdueCount (count), kpi.overdueAmount (totalAmountDue).
5. `report_run` report `failed_payments`, sinceDate today minus 91 days, untilDate today -> kpi.failed92 (count).
6. `memberships_read` action `payment_method_segment` fields {take: 1} -> kpi.membershipsTotal (matchedCount), kpi.liveDD (sum of withMandate in totalsForClub), and `methods`: one row per totalsForClub entry `[label, total, members, withMandate]`, labels StandingOrder -> "Standing order", Cash -> "Cash / nothing set up", DirectDebit -> "Direct debit", Card -> "Card", None -> "None".
7. `report_run` report `revenue_forecast` -> kpi.nextMonthExpected, kpi.nextMonthMemberships, and `forecast`: `[month, markedPaid, stillToCollect]` for each of the 6 months.
8. `dashboard_read` action `trends` fields {graphs: "visitFrequency,netGain", days: 30} -> `freq` from visitFrequency buckets as `["No visits", n]`, `["1–3 visits", n]`, `["4–8 visits", n]`, `["9–15 visits", n]`, `["16+ visits", n]`; `growth` from netGain as `[label, joined, left]`; kpi.newMonth / kpi.leftMonth = the current month's netGain joined / left.
9. `dashboard_read` action `visits` fields {range: 30, top: 5} ->
   - `visits`: total (totalVisits), unique (uniqueMembers), classVisits, peakHour, busiestDay, returningPct (returningPercent), firstCheckIn (clubFirstCheckIn), avgFirstIn (averageFirstCheckIn), avgLastIn (averageLastCheckIn), door (visitsBySource.door), staff (visitsBySource.staff).
   - `daily`: from `daily`, only dates on or after clubFirstCheckIn, as `["8 Dec", club, class]` (day and short month), oldest first, at most 30 rows.
   - `hours`: hours 05 to 19 as `["05", visitsByHourWeekdays["05:00"], visitsByHourWeekends["05:00"]]`.
   - `heat`: keys Mon Tue Wed Thu Fri Sat Sun, each a list of 15 numbers for hours 05:00 to 19:00 from visitsByDayOfWeekAndHour.
   - `dow`: from daysRanked, Monday to Sunday order, `[day, perDay]`.
10. `dashboard_read` action `visits` three more times with sinceDate today minus 29 days, untilDate today, top 1, and fromTime/toTime 05:00–08:59, 09:00–15:59, 16:00–22:59 -> `bands`: `["Early morning (05:00–08:59)", totalVisits, uniqueMembers]`, `["Daytime (09:00–15:59)", ...]`, `["Evening (16:00–22:59)", ...]`.
11. `memberships_read` action `plans` fields {summary: true} -> `plans`: `[name, activeMembers, activeMemberships]` for plans with activeMembers above 0, largest first.
12. `report_run` report `class_utilisation`, sinceDate today minus 89 days, untilDate today -> `util`: for each byClass row, `[className, utilisationPct, "<booked> of <capacity>"]`, fullest first.
13. `diary_read` action `session_list` fields {dateFrom: today, dateTo: today plus 13 days} -> `tt`: each session as `["Tue 8 Dec 18:30", className, instructorName, roomName, attendeeCount, spacesLeft]` in date order; `load`: sessions counted per instructorName, `[name, count]`, most first.
14. `report_run` report `marketing_sources`, sinceDate today minus 364 days, untilDate today -> `sources`: `[source, newContacts]`, most first; show the source "None" as "None recorded".
15. `dashboard_read` action `benchmark` -> `bench`: for each metric `[label, you, cohortMedian, percentile]` formatted as text: percent units as e.g. "0.1%" (value × 100, one decimal), gbp as "£54.96", percentile as "8th"/"95th" (rounded, with st/nd/rd/th).

## Shape of data.json
{
  "updatedAt": "...", "source": "ClubRight",
  "kpi": { "activeMembers": 0, "activeMemberships": 0, "newToday": 0, "cancelledToday": 0, "newMonth": 0, "leftMonth": 0, "tillToday": 0,
           "recurringCurrent": 0, "recurringPrevious": 0, "nextMonthExpected": 0, "nextMonthMemberships": 0,
           "overdueAmount": 0, "overdueCount": 0, "failed92": 0, "liveDD": 0, "membershipsTotal": 0,
           "inClub": 0, "doorToday": 0, "redAlert": 0, "amberAlert": 0, "sleeping": 0, "frozen": 0 },
  "visits": { "total": 0, "unique": 0, "classVisits": 0, "peakHour": "17:00", "busiestDay": "Monday", "returningPct": 0,
              "firstCheckIn": "2026-12-03", "avgFirstIn": "06:51", "avgLastIn": "16:37", "door": 0, "staff": 0 },
  "daily": [], "hours": [], "heat": {}, "bands": [], "dow": [], "freq": [],
  "plans": [], "methods": [], "forecast": [], "util": [], "load": [], "tt": [], "growth": [], "sources": [], "bench": []
}
