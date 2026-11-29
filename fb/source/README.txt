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
  HosTIME employee number + clock-in PIN (from clock_roster/current). Trainers: Glenn Tarry 13123,
  Manjinder Kaur Shergill 12687, Jomy Mathai Joy 12684, David Damms-Ingle 13113, Stylianos Panouchos 13143.
  Progress is stored in Firestore: fb_training/{employee number}.
