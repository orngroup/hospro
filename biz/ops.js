/* HosBIZ v4 — operations modules: Maintenance (HosFIX), Housekeeping (HosHouse), Rota, and morning alerts.
   Reads and writes the same Firestore data as HosFIX, HosHouse, HosDesk and the staff rota pages,
   so a job raised here appears in HosFIX, a priority room appears on the housekeepers' phones,
   and a rota change appears straight away on staff's My Rota. */
(function () {
  'use strict';
  var HB = window.HB; if (!HB) return;
  var $ = HB.$, esc = HB.esc, toast = HB.toast;
  var FB_CONFIG = {
    apiKey: 'AIzaSyDnPWrPGInDRTCF1Go710XC_8_77l_72i0', authDomain: 'brandonhall-7bdef.firebaseapp.com',
    projectId: 'brandonhall-7bdef', storageBucket: 'brandonhall-7bdef.firebasestorage.app',
    messagingSenderId: '391317900568', appId: '1:391317900568:web:643c9d6691f7f16d65226d'
  };
  var FCM_BASE = 'https://europe-west1-brandonhall-7bdef.cloudfunctions.net';
  var FB_V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  /* HosFIX areas and locations, copied from hosmain.html so jobs land in the same places */
  var PROPERTY = {"bedrooms":{"label":"Bedrooms","icon":"\ud83d\udecf\ufe0f","rooms":["Room 1","Room 2","Room 3","Room 4","Room 5","Room 6","Room 7","Room 8","Room 9","Room 10","Room 11","Room 12","Room 13","Room 14","Room 15","Room 16","Room 17","Room 18","Room 19","Room 20","Room 21","Room 22","Room 23","Room 24","Room 25","Room 26","Room 27","Room 28","Room 29","Room 30","Room 31","Room 32","Room 33","Room 34","Room 35","Room 36","Room 37","Room 38","Room 39","Room 40","Room 41","Room 42","Room 43","Room 44","Room 45","Room 46","Room 47","Room 48","Room 49","Room 50","Room 51","Room 52","Room 53","Room 54","Room 61","Room 62","Room 101","Room 102","Room 103","Room 104","Room 105","Room 106","Room 107","Room 108","Room 109","Room 110","Room 111","Room 112","Room 113","Room 114","Room 115","Room 116","Room 117","Room 118","Room 119","Room 120","Room 121","Room 122","Room 123","Room 124","Room 125","Room 126","Room 127","Room 128","Room 129","Room 130","Room 131","Room 132","Room 133","Room 134","Room 135","Room 136","Room 137","Room 138","Room 139","Room 140","Room 141","Room 142","Room 143","Room 144","Room 145","Room 146","Room 147","Room 148","Room 149","Room 150","Room 151","Room 152","Room 153","Room 154","Room 155","Room 156","Room 157","Room 158","Room 159","Room 160","Room 161","Room 162","Room 163","Room 164","Beech Suite","Brandon Suite 1","Brandon Suite 2","Hunt Room","Warwick Room","Wolston Suite","Junior Suite","Accessible Room"]},"meeting_events":{"label":"Meeting & Events","icon":"\ud83c\udfaa","rooms":["Wolston Suite","Brandon Suite","Brandon Suite 1","Brandon Suite 2","Beech Room","Hunt Room","Warwick Room","Boardroom","Event Lawn","Marquee Area"]},"food_beverage":{"label":"Food & Beverage","icon":"\ud83c\udf7d\ufe0f","rooms":["Restaurant","Bar","Private Dining","Terrace","Kitchen"]},"spa":{"label":"Spa & Leisure","icon":"\ud83d\udc86","rooms":["Spa","Pool","Gym","Treatment Room 1","Treatment Room 2","Sauna","Steam Room"]},"public_areas":{"label":"Public Areas","icon":"\ud83c\udfdb\ufe0f","rooms":["Reception","Lobby","Corridors (Ground)","Corridors (First)","Corridors (Second)","Lift","Car Park","Gardens","Woodlands","Main Entrance","Staff Areas","Cellar/Store"]},"external":{"label":"External / Grounds","icon":"\ud83c\udf33","rooms":["Car Park","Gardens","Woodlands","External Walls","Roof","Outbuildings"]},"maintenance":{"label":"Maintenance Areas","icon":"\ud83d\udd27","rooms":["Boiler Room","Plant Room","Electrical Cupboard","Linen Store","Bin Store","Cellar"]}};
  var FIX_ADMINS = ['raj', 'ajay', 'alia', 'glenn'];
  var HK_ALERT = ['ruth', 'laith', 'ajay'];
  var REQ_TYPES = [
    { id: 'cleaning', label: 'Cleaning issue' }, { id: 'towels', label: 'Towels / linen' }, { id: 'pillows', label: 'Extra pillows' },
    { id: 'teacoffee', label: 'Tea / coffee / milk' }, { id: 'toiletries', label: 'Toiletries' }, { id: 'batteries', label: 'Remote batteries' },
    { id: 'extrabed', label: 'Extra bed' }, { id: 'servicing', label: 'Room servicing' }, { id: 'other', label: 'Something else' }
  ];
  var PRIO_REASONS = ['Early arrival', 'VIP', 'Guest waiting', 'Complaint', 'Room move'];
  var SHIFTS = { admin: ['07:30-15:30', '08:00-16:00', '09:00-17:30', '09:00-15:00'], reception: ['07:00-15:00', '10:00-18:00', '15:00-23:00'], nights: ['23:00-07:00'], maintenance: ['08:00-17:00', '09:00-17:00'], kitchen: ['05:30-14:00', '06:00-14:00', '07:30-14:00', '13:00-22:00', '17:00-23:00', '09:00-17:00'], bar: ['12:00-20:00', '15:00-23:00', '17:00-23:00'], restaurant: ['06:00-12:30', '07:00-13:00', '12:00-18:00', '15:00-23:00', '17:00-22:00'], housekeeping: ['07:00-12:00', '08:00-16:00', '09:00-16:00', '09:00-17:00'] };
  var LEAVE = ['off', 'holiday', 'sick', 'on call', 'in lieu'];
  var DLABEL = { admin: 'Admin / Events', reception: 'Reception', nights: 'Nights', maintenance: 'Maintenance', kitchen: 'Kitchen', bar: 'Bar', restaurant: 'Restaurant F&B', housekeeping: 'Housekeeping' };
  var DORDER = ['admin', 'reception', 'nights', 'kitchen', 'restaurant', 'bar', 'housekeeping', 'maintenance'];

  /* ---------- Firebase (loaded only when an ops module or alerts are opened) ---------- */
  var fbP = null, db = null;
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('could not load ' + src)); }; document.head.appendChild(s); });
  }
  function firebaseApp() {
    if (fbP) return fbP;
    fbP = (window.firebase && firebase.apps ? Promise.resolve() : loadScript(FB_V + 'firebase-app-compat.js')).then(function () {
      return firebase.apps.length ? firebase.app() : firebase.initializeApp(FB_CONFIG);
    });
    fbP.catch(function () { fbP = null; });
    return fbP;
  }
  function firestore() {
    if (db) return Promise.resolve(db);
    return firebaseApp().then(function () { return firebase.firestore ? null : loadScript(FB_V + 'firebase-firestore-compat.js'); })
      .then(function () { db = firebase.firestore(); return db; });
  }
  function notify(body) {
    try { fetch(FCM_BASE + '/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(function () {}); } catch (e) {}
  }

  /* ---------- small helpers ---------- */
  function nowIso() { return new Date().toISOString(); }
  function today() { return HB.londonNow().day; }
  function ageH(isoS) { var t = Date.parse(isoS || ''); return isNaN(t) ? null : (Date.now() - t) / 3600000; }
  function ageTxt(h) { if (h == null) return ''; if (h < 1) return Math.max(1, Math.round(h * 60)) + 'm'; if (h < 48) return Math.round(h) + 'h'; return Math.round(h / 24) + 'd'; }
  function pill(txt, cls) { return '<span class="pill ' + (cls || '') + '">' + esc(txt) + '</span>'; }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function stat(v, label, cls, f, on) { return '<div class="stat ' + (cls || '') + (f ? ' tap' + (on ? ' sel' : '') + '" role="button" tabindex="0" data-f="' + f : '') + '"><b>' + v + '</b><span>' + label + '</span></div>'; }
  /* Detail sheets: every job, room, request, note, parcel and key opens with all its details */
  var REG = {}, regN = 0;
  function reg(kind, obj) { var id = 'r' + (++regN); REG[id] = [kind, obj]; return id; }
  function tapAttr(kind, obj) { return ' tap" role="button" tabindex="0" data-op="' + reg(kind, obj); }
  function when(iso) { if (!iso) return ''; if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)) return HB.labelShort(iso); if (typeof iso === 'string' && !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso; var t = new Date(iso); return isNaN(t) ? String(iso) : t.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }); }
  function kv(rows) { return '<div class="dl">' + rows.filter(function (r) { return r[1] != null && r[1] !== '' && !(Array.isArray(r[1]) && !r[1].length); }).map(function (r) { return '<div class="dr kv"><span>' + r[0] + '</span><b>' + esc(Array.isArray(r[1]) ? r[1].join(', ') : String(r[1])) + '</b></div>'; }).join('') + '</div>'; }
  function opDetail(id) {
    var x = REG[id]; if (!x) return; var k = x[0], o = x[1], h = '';
    if (k === 'job') {
      var st = STATUS[o.status] || [cap(o.status || 'open')];
      h = '<h3>' + esc(o.title || 'Job') + '</h3><div class="fsub">' + esc([o.areaLabel, o.location].filter(Boolean).join(' · ')) + '</div>' +
        kv([['Priority', cap(o.priority || 'medium')], ['Status', st[0]], ['With', (o.assignees || []).map(cap)], ['Raised', when(o.createdAt)], ['Raised by', o.createdBy ? cap(o.createdBy) : ''], ['Age', ageTxt(ageH(o.createdAt))],
          ['Allocated', when(o.allocatedAt)], ['Completed', when(o.completedAt)], ['Type of work', o.workType], ['Cost', o.cost ? HB.fmtGBP(o.cost) : '']]) +
        (o.description ? '<div class="card"><div class="pre">' + esc(o.description) + '</div></div>' : '') +
        ((o.notes || []).length ? '<h2 class="bsec">Notes</h2><div class="card list">' + o.notes.map(function (n) { return '<div class="job"><div class="jm pre">' + esc(n.text || n.note || n) + '</div><div class="jm">' + esc([n.by, when(n.at)].filter(Boolean).join(' · ')) + '</div></div>'; }).join('') + '</div>' : '') +
        jobPhotos(o);
    } else if (k === 'room') {
      var dur = o.durationSec ? Math.round(o.durationSec / 60) : null, ck = o.checklist || {}, ckk = Object.keys(ck);
      h = '<h3>Room ' + esc(o.room || o._id) + '</h3><div class="fsub">' + esc(o.type || '') + (o.urgent ? ' · priority' : '') + '</div>' +
        kv([['Status', cap(String(o.status || 'pending').replace('_', ' '))], ['Housekeeper', o.housekeeperName || o.housekeeper], ['Priority note', o.priorityNote], ['Set by', o.priorityBy], ['Started', when(o.startedAt || o.startAt)],
          ['Finished', when(o.completedAt || o.finishAt || o.doneAt)], ['Time taken', dur != null ? dur + ' minutes' : ''], ['Inspected', when(o.inspectedAt)],
          ['Blocked', o.status === 'blocked' ? (o.blockReason === 'dnd' ? 'Do not disturb' : o.blockReason === 'refused' ? 'Guest refused service' : cap(o.blockReason || 'yes')) + (o.blockedBy ? ' · ' + o.blockedBy : '') : '']]) +
        (o.notes ? '<h2 class="bsec">Notes</h2><div class="card"><div class="pre">' + esc(o.notes) + '</div></div>' : '') +
        (o.maintenance || o.replaced || o.lostProperty ? '<h2 class="bsec">Reported from the room</h2>' + kv([['Maintenance', o.maintenance ? o.maintenance + (o.maintJobId ? ' (sent to HosFIX)' : '') : ''], ['Replaced', o.replaced], ['Lost property', o.lostProperty ? o.lostProperty + (o.lostPhoto ? ' · photo taken' : '') : '']]) : '') +
        (o.voiceNote ? '<h2 class="bsec">Voice note</h2><div class="card"><audio controls preload="none" src="' + esc(o.voiceNote) + '" style="width:100%"></audio><div class="bs2">' + esc([o.voiceNoteBy, when(o.voiceNoteAt)].filter(Boolean).join(' · ')) + '</div></div>' : '') +
        (ckk.length ? '<h2 class="bsec">Checklist · ' + ckk.filter(function (x) { return ck[x]; }).length + ' of ' + ckk.length + ' ticked</h2><div class="card">' + ckk.map(function (x) { return '<div class="ckl ' + (ck[x] ? 'on' : '') + '">' + (ck[x] ? '✓ ' : '○ ') + esc(cap(String(x).replace(/_/g, ' '))) + '</div>'; }).join('') + '</div>' : '') +
        '<h2 class="bsec">Photos</h2><div id="room-ph">' + loading('Loading the room photos…') + '</div>';
    } else if (k === 'req') {
      h = '<h3>Room ' + esc(o.room) + '</h3><div class="fsub">' + esc(o.typeLabel || o.type || 'Guest request') + '</div>' +
        kv([['Priority', cap(o.priority || 'normal')], ['Status', o.status === 'in_progress' ? 'In progress' : 'Waiting'], ['With', o.assignedName], ['Logged by', o.loggedBy], ['Logged', when(o.createdAt)], ['Age', ageTxt(ageH(o.createdAt))], ['Details', o.detail]]);
    } else if (k === 'note') {
      h = '<h3>' + (o.important ? 'Important note' : 'Note') + '</h3>' + '<div class="card"><div class="pre">' + esc(o.text || '') + '</div></div>' + kv([['From', o.from], ['To', o.to || 'Everyone'], ['Written', when(o.createdAt)]]);
    } else if (k === 'hand') {
      h = '<h3>Handover · ' + HB.labelShort(o.day) + '</h3><div class="fsub">' + esc(SHIFT_LABEL[o.shift] || cap(o.shift)) + ' shift</div><div class="card"><div class="pre">' + esc(o.text || '') + '</div></div>' + kv([['By', o.by], ['Written', when(o.at)]]);
    } else if (k === 'parcel') {
      h = '<h3>Parcel for ' + esc(o.forWho || 'unnamed') + '</h3>' + kv([['Department', o.dept], ['Where it is', o.location], ['Size', o.size], ['Arrived', when(o.createdAt)], ['Waiting', ageTxt(ageH(o.createdAt))], ['Logged by', o.by || o.loggedBy], ['Notes', o.notes]]);
    } else if (k === 'key') {
      h = '<h3>Master key ' + esc(o.key) + '</h3>' + kv([['Out with', o.person], ['Issued by', o.by], ['Issued', when(o.at)], ['Out for', ageTxt(ageH(o.at))]]);
    } else if (k === 'week') {
      var mx = Math.max.apply(null, o.week.map(function (d) { return d.cost; }).concat([1]));
      h = '<h3>Staff cost, week of ' + HB.labelShort(o.week[0].date) + '</h3><div class="fsub">' + HB.fmtGBP(o.weekTotal) + ' rostered · excludes employer NI, pension and holiday pay</div><div class="dl">' + o.week.map(function (d) {
        return '<div class="dr tap" data-day="' + d.date + '"><div class="dt"><span>' + HB.labelShort(d.date) + '</span><b>' + HB.fmtGBP(d.cost) + '</b></div>' + HB.bar(d.cost, mx, 'c3') + (d.people != null ? '<div class="ds">' + d.people + ' people · ' + d.hours + ' hours</div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    HB.openForm(h + '<button type="button" class="dclose">Close</button>', function (root) {
      root.querySelector('.dclose').addEventListener('click', HB.closeForm);
      Array.prototype.forEach.call(root.querySelectorAll('[data-day]'), function (b) { b.addEventListener('click', function () { R.day = b.getAttribute('data-day'); HB.closeForm(); HB.paint(); }); });
      wirePhotos(root);
      if (k === 'room') loadRoomPhotos(o, root);
    });
  }
  function phTile(src, label, sub) {
    return '<button type="button" class="ph" data-full="' + esc(src) + '" data-cap="' + esc([label, sub].filter(Boolean).join(' · ')) + '"><img src="' + esc(src) + '" alt="' + esc(label || 'Photo') + '" loading="lazy">' + (label ? '<span class="phl">' + esc(label) + '</span>' : '') + '</button>';
  }
  function jobPhotos(o) {
    var t = [];
    (o.photos || []).forEach(function (p, i) { var u = p && (p.url || p.dataUrl) || p; if (typeof u === 'string' && u) t.push(phTile(u, 'Reported' + (o.photos.length > 1 ? ' ' + (i + 1) : ''), o.createdBy ? cap(o.createdBy) : '')); });
    if (o.startPhoto) t.push(phTile(o.startPhoto, 'Before', ''));
    if (o.completionPhoto) t.push(phTile(o.completionPhoto, 'After', when(o.completedAt)));
    return '<h2 class="bsec">Photos</h2>' + (t.length ? '<div class="pgrid">' + t.join('') + '</div>' : '<div class="bs2">No photos on this job.</div>');
  }
  function viewer(src, capt) {
    var v = document.createElement('div'); v.className = 'phview';
    v.innerHTML = '<img src="' + esc(src) + '" alt=""><div class="phc">' + esc(capt || '') + '</div><button type="button" aria-label="Close">Close</button>';
    v.addEventListener('click', function () { v.remove(); }); document.body.appendChild(v);
  }
  function wirePhotos(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-full]'), function (b) { if (b._w) return; b._w = 1; b.addEventListener('click', function (e) { e.stopPropagation(); viewer(b.getAttribute('data-full'), b.getAttribute('data-cap')); }); });
  }
  function loadRoomPhotos(o, root) {
    var box = root.querySelector('#room-ph'); if (!box) return;
    var date = o.date || today(), room = String(o.room || '');
    firestore().then(function (d) { return d.collection('hoshouse_photos').where('date', '==', date).where('room', '==', room).get(); }).then(function (qs) {
      var ps = qs.docs.map(function (x) { return x.data() || {}; }).filter(function (p) { return p.dataUrl || p.url; }).sort(function (a, b) { return (a.takenAt || 0) - (b.takenAt || 0); });
      box.innerHTML = ps.length ? '<div class="pgrid">' + ps.map(function (p) { return phTile(p.dataUrl || p.url, p.label || cap(String(p.slot || '').replace(/_/g, ' ')), [p.byName, when(p.takenAt)].filter(Boolean).join(' · ')); }).join('') + '</div>' +
        '<div class="bs2" style="margin-top:6px">' + ps.length + ' photo' + (ps.length === 1 ? '' : 's') + ' from HosHouse. Tap one to see it full size.</div>' : '<div class="bs2">No photos for this room today' + (o.status === 'done' ? '.' : ' yet: they are taken when the room is finished.') + '</div>';
      wirePhotos(box);
    }).catch(function (e) { box.innerHTML = '<div class="bs2">The photos couldn’t be loaded' + (e && e.message ? ' (' + esc(e.message) + ')' : '') + '.</div>'; });
  }
  function wireTaps(root, onFilter) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-op]'), function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); opDetail(b.getAttribute('data-op')); }); });
    Array.prototype.forEach.call(root.querySelectorAll('[data-f]'), function (b) { b.addEventListener('click', function () { onFilter(b.getAttribute('data-f')); }); });
  }
  function loading(t) { return '<div class="empty"><span class="spin dark"></span> &nbsp;' + (t || 'Loading…') + '</div>'; }
  function failBox(e) { return '<div class="note warn">Couldn’t reach the hotel database' + (e && e.message ? ' (' + esc(e.message) + ')' : '') + '. Check your signal and tap Ops again.</div>'; }
  function radios(name, opts, on) {
    return '<div class="seg small" data-name="' + name + '">' + opts.map(function (o) { return '<button type="button" data-k="' + o[0] + '" class="' + (o[0] === on ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function wireRadios(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.seg.small'), function (g) {
      Array.prototype.forEach.call(g.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () { Array.prototype.forEach.call(g.querySelectorAll('button'), function (o) { o.classList.remove('on'); }); b.classList.add('on'); });
      });
    });
  }
  function radioVal(root, name) { var b = root.querySelector('.seg.small[data-name="' + name + '"] button.on'); return b ? b.getAttribute('data-k') : null; }

  /* ================= OPS: maintenance + housekeeping ================= */
  var O = { tab: 'maint', jobs: null, rooms: null, reqs: null, roomList: null, err: null, subs: false };
  function subscribe() {
    if (O.subs) return; O.subs = true;
    firestore().then(function (d) {
      d.collection('hosfix_jobs').onSnapshot(function (qs) {
        O.jobs = qs.docs.map(function (x) { var v = x.data() || {}; v._id = x.id; return v; }).filter(function (j) { return j && !j.demoHidden; });
        repaint('ops');
      }, function (e) { O.err = e; repaint('ops'); });
      d.collection('hoshouse_rooms').where('date', '==', today()).onSnapshot(function (qs) {
        O.rooms = qs.docs.map(function (x) { var v = x.data() || {}; v._id = x.id; return v; }); repaint('ops');
      }, function (e) { O.err = e; repaint('ops'); });
      d.collection('hoshouse_requests').where('status', 'in', ['pending', 'in_progress']).onSnapshot(function (qs) {
        O.reqs = qs.docs.map(function (x) { var v = x.data() || {}; v._id = x.id; return v; }).filter(function (r) { return !r.archived; }); repaint('ops');
      }, function (e) { O.err = e; repaint('ops'); });
      d.collection('hoshouse_config').doc('current').get().then(function (s) {
        var rr = s.exists ? (s.data() || {}).rooms : null;
        O.roomList = Array.isArray(rr) ? rr.map(function (x) { return String(x.room || x); }).filter(Boolean).sort(function (a, b) { return (+a || 0) - (+b || 0) || a.localeCompare(b); }) : [];
      }).catch(function () { O.roomList = []; });
    }).catch(function (e) { O.err = e; O.subs = false; repaint('ops'); });
  }
  var LIVE_VIEWS = ['maint', 'hk', 'desk', 'rota', 'staff'], rpT = null;
  function repaint() { if (LIVE_VIEWS.indexOf(HB._S.view) < 0) return; clearTimeout(rpT); rpT = setTimeout(HB.paint, 120); }

  function isOpenJob(j) { var s = String(j.status || '').toLowerCase(); return ['complete', 'completed', 'done', 'closed', 'resolved'].indexOf(s) < 0; }
  var PRANK = { urgent: 0, high: 1, medium: 2, low: 3 };
  var STATUS = { 'not-started': ['Not started', 'grey'], active: ['Allocated', 'amber'], 'in-progress': ['In progress', 'blue'], pending_approval: ['Needs approval', 'amber'], complete: ['Done', 'green'] };

  function renderMaint() {
    var jobs = O.jobs;
    if (!jobs) return loading('Loading HosFIX jobs…');
    var t = today(), open = jobs.filter(isOpenJob);
    var urgent = open.filter(function (j) { return j.priority === 'urgent'; }).length;
    var prog = open.filter(function (j) { return j.status === 'in-progress'; }).length;
    var over = open.filter(function (j) { var a = ageH(j.createdAt); return a != null && a >= 24; }).length;
    var doneToday = jobs.filter(function (j) { return !isOpenJob(j) && String(j.completedAt || '').slice(0, 10) === t; }).length;
    var done7 = jobs.filter(function (j) { var a = ageH(j.completedAt); return !isOpenJob(j) && a != null && a <= 168; }).length;
    var mf = O.mf || 'open';
    var h = '<button type="button" class="action" id="raise-job">Raise a maintenance job</button>' +
      '<div class="stats">' + stat(open.length, 'Open', 'navy', 'open', mf === 'open') + stat(urgent, 'Urgent', 'red', 'urgent', mf === 'urgent') + stat(prog, 'In progress', 'blue', 'prog', mf === 'prog') +
      stat(over, 'Over 24h', over ? 'red' : '', 'over', mf === 'over') + stat(doneToday, 'Done today', 'green', 'today', mf === 'today') + stat(done7, 'Done 7 days', 'green', 'done7', mf === 'done7') + '</div>';
    if (over) h += '<div class="note warn"><b>' + over + ' job' + (over > 1 ? 's' : '') + ' open over 24 hours.</b> Chase the operative or escalate.</div>';
    // by operative
    var by = {};
    open.forEach(function (j) { var a = (j.assignees && j.assignees.length) ? j.assignees : ['unallocated']; a.forEach(function (x) { by[x] = (by[x] || 0) + 1; }); });
    var ops = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    if (ops.length) {
      var mx = by[ops[0]];
      h += '<h2 class="bsec">Open jobs by person</h2><div class="card">' + ops.map(function (k) {
        return '<div class="brow tap' + (mf === 'p:' + k ? ' sel' : '') + '" role="button" tabindex="0" data-f="p:' + esc(k) + '"><div class="bt"><span>' + esc(k === 'unallocated' ? 'Not allocated yet' : cap(k)) + '</span><b>' + by[k] + ' <i class="chev">›</i></b></div>' + HB.bar(by[k], mx, k === 'unallocated' ? 'c4' : 'c2') + '</div>';
      }).join('') + '</div>';
    }
    var FL = { open: ['Open jobs', open], urgent: ['Urgent jobs', open.filter(function (j) { return j.priority === 'urgent'; })], prog: ['In progress', open.filter(function (j) { return j.status === 'in-progress'; })],
      over: ['Open over 24 hours', open.filter(function (j) { var a = ageH(j.createdAt); return a != null && a >= 24; })],
      today: ['Done today', jobs.filter(function (j) { return !isOpenJob(j) && String(j.completedAt || '').slice(0, 10) === t; })],
      done7: ['Done in the last 7 days', jobs.filter(function (j) { var a = ageH(j.completedAt); return !isOpenJob(j) && a != null && a <= 168; })] };
    var cur = FL[mf] || (/^p:/.test(mf) ? [(mf.slice(2) === 'unallocated' ? 'Not allocated yet' : cap(mf.slice(2))) + ' · open jobs', open.filter(function (j) { var a = (j.assignees && j.assignees.length) ? j.assignees : ['unallocated']; return a.indexOf(mf.slice(2)) >= 0; })] : FL.open);
    var list = cur[1].slice();
    list.sort(function (a, b) { return ((PRANK[a.priority] != null ? PRANK[a.priority] : 2) - (PRANK[b.priority] != null ? PRANK[b.priority] : 2)) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')); });
    h += '<h2 class="bsec">' + cur[0] + ' · ' + list.length + (mf !== 'open' ? ' <button type="button" class="clr" data-f="open">Show all open</button>' : '') + '</h2>';
    h += list.length ? '<div class="card list">' + list.slice(0, 60).map(function (j) {
      var st = STATUS[j.status] || [cap(j.status || 'open'), 'grey'], a = ageH(j.createdAt);
      return '<div class="job' + tapAttr('job', j) + '"><div class="jt"><b>' + esc(j.title || 'Job') + '</b><span class="age' + (a >= 24 ? ' over' : '') + '">' + ageTxt(a) + '</span></div>' +
        '<div class="jm">' + esc(j.location || j.areaLabel || '') + (j.location && j.areaLabel && j.location !== j.areaLabel ? ' · ' + esc(j.areaLabel) : '') + '</div>' +
        '<div class="jp">' + pill(cap(j.priority || 'medium'), j.priority === 'urgent' ? 'red' : j.priority === 'high' ? 'amber' : 'grey') + pill(st[0], st[1]) +
        (j.assignees && j.assignees.length ? '<span class="who">' + esc(j.assignees.map(cap).join(', ')) + '</span>' : '') + '</div></div>';
    }).join('') + (open.length > 60 ? '<div class="bs2">+ ' + (open.length - 60) + ' more in HosFIX</div>' : '') + '</div>' : '<div class="empty">No open jobs. Nice.</div>';
    return h + '<div class="foot-note">Live from HosFIX. Jobs you raise here go to HosFIX unallocated, and Raj or Ajay allocate them, the same as any other report.</div>';
  }

  function raiseJobForm() {
    var u = HB.me();
    var areas = Object.keys(PROPERTY).map(function (k) { return '<option value="' + k + '">' + esc(PROPERTY[k].label) + '</option>'; }).join('');
    HB.openForm('<h3>Raise a maintenance job</h3>' +
      '<label class="fl">What’s wrong<input id="j-title" type="text" placeholder="Heating not working" maxlength="120"></label>' +
      '<label class="fl">Area<select id="j-area"><option value="">Choose the area…</option>' + areas + '</select></label>' +
      '<label class="fl">Location<select id="j-loc"><option value="">Choose the area first</option></select></label>' +
      '<div class="fl">Priority' + radios('prio', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['urgent', 'Urgent']], 'medium') + '</div>' +
      '<label class="fl">Details (optional)<textarea id="j-desc" rows="3" placeholder="Anything the engineer should know"></textarea></label>' +
      '<div class="ferr" id="j-err"></div>' +
      '<button type="button" class="action" id="j-save">Send to HosFIX</button><button type="button" class="ghost" id="j-cancel">Cancel</button>', function (root) {
      wireRadios(root);
      $('j-area').addEventListener('change', function () {
        var p = PROPERTY[this.value];
        $('j-loc').innerHTML = p ? '<option value="">Choose the location…</option>' + p.rooms.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') : '<option value="">Choose the area first</option>';
      });
      $('j-cancel').addEventListener('click', HB.closeForm);
      $('j-save').addEventListener('click', function () {
        var title = $('j-title').value.trim(), area = $('j-area').value, loc = $('j-loc').value, err = $('j-err');
        if (!title) { err.textContent = 'Say what’s wrong'; return; }
        if (!area) { err.textContent = 'Choose the area'; return; }
        var prio = radioVal(root, 'prio') || 'medium', btn = this;
        var job = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: title, area: area, areaLabel: PROPERTY[area].label,
          location: loc, workType: '', description: $('j-desc').value.trim(), status: 'not-started', priority: prio, assignees: [], cost: 0,
          module: 'maintenance', photos: [], voiceNote: null, materials: [], notes: [], createdAt: nowIso(), createdBy: u.fix,
          allocatedAt: null, approvedBy: null, approvedAt: null, completedAt: null, source: 'hosbiz', updatedAt: nowIso(), updatedBy: u.fix
        };
        btn.disabled = true; btn.textContent = 'Sending…';
        firestore().then(function (d) { return d.collection('hosfix_jobs').doc(job.id).set(job); }).then(function () {
          notify({ event: prio === 'urgent' ? 'job_urgent' : 'job_new', job: { id: job.id, title: job.title, area: job.area, areaLabel: job.areaLabel, priority: job.priority }, assignees: [], senderId: u.fix, adminIds: FIX_ADMINS.filter(function (x) { return x !== u.fix; }) });
          HB.closeForm(); toast('Job sent to HosFIX');
        }).catch(function (e) { btn.disabled = false; btn.textContent = 'Send to HosFIX'; err.textContent = 'Couldn’t send: ' + (e && e.message || 'check your signal'); });
      });
    });
  }

  function renderHK() {
    var rooms = O.rooms, reqs = O.reqs;
    if (!rooms || !reqs) return loading('Loading housekeeping…');
    var c = { done: 0, in_progress: 0, blocked: 0, pending: 0 }, dep = 0, stay = 0, byHk = {};
    rooms.forEach(function (r) {
      var s = String(r.status || 'pending').toLowerCase(); c[c[s] != null ? s : 'pending']++;
      if (/depart/i.test(r.type || '')) dep++; else stay++;
      var hk = r.housekeeperName || r.housekeeper || 'Not assigned';
      byHk[hk] = byHk[hk] || { done: 0, total: 0 }; byHk[hk].total++; if (s === 'done') byHk[hk].done++;
    });
    var prio = rooms.filter(function (r) { return r.urgent && String(r.status || '') !== 'done'; });
    var urgentReq = reqs.filter(function (r) { return r.priority === 'urgent'; }).length;
    var pct = rooms.length ? Math.round(c.done / rooms.length * 100) : 0;
    var hf = O.hf || '';
    var h = '<div class="btn2"><button type="button" class="action" id="hk-prio">Prioritise a room</button><button type="button" class="action alt" id="hk-req">Log a guest request</button></div>';
    h += '<div class="hero tap" role="button" tabindex="0" data-f="all"><div class="hl">Rooms today<i class="chev">›</i></div><div class="rev">' + c.done + ' <span class="unit">of ' + rooms.length + ' done</span></div>' + HB.bar(c.done, rooms.length || 1, 'c1') +
      '<div class="sub">' + pct + '% complete · ' + dep + ' departures · ' + stay + ' stayovers</div></div>';
    h += '<div class="stats">' + stat(c.pending, 'To do', 'navy', 'pending', hf === 'pending') + stat(c.in_progress, 'Cleaning', 'blue', 'in_progress', hf === 'in_progress') + stat(c.done, 'Done', 'green', 'done', hf === 'done') +
      stat(c.blocked, 'Blocked', c.blocked ? 'red' : '', 'blocked', hf === 'blocked') + stat(prio.length, 'Priority', prio.length ? 'red' : '', 'prio', hf === 'prio') + stat(reqs.length, 'Requests', urgentReq ? 'red' : 'amber', 'req', hf === 'req') + '</div>';
    if (hf && hf !== 'req') {
      var fr = rooms.filter(function (r) {
        var st = String(r.status || 'pending').toLowerCase(); st = c[st] != null ? st : 'pending';
        if (hf === 'all') return true; if (hf === 'prio') return r.urgent && st !== 'done'; if (/^hk:/.test(hf)) return (r.housekeeperName || r.housekeeper || 'Not assigned') === hf.slice(3); return st === hf;
      }).sort(function (a, b) { return (+a.room || 0) - (+b.room || 0) || String(a.room).localeCompare(String(b.room)); });
      var lbl = { all: 'All rooms today', pending: 'To do', in_progress: 'Being cleaned', done: 'Done', blocked: 'Blocked', prio: 'Priority rooms' }[hf] || hf.slice(3);
      h += '<h2 class="bsec">' + esc(lbl) + ' · ' + fr.length + ' <button type="button" class="clr" data-f="">Close</button></h2>' + (fr.length ? '<div class="card list">' + fr.map(function (r) {
        var st = String(r.status || 'pending').replace('_', ' ');
        return '<div class="lrow2' + tapAttr('room', r) + '"><span><b>' + esc(r.room || r._id) + '</b></span><span class="m">' + esc([r.type, r.housekeeperName || r.housekeeper].filter(Boolean).join(' · ')) + '</span>' + pill(cap(st), r.status === 'done' ? 'green' : r.status === 'in_progress' ? 'blue' : r.status === 'blocked' ? 'red' : 'grey') + '</div>';
      }).join('') + '</div>' : '<div class="empty">No rooms here.</div>');
    }
    if (prio.length) h += '<h2 class="bsec">Priority rooms</h2><div class="card list">' + prio.map(function (r) {
      return '<div class="lrow2' + tapAttr('room', r) + '"><span><b>' + esc(r.room || r._id) + '</b></span><span class="m">' + esc(r.priorityNote || r.notes || 'Priority') + '</span>' + pill(cap(String(r.status || 'pending').replace('_', ' ')), r.status === 'in_progress' ? 'blue' : 'grey') + '</div>';
    }).join('') + '</div>';
    var hks = Object.keys(byHk).sort();
    if (hks.length) h += '<h2 class="bsec">By housekeeper</h2><div class="card">' + hks.map(function (k) {
      return '<div class="brow tap' + (hf === 'hk:' + k ? ' sel' : '') + '" role="button" tabindex="0" data-f="hk:' + esc(k) + '"><div class="bt"><span>' + esc(k) + '</span><b>' + byHk[k].done + ' / ' + byHk[k].total + ' <i class="chev">›</i></b></div>' + HB.bar(byHk[k].done, byHk[k].total, 'c1') + '</div>';
    }).join('') + '</div>';
    reqs.sort(function (a, b) { return (a.priority === 'urgent' ? 0 : 1) - (b.priority === 'urgent' ? 0 : 1) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')); });
    h += '<h2 class="bsec" id="hk-reqs">Open guest requests · ' + reqs.length + '</h2>' + (reqs.length ? '<div class="card list">' + reqs.slice(0, 40).map(function (r) {
      return '<div class="job' + tapAttr('req', r) + '"><div class="jt"><b>Room ' + esc(r.room) + ' · ' + esc(r.typeLabel || r.type || 'Request') + '</b><span class="age">' + ageTxt(ageH(r.createdAt)) + '</span></div>' +
        (r.detail ? '<div class="jm">' + esc(r.detail) + '</div>' : '') +
        '<div class="jp">' + (r.priority === 'urgent' ? pill('Urgent', 'red') : '') + pill(r.status === 'in_progress' ? 'In progress' : 'Waiting', r.status === 'in_progress' ? 'blue' : 'grey') +
        (r.assignedName ? '<span class="who">' + esc(r.assignedName) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No open guest requests.</div>');
    return h + '<div class="foot-note">Live from HosHouse. Priority rooms and requests you add here alert the housekeeping team straight away.</div>';
  }

  function roomsField(id, multi) {
    var list = (O.roomList || []).map(function (r) { return '<option value="' + esc(r) + '">'; }).join('');
    return '<input id="' + id + '" type="text" inputmode="text" list="' + id + '-list" placeholder="' + (multi ? 'e.g. 112, 133' : 'e.g. 112') + '"><datalist id="' + id + '-list">' + list + '</datalist>';
  }
  function prioForm() {
    HB.openForm('<h3>Prioritise rooms</h3><p class="fsub">Housekeeping get an alert and these rooms go to the top of their list today.</p>' +
      '<label class="fl">Room numbers' + roomsField('p-rooms', true) + '</label>' +
      '<div class="fl">Reason' + radios('why', PRIO_REASONS.map(function (r) { return [r, r]; }), 'Early arrival') + '</div>' +
      '<label class="fl">Note (optional)<input id="p-note" type="text" placeholder="Guest arriving 12:00"></label>' +
      '<div class="ferr" id="p-err"></div><button type="button" class="action" id="p-save">Set priority</button><button type="button" class="ghost" id="p-cancel">Cancel</button>', function (root) {
      wireRadios(root);
      $('p-cancel').addEventListener('click', HB.closeForm);
      $('p-save').addEventListener('click', function () {
        var rooms = $('p-rooms').value.split(/[\s,]+/).map(function (x) { return x.trim(); }).filter(Boolean), err = $('p-err'), btn = this;
        if (!rooms.length) { err.textContent = 'Enter at least one room number'; return; }
        var known = O.roomList || [], bad = known.length ? rooms.filter(function (r) { return known.indexOf(r) < 0; }) : [];
        if (bad.length) { err.textContent = 'Not a room on the housekeeping list: ' + bad.join(', '); return; }
        var reason = [radioVal(root, 'why'), $('p-note').value.trim()].filter(Boolean).join(' — '), date = today(), now = nowIso(), by = HB.me().first;
        btn.disabled = true; btn.textContent = 'Setting…';
        firestore().then(function (d) {
          return Promise.all(rooms.map(function (room) {
            var ref = d.collection('hoshouse_rooms').doc(date + '__' + room);
            return ref.get().then(function (s) {
              var patch = { urgent: true, priorityNote: reason, priorityBy: by, priorityAt: now, updatedAt: now };
              if (!s.exists) { patch.date = date; patch.room = String(room); patch.status = 'pending'; patch.type = 'Departure'; patch.notes = reason; patch.createdAt = now; }
              return ref.set(patch, { merge: true }).then(function () { return s.exists ? (s.data() || {}).housekeeper : null; });
            });
          }));
        }).then(function (hks) {
          var ids = HK_ALERT.slice(); hks.forEach(function (h) { if (h && ids.indexOf(h) < 0) ids.push(h); });
          notify({ event: 'message', userIds: ids, title: (rooms.length > 1 ? 'Priority rooms ' : 'Priority room ') + rooms.join(', '), body: reason || 'Please prioritise.', url: '/hoshouse.html', urgent: true, kind: 'urgent' });
          HB.closeForm(); toast(rooms.join(', ') + ' set to priority');
        }).catch(function (e) { btn.disabled = false; btn.textContent = 'Set priority'; err.textContent = 'Couldn’t save: ' + (e && e.message || 'check your signal'); });
      });
    });
  }
  function leastLoadedHK() {
    var load = {};
    (O.rooms || []).forEach(function (v) {
      var hk = v.housekeeper; if (!hk) return;
      load[hk] = load[hk] || { name: v.housekeeperName || hk, todo: 0, total: 0 }; load[hk].total++;
      var st = String(v.status || '').toLowerCase(); if (st !== 'done' && st !== 'blocked') load[hk].todo++;
    });
    var ids = Object.keys(load); if (!ids.length) return null;
    ids.sort(function (a, b) { return (load[a].todo - load[b].todo) || (load[a].total - load[b].total); });
    return { id: ids[0], name: load[ids[0]].name };
  }
  function reqForm() {
    HB.openForm('<h3>Log a guest request</h3><p class="fsub">Goes to the housekeeper with the fewest rooms left today, the same as a request logged at reception.</p>' +
      '<label class="fl">Room' + roomsField('r-room', false) + '</label>' +
      '<div class="fl">What they need<div class="chipset" id="r-types">' + REQ_TYPES.map(function (t) { return '<button type="button" data-t="' + t.id + '">' + t.label + '</button>'; }).join('') + '</div></div>' +
      '<label class="fl">How many<input id="r-qty" type="number" min="1" max="20" value="1" inputmode="numeric"></label>' +
      '<label class="fl">Details (optional)<input id="r-detail" type="text" placeholder="Two extra bath towels"></label>' +
      '<div class="fl">Priority' + radios('rprio', [['normal', 'Normal'], ['urgent', 'Urgent']], 'normal') + '</div>' +
      '<div class="ferr" id="r-err"></div><button type="button" class="action" id="r-save">Send to housekeeping</button><button type="button" class="ghost" id="r-cancel">Cancel</button>', function (root) {
      wireRadios(root);
      Array.prototype.forEach.call(root.querySelectorAll('#r-types button'), function (b) { b.addEventListener('click', function () { b.classList.toggle('on'); }); });
      $('r-cancel').addEventListener('click', HB.closeForm);
      $('r-save').addEventListener('click', function () {
        var room = $('r-room').value.trim(), err = $('r-err'), btn = this;
        var picked = Array.prototype.map.call(root.querySelectorAll('#r-types button.on'), function (b) { return b.getAttribute('data-t'); });
        if (!room) { err.textContent = 'Enter the room number'; return; }
        if ((O.roomList || []).length && O.roomList.indexOf(room) < 0) { err.textContent = 'Room ' + room + ' isn’t on the housekeeping list'; return; }
        if (!picked.length) { err.textContent = 'Pick what they need'; return; }
        var qty = Math.max(1, Math.min(20, +$('r-qty').value || 1));
        var items = picked.map(function (id) { var t = REQ_TYPES.filter(function (x) { return x.id === id; })[0]; return { type: id, label: t.label, qty: qty }; });
        var summary = items.map(function (it) { return (it.qty > 1 ? it.qty + '× ' : '') + it.label; }).join(', ');
        var hk = leastLoadedHK(), now = nowIso(), id = 'req_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
        var doc = { id: id, room: room, items: items, typeLabel: summary, type: items[0].type, detail: $('r-detail').value.trim(), priority: radioVal(root, 'rprio') || 'normal',
          status: 'pending', source: 'reception', loggedBy: HB.me().first + ' (Host)', createdAt: now, updatedAt: now,
          assignedTo: hk ? hk.id : '', assignedName: hk ? hk.name : '', autoAssigned: !!hk, startedAt: null, completedAt: null, completedBy: '' };
        btn.disabled = true; btn.textContent = 'Sending…';
        firestore().then(function (d) { return d.collection('hoshouse_requests').doc(id).set(doc); }).then(function () {
          HB.closeForm(); toast('Request logged' + (hk ? ' → ' + String(hk.name).split(' ')[0] : ''));
        }).catch(function (e) { btn.disabled = false; btn.textContent = 'Send to housekeeping'; err.textContent = 'Couldn’t send: ' + (e && e.message || 'check your signal'); });
      });
    });
  }


  /* ================= HOSDESK (reception) ================= */
  var D = { subs: false, so: {}, notes: null, parcels: null, keys: null, err: null };
  var SO_TASKS = [{ key: 'music', label: 'Music on', by: '07:15', dl: [7, 15] }, { key: 'arrivals', label: 'Arrivals allocated', by: '09:00', dl: [9, 0] }, { key: 'checkout', label: 'Check-outs chased', by: '11:30', dl: [11, 30] }];
  var SHIFT_LABEL = { early: 'Early', late: 'Late', night: 'Night' };
  function deskSub() {
    if (D.subs) return; D.subs = true;
    firestore().then(function (d) {
      [0, -1, -2].forEach(function (i) {
        var day = HB.shift(today(), i);
        d.collection('hosshift_ops').doc(day).onSnapshot(function (s) { D.so[day] = s.exists ? (s.data() || {}) : {}; repaint('ops'); }, function () { D.so[day] = {}; });
      });
      d.collection('hosnotes').onSnapshot(function (qs) { D.notes = qs.docs.map(function (x) { var v = x.data() || {}; v._id = x.id; return v; }); repaint('ops'); }, function () { D.notes = []; repaint('ops'); });
      d.collection('hoshouse_deliveries').where('collected', '==', false).onSnapshot(function (qs) { D.parcels = qs.docs.map(function (x) { return x.data() || {}; }); repaint('ops'); }, function () { D.parcels = []; repaint('ops'); });
      d.collection('hoshouse_keys').onSnapshot(function (qs) { D.keys = qs.docs.map(function (x) { return x.data() || {}; }); repaint('ops'); }, function () { D.keys = 'blocked'; repaint('ops'); });
    }).catch(function (e) { D.err = e; D.subs = false; repaint('ops'); });
  }
  function hhmm(isoOrTxt) { if (!isoOrTxt) return ''; if (/^\d{1,2}:\d{2}/.test(isoOrTxt)) return isoOrTxt.slice(0, 5); var t = new Date(isoOrTxt); return isNaN(t) ? String(isoOrTxt) : t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }); }
  function renderDesk() {
    if (D.err) return failBox(D.err);
    var t = D.so[today()];
    if (!t || D.notes == null || D.parcels == null || D.keys == null) return loading('Loading Front Desk…');
    var now = HB.londonNow(), mins = now.hour * 60 + (+now.time.slice(3, 5) || 0);
    var checks = SO_TASKS.map(function (k) {
      var c = t[k.key], done = c && (c.at || c.time), over = !done && mins > k.dl[0] * 60 + k.dl[1];
      return '<div class="lrow2"><span class="dot ' + (done ? 'ok' : over ? 'bad' : '') + '"></span><span>' + k.label + '<small class="sub2">by ' + k.by + '</small></span>' +
        (done ? '<b class="up">' + esc(hhmm(c.at || c.time)) + (c.by ? ' · ' + esc(c.by) : '') + '</b>' : over ? '<b class="dn">Overdue</b>' : '<b class="mut">Not yet</b>') + '</div>';
    }).join('');
    var openNotes = D.notes.filter(function (n) { return !n.done; }).sort(function (a, b) { return (b.important ? 1 : 0) - (a.important ? 1 : 0) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    var keysOut = [];
    if (Array.isArray(D.keys)) {
      var latest = {};
      D.keys.slice().sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); }).forEach(function (r) { if (r.key && !latest[r.key]) latest[r.key] = r; });
      keysOut = Object.keys(latest).map(function (k) { return latest[k]; }).filter(function (r) { return r.action === 'issue'; });
    }
    var hand = [];
    [0, -1, -2].forEach(function (i) {
      var day = HB.shift(today(), i), doc = D.so[day] || {};
      (doc.handoverNotes || []).forEach(function (n) { hand.push({ day: day, shift: n.shift || 'late', text: n.text, by: n.by, at: n.at }); });
    });
    hand.sort(function (a, b) { return a.day !== b.day ? (a.day < b.day ? 1 : -1) : String(b.at || '').localeCompare(String(a.at || '')); });
    var overdue = SO_TASKS.filter(function (k) { var c = t[k.key]; return !(c && (c.at || c.time)) && mins > k.dl[0] * 60 + k.dl[1]; }).length;
    var h = '<div class="stats">' + stat(3 - SO_TASKS.filter(function (k) { var c = t[k.key]; return !(c && (c.at || c.time)); }).length + '/3', 'Shift checks', overdue ? 'red' : 'green', 'go:d-checks') +
      stat(openNotes.length, 'Open notes', openNotes.some(function (n) { return n.important; }) ? 'red' : 'navy', 'go:d-notes') + stat(D.parcels.length, 'Parcels in', D.parcels.length ? 'amber' : '', 'go:d-parcels') + '</div>';
    h += '<h2 class="bsec" id="d-checks">Today’s shift checks</h2><div class="card list">' + checks + '</div>';
    h += '<h2 class="bsec">Handover</h2>' + (hand.length ? '<div class="card list">' + hand.slice(0, 12).map(function (n) {
      return '<div class="job' + tapAttr('hand', n) + '"><div class="jt"><b>' + HB.labelShort(n.day) + ' · ' + (SHIFT_LABEL[n.shift] || cap(n.shift)) + '</b><span class="age">' + esc(n.by || '') + '</span></div><div class="jm pre">' + esc(n.text || '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No handover notes in the last three days.</div>');
    h += '<h2 class="bsec" id="d-notes">Notes and issues · ' + openNotes.length + '</h2>' + (openNotes.length ? '<div class="card list">' + openNotes.slice(0, 20).map(function (n) {
      return '<div class="job' + tapAttr('note', n) + '"><div class="jt"><b>' + (n.important ? '<span class="flag">Important</span> ' : '') + esc(n.text || '') + '</b></div><div class="jm">' + esc(n.from || '') + (n.to && n.to !== 'Everyone' ? ' to ' + esc(n.to) : ' to everyone') + (n.createdAt ? ' · ' + ageTxt(ageH(n.createdAt)) + ' ago' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No open notes.</div>');
    h += '<h2 class="bsec" id="d-parcels">Parcels waiting · ' + D.parcels.length + '</h2>' + (D.parcels.length ? '<div class="card list">' + D.parcels.sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); }).slice(0, 20).map(function (p) {
      return '<div class="lrow2' + tapAttr('parcel', p) + '"><span><b>' + esc(p.forWho || 'Unnamed') + '</b></span><span class="m">' + esc([p.dept, p.location, p.size].filter(Boolean).join(' · ')) + '</span><span class="age">' + ageTxt(ageH(p.createdAt)) + '</span></div>';
    }).join('') + '</div>' : '<div class="empty">No parcels waiting to be collected.</div>');
    h += '<h2 class="bsec">Master keys</h2>' + (D.keys === 'blocked' ? '<div class="note warn">The master key log can’t be read: the database rules don’t allow it yet. This is part of the rules clean-up.</div>' :
      keysOut.length ? '<div class="card list">' + keysOut.map(function (r) {
        var a = ageH(r.at);
        return '<div class="lrow2' + tapAttr('key', r) + '"><span><b>' + esc(r.key) + '</b></span><span class="m">Out with ' + esc(r.person || '?') + (r.by ? ', issued by ' + esc(r.by) : '') + '</span><span class="age' + (a >= 12 ? ' over' : '') + '">' + ageTxt(a) + '</span></div>';
      }).join('') + '</div>' : '<div class="empty">All master keys are in.</div>');
    return h + '<div class="foot-note">Live from the Front Desk (HosDesk) shift checks, notes, and the parcel and key logs.</div>';
  }

  function wireOps() {
    var b;
    if ((b = $('raise-job'))) b.addEventListener('click', raiseJobForm);
    if ((b = $('hk-prio'))) b.addEventListener('click', prioForm);
    if ((b = $('hk-req'))) b.addEventListener('click', reqForm);
  }
  function scrollTo(id) { var el = $(id); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' }); }
  /* For the Performance alerts: open, urgent and over-24-hour HosFIX jobs (starts listening if not already). */
  HB.rotaDay = function () { return R.day || today(); };
  HB.maintCounts = function () {
    subscribe(); if (!O.jobs) return null;
    var open = O.jobs.filter(isOpenJob);
    return { open: open.length, urgent: open.filter(function (j) { return j.priority === 'urgent'; }).length,
      over: open.filter(function (j) { var a = ageH(j.createdAt); return a != null && a >= 24; }).length };
  };
  HB.register('maint', { render: function (host) { subscribe(); REG = {}; host.innerHTML = O.err && !O.jobs ? failBox(O.err) : renderMaint(); wireOps();
    wireTaps(host, function (f) { O.mf = O.mf === f ? 'open' : f; HB.paint(); }); } });
  HB.register('hk', { render: function (host) { subscribe(); REG = {}; host.innerHTML = O.err && !O.rooms ? failBox(O.err) : renderHK(); wireOps();
    wireTaps(host, function (f) { if (f === 'req') { O.hf = ''; HB.paint(); setTimeout(function () { scrollTo('hk-reqs'); }, 60); return; } O.hf = O.hf === f ? '' : f; HB.paint(); }); } });
  HB.register('desk', { render: function (host) { deskSub(); REG = {}; host.innerHTML = renderDesk(); wireTaps(host, function (f) { if (/^go:/.test(f)) scrollTo(f.slice(3)); }); } });
  HB._opsStart = function () { subscribe(); deskSub(); rotaSub(); };

  /* ================= ROTA ================= */
  var R = { doc: null, err: null, day: null, filter: 'on', subs: false };
  function rotaSub() {
    if (R.subs) return; R.subs = true;
    firestore().then(function (d) {
      d.collection('hospro_public').doc('rota').onSnapshot(function (s) { R.doc = s.exists ? (s.data() || {}) : { staff: [], rota: {} }; repaint('rota'); },
        function (e) { R.err = e; repaint('rota'); });
    }).catch(function (e) { R.err = e; R.subs = false; repaint('rota'); });
  }
  function cellOf(date, sid) { return R.doc && R.doc.rota && R.doc.rota[date] ? R.doc.rota[date][sid] : null; }
  function shiftOf(date, sid) { var c = cellOf(date, sid); if (c && typeof c === 'object') c = c.shift; return c || null; }
  function deptOn(date, s) { var c = cellOf(date, s.id); return (c && typeof c === 'object' && c.dept) || s.dept; }
  function kind(v) { v = String(v || '').toLowerCase(); if (!v || v === 'off') return 'off'; if (LEAVE.indexOf(v) >= 0) return 'leave'; return 'work'; }
  function normShift(v) { v = String(v || '').trim(); if (!v) return 'off'; var low = v.toLowerCase(); if (low === 'unavailable') return 'off'; if (LEAVE.indexOf(low) >= 0) return low; return v.replace(/–|—/g, '-').replace(/\s{2,}/g, ' & '); }
  function depts() {
    var ds = (R.doc.depts && R.doc.depts.length) ? R.doc.depts.map(function (d) { return d.id; }) : DORDER.slice();
    (R.doc.staff || []).forEach(function (s) { if (s.dept && ds.indexOf(s.dept) < 0) ds.push(s.dept); });
    DORDER.forEach(function (d) { if (ds.indexOf(d) < 0) ds.push(d); });
    return ds;
  }
  function deptName(id) { var d = (R.doc.depts || []).filter(function (x) { return x.id === id; })[0]; return (d && d.name) || DLABEL[id] || cap(id); }

  function renderRota(host) {
    rotaSub();
    if (R.err && !R.doc) { host.innerHTML = failBox(R.err); return; }
    if (!R.doc) { host.innerHTML = loading('Loading the rota…'); return; }
    var day = R.day || today(), staff = R.doc.staff || [], canEdit = !!(HB.me() && HB.me().rotaEdit);
    var week = '';
    for (var i = -3; i <= 3; i++) {
      var d = HB.shift(day, i), on = staff.filter(function (s) { return kind(shiftOf(d, s.id)) === 'work'; }).length;
      week += '<button type="button" class="wd' + (d === day ? ' on' : '') + (d === today() ? ' today' : '') + '" data-d="' + d + '"><span>' + HB.labelShort(d).split(' ')[0] + '</span><b>' + HB.labelShort(d).split(' ')[1] + '</b><em>' + on + ' on</em></button>';
    }
    var totalOn = 0, totalLeave = 0, sections = '';
    depts().forEach(function (dep) {
      var people = staff.filter(function (s) { return deptOn(day, s) === dep; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
      if (!people.length) return;
      var rows = people.map(function (s) { var v = shiftOf(day, s.id) || 'off'; return { s: s, v: v, k: kind(v) }; });
      var on = rows.filter(function (r) { return r.k === 'work'; }).length, lv = rows.filter(function (r) { return r.k === 'leave'; }).length;
      totalOn += on; totalLeave += lv;
      var shown = R.filter === 'on' ? rows.filter(function (r) { return r.k !== 'off'; }) : R.filter === 'all' ? rows : rows.filter(function (r) { return r.k === R.filter; });
      if (R.dept && dep !== R.dept && deptName(dep) !== R.dept) return;
      sections += '<div class="card"><div class="gh"><b>' + esc(deptName(dep)) + '</b><span>' + on + ' on' + (lv ? ' · ' + lv + ' leave' : '') + '</span></div>' +
        (shown.length ? shown.map(function (r) {
          var moved = deptOn(day, r.s) !== r.s.dept;
          return '<button type="button" class="rrow' + (canEdit ? ' edit' : '') + '" data-sid="' + esc(r.s.id) + '"><span class="rn">' + esc(r.s.name) + '<small>' + esc(r.s.role || '') + (moved ? (r.s.role ? ' · ' : '') + 'covering from ' + esc(deptName(r.s.dept)) : '') + '</small></span>' +
            '<span class="rs ' + r.k + '">' + esc(r.k === 'off' ? 'Off' : cap(r.v)) + '</span></button>';
        }).join('') : '<div class="bs2">Nobody on</div>') + '</div>';
    });
    var cost = HB._S.cost[day]; if (!cost) HB.loadCost(day);
    var costHtml = '';
    if (cost && !cost.error) {
      var mx = cost.depts.length ? cost.depts[0].cost : 1;
      costHtml = '<div class="card costc"><div class="gh tap" role="button" tabindex="0" data-op="' + reg('week', cost) + '"><b>Staff cost · ' + HB.labelShort(day) + '</b><span>' + HB.fmtGBP(cost.total.cost) + ' <i class="chev">›</i></span></div>' +
        cost.depts.map(function (d) { return '<div class="brow tap' + (R.dept === d.dept ? ' sel' : '') + '" role="button" tabindex="0" data-f="dept:' + esc(d.dept) + '"><div class="bt"><span>' + esc(d.name) + ' · ' + d.people + ' on · ' + d.hours + 'h</span><b>' + HB.fmtGBP(d.cost) + '</b></div>' + HB.bar(d.cost, mx, 'c3') + '</div>'; }).join('') +
        '<div class="bs2" style="padding-top:8px">' + cost.total.people + ' people · ' + cost.total.hours + ' hours. Week of ' + HB.labelShort(cost.week[0].date) + ': ' + HB.fmtGBP(cost.weekTotal) + '.' +
        (cost.total.noRate ? ' ' + cost.total.noRate + ' rostered without a pay rate, so not costed.' : '') + ' Rostered shifts × pay rate; excludes employer NI, pension and holiday pay.</div></div>';
    } else if (cost && cost.error) costHtml = '<div class="note">' + esc(cost.error) + '</div>';
    var attHtml = day <= today() && HB.attendCard ? HB.attendCard(day, true) : '';
    var dayCells = R.doc.rota && R.doc.rota[day] ? Object.keys(R.doc.rota[day]).length : 0;
    var noRota = dayCells ? '' : '<div class="note warn">No shifts have been published to the live rota for ' + esc(HB.labelShort(day)) + '. Publish the week from the main menu’s Weekly Rota, or approve the HOD rotas, and it appears here straight away.</div>';
    host.innerHTML = '<div class="daynav"><button type="button" id="rd-prev" aria-label="Previous day">‹</button><div><b>' + HB.labelDay(day) + '</b><small>' + (day === today() ? 'Today' : '<a href="#" id="rd-today">Back to today</a>') + '</small></div><button type="button" id="rd-next" aria-label="Next day">›</button></div>' +
      '<div class="week">' + week + '</div>' +
      noRota + costHtml + attHtml + '<div class="stats three">' + stat(totalOn, 'Working', 'navy', 'k:work', R.filter === 'work') + stat(totalLeave, 'On leave', totalLeave ? 'amber' : '', 'k:leave', R.filter === 'leave') + stat(staff.length - totalOn - totalLeave, 'Off', '', 'k:off', R.filter === 'off') + '</div>' +
      (R.dept ? '<div class="bs2" style="margin:0 4px 8px">Showing ' + esc(deptName(R.dept)) + ' only · <a href="#" id="rd-alld">show every department</a></div>' : '') +
      HB.seg('rfilter', [['on', 'Working and leave'], ['all', 'Everyone']], R.filter === 'all' ? 'all' : 'on') + sections +
      '<div class="foot-note">' + (canEdit ? 'Tap a name to change their shift. Changes go straight to the live rota and staff see them on My Rota.' : 'View only.') + (R.doc.updated ? ' Rota last updated ' + new Date(R.doc.updated).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : '') + '</div>';
    $('rd-prev').addEventListener('click', function () { R.day = HB.shift(day, -1); HB.paint(); });
    $('rd-next').addEventListener('click', function () { R.day = HB.shift(day, 1); HB.paint(); });
    var tb = $('rd-today'); if (tb) tb.addEventListener('click', function (e) { e.preventDefault(); R.day = null; HB.paint(); });
    Array.prototype.forEach.call(host.querySelectorAll('.wd'), function (b) { b.addEventListener('click', function () { R.day = b.getAttribute('data-d'); HB.paint(); }); });
    HB.segWire('rfilter', function (k) { R.filter = k; HB.paint(); });
    Array.prototype.forEach.call(host.querySelectorAll('[data-go]'), function (x) { x.addEventListener('click', function () { HB.attDay = day; HB._S.attDay = day; HB.setView(x.getAttribute('data-go')); }); });
    Array.prototype.forEach.call(host.querySelectorAll('[data-drill]'), function (x) { x.addEventListener('click', function () { HB.openDrill(x.getAttribute('data-drill')); }); });
    var ad = $('rd-alld'); if (ad) ad.addEventListener('click', function (e) { e.preventDefault(); R.dept = null; HB.paint(); });
    wireTaps(host, function (f) {
      if (/^k:/.test(f)) { var k = f.slice(2); R.filter = R.filter === k ? 'on' : k; }
      else if (/^dept:/.test(f)) { var d = f.slice(5); R.dept = R.dept === d ? null : d; }
      HB.paint();
    });
    if (canEdit) Array.prototype.forEach.call(host.querySelectorAll('.rrow.edit'), function (b) { b.addEventListener('click', function () { editShift(day, b.getAttribute('data-sid')); }); });
  }

  function editShift(day, sid) {
    var s = (R.doc.staff || []).filter(function (x) { return x.id === sid; })[0]; if (!s) return;
    var cur = normShift(shiftOf(day, sid) || 'off'), curDept = deptOn(day, s);
    var deptOpts = depts().map(function (d) { return '<option value="' + esc(d) + '"' + (d === curDept ? ' selected' : '') + '>' + esc(deptName(d)) + '</option>'; }).join('');
    function shiftChips(dep) { return (SHIFTS[dep] || []).concat(LEAVE).map(function (o) { return '<button type="button" data-v="' + esc(o) + '" class="' + (o === cur ? 'on' : '') + '">' + esc(cap(o)) + '</button>'; }).join(''); }
    HB.openForm('<h3>' + esc(s.name) + '</h3><p class="fsub">' + esc(s.role || '') + ' · ' + HB.labelDay(day) + '<br>Now: <b>' + esc(cap(cur)) + '</b> in ' + esc(deptName(curDept)) + '</p>' +
      '<label class="fl">Department<select id="sh-dept">' + deptOpts + '</select></label>' +
      '<div class="fl" id="sh-scope-wrap" style="display:none">Move them' + radios('scope', [['day', 'Just this day'], ['perm', 'From now on']], 'day') + '</div>' +
      '<div class="fl">Shift<div class="chipset" id="sh-opts">' + shiftChips(curDept) + '</div></div>' +
      '<label class="fl">Or type a shift<input id="sh-custom" type="text" placeholder="09:00-17:00" value="' + ((SHIFTS[curDept] || []).concat(LEAVE).indexOf(cur) < 0 ? esc(cur) : '') + '"></label>' +
      '<div class="ferr" id="sh-err"></div><button type="button" class="action" id="sh-save">Save to live rota</button><button type="button" class="ghost" id="sh-cancel">Cancel</button>', function (root) {
      wireRadios(root);
      var picked = cur;
      function wireChips() {
        Array.prototype.forEach.call(root.querySelectorAll('#sh-opts button'), function (b) {
          b.addEventListener('click', function () { Array.prototype.forEach.call(root.querySelectorAll('#sh-opts button'), function (o) { o.classList.remove('on'); }); b.classList.add('on'); picked = b.getAttribute('data-v'); $('sh-custom').value = ''; });
        });
      }
      wireChips();
      $('sh-dept').addEventListener('change', function () {
        $('sh-scope-wrap').style.display = this.value !== s.dept ? '' : 'none';
        $('sh-opts').innerHTML = shiftChips(this.value); wireChips();
      });
      if (curDept !== s.dept) $('sh-scope-wrap').style.display = '';
      $('sh-cancel').addEventListener('click', HB.closeForm);
      $('sh-save').addEventListener('click', function () {
        var typed = $('sh-custom').value.trim(), v = normShift(typed || picked || 'off'), err = $('sh-err'), btn = this;
        var dep = $('sh-dept').value, scope = radioVal(root, 'scope') || 'day';
        if (typed && kind(v) === 'work' && !/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/.test(v)) { err.textContent = 'Type a shift like 09:00-17:00'; return; }
        var perm = dep !== s.dept && scope === 'perm';
        var dayDept = perm ? null : (dep !== s.dept ? dep : null);
        if (v === cur && dep === curDept && !perm) { HB.closeForm(); return; }
        var cell = dayDept ? { shift: v, dept: dayDept } : v;
        btn.disabled = true; btn.textContent = 'Saving…';
        var me = HB.me(), now = nowIso();
        var edit = { by: me.name, at: now, date: day, staff: s.name, from: cur, to: v, via: 'Host' };
        if (dep !== curDept) { edit.fromDept = curDept; edit.toDept = dep; edit.deptScope = perm ? 'permanent' : 'day'; }
        firestore().then(function (d) {
          var args = [new firebase.firestore.FieldPath('rota', day, sid), cell, 'updated', now, 'lastEdit', edit];
          if (perm) {
            var staff = (R.doc.staff || []).map(function (x) { return x.id === sid ? Object.assign({}, x, { dept: dep }) : x; });
            args.push('staff', staff);
          }
          var ref = d.collection('hospro_public').doc('rota');
          return ref.update.apply(ref, args);
        }).then(function () {
          HB.closeForm();
          toast(s.name.split(' ')[0] + ': ' + cap(v) + ' on ' + HB.labelShort(day) + (dep !== curDept ? ' in ' + deptName(dep) + (perm ? ' from now on' : '') : ''));
        }).catch(function (e) { btn.disabled = false; btn.textContent = 'Save to live rota'; err.textContent = 'Couldn’t save: ' + (e && e.message || 'check your signal'); });
      });
    });
  }
  HB.register('rota', { render: renderRota });

  /* ================= STAFF DIRECTORY =================
     People from the live rota (name, role, department, today's shift) joined to the HosHouse / HosDesk
     staff directory (hoshouse_staffdir: mobile numbers). Search, department filter, who's on now, call/text/WhatsApp. */
  var SD = { phones: null, err: null, dept: '', subs: false };
  function staffDirSub() {
    if (SD.subs) return; SD.subs = true;
    firestore().then(function (d) {
      d.collection('hoshouse_staffdir').onSnapshot(function (qs) { SD.phones = {}; (qs.docs || []).forEach(function (doc) { var x = doc.data() || {}; SD.phones[doc.id] = { phone: String(x.phone || '').trim(), name: x.name || '', dept: x.dept || '' }; }); repaint(); },
        function (e) { SD.err = e; SD.phones = SD.phones || {}; repaint(); });
    }).catch(function (e) { SD.err = e; SD.subs = false; SD.phones = SD.phones || {}; repaint(); });
  }
  function mins(t) { var m = /^(\d{1,2}):?(\d{2})/.exec(String(t || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function shiftSpan(v) { var m = /(\d{1,2}:?\d{2})\s*-\s*(\d{1,2}:?\d{2})/.exec(String(v || '')); if (!m) return null; var a = mins(m[1]), b = mins(m[2]); if (a == null || b == null) return null; if (b <= a) b += 1440; return [a, b]; }
  function nowState(sid) {
    var d = today(), v = shiftOf(d, sid), k = kind(v), n = HB.londonNow(), nm = mins(n.time) || 0;
    var y = shiftOf(HB.shift(d, -1), sid), ys = kind(y) === 'work' ? shiftSpan(y) : null;
    if (ys && ys[1] > 1440 && nm < ys[1] - 1440) return { on: true, txt: 'On now · ' + normShift(y), cls: 'green' };
    if (k === 'off') return { on: false, txt: 'Off today', cls: 'grey' };
    if (k === 'leave') return { on: false, txt: cap(normShift(v)), cls: 'amber' };
    var sp = shiftSpan(v);
    if (!sp) return { on: false, txt: normShift(v), cls: 'grey' };
    if (nm >= sp[0] && nm < sp[1]) return { on: true, txt: 'On now · ' + normShift(v), cls: 'green' };
    if (nm < sp[0]) return { on: false, txt: 'Later · ' + normShift(v), cls: 'blue' };
    return { on: false, txt: 'Done · ' + normShift(v), cls: 'grey' };
  }
  function ukMobile(p) { var d = String(p || '').replace(/[^\d+]/g, ''); if (!d) return null; if (d.indexOf('+') === 0) return d.slice(1); if (d.indexOf('00') === 0) return d.slice(2); if (d.charAt(0) === '0') return '44' + d.slice(1); return d; }
  function telLinks(phone, big) {
    var w = ukMobile(phone); if (!w) return '<span class="sd-nonum">No number saved</span>';
    return '<span class="sd-acts' + (big ? ' big' : '') + '"><a class="sd-a" href="tel:' + esc(phone.replace(/\s+/g, '')) + '">Call</a><a class="sd-a" href="sms:' + esc(phone.replace(/\s+/g, '')) + '">Text</a><a class="sd-a wa" href="https://wa.me/' + esc(w) + '" target="_blank" rel="noopener">WhatsApp</a></span>';
  }
  function staffDetail(s) {
    var ph = (SD.phones || {})[s.id] || {}, d0 = today(), rows = [];
    for (var i = 0; i < 7; i++) { var d = HB.shift(d0, i), v = shiftOf(d, s.id); rows.push('<div class="dr"><div class="dt"><span>' + esc(HB.labelShort(d)) + '</span><b>' + esc(v ? normShift(v) : '–') + '</b></div></div>'); }
    return '<h3>' + esc(s.name) + '</h3><div class="fsub">' + esc([s.role, deptName(s.dept)].filter(Boolean).join(' · ')) + '</div>' +
      (ph.phone ? '<div class="sd-phone">' + esc(ph.phone) + '</div>' + telLinks(ph.phone, true) : '<div class="note">No mobile number is saved for ' + esc(s.name.split(' ')[0]) + '. Add it in the HosDesk / HosHouse staff list and it appears here.</div>') +
      '<h2 class="bsec">This week</h2><div class="dl">' + rows.join('') + '</div>' + (s.staffCode ? '<div class="foot-note">HosTIME code ' + esc(s.staffCode) + '</div>' : '');
  }
  function renderStaff(host) {
    rotaSub(); staffDirSub();
    if (R.err && !R.doc) { host.innerHTML = failBox(R.err); return; }
    if (!R.doc || !SD.phones) { host.innerHTML = loading('Loading the staff directory…'); return; }
    var staff = (R.doc.staff || []).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    var st = {}, onNow = 0, withPh = 0;
    staff.forEach(function (s) { st[s.id] = nowState(s.id); if (st[s.id].on) onNow++; if (ukMobile((SD.phones[s.id] || {}).phone)) withPh++; });
    var ds = depts().filter(function (d) { return staff.some(function (s) { return s.dept === d; }); });
    var h = '<div class="stats">' + HB.kpiStat(staff.length, 'People', 'navy') + HB.kpiStat(onNow, 'On now', onNow ? 'green' : '') + HB.kpiStat(withPh, 'With a number', '') + '</div>';
    h += '<input type="search" id="sd-q" class="sd-q" placeholder="Search by name or role" autocomplete="off">';
    h += '<div class="seg sd-depts" id="sd-dept"><button type="button" data-k="" class="' + (SD.dept === '' ? 'on' : '') + '">All</button><button type="button" data-k="_on" class="' + (SD.dept === '_on' ? 'on' : '') + '">On now</button>' +
      ds.map(function (d) { return '<button type="button" data-k="' + esc(d) + '" class="' + (SD.dept === d ? 'on' : '') + '">' + esc(deptName(d)) + '</button>'; }).join('') + '</div>';
    var groups = SD.dept === '_on' ? [['_on', 'On now']] : (SD.dept ? [[SD.dept, deptName(SD.dept)]] : ds.map(function (d) { return [d, deptName(d)]; }));
    groups.forEach(function (g) {
      var list = staff.filter(function (s) { return g[0] === '_on' ? st[s.id].on : s.dept === g[0]; });
      if (!list.length) return;
      h += '<h2 class="bsec sd-g">' + esc(g[1]) + ' <small>' + list.length + '</small></h2><div class="card sd-list">' + list.map(function (s) {
        var ph = (SD.phones[s.id] || {}).phone, x = st[s.id];
        return '<div class="sd-row" role="button" tabindex="0" data-sid="' + esc(s.id) + '" data-n="' + esc((s.name + ' ' + (s.role || '')).toLowerCase()) + '"><span class="sd-n">' + esc(s.name) + '<small>' + esc(s.role || '') + '</small><span class="pill ' + x.cls + '">' + esc(x.txt) + '</span></span>' + telLinks(ph) + '</div>';
      }).join('') + '</div>';
    });
    h += '<div class="foot-note">Names and roles from the live rota; mobile numbers from the HosDesk / HosHouse staff list' + (SD.err ? ' (the numbers couldn’t be read just now)' : '') + '. For the directors only: please don’t share numbers outside the hotel.</div>';
    host.innerHTML = h;
    var q = host.querySelector('#sd-q');
    if (SD.q) q.value = SD.q;
    function filt() { var t = (q.value || '').trim().toLowerCase(); SD.q = q.value; Array.prototype.forEach.call(host.querySelectorAll('.sd-row'), function (r) { r.style.display = !t || r.getAttribute('data-n').indexOf(t) >= 0 ? '' : 'none'; }); }
    q.addEventListener('input', filt); filt();
    HB.segWire('sd-dept', function (k) { SD.dept = k; HB.paint(); });
    Array.prototype.forEach.call(host.querySelectorAll('.sd-row'), function (r) {
      r.addEventListener('click', function (e) { if (e.target.closest('a')) return; var s = staff.filter(function (x) { return x.id === r.getAttribute('data-sid'); })[0]; if (s) HB.openForm(staffDetail(s)); });
    });
  }
  HB.register('staff', { render: renderStaff });

  /* ================= MORNING ALERTS (push) ================= */
  var FB_VAPID = 'BEBKqO0IojcBixBGbEb8hH-aCuy9J6MwQct5dp08xs6J2CjpPEStpSNoJuDpqHcvWuYpRviNVzfDKy4gQUigQPI';
  var ALERT_TEST = HB.BASE + 'hosbizAlertTest', AKEY = 'hosbiz_alerts', fbMsg = null;
  function myUid() { var u = HB.me(); return u ? u.uid : null; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function isStandalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function alertsOn() { return HB.ls(AKEY) === myUid() && typeof Notification !== 'undefined' && Notification.permission === 'granted'; }
  function withTimeout(p, ms, msg) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error(msg)); }, ms); })]); }
  function messaging() {
    if (fbMsg) return Promise.resolve(fbMsg);
    return firebaseApp().then(function () { return firebase.messaging ? null : loadScript(FB_V + 'firebase-messaging-compat.js'); }).then(function () {
      fbMsg = firebase.messaging();
      fbMsg.onMessage(function (p) { var d = p.data || {}; toast((d.title || 'Host') + (d.body ? ': ' + d.body : '')); });
      return fbMsg;
    });
  }
  function statusText() {
    if (isIOS() && !isStandalone()) return 'To get alerts on iPhone, open this page in Safari, tap Share, then “Add to Home Screen”, and open Host from the new icon.';
    if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) return 'This browser can’t receive alerts.';
    if (Notification.permission === 'denied') return 'Notifications are blocked for Host. Turn them on in your phone’s Settings, then try again.';
    return alertsOn() ? 'Alerts are on for this phone. They arrive at 07:15.' : 'Morning alerts are off on this phone.';
  }
  function paintAlerts() {
    var st = $('s-alert-status'); if (!st) return;
    st.textContent = statusText();
    var can = typeof Notification !== 'undefined' && 'serviceWorker' in navigator && !(isIOS() && !isStandalone()) && Notification.permission !== 'denied';
    $('s-alerts').style.display = can && !alertsOn() ? '' : 'none';
    $('s-alert-test').style.display = alertsOn() ? '' : 'none';
    $('s-alert-preview').style.display = alertsOn() ? '' : 'none';
  }
  function turnOn() {
    var uid = myUid(), btn = $('s-alerts'); if (!uid) return;
    btn.disabled = true; btn.textContent = 'Turning on…';
    Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error('notifications weren’t allowed');
      return withTimeout(navigator.serviceWorker.register('sw.js'), 8000, 'couldn’t install');
    }).then(function (reg) {
      return messaging().then(function (m) { return withTimeout(m.getToken({ vapidKey: FB_VAPID, serviceWorkerRegistration: reg }), 15000, 'push address timed out'); });
    }).then(function (tok) {
      if (!tok) throw new Error('no push address');
      return fetch(FCM_BASE + '/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid, token: tok }) })
        .then(function (r) { if (!r.ok) throw new Error('couldn’t save this phone'); });
    }).then(function () { HB.ls(AKEY, uid); toast('Alerts on. Sending a test…'); sendTest('test'); })
      .catch(function (e) { toast('Alerts not turned on: ' + (e && e.message ? e.message : 'try again')); })
      .then(function () { btn.disabled = false; btn.textContent = 'Turn on morning alerts'; paintAlerts(); });
  }
  function sendTest(mode) {
    var uid = myUid(); if (!uid) return;
    fetch(ALERT_TEST, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: uid, mode: mode }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var sent = 0; ((j && j.results) || []).forEach(function (x) { (Array.isArray(x) ? x : [x]).forEach(function (y) { sent += y.sent || 0; }); });
        if (!j || !j.ok) toast('Alert service not switched on yet');
        else if (!sent) toast('No phone registered for you yet');
        else if (mode === 'preview') toast((j.alerts || []).length + ' alert' + ((j.alerts || []).length === 1 ? '' : 's') + ' sent to this phone');
      }).catch(function () { toast('Alert service not switched on yet'); });
  }
  window.HosAlerts = { on: alertsOn, paint: paintAlerts };
  function wireAlerts() {
    $('s-alerts').addEventListener('click', turnOn);
    $('s-alert-test').addEventListener('click', function () { sendTest('test'); toast('Test alert on its way'); });
    $('s-alert-preview').addEventListener('click', function () { sendTest('preview'); toast('Checking today’s alerts…'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireAlerts); else wireAlerts();

  HB._ops = { O: O, R: R, D: D };
})();
