# live.json: every figure and action list (hourly)

Follow refresh/COMMON.md. Name: live. Make these calls (load each ClubRight tool with ToolSearch first; if a field name differs from the one here, read the tool's own description and take the field that means the same thing). D(n) = today plus n days.

Shape (arrays are rows, in the column order shown):

{
 "updatedAt": "...",
 "kpis": {activeMembers, activeMemberships, overdueValue, tillToday, newToday, newYesterday, cancelledToday, recurringCurrent, recurringPrevious, birthdaysToday},
 "health": {allMembers, prospects, staff, overdue, frozen, expired, cancelled, redAlert, amberAlert, sleeping, cancelRequests, retentionPercent},
 "plans": [[plan, activeMembers, activeMemberships]],
 "visits": {"summary": {...}, "days": [[date, club, class, firstIn, lastIn]], "hourwk": [[hour, weekday, weekend]], "dow": [[day, perDay]], "cells": [[day, hour, visits]], "members": [[memberId, name, visits, daysVisited, classVisits, doorVisits, avgMinutes, firstVisit, lastVisit]]},
 "bands": [[band, hours, visits, members, [[memberId, visits]]]],
 "trends": {"joins": [[date, new, cancelled]], "till": [[date, total]], "freq": [[bucket, members]], "month": [[label, joined, left]]},
 "sessions": [[id, start, className, instructor, room, booked, capacity, spacesLeft, waiting, url]],
 "classes": [[className, sessionsRun, booked, attended, noShows, utilisationPct, capacity]],
 "appointments": [[start, type, instructor, room, memberNames, url]],
 "joiners": {"summary": {count, mrrAdded, notVisited}, "rows": [[memberId, name, started, plans, source, visitsSinceStart]]},
 "cancels": {"summary": {count, membersLost, returned}, "rows": [[memberId, name, cancelled, plan, planSwitch "Yes"/"No", cameBack "Yes"/"No"]]},
 "forecast": {"summary": {nextMonthExpected, nextMonthMemberships, contractsEnding60, cancellationsBooked60}, "months": [[month, markedPaid, stillToCollect]]},
 "payments": {"summary": {allMembershipPayments, recurringCount, totalRevenue, tillTotal}, "tenders": [[name, amount]], "plans": [[plan, count, collected]]},
 "overdue": {"summary": {count, totalAmountDue}, "rows": [[memberName, plan, paymentMethod, amountDue, overdueDays, url]]},
 "failed": {"summary": {count, totalAmount, purchaseDeclines, signUpDeclines}, "rows": [[memberName, failedOn, amount, method, reason, retryState, url]]},
 "ddcancel": {"summary": {members, toChase}, "rows": [[name, what, date, toChase "Yes"/"No", url]]},
 "paymethods": {"summary": {memberships, withMandate}, "methods": [[label, memberships, members, withMandate]], "days": [[label, memberships]]},
 "value": [[memberId, rank, name, membership, products, classes, total]],
 "risk": [["Red", count, definition], ["Amber", count, definition], ["Sleeping", count, definition]],
 "mktsources": [[source, newContacts]],
 "benchmark": [[label, you, typical, percentile]],
 "staff": {"staff": [[name, role, workingHours, appointmentAvailability, permissions]], "blocks": [[staffName, from, to, reason]]},
 "notifications": {"summary": {total, open}, "types": [[type, count]], "notes": [[when, type, member, message, url]]},
 "inclub": {"summary": {count, doorToday, lastDoorScan}, "people": [[name, checkedInAt, flags, url]]},
 "tasks": {all, overdue, membershipAlerts},
 "subscription": {plan, price, every, nextTotal, nextDate, lastStatus}
}

## Working method (keeps the run small)
- These answers are long. Do not hold them all: after each call, write that section straight away with a short python snippet that loads /tmp/cr/live.json (or {} at first), sets the one key, and saves it. Keep only the fields listed here.
- hourwk and cells: only the hours 05:00 to 21:00. cells: only cells above 0.
- When every section is written, set updatedAt and seal.

## Calls
1. kpis: dashboard_read action "tiles". From tiles: activeMembers, activeMemberships, overdueValue, tillToday = tillTakingsToday, birthdaysToday = names of birthdaysToday joined with ", ". From kpis (each has values [{label, value}]): newToday / newYesterday = newMembers "Today" / "Yesterday"; cancelledToday = cancelledMembers "Today"; recurringCurrent / recurringPrevious = recurringIncome "Current Month" / "Previous Month".
2. health: report_run report "member_health". allMembers, prospects, staff; status.overdue, frozen, expired, cancelled; quickFilters.redAlert, amberAlert, sleeping, cancelRequests; retentionRate.percent as retentionPercent.
3. plans: memberships_read action "plans" fields {summary: true}: name, activeMembers, activeMemberships; leave out plans with 0 activeMembers; largest first.
4. visits: dashboard_read action "visits" fields {range: 30, top: 25} (one call only; do not page).
   summary: totalVisits, clubVisits, classVisits, doorVisits = visitsBySource.door, staffVisits = visitsBySource.staff, uniqueMembers, returningPercent, peakHour, peakHourVisits, busiestDay, firstCheckIn = clubFirstCheckIn, avgFirstIn = averageFirstCheckIn, avgLastIn = averageLastCheckIn, avgMinutes = averageVisitMinutes, endedOnTheirOwn = visitsEndedOnTheirOwn.
   days: daily, oldest first: [date, club, class, firstCheckIn, lastCheckIn]. hourwk: every hour key of visitsByHourWeekdays: [hour, weekdays value, visitsByHourWeekends value]. dow: daysRanked put in Monday..Sunday order: [day, perDay]. cells: visitsByDayOfWeekAndHour, one row per day and hour with visits above 0: [day (full name, e.g. "Monday"), hour ("17:00"), visits]. members: [memberId, name, visits, daysVisited, classVisits, doorVisits, averageMinutes, firstVisit, lastVisit].
5. bands: dashboard_read action "visits" three times with fields {sinceDate: D(-29), untilDate: D(0), fromTime, toTime, top: 1} for ["Early morning","05:00","08:59"], ["Daytime","09:00","15:59"], ["Evening","16:00","22:59"]. Row: [band, "05:00–08:59", totalVisits, uniqueMembers, []] (leave the member list empty).
6. trends: dashboard_read action "trends" fields {graphs: "memberTrend,tillSales,visitFrequency,netGain", days: 30}. joins from memberTrend [date, new, cancelled]; till from tillSales [date, total]; freq from visitFrequency [bucket, members]; month from netGain [label, joined, left].
7. sessions: diary_read action "session_list" fields {dateFrom: D(-14), dateTo: D(13)}: [id, startDate, className, instructorName, roomName, attendeeCount (or bookingCount), capacity, spacesLeft, waitingListCount, url]. Page if it says there are more.
8. classes: report_run report "class_attendance", sinceDate D(-89), untilDate D(0): byClass [className, sessionsRun, booked, attended, noShowsOnMarkedSessions, utilisationPct, capacity]. (If that report has no utilisationPct, also run "class_utilisation" for the same dates and take utilisationPct and capacity from its byClass.)
9. appointments: diary_read action "appointment_list" fields {dateFrom: D(0), dateTo: D(13)}: [startDate, appointmentTypeName, instructorName, roomName, member names joined with ", ", url].
10. joiners: report_run report "new_joiners", sinceDate = first day of the month 11 months ago, untilDate = last day of this month. summary {count, mrrAdded = recurringRevenue.netMonthlyIncrease, notVisited = notVisitedCount}; rows from recentJoiners [id, name, latestStart, plans joined ", ", source, visitsSinceStart].
11. cancels: report_run report "cancellations", same dates. summary {count, membersLost, returned}; rows from sample: [members[0].id, members[0].name, cancelled, plan, planSwitch, members[0].hasSinceReturned].
12. forecast: report_run report "revenue_forecast": summary {nextMonthExpected, nextMonthMemberships, contractsEnding60 = contractsEndingIn60Days, cancellationsBooked60 = cancellationsBookedIn60Days}; months [month, markedPaid, stillToCollect].
13. payments: report_run report "payment_breakdown", sinceDate = first of this month, untilDate = today. summary {allMembershipPayments, recurringCount = membershipPaymentCount, totalRevenue = totalRevenueCollected, tillTotal = till.totalThroughTill}; tenders: [["Cash", till.cash], ["Card terminal (PDQ)", till.pdq], ["Card online", till.cardOnline], ["Cheque", till.cheque], ["ePoints", till.ePoints], ["Discounts", till.discounts]]; plans from membershipPaymentsByPlan [plan, count, collected].
14. overdue: memberships_read action "overdue": summary {count, totalAmountDue}; rows largest amount first [memberName, plan, paymentMethod, amountDue, overdueDays, url].
15. failed: report_run report "failed_payments", sinceDate D(-91), untilDate D(0): summary {count, totalAmount, purchaseDeclines = purchaseCardDeclines.count, signUpDeclines = signUpCardDeclines.count}; rows from failures [memberName, failedOn, amount, paymentMethod, error, retryState, url].
16. ddcancel: memberships_read action "dd_cancelled" (default window, last 7 days): summary {members, toChase = activeWithNoDirectDebitNow}; rows [name, what, date, toChase, url].
17. paymethods: memberships_read action "payment_method_segment" fields {take: 1}: summary {memberships = matchedCount, withMandate = sum of totalsForClub withMandate}; methods from totalsForClub [label, total, members, withMandate] with labels StandingOrder "Standing order", DirectDebit "Direct debit", Card "Card", Cash "Cash / nothing set up", None "None"; days from totalsByPaymentDay ["Day " + paymentDay, memberships].
18. value: report_run report "member_value": results [memberId, rank, member, membership, products, classes, total], top 50.
19. risk: members_read action "retention" fields {segment, take: 1} for red, amber, sleeping: [label, count, definition].
20. mktsources: report_run report "marketing_sources", sinceDate D(-364), untilDate D(0): [source, newContacts], most first, source "None" written as "None".
21. benchmark: dashboard_read action "benchmark": metrics as text [label, you, cohortMedian, percentile]: percent units as value × 100 with one decimal and "%", gbp as "£54.96", percentile as "8th", "95th".
22. staff: staff_read action "list"; staff_read action "working_hours"; staff_read action "time_blocks" fields {fromDate: D(0), toDate: D(13)}. staff rows [name, role, working hours as text like "Mon 06:00–14:00; Tue …" or "Not set", appointment availability the same way or "Not set", permissions joined ", "]; blocks [staffName, start, end, reason].
23. notifications: messages_read action "staff_notifications" fields {dateFrom: D(-6), dateTo: D(0), take: 50}, paging while hasMore (max 6 pages): summary {total, open}; types from byType [type, count]; notes [when, type, member, message, url].
24. inclub: dashboard_read action "in_club_now": summary {count, doorToday, lastDoorScan}; people [name, checkedInAt, flags joined ", ", url]. in_club_now does not return the door figures: take doorToday = door.doorCheckInsToday and lastDoorScan = door.lastDoorScan (as ISO "2026-12-09 20:01") from messages_read action "welcome_screen".
25. tasks: work_read action "list_tasks": counts {all, overdue, membershipAlerts}.
26. subscription: club_read action "subscription": {plan, price = billing.price, every = billing.billedEvery, nextTotal = billing.nextBill.total, nextDate = billing.nextBillingDate, lastStatus = billing.recentBills[0].status}. Exception to the plain-number rule: price and nextTotal are text with the pound sign, e.g. "£214.80" (drop " incl. VAT").
