# people.json: every member (hourly)

Follow refresh/COMMON.md. Name: people.

Call members_read action "query" fields {view: "members", take: 100, skip: 0}, then again with skip 100, 200, ... until you have totalCount rows (about 7 calls). Copy every row; do not skip anyone.

Shape:
{"updatedAt": "...", "members": [[id, name, plan, status, monthly, started, lastSeen, age, phone, email, source]]}

For each member:
- id, name: as given.
- plan: the plan names in plans, joined with ", ".
- status: "Overdue" if overdue is true, otherwise membershipStatuses joined with ", ".
- monthly: the first number in plans[].regularCharge ("59.00 monthly" -> 59), or null when it says none or no schedule.
- started: membershipStarted as ISO ("7 Dec 2026" -> "2026-12-07"); lastSeen the same; "" when missing.
- age: number or null. phone, email, source: as given, "" when missing.

Write it as compact JSON (no spaces or line breaks needed). Check that members has totalCount rows before sealing.
