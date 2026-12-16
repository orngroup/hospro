/* ============================================================
   BRANDON HALL PORTAL — DATA FILE
   Edit this file to update rooms, packages and pricing.
   AV / equipment values are DUMMY placeholders — overwrite
   from the M&E audit list when it arrives.
   Carbon values are ESTIMATED by model (see carbonModel()).
   ============================================================ */

const LOCATIONS = [
  {
    id: "brandon-hall",
    name: "Brandon Hall Hotel & Spa",
    town: "Coventry",
    address: "Main Street, Brandon, Coventry CV8 3FW",
    active: true
  }
  // future venues drop in here
];

/* ---- ROOMS (from Brandon_Hall_Sizes.xlsx) ----
   cap = capacity by layout; blank in source = null
   avStub / equipStub = DUMMY, replace from M&E audit    */
const ROOMS = [
  { id:"allkins",       name:"Allkins",        m2:53,  length:null, width:null, cap:{ boardroom:26, ushape:20, theatre:30, cabaret:null, reception:40 } },
  { id:"beech",         name:"Beech",          m2:43,  length:8.51, width:5.19, cap:{ boardroom:16, ushape:16, theatre:16, cabaret:20,  reception:40 } },
  { id:"brandon-1",     name:"Brandon 1",      m2:54,  length:13.26,width:6.55, cap:{ boardroom:26, ushape:26, theatre:26, cabaret:30,  reception:60 } },
  { id:"brandon-2",     name:"Brandon 2",      m2:76,  length:9.23, width:6.08, cap:{ boardroom:36, ushape:30, theatre:40, cabaret:60,  reception:100 } },
  { id:"brandon-suite", name:"Brandon Suite",  m2:130, length:null, width:null, combined:"Brandon 1 + Brandon 2", cap:{ boardroom:36, ushape:30, theatre:40, cabaret:90, reception:100 } },
  { id:"hunt",          name:"Hunt",           m2:49,  length:6.63, width:5.33, cap:{ boardroom:14, ushape:12, theatre:12, cabaret:0,   reception:25 } },
  { id:"johnson",       name:"Johnson",        m2:23,  length:5.08, width:4.22, cap:{ boardroom:10, ushape:10, theatre:10, cabaret:null,reception:10 } },
  { id:"jones",         name:"Jones",          m2:40,  length:8.20, width:4.88, cap:{ boardroom:14, ushape:10, theatre:10, cabaret:null,reception:20 } },
  { id:"parke",         name:"Parke",          m2:40,  length:6.98, width:6.67, cap:{ boardroom:17, ushape:16, theatre:16, cabaret:null,reception:40 } },
  { id:"warwick",       name:"Warwick",        m2:27,  length:5.7,  width:4.65, cap:{ boardroom:10, ushape:10, theatre:12, cabaret:0,   reception:20 } },
  { id:"wolston-1",     name:"Wolston 1",      m2:37,  length:7.91, width:4.75, cap:{ boardroom:14, ushape:12, theatre:12, cabaret:20,  reception:30 } },
  { id:"wolston-2",     name:"Wolston 2",      m2:38,  length:5.75, width:5.0,  cap:{ boardroom:14, ushape:12, theatre:12, cabaret:20,  reception:30 } },
  { id:"wolston-3",     name:"Wolston 3",      m2:24,  length:5.3,  width:4.75, cap:{ boardroom:10, ushape:10, theatre:12, cabaret:10,  reception:24 } },
  { id:"wolston-suite", name:"Wolston Suite",  m2:88,  length:17.9, width:4.75, cap:{ boardroom:30, ushape:28, theatre:35, cabaret:50,  reception:80 } },
  { id:"woodlands",     name:"Woodlands",      m2:279, length:19.0, width:13.05, cap:{ boardroom:112,ushape:90, theatre:120,cabaret:200, reception:280 } },
  { id:"woodlands-1",   name:"Woodlands 1",    m2:140, length:9.5,  width:13.05, cap:{ boardroom:50, ushape:40, theatre:55, cabaret:90,  reception:120 } },
  { id:"woodlands-2",   name:"Woodlands 2",    m2:140, length:19.5, width:13.05, cap:{ boardroom:50, ushape:40, theatre:55, cabaret:90,  reception:120 } }
];

/* ---- ROOM HIRE (inc VAT) — updated 17 Oct 2026 ----
   half = half day (4 hours) · full = full day (9am–5pm)         */
const ROOM_HIRE = {
  "allkins":{half:275,full:400}, "beech":{half:300,full:450},
  "brandon-1":{half:400,full:600}, "brandon-2":{half:400,full:600},
  "brandon-suite":{half:600,full:900}, "hunt":{half:250,full:400},
  "johnson":{half:200,full:300}, "jones":{half:250,full:350},
  "parke":{half:250,full:350}, "warwick":{half:200,full:300},
  "wolston-suite":{half:350,full:600}, "wolston-1":{half:250,full:350},
  "wolston-2":{half:250,full:350}, "wolston-3":{half:250,full:350},
  "woodlands":{half:800,full:1000,fullNote:"– £6,000 (exclusive hire / large events)"},
  "woodlands-1":{half:600,full:900}, "woodlands-2":{half:600,full:900}
};

/* ---- EVENT TYPES + recommended layout ---- */
const EVENT_TYPES = [
  { id:"meeting",       label:"Meeting / Conference", icon:"📊", preferredLayouts:["boardroom","ushape","theatre"] },
  { id:"wedding",       label:"Wedding",              icon:"💍", preferredLayouts:["cabaret","reception","theatre"] },
  { id:"baby-shower",   label:"Baby Shower",          icon:"🍼", preferredLayouts:["cabaret","reception"] },
  { id:"birthday",      label:"Birthday Party",       icon:"🎂", preferredLayouts:["cabaret","reception"] },
  { id:"celebration",   label:"Celebration Party",    icon:"🥂", preferredLayouts:["cabaret","reception"] },
  { id:"funeral",       label:"Celebration of Life",  icon:"🕊️", preferredLayouts:["cabaret","theatre"] },
  { id:"christmas",     label:"Christmas / NYE",      icon:"🎄", preferredLayouts:["cabaret","reception"] }
];

/* ---- RECOMMENDED EQUIPMENT PER EVENT TYPE ----
   DUMMY DATA — replace from the M&E audit list.
   Rooms flag what they physically support separately (avSupport). */
const EVENT_EQUIPMENT = {
  "meeting":     ["LCD projector & screen","Flipchart & pens","PA system (on request)","ClickShare / wireless present","Delegate WiFi"],
  "wedding":     ["PA system & microphones","Screen for slideshow","Uplighting","DJ (Sound Kicks) £385+VAT","Dancefloor (on request)"],
  "baby-shower": ["Screen for slideshow","Background music / speakers","Cake table"],
  "birthday":    ["PA & microphone","Speakers","Screen","Dancefloor (on request)"],
  "celebration": ["PA & microphone","Speakers","Screen","DJ (Sound Kicks)"],
  "funeral":     ["PA & microphone","Screen for tribute slideshow","Background music"],
  "christmas":   ["DJ (Sound Kicks) £385+VAT","Staging (on request)","PA & microphones","Uplighting"]
};

/* ---- À LA CARTE ADD-ONS (from ADDITIONAL PRICING, inc where stated) ---- */
const ADDONS = [
  { cat:"Beverages & Breaks", items:[
    { name:"Tea, coffee & cookies/biscuits", price:3.75, unit:"pp" },
    { name:"Tea, coffee & pastries", price:5.50, unit:"pp" },
    { name:"Danish pastries", price:4.50, unit:"pp" },
    { name:"Unlimited tea/coffee", price:10, unit:"pp" },
    { name:"Breakfast rolls", price:8, unit:"pp" },
    { name:"Jugs of juice (apple/orange)", price:7.50, unit:"jug" },
    { name:"Jugs of squash/cordial", price:3.50, unit:"jug" },
    { name:"Mini bar fridge (up to 10 cans)", price:25, unit:"each" },
    { name:"Can of soft drink", price:2.50, unit:"each" },
    { name:"Mineral water still 750ml", price:4.70, unit:"btl" },
    { name:"Mineral water sparkling 750ml", price:4.70, unit:"btl" },
    { name:"Small water 330ml", price:2.70, unit:"btl" },
    { name:"Arrival drink (wine/beer/soft)", price:7.50, unit:"pp" },
    { name:"Glass of Prosecco 125ml", price:8, unit:"glass" },
    { name:"House wine (white/red/rosé)", price:30, unit:"btl" },
    { name:"Prosecco (from)", price:36, unit:"btl" },
    { name:"Bucket of beer (6 bottles)", price:30, unit:"bucket" },
    { name:"Cocktails", price:10.50, unit:"each" }
  ]},
  { cat:"Food", items:[
    { name:"Restaurant cold buffet lunch", price:19.50, unit:"pp" },
    { name:"Restaurant hot buffet lunch", price:25, unit:"pp" },
    { name:"Sandwich lunch with crisps", price:12, unit:"pp" },
    { name:"Sandwich lunch with chips", price:14, unit:"pp" },
    { name:"Soup and sandwich lunch", price:13, unit:"pp" },
    { name:"Bacon & egg rolls", price:8, unit:"pp" },
    { name:"Breakfast (individual, <15)", price:18.50, unit:"pp" },
    { name:"Group breakfast (min 15)", price:15, unit:"pp" },
    { name:"Fruit platter", price:15, unit:"each" },
    { name:"Bowl of fruit", price:8, unit:"each" },
    { name:"Canapés (3 per person)", price:10, unit:"pp" },
    { name:"Cheese platter", price:12, unit:"each" }
  ]},
  { cat:"Equipment & AV", items:[
    { name:"DJ (Sound Kicks)", price:385, unit:"event", note:"+VAT, on request" },
    { name:"Speakers", price:80, unit:"event" },
    { name:"Corkage still wine", price:18, unit:"btl" },
    { name:"Corkage sparkling", price:28, unit:"btl" },
    { name:"Corkage champagne", price:40, unit:"btl" }
  ]}
];

/* ---- DELEGATE PACKAGES (from Meeting Packages sheet) ---- */
const PACKAGES = [
  { id:"ddr", name:"Day Delegate Package", per:"pp", from:35, min:10,
    includes:["Main meeting room hire","All-day tea, coffee, biscuits, water","Locally inspired lunch","Pens, pads, flipchart","LCD projector & screen","Complimentary WiFi"] },
  { id:"ddr-light", name:"Day Delegate (Lighter Lunch)", per:"pp", from:29, min:10,
    includes:["Main meeting room hire","All-day tea, coffee, biscuits, water","Sandwich lunch & salad","Pens, pads, flipchart","LCD projector & screen","Complimentary WiFi"] },
  { id:"24hr", name:"24-Hour Delegate Package", per:"pp", from:134, min:10,
    includes:["Everything in Day Delegate","Dinner","Overnight accommodation","Breakfast"] },
  { id:"wedding-classic", name:"Wedding — Classic", per:"pp", from:149, min:50,
    includes:["Private room hire","Arrival drink","White linen napkins & tablecloths","3-course set classic menu","Tea & coffee","Evening buffet"] },
  { id:"wedding-special", name:"Wedding — Special", per:"pp", from:163, min:50,
    includes:["Private room hire","Arrival drink","3-course set menu","½ bottle wine pp","Evening buffet","Tea, coffee & mints"] },
  { id:"celebrate-classic", name:"Celebration Party — Classic", per:"pp", from:40, min:30,
    includes:["Private room hire","2-course sit-down or buffet","White linen","Tea & coffee"] },
  { id:"celebrate-special", name:"Celebration Party — Special", per:"pp", from:53, min:30,
    includes:["Private room hire","Arrival drink","3-course set classic menu","White linen","Tea & coffee"] },
  { id:"xmas-private", name:"Christmas — Private Party", per:"pp", from:68, min:1,
    includes:["Room hire","Arrival drink","3-course menu","DJ","½ bottle wine pp"] },
  { id:"celebration-of-life-classic", name:"Celebration of Life — Classic", per:"pp", from:22.50, min:30,
    includes:["Room hire","Cream tea","Fruit scone, clotted cream & jam","Unlimited tea & coffee"] },
  { id:"celebration-of-life-special", name:"Celebration of Life — Special", per:"pp", from:27.50, min:30,
    includes:["Private room hire","Finger sandwiches, scones & cakes","Unlimited tea & coffee"] },
  { id:"baby-shower", name:"Baby Shower", per:"pp", from:22.50, min:30,
    includes:["Private room hire","Afternoon tea — finger sandwiches, scones & cakes","Unlimited tea & coffee","White linen","Optional add-on: Prosecco on arrival","Optional add-on: Jugs of soft drinks","Optional add-on: Bottles of wine"] }
];

/* ---- BANK / PAYMENT DETAILS (for proforma invoices & contracts) ---- */
const BANK_DETAILS = {
  company:"Brandon Hall Management Limited",
  bank:"Lloyds Bank",
  sortCode:"30-98-97",
  accountNumber:"38757762",
  iban:"GB17LOYD30989738757762",
  bic:"LOYDGB21031",
  vat:"GB 499558606"
};

/* ---- TERMS & CONDITIONS (auto-loaded into quotes, proposals & agreements) ---- */
const TERMS_SHORT = "This quotation is valid for 14 days and is subject to availability. All rates include VAT at the prevailing rate unless otherwise stated. Placing a booking constitutes acceptance of Brandon Hall Hotel & Spa's full terms and conditions.";
const CONTRACT_TERMS = [
  { h:"Taxes & Service Charge", t:"All meeting room, food and beverage, and related services are subject to applicable taxes (currently 20% VAT) and any service charge in effect on the date(s) of the event." },
  { h:"Confirmation & Deposit", t:"A booking is confirmed on receipt of a signed agreement and the agreed deposit. Dates are held provisionally for 14 days and released thereafter unless confirmed." },
  { h:"Payment Schedule", t:"Unless otherwise agreed in writing, a deposit is payable on confirmation, with the balance due in full prior to the event. A proforma invoice with payment details is issued on acceptance." },
  { h:"Advance Payment", t:"Full pre-payment is required prior to arrival based on the final Event Order and any Group Room Night Commitment." },
  { h:"Final Numbers", t:"Final confirmed numbers and dietary requirements are required a minimum of 7 working days before the event. Charges are based on the final number advised or the number attending, whichever is greater." },
  { h:"Payment — BACS / Bank Transfer", t:"Account name: Brandon Hall Management Limited · Bank: Lloyds · Sort Code: 30-98-97 · Account Number: 38757762 · IBAN: GB17LOYD30989738757762 · BIC: LOYDGB21031 · VAT: GB 499558606. If bank details appear to change, please verify by phone before making any payment." },
  { h:"Maximum Numbers", t:"Maximum numbers may decrease if additional equipment or staging is required. The Hotel may reduce numbers if required by law or regulatory guidance." },
  { h:"Car Parking", t:"Complimentary for guests attending an event, on a first come first served basis. Please register vehicle registrations at reception." },
  { h:"Check-in & Check-out", t:"Bedrooms are available from 3:00pm on the day of arrival and must be vacated by 11:00am on the day of departure." },
  { h:"Rooming List", t:"Where bedrooms are contracted, a full rooming list with guest names is required a minimum of 21 working days prior to arrival." },
  { h:"Cancellation by the Organiser", t:"Cancellation charges apply on a sliding scale by notice given: 0–3 days 100% of room commitment and 70% of anticipated spend; 4–90 days 90%/40%; 91–180 days 80%/40%; 181–365 days 70%/40%; 366+ days 50%/40%. All plus applicable taxes." },
  { h:"Cancellation by the Hotel", t:"The Hotel may cancel without liability if the event might prejudice the Hotel's reputation, if the Hotel is unable to perform due to circumstances beyond its control, or if the Organiser fails to meet its financial obligations." },
  { h:"Damage", t:"The Organiser is responsible for any damage caused by its employees, sub-contractors or guests and shall pay on demand the amount required to make good such damage." },
  { h:"Force Majeure", t:"Performance is subject to termination without liability upon circumstances beyond either party's reasonable control, conditioned on written notice within 10 days of the event giving rise to it." },
  { h:"Liability", t:"The Hotel's liability is limited to the total value of the booking. The Hotel is not liable for loss or damage to property brought onto the premises by the Organiser or guests, except where caused by the Hotel's negligence." },
  { h:"Allergies & Dietary Requirements", t:"While every care is taken, the Hotel cannot guarantee the complete absence of allergens. Guests with allergies must inform the events team in advance and on the day." },
  { h:"Governing Law", t:"This agreement is governed by the law of England and Wales. Disputes will first be addressed through good-faith negotiation." },
  { h:"Entire Agreement", t:"This agreement contains the entire understanding between the parties and supersedes all prior discussions. No amendment is effective unless agreed in writing by both parties." }
];

/* ---- CARBON MODEL ----
   ESTIMATE from floor area, occupancy & event type using
   UK hospitality benchmarks. Overwrite room.carbonOverride
   (kg CO2e) in ROOMS above to force a manual figure.       */
function carbonModel(room, eventTypeId, pax) {
  // Benchmarks (indicative, UK hospitality):
  const KWH_PER_M2_DAY = 0.35;        // lighting/HVAC per m² per event-day
  const KG_CO2_PER_KWH = 0.207;       // UK grid factor (BEIS 2024, approx)
  const roomEnergy = room.m2 * KWH_PER_M2_DAY * KG_CO2_PER_KWH;

  // Catering carbon per head varies by event type
  const CATERING = { meeting:2.1, wedding:6.5, "baby-shower":3.0, birthday:3.5,
                     celebration:4.0, funeral:3.0, christmas:6.0 };
  const perHead = CATERING[eventTypeId] ?? 3.0;
  const cateringCarbon = perHead * (pax || 0);

  const total = roomEnergy + cateringCarbon;
  return {
    total: Math.round(total),
    room: Math.round(roomEnergy),
    catering: Math.round(cateringCarbon),
    perHead: perHead
  };
}

/* ============================================================
   PHASE 2 ADDITIONS — images, tech, suppliers, layouts, bot
   ============================================================ */

/* ---- ROOM & GALLERY IMAGES (linked live from hotel site) ----
   These load in a normal browser from the hotel's own server.
   To store locally instead, download and change paths to assets/. */
const IMG = "https://www.brandonhallhotelandspa.com/wp-content/uploads";
const GALLERY = {
  meetings: [
    IMG+"/2025/09/1758893100-1000x667.png",
    IMG+"/2025/09/1758893782-1000x757.png",
    IMG+"/2025/09/1758893922-1000x757.png",
    IMG+"/2025/09/brandon-hall-hotel-spa-warwickshire-brandon-warwickshire-pic-4-1000x750.jpeg",
    IMG+"/2025/09/brandon-hall-hotel-spa-warwickshire-brandon-warwickshire-pic-9-1000x750.jpeg",
    IMG+"/2025/09/brandon-hall-hotel-spa-warwickshire-brandon-warwickshire-pic-5.jpeg"
  ],
  weddings: [
    "assets/weddings/wedding-04.jpg",
    "assets/weddings/wedding-09.jpg",
    "assets/weddings/wedding-13.jpg",
    "assets/weddings/wedding-08.jpg",
    "assets/weddings/wedding-06.jpg"
  ]
};
/* Real Brandon Hall photography, bundled in assets/ so it always loads on the
   proposal page and PDF. These are the hotel's own venue photos. */
const EVENTS_IMGS = [
  "assets/photography/events/events-01-brandon-155.jpg","assets/photography/events/events-02-brandon-169.jpg",
  "assets/photography/events/events-03-brandon-171.jpg","assets/photography/events/events-04-brandon-187.jpg",
  "assets/photography/events/events-05-brandon-194.jpg","assets/photography/events/events-06-brandon-196.jpg",
  "assets/photography/events/events-07-brandon-197.jpg","assets/photography/events/events-08-brandon-198.jpg",
  "assets/photography/events/events-09-brandon-200.jpg","assets/photography/events/events-10-brandon-201.jpg",
  "assets/photography/events/events-11-brandon-205.jpg","assets/photography/events/events-12-brandon-207.jpg",
  "assets/photography/events/events-13-brandon-209.jpg","assets/photography/events/events-14-brandon-211.jpg",
  "assets/photography/events/events-15-brandon-226.jpg","assets/photography/events/events-16-brandon-238.jpg",
  "assets/photography/events/events-17-brandon-267.jpg","assets/photography/events/events-18-brandon-293.jpg",
  "assets/photography/events/events-19-brandon-330.jpg","assets/photography/events/events-20-brandon-346.jpg",
  "assets/photography/events/events-21-brandon-347.jpg","assets/photography/events/events-22-brandon-414.jpg",
  "assets/photography/events/events-23-brandon-80.jpg","assets/photography/events/events-24-brandon-81.jpg",
  "assets/photography/events/events-25-brandon-82.jpg","assets/photography/events/events-26-brandon-86.jpg",
  "assets/photography/events/events-27-brandon-87.jpg"
];
const CLARENDON_IMGS = [
  "assets/photography/clarendon/clarendon-01-1.jpg","assets/photography/clarendon/clarendon-02-2.jpg",
  "assets/photography/clarendon/clarendon-03-3.jpg","assets/photography/clarendon/clarendon-04-4.jpg",
  "assets/photography/clarendon/clarendon-05-5.jpg"
];
const WEDDING_IMGS = ["assets/weddings/wedding-04.jpg","assets/weddings/wedding-09.jpg","assets/weddings/wedding-13.jpg",
  "assets/weddings/wedding-08.jpg","assets/weddings/wedding-06.jpg","assets/weddings/wedding-01.jpg",
  "assets/weddings/wedding-16.jpg","assets/weddings/wedding-20.jpg"];
const IMG_POOLS = { wedding: WEDDING_IMGS, event: EVENTS_IMGS };
GALLERY.hotel = EVENTS_IMGS.slice(0,6);   // gallery strip for non-wedding proposals
/* A fixed, correct photo for each function room (real event setups), the restaurant
   (The Clarendon) and the suites — so no room ever shows a random pool/bedroom shot. */
const ROOM_IMG = {
  "woodlands":EVENTS_IMGS[18], "woodlands-1":EVENTS_IMGS[1], "woodlands-2":EVENTS_IMGS[2],
  "brandon-suite":EVENTS_IMGS[3], "brandon-1":EVENTS_IMGS[4], "brandon-2":EVENTS_IMGS[5],
  "wolston-suite":EVENTS_IMGS[6], "wolston-1":EVENTS_IMGS[7], "wolston-2":EVENTS_IMGS[8], "wolston-3":EVENTS_IMGS[9],
  "allkins":EVENTS_IMGS[10], "beech":EVENTS_IMGS[11], "hunt":EVENTS_IMGS[12], "johnson":EVENTS_IMGS[13],
  "jones":EVENTS_IMGS[14], "parke":EVENTS_IMGS[15], "warwick":EVENTS_IMGS[16],
  "clarendon-restaurant":CLARENDON_IMGS[0]
};
function hashIdx(id, len){ return Math.abs([...String(id)].reduce((a,c)=>a+c.charCodeAt(0),0)) % len; }
function imgPoolFor(evId){
  // Only weddings use the wedding photography; every other event type uses the
  // general venue event photos (fixes wedding images appearing on every quote).
  return (evId==="wedding") ? IMG_POOLS.wedding : IMG_POOLS.event;
}
/* Per-room image — the correct Brandon Hall photo for that room and event.
   Restaurant → Clarendon · weddings → wedding shots · function rooms → their
   fixed event photo. Nothing random. */
function roomImage(room, evId){
  const id = (room && room.id) ? room.id : (typeof room==="string"? room : "");
  const wedding = (evId==="wedding");   // only weddings use wedding photography
  if((room && room.restaurant) || id==="clarendon-restaurant") return CLARENDON_IMGS[id?hashIdx(id,CLARENDON_IMGS.length):0];
  if(wedding){ return id? WEDDING_IMGS[hashIdx(id,WEDDING_IMGS.length)] : WEDDING_IMGS[0]; }
  if(id && ROOM_IMG[id]) return ROOM_IMG[id];
  return id? EVENTS_IMGS[hashIdx(id,EVENTS_IMGS.length)] : EVENTS_IMGS[0];
}
/* ---- Per-event-type proposal copy (intro + "Why Brandon Hall" tiles) ----
   So a baby shower, meeting or celebration-of-life proposal no longer carries
   wedding wording. eventCopy(evId) always returns a usable block. */
const EVENT_COPY = {
  meeting: { intro:"thank you for considering Brandon Hall Hotel and Spa for your meeting. Set in 17 acres of Warwickshire grounds yet easy to reach, we offer bright, well-equipped spaces and attentive service to keep your day running smoothly. Your full proposal is below.",
    why:[ {h:"Easy to reach, miles away in feel",p:"Minutes from the M6/M69 with free parking, yet set in peaceful countryside."},
      {h:"Flexible, well-equipped spaces",p:"Rooms for boardrooms to conferences, with screens, Wi-Fi and natural light."},
      {h:"Day or residential",p:"Day delegate and 24-hour packages, with 120 bedrooms if your team stays over."},
      {h:"Looked after all day",p:"A dedicated host, good coffee and genuinely tasty food to keep everyone going."} ] },
  wedding: { intro:"thank you for considering Brandon Hall Hotel and Spa for your wedding. A stunning country-house setting that feels exclusively yours, with beautiful spaces for every part of your day. Your full proposal is below.",
    why:[ {h:"Exclusive feel, sensible price",p:"A stunning country-house setting that feels exclusively yours."},
      {h:"Everyone under one roof",p:"Beautiful accommodation so friends and family can stay and celebrate together."},
      {h:"Tailored to you",p:"Be as selective or extravagant as you like — every wedding is bespoke."},
      {h:"All in one place",p:"Ceremony, dining and celebration, all under one roof."} ] },
  "baby-shower": { intro:"thank you for considering Brandon Hall Hotel and Spa for your baby shower. A relaxed, pretty setting with lovely afternoon tea and space for family and friends to gather. Your full proposal is below.",
    why:[ {h:"A pretty, relaxed setting",p:"Elegant private rooms and 17 acres of grounds for photos."},
      {h:"Lovely afternoon tea",p:"Finger sandwiches, scones and cakes, with add-ons like prosecco on arrival."},
      {h:"Space for everyone",p:"Room for family and friends to relax and celebrate together."},
      {h:"We handle the details",p:"A dedicated host so you can simply enjoy the day."} ] },
  birthday: { intro:"thank you for considering Brandon Hall Hotel and Spa for your celebration. A characterful country-house setting with private rooms, great food and space to party. Your full proposal is below.",
    why:[ {h:"A room that's yours",p:"Private spaces for intimate dinners through to a party with a DJ."},
      {h:"Food worth celebrating",p:"From sit-down menus to buffets, tailored to your group."},
      {h:"Stay the night",p:"120 bedrooms so guests can celebrate and stay over."},
      {h:"We handle the details",p:"A dedicated host so you can relax and enjoy it."} ] },
  celebration: { intro:"thank you for considering Brandon Hall Hotel and Spa for your celebration. A characterful country-house setting with private rooms, great food and space to party. Your full proposal is below.",
    why:[ {h:"A room that's yours",p:"Private spaces for intimate dinners through to a party with a DJ."},
      {h:"Food worth celebrating",p:"From sit-down menus to buffets, tailored to your group."},
      {h:"Stay the night",p:"120 bedrooms so guests can celebrate and stay over."},
      {h:"We handle the details",p:"A dedicated host so you can relax and enjoy it."} ] },
  funeral: { intro:"thank you for considering Brandon Hall Hotel and Spa for your celebration of life. A calm, dignified setting with private rooms and warm, discreet service for family and friends. Your full proposal is below.",
    why:[ {h:"A calm, private space",p:"Dignified private rooms set in peaceful grounds."},
      {h:"Warm, discreet service",p:"A caring team to look after you and your guests throughout."},
      {h:"Thoughtful catering",p:"Cream teas and finger buffets, served simply and with care."},
      {h:"Everything in one place",p:"Easy to reach, with parking and space for everyone to gather."} ] },
  christmas: { intro:"thank you for considering Brandon Hall Hotel and Spa for your festive celebration. A warm country-house setting with private parties, great food and a dancefloor. Your full proposal is below.",
    why:[ {h:"Festive and private",p:"Your own room for a party to remember, with a DJ and dancing."},
      {h:"Food and fizz",p:"A three-course festive menu with arrival drinks and wine."},
      {h:"Stay the night",p:"120 bedrooms so no one has to worry about getting home."},
      {h:"We handle the details",p:"A dedicated host so you can simply enjoy the night."} ] },
  _default: { intro:"thank you for your interest in Brandon Hall Hotel and Spa. Set in 17 acres of Warwickshire grounds, we offer elegant spaces and attentive service for every occasion. Your full proposal is below.",
    why:[ {h:"A beautiful setting",p:"A country-house hotel in 17 acres, yet easy to reach."},
      {h:"Flexible spaces",p:"Rooms to suit everything from meetings to celebrations."},
      {h:"Everyone under one roof",p:"120 bedrooms so guests can stay over."},
      {h:"Looked after throughout",p:"A dedicated host and genuinely good food."} ] }
};
function eventCopy(evId){ return EVENT_COPY[evId] || EVENT_COPY._default; }

/* ---- TECH / CONNECTIVITY PER ROOM ----
   REAL DATA from M&E audit (20 Mar 2026). Standard DDR/24hr inclusions
   in every room: screen, HDMI cable, WiFi, pads & pens, flipchart.
   `sellable` and `adminNote` are shown in Admin only. */
const TECH_DEFAULT = {
  screen:"Screen provided", hdmi:true, wirelessShare:false, videoCall:false,
  laptopConnect:true, pa:false, microphones:false, wifi:true, flipchart:true,
  hearingLoop:false, blackout:true, naturalLight:true, notes:"",
  sellable:true, adminNote:""
};
const ROOM_TECH = {
  "brandon-1":{ screen:'98" 4K Smart TV on height-adjustable swivel stand', hdmi:true,
    wirelessShare:true, videoCall:true, notes:'ClickShare, HDMI + USB-C. TV hidden as room doubles for social events.',
    adminNote:'Sell breakout/refreshment area only via Brandon 1 (no separate access).' },
  "brandon-2":{ screen:'98" 4K Smart TV on height-adjustable swivel stand', hdmi:true,
    wirelessShare:true, videoCall:true, notes:'ClickShare, HDMI + USB-C. TV hidden as room doubles for social events.' },
  "brandon-suite":{ screen:'98" 4K Smart TVs (combined)', hdmi:true, wirelessShare:true, videoCall:true, pa:true,
    notes:'ClickShare, HDMI + USB-C across combined suite.' },
  "wolston-suite":{ screen:'75" 4K Smart TV + additional screen on stand', hdmi:true, wirelessShare:true,
    videoCall:true, pa:true, notes:'Long room — second screen so all guests see the presentation. ClickShare, HDMI + USB-C.',
    adminNote:'Partition now removed (was temporary/not soundproof).' },
  "beech":{ screen:'75" 4K Smart TV', hdmi:true, wirelessShare:true, videoCall:true,
    notes:'ClickShare, HDMI + USB-C.', sellable:false,
    adminNote:'NOT READY TO SELL: door needs fixing (attempted break-in, bottom panel broken), ladybird influx to clear, AV & door lock to fix.' },
  "hunt":{ screen:'Wall TV (HDMI compatibility unconfirmed)', hdmi:true, wirelessShare:false, videoCall:false,
    notes:'HDMI + USB-C, flipchart, branded pads & pens.', sellable:false,
    adminNote:'NOT READY TO SELL: damp ceiling; room currently inaccessible.' },
  "warwick":{ screen:'Wall TV (HDMI compatibility unconfirmed)', hdmi:true, wirelessShare:false, videoCall:false,
    notes:'HDMI + USB-C, flipchart, branded pads & pens.', sellable:false,
    adminNote:'NOT READY TO SELL: no corridor lighting; door key not working, room inaccessible.' },
  "johnson":{ adminNote:'AV to be confirmed (audit pending).' },
  "jones":{ adminNote:'AV to be confirmed (audit pending).' },
  "parke":{ adminNote:'AV to be confirmed (audit pending).' },
  "woodlands":{ pa:true, microphones:true, adminNote:'Theatre 28 / conference up to 220. AV to be confirmed.' },
  "woodlands-1":{ pa:true, microphones:true },
  "woodlands-2":{ pa:true, microphones:true }
};
function roomTech(room){ return Object.assign({}, TECH_DEFAULT, ROOM_TECH[room.id]||{}); }

const TECH_FIELDS = [
  ["screen","Screen / display"], ["hdmi","HDMI input"],
  ["wirelessShare","Wireless screen share"], ["videoCall","Video-call capable (Teams/Zoom)"],
  ["laptopConnect","Laptop connection"], ["pa","PA system"],
  ["microphones","Microphones"], ["wifi","Complimentary WiFi"],
  ["flipchart","Flipchart & pens"], ["hearingLoop","Hearing loop"],
  ["blackout","Blackout blinds"], ["naturalLight","Natural light"]
];

/* ---- SUPPLIER FACT SHEETS ---- */
const SUPPLIERS = [
  { id:"sound-kicks", name:"Sound Kicks", category:"DJ / AV / Live Events", featured:true,
    services:["DJ services","PA & sound hire","Live event production","Staging & lighting"],
    pricing:[["DJ (evening)","£385 + VAT"],["Speakers","£80"]],
    contact:{ note:"Book via hotel events team — confirmed on request" },
    compliance:{ pli:true, pat:true }, verified:true,
    blurb:"Preferred DJ and AV supplier for Brandon Hall. Handles DJ sets, PA hire and full live-event production including staging and lighting." },
  { id:"caterer-placeholder", name:"External Caterer (placeholder)", category:"Catering", featured:false,
    services:["To be added"], pricing:[], contact:{ note:"Add supplier details" },
    compliance:{ pli:null, pat:null }, verified:false,
    blurb:"Placeholder. External caterers must provide insurance, food hygiene certificates, PAT testing, food-handler training, menu, alcohol licence, and set-up/clean-up plan (per event FAQs)." },
  { id:"decorator-placeholder", name:"Decorator / Stylist (placeholder)", category:"Décor & Styling", featured:false,
    services:["To be added"], pricing:[], contact:{ note:"Add supplier details" },
    compliance:{ pli:null, pat:null }, verified:false,
    blurb:"Placeholder for chair covers, linen, centrepieces and styling. Note: LED candelabras only — no naked flames. Biodegradable confetti outside only." },
  { id:"entertainment-placeholder", name:"Entertainment (placeholder)", category:"Entertainment", featured:false,
    services:["Bands, performers — to be added"], pricing:[], contact:{ note:"Add supplier details" },
    compliance:{ pli:null, pat:null }, verified:false,
    blurb:"Placeholder for bands and performers (e.g. Oompah band, jazz band, Tread the Boards). External acts need PLI and PAT certificates." },
  { id:"florist-placeholder", name:"Florist (placeholder)", category:"Florals", featured:false,
    services:["To be added"], pricing:[], contact:{ note:"Add supplier details" },
    compliance:{ pli:null, pat:null }, verified:false, blurb:"Placeholder for floral arrangements and installations." }
];

/* ---- EVENTS CONCIERGE — Natalie Freeman, warm & personal ----
   Modelled on real enquiries (arrangeMY BOT, Hitched, website leads). */
const BOT_PERSON = { name:"Natalie Freeman", role:"Events Team, Brandon Hall Hotel and Spa",
  avatar:"NF" };
const BOT_GREETINGS = [
  "Hi there! 👋 I'm Natalie from the events team here at Brandon Hall Hotel and Spa.",
  "Lovely to have you — I'd love to help plan your event with us.",
  "I'll just ask you a few quick things so I can put together exactly the right proposal for you. Shall we make a start?"
];

const BOT_COMMON_START = [
  { key:"eventType", q:"First things first — what kind of occasion are you planning?", type:"choice",
    options:[["wedding","💍 Wedding"],["meeting","📊 Meeting / Conference"],["birthday","🎂 Birthday / Celebration"],
      ["baby-shower","🍼 Baby Shower"],["funeral","🕊️ Celebration of Life"],["christmas","🎄 Christmas / NYE"],["other","Something else"]] }
];
const BOT_FLOWS = {
  meeting: [
    { key:"eventName", q:"Wonderful. Does the meeting have a name or reference? (totally fine to skip)", type:"text", optional:true },
    { key:"date", q:"When are you looking to hold it? A date or rough timeframe is perfect.", type:"text" },
    { key:"days", q:"And how many days will you need?", type:"number" },
    { key:"pax", q:"Roughly how many delegates are you expecting?", type:"number" },
    { key:"layout", q:"How would you like the room set up?", type:"choice",
      options:[["boardroom","Boardroom"],["ushape","U-shape / Horseshoe"],["theatre","Theatre"],["cabaret","Cabaret"],["unsure","Not sure yet — happy for advice"]] },
    { key:"av", q:"What AV will you need? Think screens, laptop connection, video calls (Teams/Zoom), flipcharts — just tell me in your own words.", type:"text" },
    { key:"catering", q:"How about food and drink? Arrival tea/coffee, lunch, dinner…?", type:"text" },
    { key:"accommodation", q:"Will any of your delegates need to stay overnight?", type:"choice", options:[["yes","Yes"],["no","No"],["maybe","Possibly"]] },
    { key:"budget", q:"Do you have a day-delegate rate or budget in mind? No worries if not.", type:"text", optional:true },
    { key:"agent", q:"Last one on the event itself — are you booking for a company or as an agency? (skip if it's just you)", type:"text", optional:true }
  ],
  wedding: [
    { key:"date", q:"How exciting! 🥂 When are you hoping to celebrate? A date or a rough time of year is lovely.", type:"text" },
    { key:"dateFlex", q:"And is that date set in stone, or have you got a bit of flexibility?", type:"choice", options:[["fixed","It's fixed"],["flexible","We're flexible"]] },
    { key:"paxDay", q:"Roughly how many guests are you picturing for the day?", type:"number" },
    { key:"paxEve", q:"And for the evening celebration? (skip if you're not sure yet)", type:"number", optional:true },
    { key:"accommodation", q:"Will you and your guests want to stay with us overnight?", type:"choice", options:[["yes","Yes please"],["no","No"],["maybe","Not sure yet"]] },
    { key:"catering", q:"Any early thoughts on the food — a sit-down meal, a buffet, something else? (no wrong answers!)", type:"text", optional:true },
    { key:"budget", q:"Do you have a budget in mind for the day? It helps me tailor things — but do skip if you'd rather.", type:"text", optional:true },
    { key:"extras", q:"Anything on your wishlist? Drinks reception, a band or DJ, styling and décor…", type:"text", optional:true }
  ],
  social: [
    { key:"date", q:"Lovely! What date are you thinking of?", type:"text" },
    { key:"pax", q:"Roughly how many guests will be joining you?", type:"number" },
    { key:"style", q:"What sort of thing are you imagining? A sit-down meal, a buffet, drinks and canapés…?", type:"text" },
    { key:"accommodation", q:"Will anyone need to stay overnight?", type:"choice", options:[["yes","Yes"],["no","No"],["maybe","Not sure"]] },
    { key:"budget", q:"Any budget in mind? Happy to skip this one.", type:"text", optional:true },
    { key:"extras", q:"Anything special you'd like — a DJ, décor, entertainment?", type:"text", optional:true }
  ]
};
const BOT_CONTACT = [
  { key:"name", q:"That's everything I need about the event — thank you! 😊 Could I take your name?", type:"text" },
  { key:"email", q:"Lovely to meet you, {name}! What's the best email to reach you on?", type:"text" },
  { key:"phone", q:"And a phone number, in case it's easier for me to call?", type:"text" },
  { key:"notes", q:"Anything else you'd like me to know before I pass this to the team?", type:"text", optional:true }
];
function botFlowFor(eventType){
  if(eventType==="meeting") return BOT_FLOWS.meeting;
  if(eventType==="wedding") return BOT_FLOWS.wedding;
  return BOT_FLOWS.social;
}
const BOT_SIGNOFF = "Perfect — I've got everything, {name}. I'm passing this straight to our events team and one of us will be in touch very soon with a tailored proposal. Thank you so much for thinking of Brandon Hall — we'd love to host you. 💙\n\n— Natalie";

/* ---- COMPETITOR BENCHMARKING (from Nicola's comp-set sheet) ----
   Brandon Hall's own rates shown alongside for comparison. */
const COMPETITORS = [
  { name:"Brandon Hall", us:true, ddr:"—", h24:"—", wedding:"£55pp (party)", xmas:"£24.95–£29.95", aftTea:"£22.50 / £30", babyShower:"£24.95–£29.95" },
  { name:"Coombe Abbey", ddr:"£45+VAT", h24:"£165+VAT", wedding:"£115–£150pp", xmas:"£74.95", aftTea:"£37", babyShower:"£38–£41" },
  { name:"Chesford Grange", ddr:"£30 inc", h24:"—", wedding:"£84–£99pp", xmas:"£27–£32", aftTea:"£30 / £35", babyShower:"£30–£42" },
  { name:"Nailcote Hall", ddr:"£30 inc", h24:"£160", wedding:"£40–£90pp + hire", xmas:"£59pp", aftTea:"£28–£34", babyShower:"£28–£34" },
  { name:"Windmill Village", ddr:"£48 inc", h24:"£170–£185", wedding:"from £6,495", xmas:"£70pp", aftTea:"£22.50 / £30", babyShower:"£43" },
  { name:"Village Coventry", ddr:"£35 inc", h24:"on request", wedding:"£3,000–£10,000", xmas:"TBC", aftTea:"£21.50–£30", babyShower:"£21.50–£30" }
];
const COMPSET_NOTE = "Nicola's view: priced right for now given our offering; room to push rates later, but not yet.";

/* ---- CHRISTMAS PACKAGES (amended Aug 2026) — dynamic per-head ---- */
const XMAS_PACKAGES = [
  { id:"joiner", name:"Joiner Party Night", pp:55, min:1, dates:"Fri 4th & 18th Dec",
    lines:[["Room hire",3],["Arrival drink",0],["Novelties & décor",2],["3-course menu",28],["DJ",5],["Oompah Band (min 100)",17]] },
  { id:"private", name:"Private Party Night", pp:45, min:30, dates:"Your date",
    lines:[["Room hire",4],["Arrival drink",8],["3-course menu",28],["DJ",5],["½ bottle wine pp",0]] },
  { id:"xmas-lunch", name:"Christmas Lunch (24 Dec)", pp:80, min:1, dates:"24 Dec",
    lines:[["Festive afternoon tea",30],["Dinner",40],["Table décor/linen/crackers",7],["Jazz band (min 70)",20]] },
  { id:"nye", name:"New Year's Eve Gala", pp:195, min:1, dates:"31 Dec",
    lines:[["Bed & breakfast",40],["Prosecco & canapés",13],["4-course gala dinner",65],["Décor/linen/chair covers",16],
      ["Novelties",5],["Staging",5],["Entertainment (DJ/Band)",35],["Midnight Prosecco",6],["Late licence",5],["NYD brunch",5]] }
];

/* ---- UPDATED DDR / ROOM-HIRE-ONLY (Rates sheet) ---- */
const DDR_RATES = { day:35, dayLight:29, h24:124 };
const ROOM_HIRE_ONLY = { // min–max £ per Rates sheet
  "wolston-1":[100,300], "wolston-2":[100,300], "wolston-3":[200,300],
  "beech":[200,400], "brandon-1":[350,1500], "brandon-2":[350,1500]
};

/* ---- EVENT PROFITABILITY MODEL (from their wedding costing tool) ----
   Revenue − food/bev cost of sales − payroll − controllable − commission = profit.
   Defaults mirror the spreadsheet; all editable in the tool. */
const PROFIT_DEFAULTS = {
  vat: 0.20,
  foodCoS: 0.35,        // food cost of sales
  bevCoS: 0.31,         // beverage cost of sales
  bevSpendPP: 10,       // estimated beverage on-spend per cover (inc VAT)
  // package element split (per cover, inc VAT) — editable
  elements: { food:50, alcohol:23, soft:0, roomHire:5, dj:0, linen:1.5, toastmaster:0, eveBuffet:25, bedroom:2, av:0 },
  // payroll roles: rate £/hr (inc NI & pension), default shifts & hours
  payroll: [
    { role:"Manager",    rate:21.8, staff:1, hours:8 },
    { role:"Supervisor", rate:15,   staff:1, hours:8 },
    { role:"Associate",  rate:13,   staff:2, hours:8 },
    { role:"Chef",       rate:22,   staff:2, hours:8 },
    { role:"Steward",    rate:13,   staff:1, hours:4 }
  ],
  controllable: { equipment:0, linen:120, security:0, other:0 },
  commissionRate: 0
};

/* ---- PROFIT TOOL: EVENT-TYPE TEMPLATES ----
   Load the right price + element split + payroll for each event type,
   so the tool doesn't default to wedding assumptions every time. */
const PROFIT_TEMPLATES = {
  "wedding": { label:"Wedding (Extra Special)", price:106.50, bevSpend:10,
    elements:{ food:50, alcohol:23, soft:0, roomHire:5, dj:0, linen:1.5, toastmaster:0, eveBuffet:25, bedroom:2, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:8},{role:"Supervisor",rate:15,staff:1,hours:8},
      {role:"Associate",rate:13,staff:2,hours:8},{role:"Chef",rate:22,staff:2,hours:8},{role:"Steward",rate:13,staff:1,hours:4}],
    controllable:{ equipment:0, linen:120, security:0, other:0 } },
  "meeting": { label:"Day Delegate Meeting", price:35, bevSpend:0,
    elements:{ food:18, alcohol:0, soft:0, roomHire:10, dj:0, linen:0, toastmaster:0, eveBuffet:0, bedroom:0, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:4},{role:"Associate",rate:13,staff:1,hours:8},
      {role:"Chef",rate:22,staff:1,hours:6},{role:"Steward",rate:13,staff:1,hours:2}],
    controllable:{ equipment:0, linen:0, security:0, other:0 } },
  "24hr": { label:"24hr Delegate", price:124, bevSpend:5,
    elements:{ food:34, alcohol:0, soft:0, roomHire:10, dj:0, linen:0, toastmaster:0, eveBuffet:0, bedroom:90, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:8},{role:"Associate",rate:13,staff:2,hours:8},
      {role:"Chef",rate:22,staff:2,hours:8},{role:"Steward",rate:13,staff:1,hours:4}],
    controllable:{ equipment:0, linen:0, security:0, other:0 } },
  "christmas": { label:"Christmas Party", price:55, bevSpend:8,
    elements:{ food:28, alcohol:0, soft:0, roomHire:4, dj:5, linen:1, toastmaster:0, eveBuffet:0, bedroom:0, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:6},{role:"Supervisor",rate:15,staff:1,hours:6},
      {role:"Associate",rate:13,staff:2,hours:6},{role:"Chef",rate:22,staff:2,hours:6},{role:"Steward",rate:13,staff:1,hours:4}],
    controllable:{ equipment:0, linen:0, security:0, other:0 } },
  "celebration": { label:"Celebration / Party", price:53, bevSpend:8,
    elements:{ food:35, alcohol:0, soft:0, roomHire:5, dj:0, linen:1, toastmaster:0, eveBuffet:0, bedroom:0, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:6},{role:"Associate",rate:13,staff:2,hours:6},
      {role:"Chef",rate:22,staff:1,hours:6},{role:"Steward",rate:13,staff:1,hours:4}],
    controllable:{ equipment:0, linen:0, security:0, other:0 } },
  "funeral": { label:"Wake / Celebration of Life", price:30, bevSpend:5,
    elements:{ food:20, alcohol:0, soft:0, roomHire:5, dj:0, linen:1, toastmaster:0, eveBuffet:0, bedroom:0, av:0 },
    payroll:[{role:"Manager",rate:21.8,staff:1,hours:4},{role:"Associate",rate:13,staff:1,hours:4},
      {role:"Chef",rate:22,staff:1,hours:4}],
    controllable:{ equipment:0, linen:0, security:0, other:0 } }
};
/* map enquiry event ids to a template */
function templateForEvent(evId){
  if(evId==="meeting") return "meeting";
  if(evId==="wedding") return "wedding";
  if(evId==="christmas") return "christmas";
  if(evId==="funeral") return "funeral";
  if(["birthday","baby-shower","celebration"].includes(evId)) return "celebration";
  return "wedding";
}

/* ============================================================
   M&E UPGRADE — equipment tracker per room
   Source: "M&E as of 20 Mar" sheet. Each item has qty, status
   (needed / ordered / delivered / installed) and optional size.
   ============================================================ */
const MNE_STATUSES = ["needed","ordered","delivered","installed"];
const MNE_CATEGORIES = ["Screen","Projector","Connectivity","Software","Furniture","Power","Stationery","Other"];

/* Standard inclusions every meeting room gets (DDR/24hr standard) */
const MNE_STANDARD = ["Screen","HDMI cable","Wi-Fi","Pads & pens","Flipchart pads & pens","Branded notepads"];

/* Per-room equipment lines from the audit. size only where relevant (TV "). */
const MNE_ROOMS = {
  "brandon-1": { readyToSell:true, currentAV:"Projector screen",
    comments:"Sell as part of Brandon 1 as breakout/refreshment area — no access except through Brandon 1. TV hidden as room doubles for social gatherings.",
    items:[
      { cat:"Screen", item:'4K Smart TV', size:'98"', qty:1, status:"needed" },
      { cat:"Furniture", item:"Swivel stand, height-adjustable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Software", item:"ClickShare", qty:1, status:"needed" }
    ]},
  "brandon-2": { readyToSell:true, currentAV:"No equipment",
    comments:"TV hidden as room doubles for social gatherings.",
    items:[
      { cat:"Screen", item:'4K Smart TV', size:'98"', qty:1, status:"needed" },
      { cat:"Furniture", item:"Swivel stand, height-adjustable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Software", item:"ClickShare", qty:1, status:"needed" }
    ]},
  "wolston-suite": { readyToSell:true, currentAV:"1 x projector screen, no projector",
    comments:"Long room — additional screen needed so guests see the presentation. Partition now removed (15/9).",
    items:[
      { cat:"Screen", item:'4K Smart TV', size:'75"', qty:1, status:"needed" },
      { cat:"Screen", item:"Additional screen on stand (long room)", qty:1, status:"needed" },
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Software", item:"ClickShare", qty:1, status:"needed" }
    ]},
  "beech": { readyToSell:false, currentAV:"None",
    comments:"NOT READY: door needs fixing (attempted break-in, bottom panel broken), ladybird influx to clear, AV & door lock to fix.",
    items:[
      { cat:"Screen", item:'4K Smart TV', size:'75"', qty:1, status:"needed" },
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Software", item:"ClickShare", qty:1, status:"needed" },
      { cat:"Other", item:"Door repair & lock", qty:1, status:"needed" },
      { cat:"Other", item:"Ladybird clearance", qty:1, status:"needed" }
    ]},
  "hunt": { readyToSell:false, currentAV:"TV on wall (HDMI compatibility unconfirmed)",
    comments:"NOT READY: damp ceiling; cannot access room currently. Images to follow.",
    items:[
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Stationery", item:"Flipchart, pads & pens, branded notepads", qty:1, status:"needed" },
      { cat:"Other", item:"Damp ceiling repair", qty:1, status:"needed" }
    ]},
  "warwick": { readyToSell:false, currentAV:"TV on wall (HDMI compatibility unconfirmed)",
    comments:"NOT READY: no corridor lighting; door key not working, cannot enter. Images to follow.",
    items:[
      { cat:"Connectivity", item:"HDMI cable", qty:1, status:"needed" },
      { cat:"Connectivity", item:"USB-C connectors", qty:1, status:"needed" },
      { cat:"Stationery", item:"Flipchart, pads & pens, branded notepads", qty:1, status:"needed" },
      { cat:"Power", item:"Corridor lighting", qty:1, status:"needed" },
      { cat:"Other", item:"Door key/lock repair", qty:1, status:"needed" }
    ]},
  "johnson": { readyToSell:null, currentAV:"To confirm", comments:"AV to be audited.", items:[] },
  "jones": { readyToSell:null, currentAV:"To confirm", comments:"AV to be audited.", items:[] },
  "parke": { readyToSell:null, currentAV:"To confirm", comments:"AV to be audited.", items:[] },
  "woodlands": { readyToSell:null, currentAV:"To confirm",
    comments:"28 theatre / up to 220 conference. AV to be audited.", items:[] }
};

/* ============================================================
   EVENT FUNCTIONS & TEMPLATES (Guestline-style)
   A quote line can be a "function" — a sub-part of the event
   (meeting, lunch, refreshment break, dinner, reception).
   Templates auto-populate a set of functions.
   ============================================================ */
const FUNCTION_TYPES = [
  { id:"meeting",    label:"Meeting / Session", icon:"📊" },
  { id:"refresh",    label:"Refreshment Break", icon:"☕" },
  { id:"lunch",      label:"Lunch",             icon:"🍽️" },
  { id:"dinner",     label:"Dinner",            icon:"🍷" },
  { id:"reception",  label:"Drinks Reception",  icon:"🥂" },
  { id:"ceremony",   label:"Ceremony",          icon:"💍" },
  { id:"breakfast",  label:"Breakfast",         icon:"🥐" },
  { id:"other",      label:"Other",             icon:"•" }
];

/* Event templates — auto-populate quote lines/functions.
   Each function: type, label, time, layout, hire, pkg, addons[] */
const EVENT_TEMPLATES = {
  "ddr-conference": { label:"Day Conference (DDR)", event:"meeting",
    functions:[
      { type:"meeting", label:"Main conference", time:"09:00", layout:"theatre", hire:"full", pkg:"ddr" },
      { type:"refresh", label:"Morning refreshments", time:"11:00", layout:"reception", hire:"none", pkg:"" },
      { type:"lunch", label:"Lunch", time:"13:00", layout:"cabaret", hire:"none", pkg:"" },
      { type:"refresh", label:"Afternoon refreshments", time:"15:00", layout:"reception", hire:"none", pkg:"" }
    ]},
  "conference-syndicate": { label:"Conference with Syndicate", event:"meeting",
    functions:[
      { type:"meeting", label:"Main plenary", time:"09:00", layout:"theatre", hire:"full", pkg:"ddr" },
      { type:"meeting", label:"Syndicate room 1", time:"10:30", layout:"boardroom", hire:"full", pkg:"" },
      { type:"meeting", label:"Syndicate room 2", time:"10:30", layout:"boardroom", hire:"full", pkg:"" },
      { type:"lunch", label:"Lunch", time:"13:00", layout:"cabaret", hire:"none", pkg:"" }
    ]},
  "wedding-full": { label:"Wedding — Full Day", event:"wedding",
    functions:[
      { type:"ceremony", label:"Ceremony", time:"13:00", layout:"theatre", hire:"half", pkg:"" },
      { type:"reception", label:"Drinks reception", time:"14:00", layout:"reception", hire:"none", pkg:"" },
      { type:"dinner", label:"Wedding breakfast", time:"15:30", layout:"cabaret", hire:"none", pkg:"wedding-classic" },
      { type:"reception", label:"Evening reception", time:"19:30", layout:"reception", hire:"none", pkg:"" }
    ]},
  "party-night": { label:"Private Party Night", event:"celebration",
    functions:[
      { type:"reception", label:"Arrival drinks", time:"19:00", layout:"reception", hire:"half", pkg:"" },
      { type:"dinner", label:"Dinner", time:"19:30", layout:"cabaret", hire:"none", pkg:"celebrate-classic" },
      { type:"reception", label:"Evening / DJ", time:"21:30", layout:"reception", hire:"none", pkg:"" }
    ]},
  "24hr": { label:"24hr Residential", event:"meeting",
    functions:[
      { type:"meeting", label:"Day 1 meeting", time:"09:00", layout:"boardroom", hire:"full", pkg:"24hr" },
      { type:"lunch", label:"Day 1 lunch", time:"13:00", layout:"cabaret", hire:"none", pkg:"" },
      { type:"dinner", label:"Dinner", time:"19:00", layout:"cabaret", hire:"none", pkg:"" },
      { type:"breakfast", label:"Breakfast", time:"08:00", layout:"cabaret", hire:"none", pkg:"" },
      { type:"meeting", label:"Day 2 meeting", time:"09:00", layout:"boardroom", hire:"full", pkg:"" }
    ]},
  "room-hire": { label:"Room Hire Only", event:"meeting",
    functions:[
      { type:"meeting", label:"Room hire", time:"09:00", layout:"boardroom", hire:"full", pkg:"" }
    ]},
  "interview": { label:"Interviews", event:"meeting",
    functions:[
      { type:"meeting", label:"Interview room", time:"09:00", layout:"boardroom", hire:"full", pkg:"" }
    ]}
};

/* ============================================================
   TRANSCRIPT-INSPIRED SALES ADDITIONS
   ============================================================ */

/* Lost reasons for cancelled/lost enquiries (Guestline conversion tracking) */
const LOST_REASONS = ["Price / budget","Date unavailable","Went to competitor","No response",
  "Capacity / space","Changed plans","Duplicate enquiry","Other"];

/* Detailed pipeline stage — Guestline-style working status that sits alongside
   the simple funnel (Enquiry / Provisional / Confirmed / Cancelled). This is the
   day-to-day status the sales team moves a deal through. id = stored value,
   label = short badge text, hint = tooltip explanation. */
const PIPE_STAGES = [
  { id:"prospect",   label:"Prospect",        hint:"New lead — not yet qualified or quoted" },
  { id:"te2",        label:"TE2",             hint:"Tentative enquiry — early interest, low certainty" },
  { id:"jfo",        label:"JFO",             hint:"Just for one / information only — no date held" },
  { id:"te1",        label:"TE1",             hint:"Tentative enquiry — strong interest, date in mind" },
  { id:"def",        label:"DEF",             hint:"Definite — client has committed, moving to contract" },
  { id:"opt2",       label:"2nd option",      hint:"Second option — behind another client for this date/space" },
  { id:"opt1",       label:"1st option",      hint:"First option — holding the space for this client" },
  { id:"holding",    label:"Holding (shared)",hint:"Holding alongside another client for the same date/space" },
  { id:"contract-sent",     label:"Contract sent",     hint:"Contract sent to client — waiting on return" },
  { id:"contract-returned", label:"Contract returned", hint:"Contract returned by client — ready to counter-sign / confirm" }
];
const PIPE_STAGE_LABEL = Object.fromEntries(PIPE_STAGES.map(s=>[s.id,s.label]));

/* Checklist / activity templates — auto-generate task reminders with offsets.
   fromBooking:true  → offset = days AFTER the enquiry came in (chasing stage)
   (no fromBooking)  → offset = days BEFORE the event date (delivery stage);
                       a NEGATIVE offset means that many days AFTER the event.
   STANDARD_ACTIVITIES is Nicola's standard set applied to every enquiry; event
   types below add a few extras on top. */
const STANDARD_ACTIVITIES = [
  { task:"Follow-up call",                         offset:1,  fromBooking:true },   // day after enquiry
  { task:"Questions on proposal",                  offset:3,  fromBooking:true },   // 3 days after enquiry
  { task:"1-week chase — ready for contract or release?", offset:7,  fromBooking:true },
  { task:"2-week chase — ready for contract or release?", offset:14, fromBooking:true },
  { task:"Final details meeting",                  offset:30 },                     // month before event
  { task:"Rooming list due",                       offset:14 },                     // min 2 weeks before
  { task:"Payment link reminder (per terms)",      offset:14 },                     // chase deposit/balance
  { task:"Pre-event meeting with operations",      offset:5 },                      // ~week before
  { task:"Post-event feedback call",               offset:-1 },                     // day after event
  { task:"Resolicitation call (rebook)",           offset:-335 }                    // ~1 month before anniversary
];
const CHECKLIST_TEMPLATES = {
  wedding:     [ { task:"Menu tasting", offset:90 }, { task:"Dietary requirements", offset:14 } ],
  meeting:     [ { task:"Confirm AV & layout", offset:14 }, { task:"Final delegate numbers", offset:5 } ],
  celebration: [ { task:"Dietary requirements", offset:10 } ],
  default:     []
};
function checklistFor(eventId){
  let extras = CHECKLIST_TEMPLATES.default;
  if(eventId==="wedding") extras = CHECKLIST_TEMPLATES.wedding;
  else if(eventId==="meeting") extras = CHECKLIST_TEMPLATES.meeting;
  else if(["celebration","birthday","baby-shower","christmas","funeral"].includes(eventId)) extras = CHECKLIST_TEMPLATES.celebration;
  // standard activities first, then any event-specific extras
  return STANDARD_ACTIVITIES.concat(extras);
}

/* Menu items selectable per function (for kitchen sheet) */
const MENU_ITEMS = {
  Starters: ["Soup of the day","Chicken liver parfait","Smoked salmon","Beetroot & goat's cheese salad",
    "Prawn cocktail","Melon & Parma ham","Wild mushroom bruschetta"],
  Mains: ["Roast beef & Yorkshire","Chicken supreme","Pan-fried salmon","Slow-braised lamb",
    "Butternut squash risotto (v)","Wild mushroom Wellington (v)","Sea bass fillet"],
  Desserts: ["Sticky toffee pudding","Lemon tart","Chocolate brownie","Cheesecake","Fruit crumble","Cheese board"],
  Buffet: ["Sandwich selection","Hot fork buffet","Cold fork buffet","BBQ selection","Finger buffet","Grazing table"],
  Canapes: ["Mini fish & chips","Smoked salmon blini","Bruschetta","Chicken skewers","Vegetable spring rolls"],
  Refreshments: ["Tea & coffee","Tea, coffee & biscuits","Tea, coffee & pastries","Bacon rolls","Fruit platter"]
};

/* ============================================================
   MARKETING CONTENT LIBRARY
   8 sections. Baked-in assets from OneDrive; uploads add to
   Firebase Storage (see firebase-store.js MktStore).
   ============================================================ */
const MKT_SECTIONS = [
  { id:"logos",       label:"Logos",            icon:"🎨", desc:"Brand marks in every format & colour" },
  { id:"guidelines",  label:"Brand Guidelines", icon:"📘", desc:"How to use the brand" },
  { id:"posters",     label:"Posters & Flyers", icon:"🖼️", desc:"Print & display artwork" },
  { id:"ratecards",   label:"Rate Cards",       icon:"💷", desc:"Agent & trade rate sheets" },
  { id:"photography", label:"Photography",      icon:"📷", desc:"Hotel & event photography" },
  { id:"videos",      label:"Videos",           icon:"🎬", desc:"Promo & venue films" },
  { id:"templates",   label:"Templates",        icon:"📄", desc:"Editable templates & docs" },
  { id:"social",      label:"Social",           icon:"📱", desc:"Social media assets & copy" }
];

/* Baked-in assets. type: image | pdf | svg | video | link.
   thumb optional (falls back to file for images). */
const MKT_ASSETS = {
  logos: [
    { name:"Primary Logo", type:"image", file:"assets/marketing/logos/logo-primary.png" },
    { name:"Blue Logo", type:"image", file:"assets/marketing/logos/logo-blue.png" },
    { name:"Blue — Transparent", type:"image", file:"assets/marketing/logos/logo-blue-transparent.png", dark:true },
    { name:"Gold — Transparent", type:"image", file:"assets/marketing/logos/logo-gold-transparent.png", dark:true },
    { name:"White — Transparent", type:"image", file:"assets/marketing/logos/logo-white-transparent.png", dark:true },
    { name:"Vector Logo (SVG)", type:"svg", file:"assets/marketing/logos/logo-vector.svg" },
    { name:"Vector Blue (SVG)", type:"svg", file:"assets/marketing/logos/logo-vector-blue.svg" },
    { name:"Vector White (SVG)", type:"svg", file:"assets/marketing/logos/logo-vector-white.svg", dark:true }
  ],
  guidelines: [
    { name:"Brand Guidelines", type:"pdf", file:"assets/marketing/guidelines/brand-guidelines.pdf",
      thumb:"assets/marketing/thumbs/brand-guidelines.png" }
  ],
  posters: [
    { name:"Spa Poster — Drinks", type:"image", file:"assets/marketing/posters/spa-poster-drinks.png" },
    { name:"Match Day Accommodation", type:"pdf", file:"assets/marketing/posters/match-day-accommodation.pdf",
      thumb:"assets/marketing/thumbs/match-day-accommodation.png" },
    { name:"TripAdvisor Poster", type:"pdf", file:"assets/marketing/posters/tripadvisor-poster.pdf",
      thumb:"assets/marketing/thumbs/tripadvisor-poster.png" },
    { name:"Business Cards", type:"pdf", file:"assets/marketing/posters/business-cards.pdf",
      thumb:"assets/marketing/thumbs/business-cards.png" }
  ],
  ratecards: [
    { name:"50% Agent/Booker Rates", type:"pdf", file:"assets/marketing/ratecards/agent-rates-50.pdf",
      thumb:"assets/marketing/thumbs/agent-rates-50.png" }
  ],
  photography: [
    { name:"Hotel — Exterior at Dusk", type:"image", file:"assets/hotel/exterior-dusk.png" },
    { name:"Hotel — Front & Lawn", type:"image", file:"assets/hotel/exterior-lawn.png" },
    { name:"Hotel — Entrance", type:"image", file:"assets/hotel/exterior-front.png" },
    { name:"Bedroom — Feature Wall", type:"image", file:"assets/hotel/bedroom-teal.png" },
    { name:"Bedroom — Classic", type:"image", file:"assets/hotel/bedroom-yellow.png" },
    { name:"Suite — Bay Window", type:"image", file:"assets/hotel/suite-bay.png" },
    { name:"Leisure — Swimming Pool", type:"image", file:"assets/hotel/pool.png" },
    { name:"Bar & Lounge", type:"image", file:"assets/hotel/bar-lounge.png" },
    { name:"Restaurant", type:"image", file:"assets/hotel/restaurant.png" },
    { name:"Garden Terrace", type:"image", file:"assets/hotel/terrace.png" },
    { name:"Reception", type:"image", file:"assets/hotel/reception.png" },
    { name:"Wedding — Ceremony", type:"image", file:"assets/weddings/wedding-06.jpg" },
    { name:"Wedding — Styling", type:"image", file:"assets/weddings/wedding-08.jpg" },
    { name:"Wedding — Woodlands Suite", type:"image", file:"assets/weddings/wedding-21.jpg" },
    { name:"Wedding — Gardens", type:"image", file:"assets/weddings/wedding-14.jpg" },
    { name:"Wedding — Table Settings", type:"image", file:"assets/weddings/wedding-07.jpg" },
    { name:"Wedding — Bar & Lounge", type:"image", file:"assets/weddings/wedding-22.jpg" }
  ],
  videos: [],
  templates: [
    { name:"Wedding Presentation (glossy slideshow)", type:"link", file:"assets/marketing/wedding-presentation.html",
      thumb:"assets/marketing/thumbs/wedding-presentation.jpg" }
  ],
  social: []
};

/* ============================================================
   DINING & BARS — restaurant/bar areas with seating plans
   Restaurant plan from Brandon Hall Restaurant Floorplan PDF.
   Tables: n=number, seats, shape (square/long/round), x/y grid pos.
   ============================================================ */
const DINING_AREAS = [
  {
    id:"restaurant", name:"The Restaurant", covers:94,
    desc:"Main hotel restaurant serving breakfast, lunch and dinner. 23 tables seating 94 covers, with buffet stations and a service counter.",
    features:["Breakfast buffet","À la carte dinner","Private dining options","Garden views"],
    key:[["square","Square · 4 seats"],["long","Long · 6 seats (3 per side)"],["round","Round · 4 seats"]],
    // grid layout approximating the PDF (col,row on a 6-wide grid)
    tables:[
      {n:"201",seats:4,shape:"square",c:0,r:0},{n:"202",seats:4,shape:"square",c:1,r:0},
      {n:"203",seats:4,shape:"square",c:2,r:0},{n:"204",seats:4,shape:"square",c:0,r:1,buffet:true},
      {n:"205",seats:4,shape:"square",c:1,r:1,buffet:true},{n:"206",seats:4,shape:"square",c:2,r:1},
      {n:"207",seats:4,shape:"square",c:0,r:2},{n:"208",seats:4,shape:"square",c:1,r:2},
      {n:"209",seats:4,shape:"square",c:2,r:2},{n:"210",seats:4,shape:"square",c:0,r:3},
      {n:"211",seats:6,shape:"long",c:1,r:3},{n:"212",seats:4,shape:"square",c:3,r:0},
      {n:"213",seats:6,shape:"long",c:4,r:0},{n:"214",seats:4,shape:"square",c:5,r:0},
      {n:"215",seats:4,shape:"square",c:3,r:1},{n:"216",seats:4,shape:"square",c:4,r:1},
      {n:"217",seats:6,shape:"long",c:5,r:1},{n:"218",seats:4,shape:"square",c:3,r:2},
      {n:"219",seats:4,shape:"square",c:4,r:2},{n:"220",seats:4,shape:"square",c:5,r:2},
      {n:"221",seats:4,shape:"square",c:3,r:3},{n:"222",seats:4,shape:"square",c:4,r:3},
      {n:"223",seats:4,shape:"square",c:5,r:3}
    ]
  },
  {
    id:"bar", name:"The Bar & Lounge", covers:60,
    desc:"Relaxed bar and lounge for drinks, light bites and pre-dinner receptions. Flexible lounge seating.",
    features:["Full bar service","Cocktails","Lounge seating","Pre-dinner receptions"],
    key:[], tables:[]
  },
  {
    id:"terrace", name:"Garden Terrace", covers:40,
    desc:"Outdoor terrace overlooking the landscaped gardens — ideal for summer drinks receptions and al fresco dining.",
    features:["Al fresco dining","Drinks receptions","Garden views","Seasonal"],
    key:[], tables:[]
  }
];

/* ---- WEDDING PROPOSAL CONTENT (from Natalie's real responses) ---- */
const WEDDING_CONTENT = {
  intro:"Congratulations on your engagement! What an exciting time it is to plan your wedding celebration. We would love to help you plan and host your special day here at Brandon Hall Hotel & Spa.",
  suite:"Our beautiful Brandon Suite caters for up to 50 guests in the day and a further 75 in the evening. Conveniently located in the main hotel with stunning views over the landscaped gardens — perfect for such a special occasion.",
  reasons:[
    { t:"Exclusive feel, without the exclusive price tag", d:"A stunning country-house setting that feels exclusively yours, at a price that works for you." },
    { t:"Everyone under one roof", d:"Beautiful accommodation means friends and family can stay together — making the celebrations last well into the early hours. And the happy couple can relax in one of our bedroom suites." },
    { t:"Bespoke packages", d:"Be as selective or as extravagant as you like — every wedding is tailored to you." },
    { t:"Ceremony, day & evening", d:"Host your ceremony, wedding breakfast and evening party all in one place." }
  ],
  closing:"We'd love to welcome you to one of our Wedding Showcase open days. Shall I put your date on hold while you decide?",
  contact:"Natalie Freeman · Event Executive · 024 7710 2555 ext 2003 · natalie.freeman@brandonhallhotelandspa.com"
};

/* ============================================================
   CORPORATE RATE PLANNER
   Patrik pastes the weekly Guestline arrival list; we parse it,
   aggregate by company, and flag corporate-rate candidates.
   Goal (Nicola): shift OTA bookings → direct corporate rates.
   ============================================================ */
const CORP_THRESHOLD = 150; // room-nights p.a. to warrant a corporate rate

/* OTA / commissionable rate-code fragments (customise as needed) */
const OTA_MARKERS = ["BOOKING","BCOM","EXPEDIA","EXP","OTA","HOTELS.COM","HCOM","AGODA","LASTMIN","LMIN","THIRD","WHOLESALE","WHL"];
function isOTARate(rateCode){
  const c=(rateCode||"").toUpperCase();
  return OTA_MARKERS.some(m=>c.includes(m));
}

/* ============================================================
   BROCHURE BUILDER — flexible rate-sheet brochures
   Starter templates from real Brandon Hall rates.
   ============================================================ */
const BROCHURE_IMAGES = [
  { id:"exterior-dusk", label:"Exterior at dusk", file:"assets/hotel/exterior-dusk.png" },
  { id:"exterior-lawn", label:"Front & lawn",     file:"assets/hotel/exterior-lawn.png" },
  { id:"exterior",      label:"Entrance",         file:"assets/hotel/exterior-front.png" },
  { id:"pool",          label:"Swimming pool",    file:"assets/hotel/pool.png" },
  { id:"bar",           label:"Bar & lounge",     file:"assets/hotel/bar-lounge.png" },
  { id:"restaurant",    label:"Restaurant",       file:"assets/hotel/restaurant.png" },
  { id:"terrace",       label:"Garden terrace",   file:"assets/hotel/terrace.png" },
  { id:"bedroom",       label:"Bedroom",          file:"assets/hotel/bedroom-teal.png" },
  { id:"suite",         label:"Suite",            file:"assets/hotel/suite-bay.png" },
  { id:"reception",     label:"Reception",        file:"assets/hotel/reception.png" },
  { id:"gardens",       label:"Gardens",          file:"assets/weddings/wedding-14.jpg" },
  { id:"wedding-suite", label:"Woodlands (dressed)", file:"assets/weddings/wedding-21.jpg" },
  { id:"ceremony",      label:"Ceremony",         file:"assets/weddings/wedding-06.jpg" },
  { id:"dining",        label:"Table settings",   file:"assets/weddings/wedding-07.jpg" }
];

const BROCHURE_TEMPLATES = {
  meetings: {
    title:"Meetings & Events", subtitle:"Where history feels like home",
    intro:"Brandon Hall Hotel & Spa offers the perfect balance of professionalism, comfort and memorable surroundings — making it an exceptional choice for meetings and events of all kinds. Set within beautiful landscaped grounds, the venue provides a calm and inspiring environment that encourages productivity, creativity and connection.\n\nWith a range of flexible event spaces, Brandon Hall can accommodate everything from small boardroom meetings to large conferences, celebrations and corporate gatherings. Guests benefit from on-site accommodation, allowing multi-day events to flow seamlessly, while the spa and leisure facilities enhance any event.",
    heroImg:"exterior", images:["meeting-1","meeting-2","gardens"],
    rates:[
      { name:"Midweek Day Delegate", price:"From £35.00", inc:"Meeting room hire, unlimited tea, coffee & water, 2 servings of sweet & savoury items (mid-morning & mid-afternoon), hot & cold lunch options, plasma screen, HDMI cable, flipchart with pads & pens, complimentary WiFi, complimentary car parking" },
      { name:"Weekend Day Delegate", price:"From £30.00", inc:"As Midweek Day Delegate — meeting room hire, unlimited tea, coffee & water, 2 servings mid-morning & mid-afternoon, hot & cold lunch, plasma screen, HDMI cable, flipchart, WiFi, car parking" },
      { name:"24-Hour Delegate", price:"From £155.00", inc:"Everything in the Day Delegate package, plus dinner, 1 night's accommodation and breakfast" }
    ],
    cta:"To arrange a viewing or discuss your event, contact our events team.",
    ratesNote:"All rates include VAT. Rates are 'from' and subject to availability and final numbers."
  },
  weddings: {
    title:"Weddings & Celebrations", subtitle:"Celebrate in countryside style",
    intro:"Congratulations on your engagement! Set in 17 acres of Warwickshire grounds and gardens, Brandon Hall Hotel & Spa is the perfect setting to say \"I do.\" Elegant spaces, warm and welcoming service, and beautiful surroundings — every celebration personal, cared for, and truly yours.\n\nOur beautiful Brandon Suite caters for up to 50 guests in the day and a further 75 in the evening, while the Woodlands Suite hosts up to 280. An exclusive feel, without the exclusive price tag — with everyone under one roof.",
    heroImg:"ceremony", images:["wedding-suite","dining","gardens"],
    rates:[
      { name:"The Essentials", price:"On request", inc:"Dedicated wedding planner, ceremony & reception rooms, wedding breakfast, room hire & setup" },
      { name:"All-Inclusive", price:"On request", inc:"A complete package — drinks reception, three-course dinner, evening reception" },
      { name:"Tailored", price:"On request", inc:"Designed entirely around you — flexible spaces & menus, add the details you choose" }
    ],
    cta:"We'd love to welcome you to a Wedding Showcase open day. Shall we put your date on hold?",
    ratesNote:"Every wedding is unique — speak to our team to shape a package that's right for you."
  },
  christmas: {
    title:"Christmas & New Year", subtitle:"Celebrate the season with us",
    intro:"Make this Christmas one to remember at Brandon Hall Hotel & Spa. From shared party nights to private celebrations and our New Year's Eve gala, we have something for every festive occasion — all in a beautiful country-house setting.",
    heroImg:"gardens", images:["wedding-suite","dining","bar"],
    rates:[
      { name:"Joiner Party Night", price:"From £55.00pp", inc:"Room hire, arrival drink, novelties & décor, 3-course menu, DJ (Oompah band on selected dates)" },
      { name:"Private Party Night", price:"From £45.00pp", inc:"Room hire, arrival drink, 3-course menu, DJ, ½ bottle of wine per person" },
      { name:"New Year's Eve Gala", price:"From £195.00pp", inc:"Bed & breakfast, prosecco & canapés, 4-course gala dinner, entertainment, midnight prosecco, NYD brunch" }
    ],
    cta:"Book early — festive dates fill quickly. Contact our events team to reserve.",
    ratesNote:"All rates include VAT. Minimum numbers apply to private events."
  },
  corporate: {
    title:"Corporate Rates", subtitle:"Direct rates for business guests",
    intro:"Brandon Hall Hotel & Spa offers preferential corporate rates for regular business guests. Enjoy comfortable en-suite accommodation, on-site dining, complimentary parking and WiFi, and easy access to Coventry and the motorway network — all with the convenience of booking direct.",
    heroImg:"exterior", images:["bar","spa","gardens"],
    rates:[
      { name:"Corporate Bed & Breakfast", price:"On request", inc:"En-suite room, full breakfast, complimentary WiFi & parking, preferential direct rate" },
      { name:"Corporate Dinner, Bed & Breakfast", price:"On request", inc:"En-suite room, dinner, full breakfast, WiFi & parking" },
      { name:"Long-Stay / Volume", price:"On request", inc:"Negotiated rate for 150+ room nights per year — contact us to set up an account" }
    ],
    cta:"Set up a corporate account — contact our sales team to discuss your requirements.",
    ratesNote:"Corporate rates are agreed on application and subject to a minimum annual room-night commitment."
  }
};

/* ============================================================
   HOSPRO — modules (sidebar + welcome cards) + role access
   ============================================================ */
const // Module groups for collapsible sidebar
MODULE_GROUPS = [
  { id:'fix',     label:'Maintenance',          icon:'🔧', colour:'#965638', modules:['hosfix'] },
  { id:'com',     label:'Compliance',           icon:'🛡', colour:'#4B5288', modules:['hoscom'] },
  { id:'sales',   label:'Sales & Events',       icon:'💼', colour:'#6E4E7A', modules:['hossales'] },
  /* HosVENUE retired (11 Dec 2026) — its tools moved into HosSALES. */
  { id:'studio',  label:'Marketing', icon:'📣', colour:'#9C4F63', modules:['hosstudio'] },
  { id:'brand',   label:'Brand & Downloads',    icon:'📁', colour:'#7A6538', modules:['hosbrand'] },
  { id:'people',  label:'People & Shifts',      icon:'👥', colour:'#2B726A', modules:['hospeople'] },
  { id:'hub',     label:'Document Hub',         icon:'📂', colour:'#55744F', modules:['hoshub'] },
  { id:'rev',     label:'Revenue',              icon:'💹', colour:'#1F7A8C', modules:['hosrev'] },
  { id:'house',   label:'Housekeeping',         icon:'🧹', colour:'#2E6B5E', modules:['hoshouse'] },
  { id:'fire',    label:'Fire Safety',          icon:'🔥', colour:'#B3261E', modules:['hosfire'] },
  { id:'spa',     label:'Spa & Health Club',    icon:'💆', colour:'#0F5B53', modules:['hosspa'] },
];

/* colour = deep module shade (sub-nav bar, white text) · tint = pastel (home card, active tab) */
FLOW_MODULES = [
  { id:"hosfix",    name:"HosFIX", caption:"Maintenance. Jobs. Assets. Stock.", icon:"🔧", colour:"#965638", tint:"#F5E8E0",
    tabs:["fixDash","fixAllJobs","fixProjects","fixInventory","fixTeam","mne","suppliers"] },
  { id:"hoscom",    name:"HosCOM", caption:"Compliance. Checks. Safety. Tasks.",  icon:"🛡", colour:"#4B5288", tint:"#E8EAF4",
    tabs:["compDash","compTasks","compActions","compReport","tasks"] },
  { id:"hossales",  name:"HosSALES",   caption:"Sales. Events. Corporate. Venue.",      icon:"💼", colour:"#6E4E7A", tint:"#EFE7F2",
    /* HosVENUE tools moved in (11 Dec 2026): groupconfig, packages, rooms, showround, corpdb, corprates.
       dining/beverage/fbTracker/chat/quotes stay here so they keep working, but are hidden from the menu (not in MODULE_SUBCARDS below). */
    tabs:["pipeline","venueDiary","eventPack","quotes","profit","contracts","payments","dining","beverage","fbTracker","localEvents","demandCal","chat","groupconfig","packages","rooms","showround","corpdb","corprates"] },
  /* HosVENUE retired from the main menu (11 Dec 2026). Its tools moved into HosSALES above.
     precheckin and feedback are left in RENDER_MAP so they still work by direct link, but are off the menu. */
  { id:"hosstudio", name:"HosMARKETING", caption:"Guests. Newsletters. Campaigns. Creative.", icon:"📣", colour:"#9C4F63", tint:"#F6E6EA",
    tabs:["wifiDb","guestMap","newsletters","socialReq","marketing","social","brochure","menu"] },
  { id:"hosbrand",  name:"HosBRAND",   caption:"Brand. Collateral. Downloads.",        icon:"📁", colour:"#7A6538", tint:"#F4EEDF",
    tabs:["brandLogos","brandCollateral","brandPhotography","brandDocs"] },
  { id:"hospeople", name:"HosPEOPLE",  caption:"People. Shifts. HR. Leave.",           icon:"👥", colour:"#2B726A", tint:"#E2F1EE",
    tabs:["rotaDash","rotaWeek","rotaPayroll","rotaTime","rotaAttend","rotaForecast","rotaMonthly","rotaSettings","staffDash","staffProfiles","staffLeave","staffLeaveAdmin","staffDocs"] },
  { id:"hoshub",    name:"HosHUB",     caption:"Documents. Contracts. Finance. HR.",   icon:"📂", colour:"#55744F", tint:"#E8F0E5",
    tabs:["hubDocs","hubContracts","hubSuppliers","hubFinance","hubHR"] },
  { id:"hosrev",    name:"HosREV",     caption:"Revenue. Rates. Competitors. Margin.", icon:"💹", colour:"#1F7A8C", tint:"#E2F0F3",
    tabs:["revDash","revCalendar","revCompset","revTrend","revEvents","revForecast","revImport","revSettings"] },
  { id:"hoshouse",  name:"HosHOUSE",   caption:"Housekeeping. Rooms. Allocation. Progress.", icon:"🧹", colour:"#2E6B5E", tint:"#E3F0EC",
    tabs:["hhHub"] },
  { id:"hosfire",   name:"HosFIRE",    caption:"Fire safety. Checks. Actions. Records.", icon:"🔥", colour:"#B3261E", tint:"#FBE7E4",
    tabs:["fireHub"] },
  { id:"hosspa",    name:"HosSPA",     caption:"Spa. Memberships. Classes. Treatments.", icon:"💆", colour:"#0F5B53", tint:"#E2F0ED",
    tabs:["spaHub"] },
];

/* Tab metadata (label + icon) for sidebar links and cards */
const TAB_META = {
  home:{label:"Home",icon:"🏠"},
  rooms:{label:"Meeting Rooms",icon:"🚪"}, dining:{label:"Dining & Bars",icon:"🍽️"}, beverage:{label:"Beverage Management",icon:"🍷"},
  pipeline:{label:"Sales Pipeline",icon:"📊"},
  packages:{label:"Packages",icon:"📦"}, suppliers:{label:"Suppliers",icon:"🤝"},
  quote:{label:"Create Quote",icon:"🧾"}, profit:{label:"Profit Tool",icon:"💰"},
  chat:{label:"Events Chat",icon:"💬"}, mne:{label:"M&E Upgrade",icon:"🖥️"},
  marketing:{label:"Marketing Library",icon:"🖼️"}, menu:{label:"Menu Builder",icon:"📝"},
  brochure:{label:"Brochure Builder",icon:"📕"}, social:{label:"Social Studio",icon:"📱"},
  socialReq:{label:"Social Requests",icon:"📨"}, wifiDb:{label:"Guest Database",icon:"👥"}, guestMap:{label:"Guest Map",icon:"🗺️"}, newsletters:{label:"Newsletter Templates",icon:"✉️"},
  tasks:{label:"Tasks",icon:"✅"}, insight:{label:"Insights",icon:"📈"},
  precheckin:{label:"Pre Check-in Setup",icon:"📋"}, corpdb:{label:"Corporate Database",icon:"🏢"},
  corprates:{label:"Corporate Rates",icon:"💷"},
  feedback:{label:"Guest Feedback & QR",icon:"⭐"},
  showround:{label:"Show Round Ready",icon:"✨"},
  groupconfig:{label:"Room Configurator",icon:"🔧"},
  contracts:{label:"Agreements",icon:"📝"}, payments:{label:"Payments",icon:"💳"},
  quotes:{label:"Quotes List",icon:"📋"},
  admin:{label:"Admin",icon:"⚙️"},
  compDash:{label:"Compliance Dashboard",icon:"🛡️"}, compTasks:{label:"Scheduled Tasks",icon:"📋"},
  compActions:{label:"Actions",icon:"⚡"}, compReport:{label:"Print Report",icon:"📊"},
  fixDash:{label:"Maintenance Dashboard",icon:"🔧"}, fixAllJobs:{label:"All Jobs",icon:"🔨"},
  fixProjects:{label:"Projects",icon:"📋"}, fixInventory:{label:"Stock & Inventory",icon:"📦"},
  fixTeam:{label:"Team & Profiles",icon:"👷"},
  rotaDash:{label:"Shift Dashboard",icon:"📊"},
  rotaWeek:{label:"Weekly Rota",icon:"📋"}, rotaAttend:{label:"Attendance",icon:"🕒"},
  rotaPayroll:{label:"Payroll & Clock-in",icon:"💷"},
  localEvents:{label:"Local Events",icon:"🎟"},
  demandCal:{label:"2027 Demand Calendar",icon:"🗓"},
  fbTracker:{label:"F&B Sales & Costs",icon:"📈"},
  rotaForecast:{label:"Occupancy Forecast",icon:"📈"},
  rotaMonthly:{label:"Monthly Plan",icon:"📅"},
  rotaSettings:{label:"Shift Settings",icon:"⚙️"},
  staffDash:{label:"Staff Overview",icon:"👥"},
  brandLogos:{label:"Logos & Brand Assets",icon:"🎨"},
  hubDocs:{label:"All Documents",icon:"📂"},
  hubContracts:{label:"Contracts & Agreements",icon:"📝"},
  hubSuppliers:{label:"Supplier Agreements",icon:"🏭"},
  hubFinance:{label:"Finance Documents",icon:"💰"},
  hubHR:{label:"HR Documents",icon:"👤"},
  brandCollateral:{label:"Collateral & Brochures",icon:"📄"},
  brandPhotography:{label:"Photography",icon:"📷"},
  brandDocs:{label:"All Downloads",icon:"📁"},
  staffProfiles:{label:"Staff Profiles",icon:"👤"},
  staffLeave:{label:"Leave Requests",icon:"🌴"},
  staffLeaveAdmin:{label:"Approve Leave",icon:"✅"},
  staffDocs:{label:"Documents",icon:"📁"},
  revDash:{label:"HosREV Dashboard",icon:"💹"}, revCalendar:{label:"Rate Calendar",icon:"📅"},
  revCompset:{label:"Competitors",icon:"🏨"}, revTrend:{label:"Rate Trend",icon:"📉"}, revEvents:{label:"Events & Demand",icon:"🎟"},
  revForecast:{label:"Forecast & Margin",icon:"📈"}, revImport:{label:"Guestline Import",icon:"🔄"},
  revSettings:{label:"HosREV Settings",icon:"⚙️"},
  hhHub:{label:"Housekeeping",icon:"🧹"},
  fireHub:{label:"Fire Safety (HosFIRE)",icon:"🔥"},
  spaHub:{label:"Spa & Health Club (HosSPA)",icon:"💆"},
  help:{label:"Help & Guides",icon:"❔"}
};

/* Which module a tab belongs to (for sidebar grouping / highlighting) */
function moduleForTab(tab){ return FLOW_MODULES.find(m=>m.tabs.includes(tab)); }

/* ============================================================
   ACCESS CONTROL — security groups + users (managed in Admin)
   Permissions are per "permission id": every module tab, plus a
   few extras (financial, admin). A group grants a set of these.
   Director = everything. Stored live in Firebase (meta/access_config);
   this is the built-in default / fallback.
   ============================================================ */
/* Extra permissions that aren't module tabs */
const PERM_EXTRA = [
  { id:"financial", label:"Financial Overview (P&L)" },
  { id:"admin",     label:"Admin & User Setup" }
];
/* Legacy — kept so old references don't break */
const ROLE_ACCESS = { "ajay.kawa":"all","raj.kumar":"all","alia.taub":"all" };

function _tabsOf(modIds){ const out=[]; (FLOW_MODULES||[]).forEach(m=>{ if(modIds.indexOf(m.id)>=0) (m.tabs||[]).forEach(t=>out.push(t)); }); return out; }

const DEFAULT_ACCESS = {
  maintenance: false,
  groups: {
    director:     { name:"Director",       allow:"all" },
    sales:        { name:"Sales & Events", tabs: _tabsOf(["hossales","hosvenue","hosstudio","hosbrand"]).concat(["hubDocs","hubContracts","hubSuppliers"]) },
    finance:      { name:"Finance",        tabs: ["payments","hubFinance","hubHR","rotaPayroll","staffDash","staffProfiles","staffLeave","staffLeaveAdmin","staffDocs","financial"] },
    operations:   { name:"Operations",     tabs: _tabsOf(["hosrev","hosfix","hoscom"]).concat(["rooms","groupconfig","packages","hhHub","fireHub","spaHub","rotaDash","rotaWeek","rotaForecast","rotaMonthly","rotaSettings"]) },
    housekeeping: { name:"Housekeeping",   tabs: ["hhHub"] }
  },
  users: {
    "ajay.kawa":        { name:"Ajay Kawa",        position:"Chief Commercial Officer", email:"", phone:"", group:"director" },
    "raj.kumar":        { name:"Raj Kumar",        position:"Global COO",               email:"", phone:"", group:"director" },
    "alia.taub":        { name:"Alia Taub",        position:"Director",                 email:"", phone:"", group:"director" },
    "nicola.cartwright":{ name:"Nicola Cartwright", position:"Sales & Events",          email:"", phone:"", group:"sales" },
    "natalie.freeman":  { name:"Natalie Freeman",  position:"Event Executive",          email:"", phone:"", group:"sales" },
    "lauren.damms-ingla":{ name:"Lauren Damms-Ingla", position:"Event Executive",       email:"", phone:"", group:"sales" },
    "patrik.vlach":     { name:"Patrik Vlach",     position:"Front Office Manager",     email:"", phone:"", group:"operations" },
    "veronica.webb":    { name:"Veronica Webb",    position:"Finance",                  email:"", phone:"", group:"finance" },
    "laith.hardy":      { name:"Laith Hardy",      position:"Head of Housekeeping",      email:"", phone:"", group:"housekeeping" },
    "ruth.addison":     { name:"Ruth Addison",     position:"Head Housekeeper",          email:"", phone:"", group:"housekeeping" }
  }
};

/* Live config — replaced by the loader in app.js once Firebase/localStorage loads */
let ACCESS_CONFIG = JSON.parse(JSON.stringify(DEFAULT_ACCESS));
try{ window.ACCESS_CONFIG = ACCESS_CONFIG; }catch(e){}

function hpCurrentUserKey(userKey){ return userKey || (typeof SESSION!=="undefined" && SESSION && SESSION._key) || ""; }
/* A user can belong to MORE THAN ONE security group — they see the combined
   set of everything those groups allow. Supports both the new `groups` array
   and the old single `group` string, so older saved configs keep working. */
function hpGroupsOf(userKey){
  const k=hpCurrentUserKey(userKey);
  const u=ACCESS_CONFIG.users&&ACCESS_CONFIG.users[k];
  if(u){
    if(Array.isArray(u.groups) && u.groups.length) return u.groups.slice();
    if(u.group) return [u.group];
  }
  // fallback for unmapped keys: original admins are directors
  if(ROLE_ACCESS[k]==="all") return ["director"];
  return [];
}
/* Legacy single-group helper — returns the first group (kept for any old callers) */
function hpGroupOf(userKey){ const gs=hpGroupsOf(userKey); return gs.length?gs[0]:""; }
function hpGroupAllows(groupId, perm){
  const g=ACCESS_CONFIG.groups&&ACCESS_CONFIG.groups[groupId];
  if(!g) return false;
  if(g.allow==="all") return true;
  return Array.isArray(g.tabs) && g.tabs.indexOf(perm)>=0;
}
/* Does ANY of the user's groups grant this permission? */
function hpUserAllows(perm, userKey){
  return hpGroupsOf(userKey).some(g=>hpGroupAllows(g, perm));
}
/* Builder / sub-pages reached from inside the app (not the menu). They inherit
   the access of the page they're launched from, so they need no permission box.
   e.g. the quote builder opens from the Sales Pipeline, so pipeline access = quote access. */
const TAB_PARENT = { quote:"pipeline", venueDiary:"pipeline" };
/* Pages open to every signed-in staff member, whatever their group. */
const TAB_OPEN = { home:1, help:1, eventPack:1 };
/* Can the current user open this tab/permission? */
function hpCanTab(tab, userKey){
  if(TAB_OPEN[tab]) return true;
  if(TAB_PARENT[tab]) return hpUserAllows(TAB_PARENT[tab], userKey);
  return hpUserAllows(tab, userKey);
}
/* Can the current user open this module (any tab in it allowed, across all their groups)? */
function hpCanAccess(modId, userKey){
  const gs=hpGroupsOf(userKey);
  if(!gs.length) return false;
  // any "all" group sees everything
  if(gs.some(g=>{ const grp=ACCESS_CONFIG.groups[g]; return grp && grp.allow==="all"; })) return true;
  const m=(FLOW_MODULES||[]).find(x=>x.id===modId);
  if(!m) return hpUserAllows(modId, userKey);
  return (m.tabs||[]).some(t=>hpCanTab(t, userKey));
}
function hpCanFinancial(userKey){ return hpUserAllows("financial", userKey); }
function hpIsAdmin(userKey){ return hpUserAllows("admin", userKey); }
function userModules(userKey){
  return (FLOW_MODULES||[]).filter(m=>hpCanAccess(m.id,userKey));
}

/* ============================================================
   STAYCORP — pre-check-in form + corporate guest database
   ============================================================ */
const PRECHECKIN_FIELDS = [
  { key:"name",      label:"Full name",            type:"text",  req:true },
  { key:"company",   label:"Company",              type:"text",  req:false },
  { key:"email",     label:"Email",                type:"email", req:true },
  { key:"phone",     label:"Phone",                type:"tel",   req:false },
  { key:"checkin",   label:"Check-in date",        type:"date",  req:true },
  { key:"checkout",  label:"Check-out date",       type:"date",  req:false },
  { key:"arrival",   label:"Estimated arrival time", type:"time", req:false },
  { key:"carReg",    label:"Car registration",     type:"text",  req:false },
  { key:"roomReq",   label:"Room requests / preferences", type:"textarea", req:false, ph:"e.g. quiet room, high floor, twin beds, accessible" },
  { key:"dinner",    label:"Dinner reservation?",  type:"select", opts:["No","Yes"], req:false },
  { key:"dinnerTime",label:"Dinner time",          type:"time",  req:false, showIf:"dinner=Yes" },
  { key:"dinnerCovers",label:"Number of covers",   type:"number",req:false, showIf:"dinner=Yes" },
  { key:"dietary",   label:"Dietary requirements / allergies", type:"text", req:false, ph:"e.g. vegetarian, nut allergy" },
  { key:"occasion",  label:"Special occasion?",    type:"text",  req:false, ph:"e.g. birthday, anniversary" },
  { key:"newsletter",label:"Keep me updated with offers", type:"select", opts:["No","Yes"], req:false }
];

const MODULE_SUBCARDS = {
  "hosfix": [
    {tab:"fixDash",      label:"Maintenance Dashboard", short:"Dashboard", icon:"🔧", desc:"Live jobs overview & stats"},
    {tab:"fixAllJobs",   label:"All Jobs",               short:"All Jobs",  icon:"📋", desc:"Full maintenance jobs list"},
    {tab:"fixProjects",  label:"Projects",               short:"Projects",  icon:"🏗", desc:"Ongoing property projects"},
    {tab:"fixInventory", label:"Stock & Inventory",      short:"Stock",     icon:"📦", desc:"Parts, materials & costs"},
    {tab:"fixTeam",      label:"Maintenance Team",       short:"Team",      icon:"👷", desc:"Team overview & assignments"},
    {tab:"mne",          label:"Assets & M&E",           short:"Assets & M&E", icon:"🔩", desc:"Equipment & asset tracking"},
    {tab:"suppliers",    label:"Suppliers",              short:"Suppliers", icon:"🏭", desc:"Supplier database & contacts"},
  ],
  "hoscom": [
    {tab:"compDash",     label:"Compliance Dashboard",   short:"Dashboard", icon:"🛡", desc:"Overview & compliance score"},
    {tab:"compTasks",    label:"Compliance Tasks",       short:"Tasks",     icon:"✅", desc:"All 33 compliance tasks"},
    {tab:"compActions",  label:"Actions",                short:"Actions",   icon:"⚡", desc:"Outstanding compliance actions"},
    {tab:"compReport",   label:"Compliance Reports",     short:"Reports",   icon:"📊", desc:"Reports & audit trail"},
    {tab:"tasks",        label:"Task Board",             short:"Task Board",icon:"📌", desc:"All team tasks & to-dos"},
  ],
  /* HosSALES — rebuilt into four sections (11 Dec 2026). The "➕ Start new enquiry"
     button on the HosSALES landing already covers "Start New Enquiry".
     Room Planner & Venue Calendar are added in their own build steps.
     Hidden from this menu but still working by direct link: dining, beverage, fbTracker, chat, quotes. */
  "hossales": [
    // ── SALES — win the business (ordered to match the workflow) ──
    {tab:"pipeline",   label:"Sales Pipeline",       icon:"📊", desc:"Enquiries, leads, deals & venue calendar", section:"Sales"},
    {tab:"venueDiary", label:"Diary & Venue Calendar", short:"Diary", icon:"📅", desc:"Room-by-room availability & event diary — filter by venue, type & dates", section:"Sales"},
    {tab:"packages",   label:"Packages",             icon:"📦", desc:"Room & event packages — editable", section:"Sales"},
    {tab:"rooms",      label:"Meeting Rooms",        icon:"🛏", desc:"Room availability, capacities & specs", section:"Sales"},
    {tab:"groupconfig",label:"Room Configurator",    icon:"⚙️", desc:"Layouts & room configurations", section:"Sales"},
    {tab:"profit",     label:"Profit Tool",          icon:"💰", desc:"P&L and margin calculator", section:"Sales"},
    {tab:"localEvents",label:"Local Events & Shows",  short:"Local Events", icon:"🎟", desc:"Concerts, shows & sport within 20 miles", section:"Sales"},
    {tab:"demandCal",  label:"2027 Demand Calendar", short:"Demand", icon:"🗓", desc:"NEC & CBS Arena trade shows driving group & crew demand — target, quote & track transport", section:"Sales"},
    // ── AFTERSALES — close & collect ──
    {tab:"contracts",  label:"Agreements",           icon:"📝", desc:"E-sign contracts & agreements", section:"Aftersales"},
    {tab:"payments",   label:"Payments",             icon:"💳", desc:"Payment schedules & tracking", section:"Aftersales"},
    // ── OPERATIONS — deliver the event ──
    {tab:"eventPack",  label:"Event Pack",           icon:"🎁", desc:"Table numbers, menus, signs & TV screens from one form", section:"Operations"},
    {tab:"showround",  label:"Show Round Ready",      icon:"✨", desc:"Presentation standards for every meeting room", section:"Operations"},
    // ── CORPORATE BUSINESS ──
    {tab:"corpdb",     label:"Corporate Database",   icon:"🏢", desc:"Company accounts & contacts", section:"Corporate Business"},
    {tab:"corprates",  label:"Corporate Rates",      icon:"💷", desc:"Rate agreements & tariffs", section:"Corporate Business"},
  ],
  "hosstudio": [
    {tab:"wifiDb",    label:"Guest Database", short:"Guests", icon:"👥", desc:"Individual guests from the free Wi-Fi — dashboard, newsletter list & export"},
    {tab:"guestMap",  label:"Guest Map", icon:"🗺️", desc:"Heatmap of where guests come from"},
    {tab:"newsletters", label:"Newsletter Templates", short:"Newsletters", icon:"✉️", desc:"Branded email templates — edit, preview, copy into Mailchimp"},
    {tab:"mktPlan",   href:"marketing-plan.html", label:"Marketing Plan", short:"Plan", icon:"📣", desc:"Venue & event action plan — budgets, owners, approvals & shareable link"},
    {tab:"brochure",  label:"Brochure Builder", icon:"📄", desc:"Sales brochures & collateral"},
    {tab:"menu",      label:"Menu Builder",     icon:"🍽", desc:"Menus & F&B collateral builder"},
  ],
  "hosbrand": [
    {tab:"brandLogos",       label:"Logos & Brand Assets", icon:"🎨", desc:"Official logos, colour palette & brand guidelines"},
    {tab:"brandCollateral",  label:"Collateral & Brochures",icon:"📄", desc:"All event packages, brochures & downloadable collateral"},
    {tab:"brandPhotography", label:"Photography",           icon:"📷", desc:"Hotel photography library & approved images"},
    {tab:"brandDocs",        label:"Menus & Wine Lists",    icon:"🍷", desc:"The Clarendon menus, wine lists & F&B downloads"},
  ],
  "hoshub": [
    {tab:"hubDocs",      label:"All Documents",        icon:"📂", desc:"Search and browse all filed documents"},
    {tab:"hubContracts", label:"Contracts & Agreements",icon:"📝", desc:"Venue, service and employment contracts"},
    {tab:"hubSuppliers", label:"Supplier Agreements",  icon:"🏭", desc:"Supplier contracts and SLAs"},
    {tab:"hubFinance",   label:"Finance Documents",    icon:"💰", desc:"Invoices, POs, budgets and reports"},
    {tab:"hubHR",        label:"HR Documents",         icon:"👤", desc:"Policies, handbooks and HR records"},
  ],
  "hospeople": [
    // ── Staff ──
    {tab:"staffProfiles", section:"Staff", label:"Staff Profiles",    short:"Profiles",  icon:"👤", desc:"All staff profiles & HR records"},
    {tab:"staffLeaveAdmin",section:"Staff",label:"Leave Management",  short:"Leave",     icon:"🌴", desc:"Approve & manage leave requests"},
    {tab:"rotaPayroll",   section:"Staff", label:"Payroll & Clock-in",short:"Payroll",   icon:"💷", desc:"Weekly & monthly costs, fingerprint compare"},
    // ── Rota ──
    {tab:"rotaDash",      section:"Rota", label:"Shift Dashboard",   short:"Dashboard", icon:"📊", desc:"Today's staffing overview"},
    {tab:"rotaWeek",      section:"Rota", label:"Weekly Rota",       short:"Rota",      icon:"📋", desc:"View & edit weekly shifts"},
    {tab:"rotaForecast",  section:"Rota", label:"Occupancy Forecast",short:"Forecast",  icon:"📈", desc:"Forecast & staff planning"},
    {tab:"rotaMonthly",   section:"Rota", label:"Monthly Plan",      short:"Monthly",   icon:"📅", desc:"Monthly occupancy overview"},
    {tab:"rotaSettings",  section:"Rota", label:"Shift Settings",    short:"Settings",  icon:"⚙️", desc:"Staff & department configuration"},
    // ── Attendance ──
    {tab:"rotaTime",      section:"Attendance", label:"HosTIME — Live attendance", short:"HosTIME", icon:"🟢", desc:"Clock-ins vs rota — in/out, difference & hours worked"},
  ],
  "hosrev": [
    {tab:"revDash",     label:"HosREV Dashboard",  short:"Dashboard", icon:"💹", desc:"Morning brief & decisions needed"},
    {tab:"revCalendar", label:"Rate Calendar",     short:"Calendar",  icon:"📅", desc:"Recommend, approve or override rates"},
    {tab:"revCompset",  label:"Competitors",       short:"Compset",   icon:"🏨", desc:"Our rate vs the comp set"},
    {tab:"revTrend",    label:"Rate Trend",        short:"Trend",     icon:"📉", desc:"Daily rate history by hotel over time"},
    {tab:"revEvents",   label:"Events & Demand",   short:"Events",    icon:"🎟", desc:"Local events & our diary, scored"},
    {tab:"revForecast", label:"Forecast & Margin", short:"Forecast",  icon:"📈", desc:"Occupancy & net room profit"},
    {tab:"revImport",   label:"Guestline Import",  short:"Import",    icon:"🔄", desc:"Daily Rezlynx export & snapshots"},
    {tab:"revSettings", label:"HosREV Settings",   short:"Settings",  icon:"⚙️", desc:"Room types, rules, costs, comp set"},
  ],
};
