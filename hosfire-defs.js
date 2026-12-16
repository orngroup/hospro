/* ============================================================
   HosFIRE — definitions (checks, rota, regulations)
   Brandon Hall Hotel and Spa. Standalone module: this file and
   hosfire.js are only loaded by hosfire.html.
   ============================================================ */

/* People who can sign in to HosFIRE.
   Everyone in FB_LOGINS (except spare slots) plus the extra logins below.
   Glenn Randell needs his own Firebase Auth account created ONCE:
   Firebase Console → Authentication → Add user → email and password below.
   The same email is allowed in firestore.rules (isFire). */
const HF_EXTRA_LOGINS = {
  "glenn.randell": { email: "glenn.randell@brandonhall.portal", pw: "BHGR-Fire-2026!", code: "BHGR", name: "Glenn Randell" }
};

/* Fire safety managers: can load the starting data, enter past records
   from a source, delete actions and documents. Others record checks and
   update actions. */
const HF_ADMINS = ["glenn.randell", "ajay.kawa", "raj.kumar", "alia.taub", "patrik.vlach"];

/* The named Fire Safety Manager (shown in the header, dashboard and inspector pack). */
const HF_FIRE_MANAGER = { key: "glenn.randell", name: "Glenn Randell", role: "Maintenance Manager" };

/* Extra access code asked for when someone arrives already signed in to HosPRO
   (from the HosFIRE tile). Light gate only — the real protection is the login
   and the Firestore rules. Remembered until the browser tab is closed. */
const HF_ACCESS_CODE = "999";

/* The four fire marshals. Weekly test rota: the day rotates Mon → Tue → Wed
   and the marshal rotates each week, starting on HF_ROTA_START. */
const HF_MARSHALS = ["Patrik Vlach", "Veronica Webb", "Laith Hardy", "Glenn Randell"];
const HF_ROTA_START = "2026-10-26";          // a Monday
/* Back-records: weeks and months from this date up to the rota start are
   listed on the Back-records tab so each one can be entered from Saeker. */
const HF_BACKFILL_FROM = "2026-02-02";   // Monday 2 Feb 2026
const HF_ROTA_DAYS = ["Monday", "Tuesday", "Wednesday"];

const HF_HOTEL = {
  name: "Brandon Hall Hotel and Spa",
  address: "Main Street, Brandon, Coventry CV8 3FW",
  fra: { date: "2026-02-27", signed: "2026-03-16", assessor: "Gareth Jones (MIFSM, BS 8674), Soldorlet", ref: "FRA-858B0F2E", rating: "Medium – At Risk (likelihood medium, consequence moderate harm, score 4)", review: "2027-02-27", standard: "BS 9792:2025 Type 3", rev1: "Revision 1 dated 16 Oct 2026" },
  inspection: { date: "2026-10-27", time: "10:30", inspector: "Ranjit Bahi", body: "Warwickshire Fire and Rescue Service", ref: "01/018384/RB0093/CF" }
};

/* ── Check types ──────────────────────────────────────────────
   freq: daily | weekly | monthly | event
   items: [key, label, must]   (must = red ★ — cannot be skipped)
   fields: [key, label, type, required] type: text | number | select:a|b|c | textarea */
const HF_CHECKS = [
  { id: "weekly_alarm", ref: "BHH-FS-01", name: "Weekly fire alarm test", short: "Alarm test", freq: "weekly", owner: "Fire marshal (rota)", std: "BS 5839-1 cl. 45.2",
    intro: "Tell reception and the duty manager first. Operate one manual call point (a different one each week, in rotation). If the alarm is not heard everywhere or the panel shows a fault, report it to Leader Systems the same day.",
    fields: [["callpoint", "Call point number and location", "text", true], ["zone", "Zone", "text", true], ["time", "Time of test", "time", true]],
    items: [["panel", "Panel showed the alarm for the correct zone", true], ["sounders", "Sounders heard in all areas (including spa and Woodlands)", true],
            ["reset", "Panel reset and showing normal", true], ["logbook", "Entry made in the fire alarm logbook at the panel", true],
            ["release", "Door hold-open devices released on alarm", false]] },
  { id: "daily", ref: "BHH-FS-02", name: "Daily fire safety checks", short: "Daily", freq: "daily", owner: "Duty manager / night porter", std: "RRO 2005 Art. 14 and 17",
    intro: "At the start of each day. Any blocked exit or panel fault is put right or reported immediately.",
    fields: [],
    items: [["exits", "Final exits unlocked and clear", true], ["routes", "Escape routes and corridors clear", true], ["panel", "Fire alarm panel normal (no faults)", true],
            ["doors", "Fire doors shut, not wedged", true], ["signs", "Exit signs lit", false], ["ext", "Extinguishers in place", false], ["assembly", "Route to the assembly point clear", false]] },
  { id: "el_weekly", ref: "BHH-FS-03A", name: "Emergency lighting weekly visual check", short: "EL weekly", freq: "weekly", owner: "Maintenance", std: "BS 5266-1",
    intro: "Walk the building and check the green indicator LED on each self-contained fitting.",
    fields: [["failed", "Failed fittings (location / number)", "textarea", false]],
    items: [["leds", "All indicator LEDs showing healthy", true], ["reported", "Any failures reported to the contractor", false]] },
  { id: "el_monthly", ref: "BHH-FS-03B", name: "Emergency lighting monthly function test", short: "EL monthly", freq: "monthly", owner: "Maintenance", std: "BS 5266-1 cl. 12",
    intro: "Switch each circuit to battery with the test key for a short period. Check every fitting lights, then restore mains and check the LEDs come back on.",
    fields: [["areas", "Areas / circuits tested", "textarea", true], ["count", "Fittings tested (number)", "number", true], ["failed", "Failed fitting numbers and locations", "textarea", false]],
    items: [["lit", "All fittings lit on test", true], ["restored", "All LEDs back on after the test", true], ["signs", "Exit signs lit on battery", true]] },
  { id: "doors_weekly", ref: "BHH-FS-04A", name: "Fire door weekly check", short: "Doors weekly", freq: "weekly", owner: "Maintenance", std: "RRO 2005 Art. 17; FSO guidance",
    intro: "Check the fire doors on escape routes and stair enclosures.",
    fields: [["defects", "Defects found (door / location)", "textarea", false]],
    items: [["close", "All doors close fully and latch", true], ["holdopen", "Hold-open devices release on alarm test", true], ["wedge", "No doors wedged or propped open", true]] },
  { id: "doors_monthly", ref: "BHH-FS-04B", name: "Fire door monthly detailed check", short: "Doors monthly", freq: "monthly", owner: "Maintenance", std: "BS 9999 / FSO guidance",
    intro: "Detailed check of a sample of fire doors, including bedroom doors. Record the doors checked.",
    fields: [["doors", "Doors checked (numbers / locations)", "textarea", true], ["defects", "Defects and action", "textarea", false]],
    items: [["close", "Close and latch from any angle", true], ["seals", "Intumescent seals and smoke strips intact", true], ["gaps", "No damage, gaps over 4 mm or missing parts", true], ["signs", "Fire door signage in place", false]] },
  { id: "extinguishers", ref: "BHH-FS-05", name: "Fire extinguisher monthly check", short: "Extinguishers", freq: "monthly", owner: "Maintenance", std: "BS 5306-3",
    intro: "Check every extinguisher and fire blanket. Report any missing, discharged or damaged unit to the contractor the same day.",
    fields: [["checked", "Number of units checked", "number", true], ["issues", "Units with issues (number / location)", "textarea", false]],
    items: [["place", "All in place, visible and signed", true], ["pins", "Pins and tamper tags intact", true], ["gauge", "Gauges in the green (where fitted)", false], ["label", "Service labels in date", true], ["blankets", "Fire blankets in place (kitchens, spa)", false]] },
  { id: "kitchen", ref: "BHH-FS-06", name: "Kitchen extract and suppression weekly check", short: "Kitchen", freq: "weekly", owner: "Head chef", std: "TR19 Grease; RRO 2005",
    intro: "Extraction must be running before cooking starts. Grease filters cleaned at least weekly.",
    fields: [["kitchen", "Kitchen", "select:Main kitchen|Woodlands kitchen|Both", true]],
    items: [["filters", "Grease filters removed and cleaned", true], ["canopy", "Canopy wiped down", false], ["nozzles", "Suppression nozzle caps in place", true], ["gas", "Gas shut-off accessible and labelled", true], ["blanket", "Fire blanket and wet chemical extinguisher in place", true]] },
  { id: "laundry", ref: "BHH-FS-07", name: "Laundry lint and dryer check", short: "Laundry", freq: "daily", owner: "Housekeeping lead", std: "FRA action A19",
    intro: "Spontaneous combustion of hot linen is a known hotel fire cause. Never leave dryers running or hot linen piled when the laundry is unattended.",
    fields: [],
    items: [["lint", "Lint filters cleaned after every load", true], ["clear", "Area around dryers clear of linen and combustibles", true], ["cool", "Dryers off and linen cooled and spread before leaving", true]] },
  { id: "spa", ref: "BHH-FS-23", name: "Spa and leisure weekly fire check", short: "Spa", freq: "weekly", owner: "Spa manager", std: "RRO 2005 Art. 22 (shared areas)",
    intro: "Spa areas are shared with Granite Leisure. Pass any issue to them and record it here.",
    fields: [["issues", "Issues found / passed to Granite Leisure", "textarea", false]],
    items: [["sauna", "Sauna heater guard in place; nothing stored on or near the heater", true], ["towels", "No towels or linen drying on heaters", true],
            ["chem", "Pool chemicals stored apart (acids away from chlorine) and the store locked", true], ["plant", "Plant room clear of combustible storage", true],
            ["exits", "Spa fire exits and changing room routes clear", true], ["alarm", "Fire alarm sounder audible / visual beacon working in wet areas (from last weekly test)", false],
            ["steam", "Steam room generator and controls area clear; no storage", true], ["robes", "Robes / towels available at the spa exit for guests evacuated from wet areas", false],
            ["treat", "Treatment rooms: no candles left unattended; wax heaters and electrics switched off when not in use", true],
            ["count", "Spa reception can produce a list of guests in the spa (for roll call)", true]] },
  { id: "co_alarm", ref: "BHH-FS-24", name: "Plant room CO alarm and gas check", short: "Gas / CO", freq: "monthly", owner: "Maintenance", std: "Gas Safety (Installation and Use) Regs 1998",
    intro: "Test the carbon monoxide alarm(s) in the boiler plant room and check appliances under a warning notice are still isolated.",
    fields: [["notes", "Notes", "textarea", false]],
    items: [["co", "CO alarm tested and working", true], ["isolated", "Appliances under a warning notice still isolated and labelled", true], ["clear", "Plant room clear of storage", true], ["valve", "Emergency gas control valve accessible and labelled", true]] },
  { id: "walkround", ref: "BHH-FS-08", name: "Monthly fire safety walk-round (manager)", short: "Walk-round", freq: "monthly", owner: "Manager", std: "RRO 2005 Art. 11",
    intro: "The manager's monthly check that the system is working. Any 'fail' becomes an action.",
    fields: [["rooms", "Bedrooms sampled for fire action notices", "text", false]],
    items: [["logbook", "Fire alarm logbook up to date; every false alarm recorded with its cause", true], ["el", "Emergency lighting weekly and monthly checks done", true],
            ["doors", "Fire door checks done", true], ["ext", "Extinguisher monthly check done", true], ["daily", "Daily checks completed every day", true],
            ["routes", "Escape routes, final exits and route to the assembly point clear", true], ["co", "Plant room CO alarm tested", true],
            ["gas", "Gas appliances under a warning notice still isolated", true], ["induction", "New staff this month given fire induction", true],
            ["drill", "Fire drill due? (twice a year, including night staff)", true], ["notices", "Fire action notices in sampled bedrooms, including 'do not use the lift'", false],
            ["signs", "Exit signs lit and visible", false], ["logs", "Kitchen, laundry and spa logs completed", false], ["bins", "Bins stored away from the building", false],
            ["elec", "No overloaded sockets or damaged leads", false], ["hotwork", "Hot work permits used where needed", false], ["peeps", "PEEPs completed and night staff told", false],
            ["contract", "Contractor services due next month booked", false], ["fra", "Changes to the building or its use passed to the fire risk assessor", false],
            ["granite", "Shared-area issues passed to Granite Leisure", false]] },
  { id: "drill", ref: "BHH-FS-12", name: "Fire drill / evacuation", short: "Drill", freq: "event", owner: "Manager / fire marshals", std: "RRO 2005 Art. 21",
    intro: "At least twice a year, including one with night staff. Record what really happened, including anything that went wrong.",
    fields: [["shift", "Day or night drill", "select:Day|Night", true], ["time", "Time alarm started", "time", true], ["evac", "Evacuation time (minutes)", "number", true],
             ["staff", "Staff taking part (number)", "number", true], ["names", "Marshals and staff taking part", "textarea", true], ["issues", "Issues found and actions", "textarea", false]],
    items: [["heard", "Alarm heard in every area", true], ["panel", "Duty manager went to the panel and identified the zone", true], ["call", "999 call made (simulated) with the correct address and location", true],
            ["sweep", "Allocated areas swept and doors closed behind", true], ["lift", "Lift not used", true], ["peep", "Guests needing assistance helped as set out in their PEEP", true],
            ["rollcall", "Roll call completed (arrivals list, staff rota, sign-in book)", true], ["meet", "Person named to meet the fire service", true],
            ["reentry", "Nobody re-entered before the all-clear", true], ["reset", "Panel reset and drill entered in the logbook", true]] },
  { id: "alarm_event", ref: "BHH-FS-10", name: "Fire alarm event / false alarm / fault", short: "Alarm event", freq: "event", owner: "Duty manager", std: "BS 5839-1 cl. 48",
    intro: "Record every activation (real, false or unwanted) and every fault shown on the panel.",
    fields: [["time", "Time", "time", true], ["kind", "Type", "select:Fire|False alarm|Unwanted alarm (e.g. steam, cooking)|Fault|Disablement / isolation", true],
             ["zone", "Zone / device", "text", true], ["cause", "Cause", "textarea", true], ["call999", "999 called", "select:Yes|No", true],
             ["frs", "Fire service attended", "select:Yes|No", true], ["action", "Action taken / reset by", "textarea", true]],
    items: [] },
  { id: "event", ref: "BHH-FS-25", name: "Pre-event fire safety check (venue booking)", short: "Event", freq: "event", owner: "Events / duty manager", std: "RRO 2005 Art. 14, 15; approved premises",
    intro: "Before every event, wedding ceremony or function room booking. Check the numbers against the room's fire occupancy limit and the layout keeps every exit clear.",
    fields: [["venue", "Room / venue", "venue", true], ["bookingRef", "Booking reference / client", "text", true], ["eventType", "Type", "select:Wedding ceremony|Wedding breakfast / reception|Meeting / conference|Dinner / party|Funeral / celebration of life|Other", true],
             ["guests", "Number of guests and staff in the room", "number", true], ["layout", "Layout", "select:boardroom|ushape|theatre|cabaret|reception", true], ["time", "Event start time", "time", false],
             ["marshal", "Fire marshal / duty manager on duty", "text", true]],
    items: [["capacity", "Numbers are within the room's fire occupancy limit for this layout", true], ["exits", "All exits and routes clear of tables, staging, AV, prams and coats", true],
            ["signs", "Exit signs visible (not covered by drapes or décor)", true], ["doors", "Fire doors not wedged or propped", true],
            ["flames", "No naked flames, or candles only in approved enclosed holders", true], ["decor", "Drapes and décor flame-retardant (supplier certificate seen) — N/A if none", false],
            ["elec", "Supplier electrical equipment visibly safe and PAT-tested; no trailing leads across exits", true], ["brief", "Event lead / organiser told the evacuation route, assembly point and not to use the lift", true],
            ["peep", "Guests needing assistance identified and plan agreed (PEEP)", true], ["contractors", "Outside suppliers signed in and given the fire information", false]] },
  { id: "contractor", ref: "BHH-FS-11", name: "Contractor visit / service", short: "Contractor", freq: "event", owner: "Maintenance", std: "BS 5839-1 / 5266-1 / 5306-3",
    intro: "Record every contractor visit for a fire safety system. Upload the certificate in the Certificates tab.",
    fields: [["contractor", "Contractor and engineer", "text", true], ["system", "System", "select:Fire alarm|Emergency lighting|Extinguishers|Kitchen suppression (Ansul)|Gas|Electrical|Fire doors|Kitchen extract|Other", true],
             ["jobref", "Certificate / job reference", "text", true], ["result", "Result", "select:Satisfactory|Satisfactory with defects|Unsatisfactory", true],
             ["defects", "Defects left open", "textarea", false], ["next", "Next visit due", "date", false]],
    items: [] }
];

/* Sources allowed when entering a past record (Manager → Enter a past record).
   A past record is only ever a copy of something that was recorded at the time. */
const HF_SOURCES = [
  "Saeker task history",
  "FireClass panel event log (printout)",
  "Paper form / logbook kept at the time",
  "Contractor report or certificate",
  "Email or message sent at the time",
  "Marshal retrospective statement (BHH-FS-22)"
];

const HF_STATUS = ["Not started", "In progress", "Completed"];
const HF_PRIORITY = ["High", "Medium", "Low"];
const HF_ACTION_CATS = ["FRA action", "Training", "Leader Systems", "Emergency lighting", "Electrical and lighting", "Gas appliances", "Extinguishers", "Saeker", "Inspection", "Records", "Other"];

const HF_DOC_CATS = ["Fire risk assessment", "Inspection / enforcement", "Policy and procedure", "Contract", "Certificate / report", "Quote", "Correspondence", "Statement", "Form", "Manual (equipment)", "Training", "Photo / evidence", "Floor plan", "Other"];

const HF_COURSES = [
  ["induction", "Fire induction", 0],
  ["refresher", "Annual refresher", 12],
  ["marshal", "Fire marshal course", 36],
  ["extinguisher", "Extinguisher use", 12],
  ["procedure", "Fire procedure briefing signed", 12],
  ["drill", "Last drill taken part in", 12],
  ["reception", "Reception alarm procedure briefing", 12, ["reception", "nights"]],   // reception and night staff only
  ["monthly", "Monthly fire refresher", 1],
  ["coshh", "Housekeeping COSHH", 12, ["housekeeping"]],  // housekeeping only — recorded by the combined housekeeping module (HF_TRAIN_HK), renewed every 12 months
  ["hkstd", "Room standards", 12, ["housekeeping"]],       // housekeeping only — recorded by the combined housekeeping module (HF_TRAIN_HK), renewed every 12 months
  ["kfood", "Food safety and hygiene", 12, ["kitchen"]],     // kitchen only — recorded by the kitchen module (HF_TRAIN_KT), renewed every 12 months
  ["kallergen", "Allergens", 12, ["kitchen"]],               // kitchen only — recorded by HF_TRAIN_KT
  ["kcoshh", "Kitchen chemicals (COSHH)", 12, ["kitchen"]]   // kitchen only — recorded by HF_TRAIN_KT
];
const courseApplies = (t, c) => !c[3] || c[3].includes((t && t.dept) || "other");

/* ── Regulations and standards ─────────────────────────────── */
const HF_REGS = [
  { t: "Regulatory Reform (Fire Safety) Order 2005", items: [
    ["Art. 3 / 5", "Responsible person: the employer and anyone with control of the premises. At Brandon Hall: the operator, with the owner and Granite Leisure for shared areas."],
    ["Art. 9", "Suitable and sufficient fire risk assessment, reviewed regularly and after any significant change. Significant findings recorded (5 or more employees or licensed premises)."],
    ["Art. 11", "Fire safety arrangements for planning, organisation, control, monitoring and review, recorded."],
    ["Art. 13", "Fire detection and warning, firefighting equipment, and competent persons to carry out firefighting measures."],
    ["Art. 14", "Emergency routes and exits kept clear, signed and lit by emergency lighting."],
    ["Art. 15", "Procedures for serious and imminent danger, with competent persons nominated to carry out evacuation (fire marshals)."],
    ["Art. 17", "Maintenance: facilities, equipment and devices kept in efficient working order and good repair."],
    ["Art. 18", "Competent persons appointed to assist with preventive and protective measures."],
    ["Art. 19", "Information to employees about risks, measures and procedures."],
    ["Art. 21", "Training: at induction, on exposure to new risks, repeated periodically, in working hours."],
    ["Art. 22", "Co-operation and co-ordination where premises are shared (owner, operator, Granite Leisure)."],
    ["Art. 32", "Offences: failure to comply that places people at risk of death or serious injury."]
  ]},
  { t: "British Standards and guidance used", items: [
    ["BS 5839-1:2017", "Fire alarm: weekly user test of a different call point each week, at a similar time; service by a competent contractor at intervals not exceeding 6 months (we contract quarterly); logbook of all events, tests and faults."],
    ["BS 5266-1:2016", "Emergency lighting: monthly short function test of every fitting; annual full rated-duration (3-hour) test; records kept."],
    ["BS 5306-3:2017", "Portable extinguishers: monthly visual check by the premises; annual basic service by a competent person; extended service / discharge test at set intervals."],
    ["BS 9999 / BS 8214", "Fire doors: self-closing, latching, seals intact, gaps within tolerance; periodic inspection by a competent person (FRA action A12)."],
    ["TR19 Grease (BESA)", "Kitchen extract duct cleaning at intervals based on use (typically 3, 6 or 12 months), with a post-clean report."],
    ["PAS 79-1:2020", "Method used for the fire risk assessment."],
    ["Gas Safety (Installation and Use) Regs 1998", "Annual gas safety check by a Gas Safe engineer; appliances under a warning notice must not be used until made safe."],
    ["Electricity at Work Regs 1989 / BS 7671", "Fixed wiring inspected (EICR) at the recommended interval; portable appliances tested by risk."],
    ["HM Government guide: Sleeping accommodation", "Guidance for hotels: evacuation strategy, night staffing, PEEPs and training for staff on night duty."]
  ]},
  { t: "Our evacuation strategy", items: [
    ["Strategy", "Simultaneous evacuation on the sounding of the alarm."],
    ["Calling the fire service", "Staff must call 999 on every activation and never assume a monitoring service has called (whether the alarm is also remotely monitored is being confirmed with Leader Systems)."],
    ["Assembly point", "As shown on the fire action notices."],
    ["Guests needing assistance", "Personal or general emergency evacuation plans (PEEPs / GEEPs) made at check-in; night staff told."],
    ["Lifts", "Not used for evacuation."]
  ]}
];

/* ── Compliance calendar (fed into the Diary) ───────────────── */
const HF_CALENDAR = [
  { what: "Fire alarm service (Leader Systems)", every: 3, cert: "CERT-01" },
  { what: "Kitchen suppression (Ansul) service", every: 6, cert: "CERT-04" },
  { what: "Emergency lighting annual 3-hour test", every: 12, cert: "CERT-02" },
  { what: "Extinguisher annual service", every: 12, cert: "CERT-03" },
  { what: "Gas safety record (WarmFix)", every: 12, cert: "CERT-05" },
  { what: "Fire risk assessment review", every: 12, cert: "CERT-11" },
  { what: "Fire door inspection", every: 12, cert: "CERT-08" },
  { what: "Kitchen extract duct clean (TR19)", every: 12, cert: "CERT-09" }
];

/* ── What the fire safety officer looks at (Fire Safety Order audit) ──
   Used by the "Audit readiness" tab. [id, what he will ask for / look at, where the evidence is] */
const HF_AUDIT = [
  { t: "Fire risk assessment and management", items: [
    ["fra", "A current fire risk assessment covering the whole premises — hotel, bedrooms, kitchens, spa, Woodlands and the function / ceremony rooms", "Documents"],
    ["fraplan", "Progress on the FRA action plan (A1–A19), with dates and evidence", "Actions"],
    ["rp", "Who the responsible person is, and the named Fire Safety Manager (Glenn Randell)", "Dashboard / Settings"],
    ["coop", "Co-operation with Granite Leisure and the owner for shared areas (spa, Woodlands) — signed responsibilities statement", "Documents (BHH-FS-17)"],
    ["policy", "Fire safety policy and written fire procedure, signed and adopted", "Documents"]]},
  { t: "Fire alarm and detection", items: [
    ["weekly", "Weekly call point tests — logbook showing date, call point, result, who did it", "Weekly tests / Back-records"],
    ["service", "Fire alarm service certificates every 6 months or less (BS 5839-1) — current one", "Certificates"],
    ["faults", "Open faults (sounders, detectors, Chair Room) and what is being done in the meantime", "Actions (A1, A2, L1, L2)"],
    ["false", "False alarm log with causes, and the investigation (reception, bar, restaurant)", "Logbook (alarm events), A6"],
    ["zones", "Zone charts at the panels", "Actions (A4, L3)"],
    ["999", "How the fire service is called (staff call 999 on every activation; monitoring position being confirmed)", "Regulations / procedure"]]},
  { t: "Escape routes, doors and lighting", items: [
    ["routes", "Escape routes and final exits clear, unlocked and signed — he will walk them", "Daily checks"],
    ["doors", "Fire doors closing and latching, not wedged; bedroom doors; annual inspection", "Fire door checks, A12"],
    ["el", "Emergency lighting monthly tests and annual 3-hour certificate; the 43 failed fittings", "Checks, Certificates, E1–E6"],
    ["notices", "Fire action notices in bedrooms and public areas", "Walk-round, I6"]]},
  { t: "Firefighting equipment and hazards", items: [
    ["ext", "Extinguishers serviced annually and checked monthly", "Certificates, Extinguisher checks"],
    ["kitchen", "Kitchen: suppression (Ansul) serviced, extract duct cleaned (TR19), filters cleaned", "Certificates, Kitchen checks, A10, A18"],
    ["gas", "Gas safety record; the 3 failed appliances isolated or replaced", "Certificates, G1–G4"],
    ["elec", "EICR and PAT current", "Certificates"],
    ["laundry", "Laundry: lint cleaning, dryers not left running", "Laundry checks, A19"],
    ["hotwork", "Hot work permits for contractors", "Drills, PEEPs, permits"],
    ["arson", "Bins and combustible storage away from the building", "Walk-round"]]},
  { t: "Spa and leisure (shared with Granite Leisure)", items: [
    ["spa_fra", "The spa is covered by the FRA and its actions", "Documents / Actions"],
    ["spa_evac", "Spa evacuation procedure — guests in the pool, sauna, steam room, treatment rooms; robes and towels; roll call from spa bookings", "Spa checks / procedure"],
    ["spa_alarm", "Alarm audible / visible in wet areas and treatment rooms", "Weekly tests, Spa checks"],
    ["spa_chem", "Pool chemical store: acids and chlorine kept apart, store locked, signed", "Spa checks"],
    ["spa_heat", "Sauna and steam room heaters: guards, nothing stored, controls", "Spa checks"],
    ["spa_staff", "Spa staff trained and in the drills", "Training"],
    ["spa_panel", "Zone chart at the spa panel", "A4"]]},
  { t: "Function rooms, events and room bookings (approved premises)", items: [
    ["occ", "Maximum occupancy for each function room / ceremony room, agreed with the FRA", "Venues & events"],
    ["layout", "Event layouts keep every exit clear; pre-event check done for each booking", "Venues & events"],
    ["ceremony", "Rooms named on the marriage licence application are covered by the FRA", "Venues & events, I10"],
    ["decor", "Candles, décor and supplier equipment controlled at events", "Pre-event checks"],
    ["bedrooms", "Bedroom bookings: guests needing assistance identified at check-in (PEEP), night staff told", "Drills, PEEPs, permits"]]},
  { t: "People: training, drills and night staff", items: [
    ["train", "Staff fire induction and annual refresher records", "Training"],
    ["marshals", "Fire marshals named and trained", "Training"],
    ["drills", "Drills twice a year, including night staff, with records", "Drills"],
    ["night", "Night staffing: how many, what they do, can they evacuate the building", "Procedure, I9"],
    ["peeps", "PEEPs / refuge arrangements and the refuge communication system", "Drills, PEEPs, permits, A13"]]}
];
const HF_READY = ["Not ready", "Partly ready", "Ready"];

/* Who an action came from / sits with — shown as a coloured tag in HosFIRE and
   HosFIRE Mobile. Hotel (our own) actions stay blue. */
const HF_SOURCES_TAG = [
  { key: "leader",    label: "Leader Systems",  color: "#6A3FA0", test: (a) => /leader/i.test(`${a.contractor} ${a.category}`) },
  { key: "warmfix",   label: "WarmFix (gas)",   color: "#8D5524", test: (a) => /warmfix/i.test(a.contractor || "") || a.category === "Gas appliances" },
  { key: "yec",       label: "YEC",             color: "#AD1457", test: (a) => /\byec\b/i.test(a.contractor || "") },
  { key: "soldorlet", label: "Soldorlet (FRA)", color: "#00897B", test: (a) => /soldorlet|gareth/i.test(`${a.contractor} ${a.source}`) || a.category === "FRA action" },
  { key: "saeker",    label: "Saeker",          color: "#E07B00", test: (a) => a.category === "Saeker" },
  { key: "hotel",     label: "Brandon Hall",    color: "#1D4E89", test: () => true }
];
function HF_SOURCE_OF(a) { a = a || {}; return HF_SOURCES_TAG.find((s) => s.test({ contractor: a.contractor || "", category: a.category || "", source: a.source || "" })); }

/* ── Documents that need signing, and by whom ──
   who: a HosFIRE login key (signs electronically in HosFIRE), or ext: an outside party
   (signs on paper; upload the signed copy to the document). */
const HF_SIGN_REQ = (() => {
  // date = the date already typed beside that signature on the document
  const G = { who: "glenn.randell", role: "Prepared by (Fire Safety Manager)", date: "2026-10-25" }, P = { who: "patrik.vlach", role: "Approved by (Manager, for 7 Hospitality (UK) Limited)", date: "2026-10-26" };
  const r = {
    "doc-manual": [G, P],
    "doc-st-01": [G, P], "doc-st-02": [G, P], "doc-st-04": [G, P], "doc-st-05": [G, P], "doc-st-06": [G, P], "doc-st-08": [G, P],
    "doc-st-03": [{ ext: "7H Hospitality (owner)", role: "For the owner", date: "2026-10-26" }, P, { ext: "Granite Leisure (tenant)", role: "For Granite Leisure" }],
    "doc-st-07": [G, P, { ext: "Soldorlet — Gareth Jones", role: "Fire risk assessor (agreed)" }],
    "doc-st-09": [{ who: "patrik.vlach", role: "Signatory, for 7 Hospitality (UK) Limited", date: "2026-10-26" }],
    "doc-st-10": [{ who: "glenn.randell", role: "Signatory (Fire Safety Manager)", date: "2026-10-26" }],
    "doc-st-11": [{ who: "glenn.randell", role: "Checked by (Fire Safety Manager)" }, { ext: "WarmFix Ltd engineer", role: "Confirmed by WarmFix" }, { ...P, date: "" }]
  };
  return r;
})();
/* Marshal retrospective statements (BHH-FS-22): each marshal writes and signs their own, online. */
const HF_RETRO = [["patrik.vlach", "Patrik Vlach"], ["veronica.webb", "Veronica Webb"], ["laith.hardy", "Laith Hardy"], ["glenn.randell", "Glenn Randell"]];

/* ── Reception Fire Alarm Activation Procedure (from Front Office, Oct 2026) ── */
const HF_RECEPTION_STEPS = [
  ["Treat every activation as genuine", "Stop normal duties. If safe and trained, note the zone on the panel — never delay evacuation to investigate. Do not silence, reset or isolate unless authorised."],
  ["Tell the duty manager and marshals", "Using the hotel's emergency communication arrangements."],
  ["Call 999 — Fire and Rescue", "Every time. Do not assume a monitoring service has called. Give hotel name, address, zone, any smoke or fire, people at risk and a callback number."],
  ["Warn and direct guests", "Calmly to the safe exits and assembly point. Never the lifts."],
  ["Take the records — only if safe", "Occupancy report, staff sign-in register, contractor and visitor records. Never delay leaving to fetch paperwork."],
  ["Leave by a safe route", "Do not stay at reception for calls or go to check rooms. Never enter smoke."],
  ["At the assembly point", "Give the duty manager the records, panel details and anyone needing help. Report anyone missing and their last location to the fire service — nobody goes back in."],
  ["Re-entry and recording", "Only when authorised with the fire service's agreement. Record the activation, actions, defects and follow-up."],
  ["Night shift", "Same principles. At handover confirm panel status, known defects, staff register and who calls 999, warns guests, assists and briefs the fire service."]
];

/* Site facts confirmed by Glenn Randell, 26 Oct 2026 (used when Settings → Site facts is blank) */
const HF_SITE_DEFAULT = {
  assembly: "Out of the front door, turn right, across the car park (moving this week — drop-kerb works)",
  mainPanel: "Main entrance, down the disabled ramp",
  spaPanel: "Spa (Granite Leisure — their team leaders maintain it and keep its logs)",
  granite: "Aiden — 07301 067739",
  leaderPhone: "01788 542 220"
};

/* ── Shared front-desk / training login (kiosk) ─────────────────────
   Used by hosfire-checks.html and hosfire-training.html so front desk and
   all staff can record checks and training without their own login.
   Create ONCE in Firebase Console → Authentication → Add user (email and
   password below); the email is allowed in firestore.rules (isFire). Each
   record still carries the name of the person who did it. */
const HF_KIOSK = { email: "fire.kiosk@brandonhall.portal", pw: "BHFK-Kiosk-2026!", name: "HosFIRE kiosk" };
const HF_KIOSK_CODE = "999";

/* ── Staff fire safety training (HosFIRE Training) ────────────────────
   Based on the Regulatory Reform (Fire Safety) Order 2005 (Art. 21 —
   training at induction and repeated periodically), HM Government
   "Fire safety risk assessment: sleeping accommodation" and fire and
   rescue service guidance. Hotel details come from Site facts. */
/* ── Housekeeping standards: COSHH, hygiene and room cleaning — ONE combined online module (v2, 12 Nov 2026) ──
   Built from Laith Hardy's input (products used by the team, microfibre colour coding, hygiene and accountability).
   Completing it records BOTH "coshh" and "hkstd" in the training register, so the housekeeping record stays in one place. */
const HF_HK_CLOTHS = [
  ["Red / pink", "#D93A5B", "Toilets and WCs only — never anywhere else"],
  ["Orange", "#F08A24", "Bathrooms: basins, bathtubs, tiles and shower screens"],
  ["Blue", "#2F6FD6", "Wet cleaning of mirrors, with the glass spray"],
  ["Green", "#2E9B57", "Buffing mirrors dry to remove smudges and residue"],
  ["Yellow", "#F2C230", "Dusting bedroom surfaces and furniture"],
  ["Tea towel", "#FFFFFF", "Clean, designated tea towels only — for washing and drying tea and coffee cups"]
];
const HF_HK_PRODUCTS = [
  ["Ecolab Diesin Max", "Multipurpose bathroom and floor cleaner", "Bathroom surfaces and floors"],
  ["Ecolab Pro Glass Multi Surface Cleaner", "Glass and multi-surface spray", "Mirrors, glass and shiny surfaces (blue cloth, then buff with green)"],
  ["Sysco Glass and Surface Spray", "Glass and surface spray", "Mirrors, glass and shiny surfaces (blue cloth, then buff with green)"],
  ["Ecolab Toilet Cleaner", "Toilet cleaner", "Toilets and WCs only (red / pink cloth)"],
  ["Sysco Toilet Cleaner", "Toilet cleaner", "Toilets and WCs only (red / pink cloth)"],
  ["Ecolab Mould Ex", "Mould remover", "Mould on sealant and grout only — ventilate, gloves and eye protection"],
  ["Topclin Mould Remover Spray", "Mould remover", "Mould on sealant and grout only — ventilate, gloves and eye protection"],
  ["Brakes Bleach", "Bleach", "Only when your supervisor tells you to. Never mixed with anything"],
  ["Descaler (tarnish remover)", "Descaler", "Limescale and tarnish on taps, shower heads and chrome"],
  ["Ecolab Pro White Cotton Air Freshener", "Air freshener", "A light spray into the air after cleaning — never to hide a smell"],
  ["Sysco Keystone Air Freshener", "Air freshener", "A light spray into the air after cleaning — never to hide a smell"],
  ["Fairy Liquid", "Washing-up liquid", "Washing tea and coffee cups at the designated sink"]
];
const HF_TRAIN_HK = {
  key: "hk", title: "Housekeeping standards: COSHH, hygiene and room cleaning", mins: 25, pass: 16,
  slides: [
    ["Why this matters", ["This course sets one standard for everyone in housekeeping — existing staff and new starters.", "It protects our guests (a clean, safe room), protects you (safe use of chemicals) and protects the hotel.", "We follow the hotel's procedures, not personal cleaning habits. If everyone cleans the same way, every room is the same standard.", "The course takes about 25 minutes and ends with a 20-question check. The pass mark is 16."]],
    ["The 5-step housekeeping loop", ["1 Assign — you get your rooms and their status: departure, stay-over or priority arrival.", "2 Clean — you clean in the set order, with the right product and the right cloth.", "3 Check — your supervisor inspects the room.", "4 Report — every fault is reported to maintenance before the room is released.", "5 Release — only then is the room marked Clean and Ready for reception."]],
    ["Entering a guest room", ["Do Not Disturb on? Don't enter. Still on in the afternoon? Tell your supervisor — it is a guest welfare check.", "Knock three times and say \"Housekeeping\". Wait, knock and announce again, then enter.", "Keep the door open and your trolley across the doorway.", "Your master key stays on you at all times. Never let anyone into a room — send them to reception."]],
    ["Our cleaning products — what each one is for", ["Bathroom and floors: Ecolab Diesin Max.", "Mirrors and glass: Ecolab Pro Glass or Sysco Glass and Surface Spray.", "Toilets only: Ecolab Toilet Cleaner or Sysco Toilet Cleaner.", "Mould on sealant and grout: Ecolab Mould Ex or Topclin Mould Remover.", "Limescale and tarnish on taps and chrome: the descaler.", "Bleach (Brakes): only when your supervisor tells you to.", "Air freshener (Ecolab Pro White Cotton or Sysco Keystone): a light spray into the air after cleaning. Cups: Fairy Liquid at the designated sink.", "Always use the product made for the job, and follow the instructions on the label and dispenser."]],
    ["Never mix chemicals", ["Never use two products together, or one straight after the other on the same surface, without rinsing with water in between.", "Bleach, Mould Ex and Topclin must NEVER meet a toilet cleaner or the descaler. Together they can give off a poisonous gas.", "Never pour a product into another product's bottle, and never use food or drink containers.", "Strong smell, stinging eyes, coughing or feeling dizzy? Stop, leave the room, close the door and tell your supervisor straight away."]],
    ["Safe handling and PPE", ["Read the label before you use a product. Use the amount on the label or dispenser — more does not clean better.", "Wear gloves for all cleaning. Wear eye protection when using mould remover, bleach or descaler, when filling bottles, and when spraying at or above head height.", "Spray onto the cloth, not into the air towards your face. Open the window or switch on the fan in bathrooms.", "Chemical in your eye: rinse with clean water for at least 15 minutes and tell your supervisor. On your skin: rinse well. Swallowed: don't make the person sick — get a first aider and take the product label."]],
    ["Storage and cupboards", ["All chemicals live in the locked chemical store. Close and secure every housekeeping chemical and storage cupboard door after use — every time.", "Take only the amount you need for the shift, in correctly labelled bottles.", "Never leave your trolley unattended with chemicals within reach of guests or children. Never leave any product in a guest room.", "Keep aerosol air fresheners away from heat."]],
    ["Colour-coded microfibre cloths", ["Red / pink: toilets and WCs only.", "Orange: bathrooms — basins, bathtubs, tiles and shower screens.", "Blue: wet cleaning of mirrors, with the glass spray.", "Green: buffing mirrors dry to remove smudges and residue.", "Yellow: dusting bedroom surfaces and furniture.", "Tea towels: clean, designated tea towels only, for washing and drying cups."]],
    ["Hygiene and cross-contamination", ["Guest towels, pillowcases and bed linen are NEVER used as cleaning cloths.", "Use the right colour cloth for each area, so germs from the toilet never reach the basin, the bedroom or the cups.", "Replace used or heavily soiled cloths with clean ones — a dirty cloth spreads dirt.", "Wash or sanitise your hands and change your gloves when you move between tasks — always after the toilet and before touching the bed, cups or clean linen."]],
    ["Clean and dirty linen", ["Keep clean and dirty linen apart. Dirty linen goes straight into the laundry bag; clean linen stays on the clean shelf of the trolley.", "Clean linen must never be placed on the floor. If it touches the floor, it goes to the laundry and you use a fresh piece.", "When stripping a bed, shake the linen out gently to check for guest items, and check the mattress for stains or signs of bed bugs.", "Stained or damaged linen is bagged separately and reported."]],
    ["The cleaning sequence", ["Always work top to bottom, dry to wet, and clean to dirty. Vacuum last.", "1 Lights on, curtains and window open. 2 Strip the bed. 3 Empty bins; remove used cups. 4 Apply the bathroom products so they can work.", "5 Make the bed. 6 Dust with the yellow cloth. 7 Disinfect high-touch points (remote, phone, switches, handles, kettle, controls). 8 Cups and tea tray.", "9 Clean the bathroom, toilet last. 10 Replenish. 11 Vacuum. 12 Final check and report."]],
    ["Bathroom, mirrors and cups", ["Bathroom: Diesin Max with the orange cloth for the basin, bath, tiles and shower screen. Remove all hair from plugholes.", "Toilet: toilet cleaner with the red / pink cloth — inside, under the rim, seat, hinges and base. Done last.", "Mirrors: glass spray with the blue cloth, then buff dry with the green cloth.", "Cups: washed with Fairy Liquid at the designated sink — never in the guest basin — and dried with a clean, designated tea towel."]],
    ["Report it before you release it", ["Report every fault to maintenance with the room number before the room is released: leaking taps, blown bulbs, damaged fabrics, faulty TV, kettle or heating.", "If something is unsafe (broken glass, exposed wires, a leak), keep the room closed and tell your supervisor.", "Lost property goes to your supervisor the same shift, with the room number, date and your name.", "Needles or bodily fluids: don't touch them. Tell your supervisor — use the sharps and body fluid kits."]],
    ["Our standards, everyone's job", ["Follow the hotel procedure even if your own way feels quicker. The procedure is there for safety and consistency.", "If you see a colleague doing something wrong (wrong cloth, mixed chemicals, linen on the floor): if it is safe, politely stop them, and tell your supervisor so it can be put right.", "If you are not sure which product or cloth to use, ask before you clean.", "Stand in the doorway for five seconds before you leave. Would you be happy to stay in this room?"]]
  ],
  quiz: [
    ["Which cloth is used for toilets and WCs?", ["Red / pink — toilets and WCs only", "Orange", "Yellow"], 0],
    ["Which cloth do you use to wet-clean a mirror with the glass spray?", ["Blue", "Red / pink", "Yellow"], 0],
    ["Which cloth do you use to buff a mirror dry to remove smudges?", ["Green", "Orange", "Red / pink"], 0],
    ["Which cloth is used for dusting bedroom surfaces and furniture?", ["Yellow", "Blue", "Red / pink"], 0],
    ["Which cloth is used for bathtubs and shower screens?", ["Orange", "Yellow", "Green"], 0],
    ["What do you dry tea and coffee cups with?", ["A clean, designated tea towel", "A guest hand towel", "Any microfibre cloth"], 0],
    ["Which product is for cleaning toilets?", ["Ecolab Toilet Cleaner or Sysco Toilet Cleaner", "Ecolab Pro Glass", "Fairy Liquid"], 0],
    ["Which product do you use on mirrors and glass?", ["Ecolab Pro Glass or Sysco Glass and Surface Spray", "Ecolab Mould Ex", "Toilet cleaner"], 0],
    ["There is black mould on the shower sealant. What do you use?", ["Mould Ex or Topclin Mould Remover, with the window open, gloves and eye protection", "Toilet cleaner mixed with bleach", "Air freshener"], 0],
    ["Which of these must NEVER be used together?", ["Bleach or mould remover with a toilet cleaner or descaler", "Fairy Liquid and hot water", "Glass spray and a green cloth"], 0],
    ["While cleaning, you notice a strong smell and feel dizzy. What do you do?", ["Stop, leave the room, close the door and tell your supervisor", "Open a window and carry on", "Spray air freshener"], 0],
    ["How should air freshener be used?", ["A light spray into the air after cleaning — never to hide a bad smell", "Sprayed onto the bed and pillows", "Used instead of cleaning the bathroom"], 0],
    ["Can you use a pillowcase or guest towel to dust or wipe?", ["Never — guest linen and towels are never cleaning cloths", "Yes, if it is going to the laundry anyway", "Only for the mirror"], 0],
    ["A clean sheet falls on the floor while you make the bed. What do you do?", ["Send it to the laundry and use a fresh sheet", "Shake it and put it on the bed", "Use it if the floor looks clean"], 0],
    ["You have just cleaned the toilet. What do you do before making the bed or touching cups?", ["Remove your gloves, wash or sanitise your hands, and put on fresh gloves", "Nothing — carry on", "Wipe your gloves on a towel"], 0],
    ["How should clean and dirty linen be handled?", ["Kept apart — dirty straight into the laundry bag, clean on the clean trolley shelf", "Kept together on the trolley", "Dirty linen piled on the floor until you finish"], 0],
    ["You have taken a product from the chemical cupboard. What must you do?", ["Close and secure the cupboard door", "Leave it open for the next person", "Leave it open until the end of your shift"], 0],
    ["You find a dripping tap in a departure room. What do you do?", ["Report it to maintenance with the room number before the room is released", "Leave it — the next guest will report it", "Release the room and mention it tomorrow"], 0],
    ["You see a colleague use the toilet cloth on the basin. What do you do?", ["If it is safe, politely stop them, and tell your supervisor so it is put right", "Ignore it — it is not your room", "Do the same, to keep up"], 0],
    ["Your own way of cleaning is quicker than the hotel procedure. What should you do?", ["Follow the hotel procedure — it is there for safety and consistency", "Use your own way if nobody notices", "Mix both ways"], 0]
  ]
};

/* ── Housekeeping room standards — the 5-step loop and room inspection (online module) ──
   Hotel-industry norm: Assign → Clean → Check → Report → Release, with an
   "inside-out" supervisor inspection before a room is released to reception. */
const HF_HK_LOOP = [
  ["1", "Assign", "Designate rooms", "Every room has a clear status (departure, stay-over, priority arrival) and a named housekeeper before the shift starts."],
  ["2", "Clean", "Follow the routine", "Strip linen, remove rubbish, disinfect surfaces, deep-clean the bathroom and replenish guest amenities — in the same order every time."],
  ["3", "Check", "Quality audit", "The supervisor inspects the room against the Brandon Hall standard using the inside-out checklist."],
  ["4", "Report", "Maintenance tracking", "Any defect (leaking tap, blown bulb, damaged fabric) is reported straight away with the room number — never cleaned around."],
  ["5", "Release", "Status update", "Only after passing every check is the room marked Clean and Ready, so reception can check the guest in."]
];
const HF_HK_INSPECT = [
  ["The doorway test", ["Knock three times and announce \"Housekeeping\" before entering", "Air is fresh: no damp, chemical or stale smell", "All lights work; curtains and blinds open and hang straight"]],
  ["The bedding standard", ["Linen spotless, wrinkle-free and tightly tucked", "No stains, hairs or marks on sheets, duvet cover or pillowcases", "Pillows, duvet, runner and cushions aligned and straight", "Mattress protector and seams checked — no stains or signs of bed bugs"]],
  ["The bathroom audit", ["Toilet clean inside and out, including the seat hinges and base", "Shower, bath, screen and grout free of hair, soap scum and water marks", "Sink, plughole, taps and chrome polished; mirror smear-free", "Towels: correct number in the set, clean and folded to the Brandon Hall standard", "Amenities, toilet roll and tissues fully replenished; glasses replaced, clean and covered"]],
  ["High-touch surfaces", ["TV and remote, telephone and alarm clock disinfected and working", "Light switches, door handles and air-conditioning or heating controls wiped and working", "Kettle emptied and rinsed; tea and coffee tray complete; cups and glasses clean", "Minibar (if fitted), safe (open and empty on departures) and hairdryer checked"]],
  ["Floor and perimeter", ["Carpet and floors vacuumed or mopped, including corners and edges", "Under the bed, behind doors and curtains free of dust and debris", "Wardrobe, drawers and safe empty of previous guests' items (lost property logged)", "Skirting, window sills and furniture tops dust-free"]],
  ["The 5-second final look", ["Stand at the doorway for five seconds and see the room as an arriving guest would", "Nothing out of place; room smells fresh; temperature comfortable"]]
];
const HF_TRAIN_HKSTD = {
  key: "hkstd", title: "Housekeeping room standards", mins: 15, pass: 8,
  slides: [
    ["The 5-step housekeeping loop", ["Every room at Brandon Hall goes through the same five steps: Assign, Clean, Check, Report, Release.", "Following the same loop every time means every guest gets the same standard, whoever cleaned the room.", "A room is only ready for a guest when it has passed all five steps — not when the cleaning is finished.", "This course covers each step and the checklist your supervisor uses to inspect your rooms."]],
    ["Step 1 — Assign: know your rooms", ["Before your shift starts you are given your rooms and their status.", "Departure: the guest has checked out — a full clean and fresh linen.", "Stay-over: the guest is staying — service the room, but never move, open or throw away the guest's belongings.", "Priority arrival (early check-in, VIP, accessible room): do these first so reception can check the guest in.", "Do Not Disturb: don't enter. If a room has had Do Not Disturb all day, or for more than 24 hours, tell your supervisor — it is a guest welfare check."]],
    ["Entering a guest room", ["Knock three times and announce \"Housekeeping\". Wait, then knock and announce again before using your key.", "If the guest is in, apologise and ask when would suit them. Never clean with a guest asleep in the room.", "Keep the door open and your trolley across the doorway while you work.", "Your master key stays on you at all times — never leave it in a door, on the trolley or lend it to anyone. Never let anyone into a room, even if they say it is theirs: send them to reception."]],
    ["Step 2 — Clean: the routine", ["Work in the same order every time: air the room (lights on, curtains open, window open), strip linen and remove rubbish, clean the bathroom, dust, make the bed, replenish, then vacuum last.", "Clean top to bottom, dry to wet and clean to dirty, so dust and dirt fall onto areas you have not yet cleaned.", "Use the colour-coded cloths: red is for toilets only and is never used anywhere else.", "Glasses and cups are never washed in the guest bathroom — replace them with clean ones from your trolley or pantry."]],
    ["The bed standard", ["Fresh linen for every departure; stay-overs follow the hotel's linen change policy and the guest's choice.", "Sheets spotless and wrinkle-free, corners tightly tucked; pillows, duvet, bed runner and cushions straight and aligned.", "Check the mattress protector and seams when you strip the bed. Small black spots or tiny insects can be bed bugs: stop, don't move anything out of the room, and tell your supervisor straight away.", "Stained or damaged linen goes in a separate bag and is reported, not put back on the bed."]],
    ["The bathroom standard", ["Toilet clean inside and out, including under the rim, the seat hinges and the base.", "Shower, bath, screen and grout free of hair, soap scum and water spots; plughole clear of hair.", "Sink, taps and chrome polished dry; mirror smear-free.", "Towels: the correct set, clean, and folded the Brandon Hall way. Toilet roll, tissues and amenities fully replenished.", "Look for loose sealant, mould, dripping taps or slow drains — these are reported (step 4)."]],
    ["High-touch surfaces", ["These are the things every guest touches. Disinfect them on every clean: TV remote, telephone, light switches, door handles, kettle, air-conditioning or heating controls, safe keypad, hairdryer and minibar.", "Check that each one works as you clean it — a guest should never find a TV that won't turn on or a kettle that doesn't boil.", "Empty and rinse the kettle; restock the tea and coffee tray.", "Departures: leave the safe open and check it is empty."]],
    ["Floors, corners and lost property", ["Vacuum or mop last, working from the far corner back to the door, including edges and under the bed.", "Check under the bed, behind doors and curtains, in the wardrobe, drawers and safe for anything left behind.", "Lost property: hand it to your supervisor the same shift with the room number, date and your name so it can be logged. Never keep or throw away guest items.", "Remove anything left by the previous guest before the room is inspected."]],
    ["Step 3 — Check, and Step 4 — Report", ["Your supervisor inspects rooms using the inside-out checklist: the doorway test, bedding, bathroom, high-touch surfaces, floor and perimeter, then the 5-second final look.", "The 5-second final look: stand at the doorway for five seconds and see the room exactly as the arriving guest will.", "Report every defect the moment you find it — leaking taps, blown bulbs, broken furniture, damaged or stained fabrics, faulty electrics — with the room number, and a photo if you can.", "Never clean around a fault. If something is unsafe (exposed wires, broken glass, water leak), keep the room closed and tell your supervisor immediately."]],
    ["Step 5 — Release the room", ["A room is marked Clean and Ready only after it has passed inspection and any fault has been fixed or signed off.", "Update the room status in the system straight away so reception can check guests in — a clean room that is not released is a guest waiting in the lobby.", "Priority arrivals are released first; tell your supervisor if one is running late.", "End of shift: trolley restocked, chemicals back in the locked store, linen bags to the laundry, keys returned and signed in."]]
  ],
  quiz: [
    ["What are the five steps of the housekeeping loop, in order?", ["Assign, Clean, Check, Report, Release", "Clean, Release, Check, Assign, Report", "Report, Clean, Assign, Release, Check"], 0],
    ["A room is a stay-over. What must you never do?", ["Move, open or throw away the guest's belongings", "Make the bed", "Replenish the amenities"], 0],
    ["How should you enter a guest room?", ["Knock three times, announce \"Housekeeping\", wait, knock and announce again, then enter", "Use your key straight away to save time", "Knock once and go in"], 0],
    ["A room has had Do Not Disturb on for more than 24 hours. What do you do?", ["Tell your supervisor — it is a guest welfare check", "Go in to clean it anyway", "Ignore it until the guest checks out"], 0],
    ["What is the red cloth used for?", ["Toilets only — never anywhere else", "The bathroom mirror", "Kettles and cups"], 0],
    ["You see small black spots and tiny insects on the mattress seams. What do you do?", ["Stop, don't move anything out of the room, and tell your supervisor straight away", "Change the sheets and carry on", "Spray air freshener"], 0],
    ["Which order is correct when cleaning a room?", ["Top to bottom, and vacuum last", "Vacuum first, then dust", "Make the bed before stripping the linen"], 0],
    ["You find a dripping tap while cleaning. What do you do?", ["Report it with the room number before the room is released", "Leave it — maintenance will find it", "Tell the next guest"], 0],
    ["What is the 5-second final look?", ["Standing at the doorway for five seconds to see the room as the arriving guest will", "Checking your phone before leaving", "A five-second wipe of the mirror"], 0],
    ["When can a room be marked Clean and Ready?", ["Only after it has passed inspection and any fault has been dealt with", "As soon as you finish cleaning", "When reception asks for it"], 0]
  ]
};

/* ── Housekeeping COSHH and safe cleaning — online module (policy BHH-HK-01) ── */
const HF_TRAIN_COSHH = {
  key: "coshh", title: "Housekeeping COSHH and safe cleaning", mins: 15, pass: 8,
  slides: [
    ["Why this matters", ["Cleaning chemicals can burn skin and eyes, cause breathing problems and skin disease (dermatitis), and give off dangerous gas if mixed.", "The law (the Control of Substances Hazardous to Health Regulations 2002, known as COSHH) says the hotel must assess every chemical you use, control the risks and train you.", "You must follow the training, use the protective equipment provided and report any problem straight away.", "Only use chemicals you have been trained to use, for the job they are meant for."]],
    ["Read the label — know the symbols", ["Every chemical has a label and a safety data sheet (SDS). The SDS folder is kept with the chemical store.", "Red diamond symbols warn you of the danger: corrosive (burns skin and eyes), irritant/harmful (exclamation mark), flammable (flame), serious health hazard, and toxic.", "If a product has no label, or the label can't be read, don't use it — give it to your supervisor.", "Never use a product you don't recognise or that isn't on the approved list."]],
    ["Never mix chemicals", ["Never mix bleach (chlorine) with toilet cleaners, descalers or anything acidic — it gives off chlorine gas, which can seriously harm your lungs.", "Never mix bleach with ammonia or glass cleaners.", "Never mix two different products together, and never put one product on top of another in a toilet or sink. Rinse with water between products.", "If you smell a strong or unusual smell: stop, leave the room, close the door, open a window only if safe, and tell your supervisor."]],
    ["Diluting and filling bottles", ["Use the wall dispenser or the dilution shown on the label — more chemical does not clean better, it only makes it more dangerous.", "Only fill bottles that are correctly labelled for that product. Never use an unlabelled bottle.", "Never put chemicals into food or drink containers (water bottles, cups).", "Wear gloves and eye protection when filling or decanting, and wipe up any drips straight away."]],
    ["Protect yourself — PPE", ["Wear the gloves provided for all cleaning with chemicals, and for toilets, bathrooms and anything dirty.", "Wear eye protection (goggles or safety glasses) when diluting, decanting, using strong toilet or descaling products, or spraying at or above head height.", "Use an apron where splashes are likely.", "Check your gloves before use; replace them if they are torn. Report if PPE is missing or doesn't fit."]],
    ["Look after your skin", ["Frequent wet work and chemicals can cause dermatitis: red, dry, itchy or cracked skin, usually on the hands.", "Wear gloves, dry your hands properly, and use the moisturising cream provided after work.", "Check your hands regularly. Tell your supervisor about any redness, itching, cracking or rash — the earlier it is treated, the better.", "Your supervisor will carry out regular skin checks. This is to protect you."]],
    ["Fresh air and safe spraying", ["Open a window or turn on the bathroom extractor fan when cleaning, especially with strong products.", "Spray onto the cloth rather than into the air where you can, and never spray towards your face or other people.", "Aerosols (polish, air freshener) are flammable: keep them away from heat and never use them near a naked flame.", "Never clean with chemicals in a small closed space without ventilation."]],
    ["Storage and your trolley", ["Chemicals are kept in the locked chemical (COSHH) store, upright, with lids closed, away from heat and food.", "Keep acids and bleach products apart.", "Your trolley carries only the small labelled bottles you need for the shift. Never leave a trolley with chemicals unattended in a corridor or open room — children and guests could reach them.", "Never leave chemicals in a guest room. Return everything to the store at the end of your shift."]],
    ["Spills and accidents", ["Small spill: put on gloves (and goggles), stop people walking through it, soak it up with paper or the spill kit, and put out a wet floor sign. Tell your supervisor.", "Large spill or a strong smell: leave the area, keep others away and tell your supervisor or the duty manager straight away.", "Chemical in the eye: rinse with clean running water for at least 15 minutes, holding the eye open, and get first aid.", "On the skin: rinse with plenty of water and remove contaminated clothing. Swallowed: do not make the person sick; rinse the mouth with water and get medical help. Take the label or safety data sheet with you."]],
    ["Bodily fluids, sharps and guests", ["Blood, vomit and other bodily fluids: use the body fluid (biohazard) kit, wear gloves and an apron, and follow the instructions on the kit.", "Never pick up needles or broken glass with your hands — use the sharps kit or call your supervisor. Never push rubbish down into a bin with your hand.", "Put out wet floor signs while floors are wet and remove them when dry.", "Report every accident, injury, spill and near miss to your supervisor so it can be recorded. If you are pregnant, or have asthma or a skin condition, tell your supervisor so extra precautions can be taken."]]
  ],
  quiz: [
    ["What does COSHH stand for?", ["Control of Substances Hazardous to Health", "Cleaning of Surfaces in Hotels and Homes", "Chemical Order and Storage Handbook"], 0],
    ["Why must you never mix bleach with a toilet cleaner or descaler?", ["It gives off chlorine gas, which can seriously harm your lungs", "It makes the bleach weaker", "It leaves stains"], 0],
    ["A spray bottle has no label. What do you do?", ["Don't use it — give it to your supervisor", "Smell it to work out what it is", "Use it on the toilets only"], 0],
    ["Where can you find full information about a chemical's dangers and first aid?", ["On the label and in the safety data sheet (SDS)", "On the hotel website", "Only from the supplier's rep"], 0],
    ["How should you dilute a product?", ["Use the dispenser or the dilution on the label", "Add extra so it cleans better", "Guess by the colour"], 0],
    ["Chemical splashes in your eye. What do you do first?", ["Rinse with clean running water for at least 15 minutes and get first aid", "Rub your eye", "Wait to see if it stops stinging"], 0],
    ["When must you wear eye protection?", ["When diluting or decanting, using strong toilet or descaling products, or spraying above head height", "Never — gloves are enough", "Only in the laundry"], 0],
    ["Where should chemicals be kept at the end of your shift?", ["In the locked chemical store, upright with lids on", "On the trolley in the corridor", "Under the sink in a guest bathroom"], 0],
    ["Your hands are red, itchy and cracking. What should you do?", ["Tell your supervisor — it could be dermatitis", "Ignore it — it's normal", "Stop wearing gloves"], 0],
    ["You find a needle while cleaning a room. What do you do?", ["Don't touch it with your hands — use the sharps kit or call your supervisor", "Pick it up carefully and put it in the bin", "Leave it for the guest"], 0]
  ]
};

const HF_TRAIN_INDUCTION = {
  key: "induction", title: "Fire safety induction", mins: 15, pass: 8,
  slides: [
    ["Why fire safety matters", ["Hotels are high risk: guests are asleep, don't know the building and may need help to get out.", "The law (Regulatory Reform (Fire Safety) Order 2005) says every member of staff must be trained when they start and regularly after that.", "You must follow the hotel's fire procedures, take care of your own safety and others', and report anything unsafe straight away."]],
    ["How fires start", ["Fire needs three things: heat, fuel and oxygen. Take one away and the fire goes out.", "Common causes in hotels: cooking, faulty or overloaded electrics, tumble-dryer lint, smoking, candles, and deliberate fire-setting (arson).", "Most fires can be prevented by good housekeeping and reporting faults early."]],
    ["Preventing fire — every day", ["Never wedge or prop open a fire door. Fire doors hold back fire and smoke.", "Keep corridors, stairs and fire exits clear — no trolleys, linen or boxes.", "Don't overload sockets; report damaged plugs, cables and appliances.", "Clean dryer lint filters after every load. Keep bins and rubbish away from the building.", "No smoking except in the designated area. Candles only in approved enclosed holders."]],
    ["If you discover a fire", ["Raise the alarm: break the nearest red fire alarm call point.", "Get out and close doors behind you to hold the fire back.", "Only use an extinguisher if the fire is small, you are trained, and your way out is behind you. If in doubt, get out.", "Tell the duty manager or reception where the fire is."]],
    ["When the alarm sounds", ["Brandon Hall uses SIMULTANEOUS evacuation: everyone leaves as soon as the alarm sounds.", "Leave by the nearest safe exit. Never use the lift.", "Help guests out of your area; close doors as you go. Don't stop to collect belongings.", "Go to the assembly point: {assembly}. Report to the duty manager for the roll call.", "Never go back in until the fire service says it is safe."]],
    ["Calling 999", ["Reception (or whoever is free first at night) calls 999 on EVERY activation. Never assume someone else has called.", "Say: “Fire and Rescue please. Brandon Hall Hotel and Spa, Main Street, Brandon, Coventry CV8 3FW. The fire alarm is sounding in [zone / area]. [Smoke or fire seen or not]. People at risk: [number / anyone needing help].”", "Stay on the line if it is safe and answer their questions."]],
    ["Helping guests", ["Some guests need help to get out — wheelchair users, people with sight or hearing loss, children, guests who may have been drinking.", "Guests who need help are identified at check-in and have a plan (PEEP). Reception and night staff know who they are.", "Knock on doors and call out as you leave your area. Tell the duty manager about anyone you could not reach — never put yourself at risk."]],
    ["Escape routes, signs and lighting", ["Green running-man signs show the way out. Emergency lights come on if the power fails.", "Final exit doors must open easily from inside and never be locked or blocked while the building is in use.", "Report any exit that is blocked, a sign that is not lit, or an emergency light that is out."]],
    ["Fire extinguishers", ["Red label — water: paper, wood, fabric. Cream — foam: as water plus flammable liquids. Black — CO₂: electrical equipment. Blue — powder (plant rooms). Yellow — wet chemical: cooking oil fires. Fire blanket: small pan fires.", "Never use water on electrical equipment or cooking oil.", "P-A-S-S: Pull the pin, Aim at the base of the fire, Squeeze the handle, Sweep side to side.", "Your safety comes first. If the fire is not out in a few seconds, leave and close the door."]],
    ["Your area", ["Kitchen: never leave cooking unattended; know the gas shut-off and the fire blanket; keep filters clean.", "Housekeeping and laundry: clean lint filters, don't overload dryers, keep linen away from heaters and lights.", "Reception: keep the guest list and sign-in sheets ready, call 999, meet the fire service.", "Spa: clear the pool, sauna and treatment rooms; guests leave as they are; robes and towels at the exit.", "Fire Safety Manager: {manager}. Fire marshals: {marshals}."]]
  ],
  quiz: [
    ["The fire alarm sounds. What do you do?", ["Leave by the nearest safe exit and go to the assembly point", "Wait to see if it stops", "Finish what you are doing, then go"], 0],
    ["Who calls 999 when the fire alarm goes off?", ["Reception (or whoever is free first at night) — on every activation", "Nobody — the alarm calls the fire service", "Only the manager, once the fire is confirmed"], 0],
    ["A fire door is wedged open with a door stop. What should you do?", ["Remove the wedge and let the door close; report it", "Leave it — it helps with deliveries", "Only close it at night"], 0],
    ["Can you use the lift during a fire alarm?", ["No — use the stairs and fire exits", "Yes, if it is working", "Only to help guests"], 0],
    ["Which extinguisher should be used on an electrical fire?", ["CO₂ (black label)", "Water (red label)", "Foam (cream label)"], 0],
    ["What should you never use on a cooking oil (chip pan) fire?", ["Water", "A fire blanket", "A wet chemical extinguisher"], 0],
    ["When should you try to put out a fire yourself?", ["Only if it is small, you are trained and your way out is behind you", "Always — to protect the hotel", "Never — even if it is tiny"], 0],
    ["Where is the assembly point?", ["{assembly}", "In the hotel reception", "In the car park at the back of the spa"], 0],
    ["A guest uses a wheelchair and is staying on the first floor. What should you know?", ["They should have an evacuation plan (PEEP); tell the duty manager where they are", "Nothing — they will use the lift", "They should stay in their room"], 0],
    ["You find a fire exit blocked with boxes. What do you do?", ["Clear it if safe and report it straight away", "Leave it for maintenance", "Use a different exit and say nothing"], 0]
  ]
};
const HF_TRAIN_MONTHLY = [
  ["Fire doors", ["Fire doors hold back fire and smoke for at least 30 minutes — but only when closed.", "Never wedge or prop them open. Report doors that don't close fully, damaged seals or missing signs."], [["Why must fire doors be kept closed?", ["They hold back fire and smoke", "To keep the heat in", "For guest privacy"], 0], ["A fire door won't close on its own. What do you do?", ["Report it to maintenance straight away", "Wedge it closed", "Ignore it"], 0], ["Can fire doors be propped open with a fire extinguisher?", ["Never", "Yes, during busy times", "Only in the daytime"], 0]]],
  ["Escape routes and exits", ["Corridors, stairs and fire exits must be clear at all times.", "Final exit doors must open from inside without a key while the hotel is in use."], [["Where can trolleys be left?", ["Never on escape routes or in front of exits", "In stairwells", "In front of fire doors"], 0], ["A final exit is locked while guests are in. What do you do?", ["Unlock it if allowed and report it immediately", "Leave it", "Put a sign on it"], 0], ["What does the green running-man sign show?", ["The way out", "The lift", "A staff area"], 0]]],
  ["Raising the alarm and calling 999", ["Break the nearest red call point if you see a fire.", "Reception calls 999 on every activation — never assume someone else has."], [["How do you raise the alarm?", ["Break the nearest red call point", "Phone housekeeping", "Shout and wait"], 0], ["Who calls 999?", ["Reception — on every activation", "The guest", "Nobody"], 0], ["What address do you give?", ["Brandon Hall Hotel and Spa, Main Street, Brandon, Coventry CV8 3FW", "Just 'the hotel'", "The postcode only"], 0]]],
  ["Fire extinguishers and blankets", ["Red = water, cream = foam, black = CO₂, blue = powder, yellow = wet chemical.", "Only tackle a small fire if trained and your exit is behind you. P-A-S-S."], [["Which extinguisher for a computer fire?", ["CO₂ (black)", "Water (red)", "Foam (cream)"], 0], ["What does P-A-S-S stand for?", ["Pull, Aim, Squeeze, Sweep", "Point, Ask, Spray, Stop", "Push, Aim, Shoot, Start"], 0], ["Used an extinguisher? What next?", ["Report it so it can be replaced", "Put it back", "Nothing"], 0]]],
  ["Kitchen fire safety", ["Never leave cooking unattended. Keep extract filters clean.", "Know where the gas shut-off and fire blanket are. Never use water on oil."], [["Chip pan fire — what do you do?", ["Turn off the heat if safe, use the fire blanket or wet chemical, raise the alarm", "Throw water on it", "Carry the pan outside"], 0], ["How often are grease filters cleaned?", ["At least weekly", "Once a year", "Never"], 0], ["Where is the kitchen fire blanket?", ["Next to the cooking range — know where it is", "In the office", "There isn't one"], 0]]],
  ["Electrical safety", ["Don't overload sockets or daisy-chain extension leads.", "Report damaged plugs, cables or appliances and stop using them."], [["You see a scorched plug. What do you do?", ["Stop using it and report it", "Use it carefully", "Tape it up"], 0], ["Is it OK to plug an extension lead into another?", ["No", "Yes", "Only in bedrooms"], 0], ["Which extinguisher for electrical fires?", ["CO₂", "Water", "Foam"], 0]]],
  ["Housekeeping, laundry and storage", ["Clean dryer lint filters after every load; don't leave dryers running unattended at the end of a shift.", "Keep linen and chemicals away from heaters, lights and electrical panels."], [["When should dryer lint filters be cleaned?", ["After every load", "Once a week", "When full"], 0], ["Can linen be stored in a plant room?", ["No", "Yes", "Only overnight"], 0], ["A trolley is blocking a corridor. What do you do?", ["Move it out of the escape route", "Leave it", "Cover it"], 0]]],
  ["Helping guests and night time", ["Guests needing help to evacuate are identified at check-in (PEEP); night staff know who they are.", "At night there are fewer staff — knock on doors and call out as you leave."], [["Who needs a PEEP?", ["Anyone who may need help to get out", "Every guest", "Only staff"], 0], ["At night, who calls 999?", ["Whoever is free first — on every activation", "The guest", "Nobody until morning"], 0], ["You cannot reach a guest. What do you do?", ["Tell the duty manager and the fire service where they are", "Go back in for them", "Wait outside their door"], 0]]],
  ["Evacuation and the assembly point", ["Simultaneous evacuation — everyone leaves when the alarm sounds. Never use the lift.", "Go to the assembly point: {assembly}. Never go back in."], [["When do you leave the building?", ["As soon as the alarm sounds", "When told by a guest", "After 5 minutes"], 0], ["Where is the assembly point?", ["{assembly}", "Reception", "The bar"], 0], ["When can you go back in?", ["Only when the fire service says it is safe", "When the alarm stops", "After 10 minutes"], 0]]],
  ["Smoking, candles and events", ["Smoking only in the designated area; bins for cigarette ends.", "Candles only in enclosed holders, away from drapes and exits. Check event numbers against the room's limit."], [["Are naked flames allowed on tables at events?", ["Only in enclosed holders, away from drapes", "Yes, anywhere", "Only on the bar"], 0], ["Where can staff smoke?", ["Only in the designated area", "Anywhere outside", "In the plant room"], 0], ["An event has more guests than the room limit. What do you do?", ["Tell the duty manager straight away", "Nothing", "Open more doors"], 0]]],
  ["Arson prevention", ["Keep bins and rubbish away from the building and lock bin stores.", "Report anyone acting suspiciously and any small fires or burn marks."], [["Where should large bins be kept?", ["Away from the building, secured", "Against the wall by a door", "In a corridor"], 0], ["You find burn marks in a toilet. What do you do?", ["Report it to the duty manager", "Clean it up", "Ignore it"], 0], ["Why keep combustible rubbish away from doors?", ["It could be set alight and block the exit", "It looks untidy", "No reason"], 0]]],
  ["Contractors and hot work", ["Contractors sign in, are told the fire procedure and sign out.", "Hot work (welding, grinding, blow-torches) needs a hot work permit from the hotel before it starts."], [["What does hot work need before it starts?", ["A hot work permit from the hotel", "Nothing", "A phone call"], 0], ["Who tells contractors the fire procedure?", ["The person signing them in", "Nobody", "The guest"], 0], ["A contractor is grinding without a permit. What do you do?", ["Ask them to stop and tell the duty manager", "Let them carry on", "Open a window"], 0]]]
];
const hfMonthlyTopic = (d) => HF_TRAIN_MONTHLY[(new Date(d || Date.now())).getMonth() % 12];

/* ══════════════════════════════════════════════════════════════════════════
   KITCHEN COMPLIANCE — David's kitchen forms, digitised (15 Nov 2026)
   Saved to Firestore collection hosfire_kitchen (create-only, like hosfire_records).
   Staff page: /kitchen (staff code 999, no login). Management view: HosFIRE → Kitchen.
   ══════════════════════════════════════════════════════════════════════════ */
const HF_K_FRIDGES = ["Fridge 1", "Fridge 2", "Fridge 3", "Fridge 4", "Fridge 5", "Fridge 6", "Fridge 7"];
const HF_K_FREEZERS = ["Freezer 1", "Freezer 2"];
// Safe limits used to flag readings (UK food safety practice). Out-of-range readings need a corrective action.
const HF_K_LIMITS = {
  fridgeMax: 5, freezerMax: -18, cookMin: 75, reheatMin: 75, holdMin: 63, delChilledMax: 8, delFrozenMax: -15,
  text: { fridge: "0–5°C", freezer: "-18°C or colder", cook: "75°C or above (core)", reheat: "75°C or above (core)", hold: "63°C or above", delChilled: "8°C or below (aim for 5°C)", delFrozen: "-15°C or colder" }
};
const HF_K_FORMS = [
  { id: "open", ref: "BHK-01", icon: "🌅", name: "Opening daily checks", freq: "daily", kind: "check", mgr: true,
    head: [["time", "Opening time", "time"]],
    sections: [
      ["1. Kitchen safety & preparation", ["Unlock and inspect kitchen premises", "Check floors are clean, dry and free from hazards", "Check fire exits are clear and accessible", "Check fire extinguishers and fire blanket are accessible", "Check extraction system is switched on and working", "Check gas and electrical equipment for visible damage"]],
      ["2. Temperature checks", ["Record fridge temperatures (target 0–5°C)", "Record freezer temperatures (target -18°C or colder)", "Check chilled food is stored safely", "Check hot-holding equipment is working (63°C or above)", "Check food probe is clean, sanitised and working", "Record any temperature issues and corrective action"]],
      ["3. Cleaning & hygiene", ["Wash and sanitise food preparation surfaces", "Clean and sanitise chopping boards", "Check handwashing sinks are clean and stocked", "Check soap and paper towels are available", "Ensure sanitiser and cleaning chemicals are available and labelled", "Check bins are clean and lined", "Ensure staff are in clean uniforms and wearing suitable PPE"]],
      ["4. Equipment & food preparation", ["Switch on ovens, grills and fryers as required", "Check cooking equipment is clean and operational", "Check dishwashers are working", "Check food deliveries are stored correctly", "Check food dates and use-by labels", "Check stock rotation (FIFO)", "Prepare ingredients and mise en place", "Check allergen information and separation procedures", "Ensure all food is covered, labelled and dated"]]
    ] },
  { id: "temps", ref: "BHK-02", icon: "🌡", name: "Daily kitchen temperature checks", freq: "daily", kind: "temps" },
  { id: "clean", ref: "BHK-03", icon: "🧽", name: "Daily cleaning compliances", freq: "daily", kind: "areas",
    areas: [
      ["Food Preparation Areas", "Chef & KP", ["Clean and sanitise all worktops", "Wash chopping boards", "Clean sinks and taps", "Clean scales and small equipment", "Store food correctly and label", "Empty bins as required"]],
      ["Cooking Equipment", "Chef Closing Team", ["Clean grill, griddle and chargrill", "Clean fryer exterior and filter oil if applicable", "Degrease cooker tops", "Clean oven handles and doors", "Wipe extraction canopy surfaces", "Clean microwave inside and out"]],
      ["Refrigeration", "Shift Chef", ["Wipe door handles and seals", "Clean spillages"]],
      ["Dishwash Area", "KP", ["Clean dishwasher interior", "Clean wash and rinse arms", "Empty and clean grease traps", "Clean sinks", "Mop and sanitise floor"]],
      ["Floors & Waste", "KP", ["Sweep entire kitchen", "Move mobile equipment and sweep underneath", "Wet mop using degreaser", "Empty all bins", "Wash and sanitise bin areas", "Secure external waste area"]]
    ] },
  { id: "weekly", ref: "BHK-04", icon: "📅", name: "Weekly cleaning compliances", freq: "weekly", kind: "week", mgr: true,
    days: [
      ["Monday", "KP", ["Deep clean walk-in refrigerator", "Check stock shelving", "Clean fridge door seals thoroughly"]],
      ["Tuesday", "KP/Chef", ["Deep clean ovens (evening chef)", "Remove racks and soak", "Clean oven interiors (Evening chef)"]],
      ["Wednesday", "KP", ["Deep clean fryers or (as and when required)", "Drain oil", "Boil out and clean fryer wells", "Clean filtration equipment"]],
      ["Thursday", "KP", ["Pull out equipment and clean behind", "Clean wall tiles and splashbacks", "Remove built-up grease"]],
      ["Friday", "KP", ["Deep clean extraction canopy filters", "Wash and degrease canopy surfaces", "Clean fan covers accessible at kitchen level"]],
      ["Saturday", "KP", ["Deep clean dry store", "Clean shelving", "Sweep and mop under racking", "Dispose of out-of-date stock"]],
      ["Sunday", "KP", ["Full floor scrub", "Clean drains", "Sanitise bin store", "Weekly inspection checklist by Head Chef"]]
    ] },
  { id: "close", ref: "BHK-05", icon: "🌙", name: "Closing daily checks", freq: "daily", kind: "check", mgr: true,
    head: [["time", "Closing time", "time"]],
    sections: [
      ["1. Food storage & stock", ["All food covered, labelled and dated", "All chilled food returned to refrigeration", "All frozen food returned to freezer", "Raw and ready-to-eat foods stored separately", "Food past its use-by date discarded", "Food waste recorded and disposed of correctly", "Allergen-sensitive ingredients stored appropriately", "Fridge and freezer doors securely closed"]],
      ["2. Cleaning & sanitation", ["Clean and sanitise all work surfaces", "Clean chopping boards and utensils", "Clean ovens, grills and cooking equipment as required", "Clean fryers and filter oil as required", "Clean microwave and small appliances", "Clean sinks and taps", "Clean and sanitise floors", "Clean splashbacks and wall surfaces", "Empty bins and replace bin liners", "Clean and sanitise waste bins", "Wash and put away all dishes and equipment", "Ensure cleaning chemicals are stored safely"]],
      ["3. Equipment & utilities", ["Switch off ovens and grills", "Switch off fryers when safe and appropriate", "Switch off non-essential electrical equipment", "Turn off gas appliances and isolate gas if required by procedure", "Check extraction and ventilation shutdown procedure", "Check taps are turned off", "Check dishwasher is switched off", "Check refrigeration remains powered on", "Check no equipment has been left unattended"]],
      ["4. Final kitchen security", ["Floors are clean, dry and clear", "All food is safely stored", "All chemicals are secured away from food", "All fire exits and walkways are clear", "All windows and external doors are secured", "Check for leaks, unusual smells or hazards", "Switch off lights where appropriate", "Set alarm and lock kitchen premises"]]
    ] },
  { id: "staff_food", ref: "BHK-06", icon: "🍽", name: "Staff food log", freq: "log", kind: "log", cols: [["item", "Item"], ["qty", "Quantity"]] },
  { id: "waste", ref: "BHK-07", icon: "🗑", name: "Food wastage sheet", freq: "log", kind: "log", cols: [["item", "Item"], ["qty", "Quantity"], ["reason", "Reason", "Out of date|Spoiled / damaged|Over-production|Returned by guest|Dropped / contaminated|Temperature failure|Other"]] },
  // Added 16 Dec 2026 at David's request
  { id: "hothold", ref: "BHK-08", icon: "♨️", name: "Hot holding log", freq: "log", kind: "hothold" },
  { id: "probe", ref: "BHK-09", icon: "🎯", name: "Probe calibration", freq: "weekly", kind: "probe" }
];
// Food probes, by handle colour. Each is checked in iced water (should read 0°C) and boiling water (should read 100°C).
const HF_K_PROBES = [["yellow", "Yellow probe", "#F2C230"], ["white", "White probe", "#FFFFFF"], ["red", "Red probe", "#D93A3A"]];
const HF_K_PROBE = { ice: 0, boil: 100, tol: 1, everyDays: 7,
  text: "Iced water should read -1 to +1°C and boiling water 99 to 101°C. Outside that, take the probe out of use and replace or recalibrate it." };
const HF_K_HOLD_TEXT = "Hot food must be held at 63°C or above. Probe at least every 2 hours. Below 63°C: reheat to 75°C once and serve, or throw it away — never keep it below 63°C for more than 2 hours.";
const hfProbeOK = (kind, v) => v === "" || v == null || isNaN(v) || Math.abs(+v - (kind === "ice" ? HF_K_PROBE.ice : HF_K_PROBE.boil)) <= HF_K_PROBE.tol;

/* ── Kitchen standards: food safety, allergens and chemicals — ONE combined online module (15 Nov 2026) ──
   Completing it records kfood, kallergen and kcoshh. Product names in HF_K_CHEMICALS are the TYPES of product
   used in commercial kitchens — replace with David's actual products when he confirms them. */
const HF_K_BOARDS = [
  ["Red", "#D93A3A", "Raw meat and poultry"],
  ["Blue", "#2F6FD6", "Raw fish"],
  ["Yellow", "#F2C230", "Cooked meat"],
  ["Green", "#2E9B57", "Salad, fruit and herbs"],
  ["Brown", "#8B5A2B", "Raw vegetables"],
  ["White", "#FFFFFF", "Bread and dairy"],
  ["Purple", "#7B3FA0", "Allergen-free food"]
];
const HF_K_CHEMICALS = [
  ["Food-safe sanitiser", "Sanitising worktops, boards and probes after cleaning", "Correct dilution and contact time on the label; rinse if the label says"],
  ["Degreaser", "Cooker tops, canopies, walls and floors", "Gloves; never on hot surfaces unless the label allows"],
  ["Oven cleaner (caustic)", "Ovens, grills and griddles", "Gloves and eye protection; ventilate; burns skin and eyes"],
  ["Fryer boil-out", "Cleaning fryer wells", "Fryer off and cooled as instructed; gloves and eye protection"],
  ["Dishwasher detergent and rinse aid", "Auto-dosed into the dishwasher", "Never handle the concentrate without gloves and eye protection; report when low"],
  ["Descaler (acid)", "Limescale on dishwashers, kettles and taps", "Never mix with bleach or chlorine products"],
  ["Bleach / chlorine products", "Only where approved by the Head Chef", "Never mixed with anything, especially acid descalers"],
  ["Washing-up liquid", "Pot wash", "Hot water, then rinse"]
];
const HF_TRAIN_KT = {
  key: "kt", title: "Kitchen standards: food safety, allergens and chemicals", mins: 30, pass: 16,
  slides: [
    ["Why this matters", ["Everyone who handles food at Brandon Hall must know how to keep it safe. Food poisoning and allergic reactions can make guests seriously ill — and an allergic reaction can kill.", "This course covers the 4Cs of food safety (cleaning, cooking, chilling and cross-contamination), allergens, kitchen chemicals and our kitchen records.", "It takes about 30 minutes and ends with a 20-question check. The pass mark is 16.", "It is not a replacement for a recognised food hygiene certificate — the Head Chef will tell you if you need one."]],
    ["Personal hygiene", ["Wash your hands properly (soap, warm water, 20 seconds, dry with paper towel): before handling food, after raw meat, fish or eggs, after the toilet, bins, cleaning or breaks, and after touching your face or phone.", "Clean uniform and apron, hair tied back and covered; no watches or jewellery except a plain band.", "Cover cuts with a blue detectable plaster.", "Vomiting or diarrhoea? Do not come to work. Tell your manager, and stay off until 48 hours after the symptoms have stopped."]],
    ["Cross-contamination and chopping boards", ["Keep raw and ready-to-eat food apart — in storage, on worktops and on equipment. Raw meat is stored at the bottom of the fridge.", "Use the colour-coded chopping boards and knives: red raw meat, blue raw fish, yellow cooked meat, green salad and fruit, brown raw vegetables, white bread and dairy, purple allergen-free.", "Clean and sanitise boards, knives and surfaces between raw and ready-to-eat food — or use separate ones.", "Wash your hands after handling raw food."]],
    ["Cooking, reheating and hot holding", ["Cook food until the core reaches 75°C — check with a clean, sanitised probe in the thickest part.", "Reheat to 75°C core, and reheat only once.", "Hot-held food must stay at 63°C or above.", "Record cooking and reheating temperatures on the kitchen page. If a reading is too low, keep cooking and re-probe, and record what you did."]],
    ["Chilling, freezing and cooling", ["Fridges 0–5°C, freezers -18°C or colder. Check and record them AM and PM.", "Cool hot food quickly — aim for below 8°C within 90 minutes (blast chiller, ice bath, shallow trays), then refrigerate.", "Defrost in the fridge, never at room temperature, and never refreeze defrosted food.", "Chilled deliveries 8°C or below, frozen -15°C or colder — reject or report anything outside this."]],
    ["Storage, labels and dates", ["Cover, label and date all food. Follow first in, first out (FIFO).", "\"Use by\" is about safety: never use food after its use-by date. \"Best before\" is about quality.", "Store food off the floor, and keep chemicals well away from food.", "Throw away food past its use-by date and record it on the food wastage sheet."]],
    ["Cleaning: clean as you go", ["Clean as you go, and follow the daily and weekly cleaning schedules.", "Two stages: first clean (remove grease and food with detergent and hot water), then sanitise (food-safe sanitiser at the right dilution, left for the contact time on the label).", "Use clean cloths and change them often. Never use a cloth from a raw-food area on a ready-to-eat area.", "Report signs of pests (droppings, gnawing, insects) to the Head Chef straight away."]],
    ["The 14 allergens", ["By law we must tell guests if a dish contains any of the 14 allergens: celery, cereals containing gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree nuts, peanuts, sesame, soya, and sulphur dioxide / sulphites.", "Every dish's allergens are on the allergen matrix and the recipe. Never guess.", "Food we pre-pack for direct sale (for example grab-and-go sandwiches) must carry a full ingredients label with the allergens in bold (Natasha's Law)."]],
    ["Allergen orders", ["When an allergy order comes in: read the ticket carefully, check the recipe and every ingredient label, including sauces, garnishes and oils.", "Prepare it separately: clean and sanitise the area, wash your hands, use clean utensils and the purple board, and use fresh oil or a separate fryer if needed.", "Keep it covered and identified, and make sure it reaches the right guest.", "If you are not sure a dish is safe, say so. Never say \"it should be fine\". Tell the Head Chef."]],
    ["Recipe changes and allergic reactions", ["If you change a recipe, an ingredient or a supplier's product, tell the Head Chef so the allergen matrix is updated before it is served.", "Signs of a serious reaction: swelling of the lips, face or throat, difficulty breathing, wheezing, collapse.", "Call 999 straight away. If the guest has an adrenaline auto-injector, help them to use it. Do not leave them alone. Tell the duty manager."]],
    ["Kitchen chemicals — what each type is for", ["Food-safe sanitiser: worktops, boards and probes after cleaning, at the right dilution and contact time.", "Degreaser: cooker tops, canopies, walls and floors. Oven cleaner (caustic): ovens, grills and griddles — it burns skin and eyes.", "Fryer boil-out: fryer wells. Descaler (acid): limescale. Dishwasher detergent and rinse aid are auto-dosed.", "Use only the products supplied by the hotel, for the job they are made for, and follow the label and dispenser."]],
    ["Never mix — and safe handling", ["Never mix chemicals. Bleach or chlorine products must never meet an acid descaler — together they give off a poisonous gas.", "Wear gloves; add eye protection for oven cleaner, fryer boil-out, descaler and when handling dishwasher concentrate.", "Never put chemicals in food or drink containers, and never use them near open food. Keep every bottle labelled.", "Store chemicals in their own area, away from and below food, and close the cupboard after use."]],
    ["Spills and first aid", ["Spill: keep people away, put out a wet floor sign, wear gloves and clean it up with the spill kit. Large spill or fumes: leave, ventilate and tell the Head Chef.", "Chemical in the eye: rinse with clean running water for at least 15 minutes and get first aid.", "On the skin: remove contaminated clothing and rinse well. Swallowed: don't make the person sick — get a first aider and take the product label.", "Report every accident and near miss so it can be recorded."]],
    ["Kitchen fire and gas safety", ["Never use water on a fat or oil fire. Turn off the heat if safe, use the fire blanket or the wet chemical extinguisher, and raise the alarm.", "The kitchen has an Ansul fire suppression system over the cooking line — never block or tamper with the nozzles or the pull station.", "Smell gas? Turn off appliances, don't use switches or naked flames, open windows, leave, and tell the duty manager.", "Keep extraction filters clean — grease build-up is a major cause of kitchen fires."]],
    ["Our kitchen records", ["Fill in the kitchen forms on the kitchen page as you work: opening and closing checks, temperatures, cleaning, staff food and food waste.", "Record what really happened, at the time. Never fill in a record for someone else, or write a reading you did not take.", "If a reading is out of range, put it right and record what you did — that is good practice, not a failure.", "These records are what an Environmental Health Officer will ask to see."]],
    ["Our standards, everyone's job", ["Follow the kitchen procedures, not personal habits — they are there to keep guests and staff safe.", "If you see a colleague doing something unsafe (raw and cooked together, no handwashing, guessing allergens), stop it if it is safe to, and tell the Head Chef.", "If you are not sure — ask before you cook, serve or clean.", "Thank you for keeping our guests safe."]]
  ],
  quiz: [
    ["What core temperature must food be cooked to?", ["75°C or above", "50°C", "63°C"], 0],
    ["What temperature should fridges be kept at?", ["0–5°C", "8–12°C", "Below -18°C"], 0],
    ["Hot-held food must be kept at what temperature?", ["63°C or above", "40°C", "Room temperature"], 0],
    ["How should frozen food be defrosted?", ["In the fridge", "On the worktop overnight", "In warm water in the sink"], 0],
    ["How quickly should hot food be cooled?", ["Below 8°C within about 90 minutes, then refrigerated", "Left out until it is cold", "Within 6 hours"], 0],
    ["Which chopping board is used for raw meat?", ["Red", "Green", "White"], 0],
    ["Which chopping board is used for allergen-free food?", ["Purple", "Brown", "Yellow"], 0],
    ["Where is raw meat stored in the fridge?", ["At the bottom, below ready-to-eat food", "On the top shelf", "Anywhere there is space"], 0],
    ["You have had diarrhoea and vomiting. When can you return to work?", ["48 hours after the symptoms have stopped, after telling your manager", "As soon as you feel better", "The next day, if you wash your hands"], 0],
    ["How many allergens must we tell guests about by law?", ["14", "6", "20"], 0],
    ["Which of these is one of the 14 allergens?", ["Sesame", "Garlic", "Tomato"], 0],
    ["A guest asks if a dish is nut-free and you are not sure. What do you do?", ["Say you are not sure, check the allergen matrix and recipe, and ask the Head Chef", "Say \"it should be fine\"", "Pick the nuts out"], 0],
    ["How do you prepare an allergy order?", ["Clean area, washed hands, clean utensils, purple board, checked ingredients, kept separate", "The same as every other order", "Just leave off the garnish"], 0],
    ["A guest's lips and throat swell after eating. What do you do first?", ["Call 999 and help them use their adrenaline auto-injector if they have one", "Give them a glass of water and wait", "Ask them to go home"], 0],
    ["What are the two stages of cleaning a food surface?", ["Clean with detergent, then sanitise with food-safe sanitiser for the contact time", "Sanitise, then wipe with a dry cloth", "Rinse with cold water"], 0],
    ["Which chemicals must never be mixed?", ["Bleach or chlorine products with an acid descaler", "Washing-up liquid and hot water", "Sanitiser diluted with water as the label says"], 0],
    ["Oven cleaner gets in your eye. What do you do?", ["Rinse with clean running water for at least 15 minutes and get first aid", "Rub it and carry on", "Wipe it with a cloth"], 0],
    ["A pan of oil catches fire. What do you do?", ["Turn off the heat if safe, use the fire blanket or wet chemical extinguisher, and raise the alarm", "Throw water on it", "Carry the pan outside"], 0],
    ["Can you fill in a temperature record for a colleague who forgot?", ["No — only record readings you took yourself, at the time", "Yes, if you guess the reading", "Yes, at the end of the week"], 0],
    ["You change a sauce recipe. What must happen before it is served?", ["Tell the Head Chef so the allergen matrix is updated", "Nothing — it is only a sauce", "Tell the guest afterwards"], 0]
  ]
};
