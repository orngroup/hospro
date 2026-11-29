THE CLARENDON F&B TRAINING ACADEMY — source files (kept in GitHub so nothing lives only on a laptop)
Live: https://brandon.hospro.co.uk/fb/   ·   brandon.hospro.co.uk/f&b/ forwards to it   ·   QR codes: /fb/qr.html

WHAT IS IN fb/
  index.html, fb-app.js, fb.css      the academy pages
  fb-content.js                      all training content (built from manual.md by build.py)
  qr.html, qrcode.js                 printable QR poster + 22 station cards
  menus/brandon-hall-menus-2026.pdf  the printed menus (guest version), linked from the academy and a QR card
  fonts/, icons, manifest            Brandon Hall branding, add-to-home-screen
  source/                            this folder: manual.md (export of the Claude Doc), build.py, quiz-bank.js,
                                     firestore-rules-fb-training.txt (already merged into the live rules)

WHEN THE MENUS CHANGE
  1. Update the Claude Doc "The Clarendon F&B Training Manual" and export it as Markdown -> replace source/manual.md
  2. In source/ run:  python3 build.py ../fb-content.js     (needs Python "markdown" and Node)
  3. Upload the new fb-content.js (and a new menus PDF if you have one, same file name).
  Or ask Claude in the Brandon Hall project to do it.

SIGN-IN
  Staff tap their name (or search their HosTIME clock-in code) and enter PIN 2222.
  The staff list = the F&B and kitchen team in fb-content.js + anyone in restaurant/bar/kitchen on the live
  HosTIME roster (clock_roster/current), so new starters appear automatically.
  Trainers sign off with their own clock-in code + their HosTIME PIN (not 2222), so only trainers can sign:
  Glenn Tarry 13123, Manjinder Kaur Shergill 12687, Jomy Mathai Joy 12684, David Damms-Ingle 13113, Stylianos Panouchos 13143.
  To let trainers use 2222 too: in fb-app.js set SIGNOFF_NEEDS_HOSTIME_PIN = false.
  Progress is stored in Firestore: fb_training/{clock-in code}.

SECTIONS
  1 Start here (M1–2) · 2 Service basics (M3–6 + food menus) · 3 Bar, wine, breakfast and Sunday (M7–10 + drinks)
  4 Selling, complaints, bills and events (M11–14 + festive) · 5 Supervisors (M15, Gold only)
  Kitchen team: one section (M2 allergens, food and festive menus) + the allergen test.
