# Recipe: live (club figures, visits, classes, staff, growth, who is in) — hourly

Follow COMMON.md. Build `/tmp/cr/live.json`:

```
{"part":"live","at":"<UTC ISO>",
 "kpi":{...}, "visits":{...}, "daily":[], "hours":[], "heat":{}, "bands":[], "dow":[], "freq":[],
 "topVisitors":[], "joinsDaily":[], "till":[], "plans":[], "methods":[], "forecast":[], "payments":{},
 "classes":[], "sessions":[], "appointments":[], "staff":[], "blocks":[], "notifications":{}, "inClub":[],
 "growth":[], "latestJoiners":[], "leavers":[], "sources":[], "bench":[]}
```

## Calls
1. `dashboard_read` action `tiles` → `kpi.activeMembers` (tiles.activeMembers), `kpi.activeMemberships`,
   `kpi.unpaidMembers`, `kpi.tillToday` (tiles.tillTakingsToday), `kpi.birthdays` (birthdaysToday names joined with ", "),
   from kpis: `kpi.newToday` / `kpi.newYesterday` (newMembers "Today"/"Yesterday"), `kpi.cancelledToday`
   (cancelledMembers "Today"), `kpi.recurringCurrent` / `kpi.recurringPrevious` (recurringIncome "Current Month"/"Previous Month").
2. `report_run` report `member_health` → `kpi.allMembers`, `kpi.prospects`, `kpi.frozen` (status.frozen),
   `kpi.redAlert`, `kpi.amberAlert`, `kpi.sleeping` (quickFilters), `kpi.retentionPct` (retentionRate.percent).
3. `dashboard_read` action `in_club_now` fields {take: 100} → `kpi.inClub` (count), `kpi.doorToday` (doorCheckInsToday),
   `kpi.lastDoorScan` (lastDoorScan, as given), and `inClub`: each result as `[name, checkedInAt, flags joined with ", "]`.
4. `memberships_read` action `overdue` → `kpi.overdueCount` (count), `kpi.overdueAmount` (totalAmountDue).
5. `report_run` report `failed_payments`, sinceDate today−91 days, untilDate today → `kpi.failed92` (count).
6. `memberships_read` action `payment_method_segment` fields {take: 1} → `kpi.membershipsTotal` (matchedCount),
   `kpi.liveDD` (sum of withMandate in totalsForClub), `methods`: one row per totalsForClub entry
   `[label, total, members, withMandate]`, labels StandingOrder→"Standing order", Cash→"Cash / nothing set up",
   DirectDebit→"Direct debit", Card→"Card", None→"None".
7. `report_run` report `revenue_forecast` → `kpi.nextMonthExpected`, `kpi.nextMonthMemberships`,
   `forecast`: `[month, markedPaid, stillToCollect]` for each of the 6 months.
8. `dashboard_read` action `trends` fields {graphs: "memberTrend,tillSales,visitFrequency,netGain", days: 30} →
   `joinsDaily`: memberTrend as `[date, new, cancelled]`; `till`: tillSales as `[date, total, transactions]`;
   `freq`: visitFrequency as `["No visits", n]`, `["1–3 visits", n]`, `["4–8 visits", n]`, `["9–15 visits", n]`, `["16+ visits", n]`;
   `growth`: netGain as `[label, joined, left]`; `kpi.newMonth` / `kpi.leftMonth` = the current month's netGain joined / left.
9. `dashboard_read` action `visits` fields {range: 30, top: 100}, then again with `skip` = the number of members you have so far until you have membersWhoVisited members →
   - `visits`: {total: totalVisits, unique: uniqueMembers, classVisits, clubVisits, peakHour, busiestDay,
     returningPct: returningPercent, firstCheckIn: clubFirstCheckIn, avgFirstIn: averageFirstCheckIn,
     avgLastIn: averageLastCheckIn, door: visitsBySource.door, staff: visitsBySource.staff, avgMinutes: averageVisitMinutes}
   - `daily`: from `daily`, only dates on or after clubFirstCheckIn, as `[date, club, class, firstCheckIn, lastCheckIn]`, oldest first.
   - `hours`: hours 05 to 21 as `["05", visitsByHourWeekdays["05:00"], visitsByHourWeekends["05:00"]]`.
   - `heat`: keys Mon Tue Wed Thu Fri Sat Sun, each 17 numbers for 05:00 to 21:00 from visitsByDayOfWeekAndHour.
   - `dow`: daysRanked in Monday-to-Sunday order as `[day, perDay]`.
   - `topVisitors`: EVERY member who visited (all pages), as `[memberId, name, visits, daysVisited (or visits), classVisits, doorVisits, averageMinutes, firstVisit, lastVisit]`.
10. `dashboard_read` action `visits` three times with sinceDate today−29, untilDate today, top 1, and
    fromTime/toTime 05:00–08:59, 09:00–15:59, 16:00–22:59 → `bands`: `["Early morning (05:00–08:59)", totalVisits, uniqueMembers]`,
    `["Daytime (09:00–15:59)", …]`, `["Evening (16:00–22:59)", …]`.
11. `memberships_read` action `plans` fields {summary: true} → `plans`: `[name, activeMembers, activeMemberships, priceSummary]`
    for plans with activeMembers above 0, largest first.
    Then `memberships_read` action `plans` (no fields; page with `skip` if the note says rows are cut) → `planDetails`, a table
    with cols `["name","price","billing","contract","sharedBy","payBy","online","members","memberships","collectionDay"]`,
    one row for EVERY plan that is not archived (including plans with nobody on them), largest take-up first:
    name, priceSummary, billingFrequency in short form ("Monthly", "Yearly, 1 payment"), contractType,
    memberLimitPerMembership (1 if absent), paymentMethods as words joined with ", " (cash→"Cash", directDebit→"Direct debit",
    standingOrder→"Standing order", card→"Card"), isCurrentlyVisibleOnline (true/false), activeMembers, activeMemberships, collectionDay.
12. `report_run` report `class_utilisation`, sinceDate today−89, untilDate today → `classes`: each byClass row as
    `[className, sessionsRun, booked, attended, noShowsOnMarkedSessions, utilisationPct, capacity]`.
13. `diary_read` action `session_list` fields {dateFrom: today−14, dateTo: today+13} → `sessions`: each result as
    `[startDate, className, instructorName, roomName, attendeeCount, capacity, spacesLeft, waitingListCount]`.
14. `diary_read` action `appointment_list` fields {dateFrom: today, dateTo: today+13} → `appointments`:
    `[startDate, appointment type name, instructorName, roomName, member names joined with ", "]`.
15. `staff_read` action `list`, then `staff_read` action `working_hours`, then `staff_read` action `time_blocks`
    fields {fromDate: today, toDate: today+13} → `staff`: each staff member as
    `[name, role, working hours as short text e.g. "Mon 06:00–14:00; Tue …" or "Not set", appointment availability the same way, permissions joined with ", "]`;
    `blocks`: `[staffName, start, end, reason]`. Leave out email addresses.
16. `messages_read` action `staff_notifications` fields {dateFrom: today−6, dateTo: today, take: 50} →
    `notifications`: {total, open, byType: `[[type, count]]`, list: `[[when, type, member, message]]`} (first 50 is enough).
17. `work_read` action `list_tasks` fields {take: 1} → `kpi.tasksAll`, `kpi.tasksOverdue`, `kpi.tasksDueToday` (counts.all/overdue/dueToday).
18. `report_run` report `payment_breakdown`, sinceDate the 1st of this month, untilDate today → `payments`:
    {total: totalRevenueCollected, recurring: membershipPayments, recurringCount: membershipPaymentCount,
    tillTotal: till.totalThroughTill, tenders: `[["Cash", till.cash], ["Card terminal (PDQ)", till.pdq], ["Card online", till.cardOnline], ["Cheque", till.cheque], ["Discounts", till.discounts]]`,
    byPlan: membershipPaymentsByPlan as `[plan, count, collected]`}.
19. `report_run` report `new_joiners`, options {basis: "memberships"}, sinceDate today−364, untilDate today →
    `latestJoiners`: recentJoiners as `[name, latestStart, plans joined with ", ", source, visitsSinceStart]`.
20. `report_run` report `cancellations`, sinceDate today−364, untilDate today → `leavers`: each sample row as
    `[member name, cancelled, plan, "Yes"/"No" for planSwitch]`.
21. `report_run` report `marketing_sources`, sinceDate today−364, untilDate today → `sources`: `[source, newContacts]`,
    most first; show the source "None" as "None recorded".
22. `dashboard_read` action `benchmark` → `bench`: each metric as `[label, you, cohortMedian, percentile]` as text:
    unit percent → value×100 with one decimal and "%" ("100%" for exactly 100, a minus sign "−" for negatives),
    unit gbp → "£54.94", percentile → "8th"/"95th" (rounded, with st/nd/rd/th).

Then seal and commit as COMMON.md steps 4–6.
