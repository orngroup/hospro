# Recipe: risk (ClubRight's Red, Amber and Sleeping lists) — once a day

Follow COMMON.md. Build `/tmp/cr/risk.json`:

```
{"part":"risk","at":"<UTC ISO>",
 "counts":{"red":0,"amber":0,"sleeping":0},
 "red":["<memberId>", ...], "amber":[...], "sleeping":[...]}
```

Only member ids are kept here: the page looks up each member's name, plan, last visit and contact details in the
people file. Write each page to its own file as you go and join them at the end.

## Calls
For each segment `red`, `amber` and `sleeping`:
`members_read` action `retention` fields {segment: <segment>, take: 100}, then again with `skip` = nextSkip until
you have `count` members → `counts.<segment>` = count, `<segment>` = every member's id, in the order given.

Then seal and commit as COMMON.md steps 4–6.
