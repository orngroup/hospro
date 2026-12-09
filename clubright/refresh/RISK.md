# risk.json: the Red, Amber and Sleeping lists (hourly)

Follow refresh/COMMON.md. Name: risk.

For each segment red, amber and sleeping: call members_read action "retention" fields {segment, take: 100}, then again with skip = the nextSkip it returns, until you have count members (Red is about 6 calls, Sleeping about 5, Amber 1).

Shape (member ids only; the page takes names and plans from the member list):
{"updatedAt": "...", "red": [id, ...], "amber": [id, ...], "sleeping": [id, ...]}

Copy each member's id exactly. Check each list's length equals that segment's count before sealing.

The order of ids does not matter: the page sorts each list by monthly charge.
