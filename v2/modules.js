/* HosPRO 2 — what each card opens, and who sees it.
   Icons: Host's set (copied from biz/app.js) plus a few new ones. Nothing secret lives here.
   who: tiers that see it ('director', 'hod', 'supervisor', 'staff'); depts: limits it to departments (omit = all).
   href: where it opens today. Cards that still open an older page say so on Home until they move into HosPRO 2. */
(function (W) {
  var ICON = {
    home: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    today: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    fb: '<path d="M6 3v8a3 3 0 0 0 3 3v7M9 3v8M15 3c-2 2-2 6 0 8v10"/>',
    otb: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    rota: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3 3 0 0 1 0 6M21 20c0-2.6-1.6-4.8-4-5.6"/>',
    desk: '<path d="M4 17h16M6 17a6 6 0 0 1 12 0M12 8V6M10 6h4M3 20h18"/>',
    maint: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    hk: '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M3 18v2M21 18v2"/>',
    sales: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
    stats: '<path d="M3 16a9 9 0 0 1 18 0"/><path d="M12 16l4.2-5"/><circle cx="12" cy="16" r="1.4"/><path d="M3 20h18"/>',
    host: '<path d="M6.3 18.4A8.2 8.2 0 1 1 17.7 18.4"/><circle cx="9.4" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="11" r="1" fill="currentColor" stroke="none"/><path d="M9.2 14.3q2.8 2.3 5.6 0"/>',
    create: '<path d="M12 3l1.9 4.9L19 9.8l-5.1 1.9L12 16.6l-1.9-4.9L5 9.8l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    venue: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M9 11h.01M15 11h.01"/>',
    spa: '<path d="M12 21c-4.5 0-8-3-8-7 3 0 6 1.5 8 4 2-2.5 5-4 8-4 0 4-3.5 7-8 7z"/><path d="M12 18c-2-2.5-2.6-6 0-11 2.6 5 2 8.5 0 11z"/>',
    finance: '<path d="M4 20h16M6 16V10M10 16V6M14 16v-4M18 16V8"/>',
    time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/>',
    gm: '<path d="M9 4h6l1 2h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3z"/><path d="M8 12l2.5 2.5L16 9"/>',
    perf: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/><path d="M15 5h6v6"/>',
    pace: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>',
    comp: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    viz: '<path d="M4 20V4M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/><circle cx="19" cy="8" r="1.2" fill="currentColor" stroke="none"/>',
    report: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 13h7M9 17h5M9 9h3"/>',
    social: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
    events: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>',
    staff: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c.8-2.3 2.5-3.5 4.5-3.5s3.7 1.2 4.5 3.5"/>',
    brand: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-1.4-1.2-1.7-1.2-2.9 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1"/><circle cx="10" cy="7.5" r="1.1"/><circle cx="14.8" cy="7.5" r="1.1"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5"/><path d="M19 5l1.5-1.5"/>',
    train: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 9v6"/>',
    alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
    fire: '<path d="M12 21c-4 0-7-2.8-7-6.6 0-3.2 2.2-5.3 3.6-7.4.4 1.8 1.4 3 2.6 3.6C11 7 12.4 4.6 14.6 3c-.2 2.8 1 4.6 2.4 6.3 1.2 1.5 2 3 2 5.1 0 3.8-3 6.6-7 6.6z"/><path d="M12 21c-1.7 0-3-1.2-3-2.9 0-1.6 1.2-2.5 2-3.6.5 1 1.2 1.5 2 1.7.6.9 1 1.4 1 2 0 1.6-.8 2.8-2 2.8z"/>',
    chef: '<path d="M7 14a4 4 0 0 1-1.2-7.8A5 5 0 0 1 12 3a5 5 0 0 1 6.2 3.2A4 4 0 0 1 17 14"/><path d="M7 14v6h10v-6M7 17h10"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    portal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
    walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2-6 3 3v3M12 15l-1-5 3-2 3 4h3M11 10l-3 2-1 3"/>',
    request: '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 8v4M10 10h4"/>'
  };
  var D = ['director'], ALLSTAFF = ['hod', 'supervisor', 'staff'], LEADS = ['hod', 'supervisor'];
  /* Areas, in the order the brief lists them. */
  var AREAS = [
    { id: 'management', label: 'Management' }, { id: 'rooms', label: 'Rooms' }, { id: 'maintenance', label: 'Maintenance' },
    { id: 'revenue', label: 'Revenue' }, { id: 'fb', label: 'Food and drink' }, { id: 'people', label: 'People' },
    { id: 'safety', label: 'Safety' }, { id: 'leisure', label: 'Leisure' }, { id: 'back', label: 'Back office' }
  ];
  function host(id, label, desc, tint, area) { return { id: 'h-' + id, label: label, desc: desc, tint: tint, icon: id, href: '/biz/#' + id, who: D, area: area, host: true }; }
  var CARDS = [
    /* Directors: Host's screens, signed in already */
    host('gm', 'GM summary', 'The five-minute morning review', 'navy', 'management'),
    host('today', 'Biz', 'Trading, month and last night', 'navy', 'management'),
    host('events', 'Events', 'Functions booked, live from Guestline', 'blue', 'revenue'),
    host('perf', 'Performance', 'Targets, F&amp;B, payroll, events', 'gold', 'management'),
    host('stats', 'Facts', 'Occupancy, ADR, RevPAR, revenue', 'violet', 'management'),
    host('viz', 'Visualise', 'Charts and reports', 'violet', 'management'),
    host('pace', 'Pace', 'Rooms gained since yesterday', 'green', 'revenue'),
    host('comp', 'Comp set', 'Rivals’ rates against ours', 'teal', 'revenue'),
    host('otb', 'Forecast', 'Booked plus pick up', 'green', 'revenue'),
    host('fb', 'F&amp;B', 'Tills, food, covers, discounts', 'claret', 'fb'),
    host('finance', 'Finance', 'P&amp;L, costs and cash', 'navy', 'back'),
    host('sales', 'Sales', 'Functions and group blocks', 'blue', 'revenue'),
    host('venue', 'Events and venue', 'Booked and held, venue tools', 'blue', 'revenue'),
    host('spa', 'Spa', 'Members, visits, classes, income', 'green', 'leisure'),
    host('social', 'Social', 'Facebook and Instagram', 'rose', 'revenue'),
    host('rota', 'Rota', 'Who’s on and what it costs', 'brass', 'people'),
    host('time', 'Attendance', 'Clock-ins and lates', 'teal', 'people'),
    host('staff', 'Staff directory', 'Everyone, who’s on now', 'slate', 'people'),
    host('desk', 'Front desk', 'Shifts, notes, parcels, keys', 'slate', 'rooms'),
    host('maint', 'Maintenance', 'Open jobs, raise a job', 'amber', 'maintenance'),
    host('hk', 'Housekeeping', 'Rooms, priorities, requests', 'plum', 'rooms'),
    host('create', 'Create', 'Brochures, flyers, posts, menus', 'rose', 'revenue'),
    host('brand', 'Brand', 'Logos, guidelines, photos', 'gold', 'revenue'),
    host('host', 'Ask Host', 'Ask anything, by voice or text', 'host', 'management'),
    { id: 'portal', label: 'Current portal', desc: 'The twelve HosPRO modules as they are today', tint: 'slate', icon: 'portal', href: '/#home', who: D, area: 'back' },

    /* Everyone */
    { id: 'clockin', label: 'Clock in or out', desc: 'Start and end your shift', tint: 'teal', icon: 'clock', href: '/hostime.html', who: ALLSTAFF, area: 'people', old: true },
    { id: 'myrota', label: 'My rota', desc: 'Your shifts, leave and attendance', tint: 'brass', icon: 'rota', href: '/myhos/', who: ALLSTAFF, area: 'people', old: true },
    { id: 'report', label: 'Report a problem', desc: 'Something broken or unsafe', tint: 'amber', icon: 'alert', href: '/hosrep.html', who: ALLSTAFF, area: 'maintenance', old: true },
    { id: 'firetrain', label: 'Fire training', desc: 'What to do if the alarm sounds', tint: 'claret', icon: 'fire', href: '/hosfire-training.html', who: ALLSTAFF, area: 'safety', old: true },

    /* Rooms */
    { id: 'rooms', label: 'Rooms to clean', desc: 'Today’s rooms, status and photos', tint: 'plum', icon: 'hk', href: '/hoshouse.html', who: ALLSTAFF, depts: ['housekeeping'], area: 'rooms', old: true },
    { id: 'roomstatus', label: 'Room status', desc: 'Which rooms are ready', tint: 'plum', icon: 'hk', href: '/hoshouse.html', who: LEADS, depts: ['frontoffice'], area: 'rooms', old: true },
    { id: 'hktrain', label: 'Housekeeping training', desc: 'COSHH, room steps, quick recap', tint: 'violet', icon: 'train', href: '/housekeeping/', who: ALLSTAFF, depts: ['housekeeping'], area: 'people', old: true },
    { id: 'desk', label: 'Front desk', desc: 'Handover, staff notes, desk tasks', tint: 'slate', icon: 'desk', href: '/hosdesk-mobile.html', who: ALLSTAFF, depts: ['frontoffice'], area: 'rooms', old: true },
    { id: 'hkask', label: 'Ask housekeeping', desc: 'Send a guest request to a room', tint: 'violet', icon: 'request', href: '/hoshouse-request-v2.html', who: ALLSTAFF, depts: ['frontoffice'], area: 'rooms', old: true },
    { id: 'nightwalk', label: 'Night walk', desc: 'Overnight checks round the hotel', tint: 'navy', icon: 'walk', href: '/nightwalk.html', who: ALLSTAFF, depts: ['frontoffice'], area: 'safety', old: true },

    /* Maintenance */
    { id: 'jobs', label: 'Maintenance jobs', desc: 'Jobs, photos, timers, approvals', tint: 'amber', icon: 'maint', href: '/hosfix.html', who: ALLSTAFF, depts: ['maintenance'], area: 'maintenance', old: true },
    { id: 'jobslead', label: 'Maintenance jobs', desc: 'Jobs raised from your rooms', tint: 'amber', icon: 'maint', href: '/hosfix.html', who: ['hod'], depts: ['housekeeping', 'frontoffice'], area: 'maintenance', old: true },

    /* Safety */
    { id: 'fire', label: 'Fire checks', desc: 'Alarm tests, registers, actions', tint: 'claret', icon: 'fire', href: '/hosfire-mobile.html', who: LEADS, depts: ['maintenance', 'frontoffice'], area: 'safety', old: true },
    { id: 'tasks', label: 'Compliance tasks', desc: 'Scheduled checks and actions', tint: 'rose', icon: 'gm', href: '/tasks.html', who: ['hod'], area: 'safety', old: true },
    { id: 'kitchen', label: 'Kitchen checks', desc: 'Temperatures, cleaning, food log', tint: 'rose', icon: 'chef', href: '/kitchen/', who: ALLSTAFF, depts: ['kitchen'], area: 'safety', old: true },
    { id: 'spachecks', label: 'Spa checks', desc: 'Pool, plant and daily checks', tint: 'green', icon: 'spa', href: '/spa/', who: ALLSTAFF, depts: ['spa'], area: 'safety', old: true },

    /* Food and drink */
    { id: 'hosfb', label: 'F&amp;B', desc: 'Covers, bookings, bar, costing', tint: 'claret', icon: 'fb', href: '/hosfb/', who: LEADS, depts: ['fb', 'kitchen'], area: 'fb', old: true },
    { id: 'academy', label: 'F&amp;B Academy', desc: 'Bronze, Silver and Gold training', tint: 'violet', icon: 'train', href: '/fb/', who: ALLSTAFF, depts: ['fb', 'kitchen'], area: 'people', old: true },

    /* Revenue */
    { id: 'pipeline', label: 'Sales pipeline', desc: 'Enquiries, holds, proposals, contracts', tint: 'blue', icon: 'sales', href: '/#pipeline', who: ALLSTAFF, depts: ['sales'], area: 'revenue', old: true },
    { id: 'payments', label: 'Payments', desc: 'Deposits and balances due', tint: 'navy', icon: 'finance', href: '/#payments', who: LEADS, depts: ['sales'], area: 'revenue', old: true },
    { id: 'marketing', label: 'Marketing', desc: 'Newsletters, social, brochures', tint: 'rose', icon: 'create', href: '/#marketing', who: ALLSTAFF, depts: ['sales'], area: 'revenue', old: true },

    /* Leisure */
    { id: 'spadash', label: 'Spa dashboard', desc: 'Members, visits, classes', tint: 'green', icon: 'spa', href: '/clubright/', who: ['hod'], depts: ['spa'], area: 'leisure', old: true },

    /* People: leads */
    { id: 'deptrota', label: 'Department rota', desc: 'Build and check your team’s week', tint: 'brass', icon: 'otb', href: '/rota-hod.html', who: LEADS, area: 'people', old: true },
    { id: 'rotaok', label: 'Rota approvals', desc: 'Draft rotas waiting for you', tint: 'gold', icon: 'gm', href: '/rota-approve.html', who: ['hod'], area: 'people', old: true },
    { id: 'attend', label: 'Live attendance', desc: 'Who’s in now against the rota', tint: 'teal', icon: 'time', href: '/attendance.html', who: ['hod'], area: 'people', old: true },
    { id: 'team', label: 'Team sign-in', desc: 'Setup codes and PIN resets', tint: 'slate', icon: 'key', href: '#team', who: ['director', 'hod'], area: 'people' }
  ];
  /* Default order on Home, per tier; anything not listed follows in catalogue order.
     After a few days each person's own most-used cards move to the front. */
  var ORDER = {
    director: ['h-gm', 'h-today', 'h-events', 'h-perf', 'h-host', 'h-fb', 'h-otb', 'h-finance', 'h-hk', 'h-maint', 'h-rota', 'h-time', 'team'],
    hod: ['rooms', 'desk', 'jobs', 'pipeline', 'hosfb', 'kitchen', 'deptrota', 'rotaok', 'attend', 'team', 'clockin', 'myrota'],
    supervisor: ['rooms', 'desk', 'jobs', 'pipeline', 'hosfb', 'kitchen', 'clockin', 'deptrota', 'myrota'],
    staff: ['clockin', 'rooms', 'desk', 'jobs', 'kitchen', 'pipeline', 'myrota', 'report']
  };
  function cardsFor(u) {
    return CARDS.filter(function (c) { return c.who.indexOf(u.tier) >= 0 && (!c.depts || c.depts.indexOf(u.dept) >= 0); });
  }
  W.HP2_CATALOGUE = { ICON: ICON, AREAS: AREAS, CARDS: CARDS, ORDER: ORDER, cardsFor: cardsFor };
})(window);
