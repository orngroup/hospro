# pay.json: how every active membership pays (hourly)

Follow refresh/COMMON.md. Name: pay.

Call memberships_read action "payment_method_segment" fields {take: 100}, then again with skip = the nextSkip it returns, until you have matchedCount memberships (about 6 calls).

Shape:
{"updatedAt": "...", "rows": [[memberId, memberName, planName, method, mandate, paymentDay, startDate, lastPaidOn, lastDay, linkedIds]]}

For each membership in members:
- method: paymentMethod with these labels: StandingOrder "Standing order", DirectDebit "Direct debit", Card "Card", Cash "Cash / nothing set up", None "None".
- mandate: 1 if hasActiveMandate is true, otherwise 0.
- paymentDay: paymentDay as text, or collectionDay, or "".
- startDate, lastPaidOn, lastDay: ISO dates or "".
- linkedIds: the ids of linkedMembers joined with "," (no spaces), or "".

Write compact JSON. Check that rows has matchedCount entries before sealing.
