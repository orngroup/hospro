# Recipe: pay (how every membership pays, who owes, failed payments, top payers) — once a day

Follow COMMON.md. Build `/tmp/cr/pay.json`:

```
{"part":"pay","at":"<UTC ISO>",
 "days":[["Day 1", 283], ...],
 "memberships":{"cols":["memberId","plan","method","liveDD","paymentDay","started","lastPaid","ends","linkedIds"],"rows":[...]},
 "overdue":{"count":0,"total":0,"rows":[[name, plan, method, amountDue, overdueDays], ...]},
 "failed":{"count":0,"total":0,"rows":[[name, failedOn, amount, method, reason, retryState], ...]},
 "dd":{"from":"yyyy-MM-dd","to":"yyyy-MM-dd","rows":[[name, what happened, date, "Yes"/"No" still a member to chase], ...]},
 "value":[[rank, name, membership, products, classes, total], ...]}
```

Member names for the memberships table come from the people file, so `memberships` carries only the member id.
Write each page to its own file as you go (`/tmp/cr/pay-1.json`, …) and join them at the end.

## Calls
1. `memberships_read` action `payment_method_segment` fields {take: 100}, then again with `skip` = nextSkip
   until nextSkip is null → `days`: totalsByPaymentDay as `["Day <paymentDay>", memberships]` (or `[collectionDay, memberships]`
   when there is no paymentDay); `memberships` rows, one per membership:
   `[memberId, planName, method, liveDD, paymentDay, startDate, lastPaidOn, lastDay, linkedIds]` where
   method uses the labels StandingOrder→"Standing order", Cash→"Cash / nothing set up", DirectDebit→"Direct debit",
   Card→"Card", None→"None"; liveDD is 1 if hasActiveMandate else 0; paymentDay is the number as text, or collectionDay;
   dates `yyyy-MM-dd` or ""; linkedIds = the linked members' ids joined with "," ("" if none).
2. `memberships_read` action `overdue` → `overdue`: count, total = totalAmountDue, rows from results
   (largest first), paging with `skip` if count is over the rows returned.
3. `report_run` report `failed_payments`, sinceDate today−91, untilDate today → `failed`: count, total = totalAmount,
   rows from failures as `[memberName, failedOn, amount, paymentMethod, error, retryState]`.
4. `memberships_read` action `dd_cancelled` → `dd`: from/to = the dates it covered, rows as listed.
5. `report_run` report `member_value`, take 25 → `value` rows `[rank, member, membership, products, classes, total]`.

Then seal and commit as COMMON.md steps 4–6.
