// HealthSafe prototype logic: sample data, queue engine (numbers, automatic assignment,
// alerts, estimates) and the values each screen shows. Runs entirely in the browser.
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = this.initialState();
    this.setPhoneRef = (el) => { this.phoneEl = el; };
    this.setPortalRef = (el) => { this.portalEl = el; };
  }

  // New screens and pages start at the top instead of keeping the previous scroll position.
  componentDidUpdate() {
    const s = this.state;
    const phoneKey = [s.pScreen, s.pClinicId, s.pDoctorId].join(':');
    const portalKey = [s.view, s.page, s.doctorPage, s.notesTab, s.staffClinicId].join(':');
    const phone = this.phoneEl || document.getElementById('hs-phone-scroll');
    const portal = this.portalEl || document.getElementById('hs-portal-scroll');
    if (phone && this.lastPhoneKey !== undefined && this.lastPhoneKey !== phoneKey) phone.scrollTop = 0;
    if (portal && this.lastPortalKey !== undefined && this.lastPortalKey !== portalKey) portal.scrollTop = 0;
    this.lastPhoneKey = phoneKey;
    this.lastPortalKey = portalKey;
  }

  componentDidMount() {
    // Periodic refresh: updates waiting times and releases skipped patients after their hold.
    this.tick = setInterval(() => this.act(null, true), 20000);
  }

  componentWillUnmount() {
    clearInterval(this.tick);
    clearTimeout(this.toastTimer);
  }

  initialState() {
    const now = Date.now();
    const m = 60000;
    const today = new Date(now).getDay();
    const withToday = (days) => (days.indexOf(today) >= 0 ? days : days.concat([today]));
    const withoutToday = (days) => days.filter(x => x !== today);
    const clinics = [
      { id: 'c1', name: 'Sunrise Family Clinic', address: '12 Maple Avenue, Northside', phone: '03-7781 2200' },
      { id: 'c2', name: 'Greenview Medical Centre', address: '8 Riverside Road, Eastgate', phone: '03-5633 4100' },
      { id: 'c3', name: 'Harmony Health Clinic', address: '41 Station Lane, Westpark', phone: '03-3344 9012' }
    ].map(c => Object.assign(c, { settings: this.defaultSettings() }));
    const doctors = [
      { id: 'd1', clinicId: 'c1', code: 'A', name: 'Dr. Aisha Rahman', specialty: 'General Practitioner', room: 'Room 1', availability: 'available', freeSince: now - 90 * m,
        days: withToday([1, 2, 3, 4, 5]), start: '08:30', end: '17:00', breakStart: '13:00', breakEnd: '14:00', languages: 'English, Malay', years: 12,
        bio: 'Family medicine with a focus on long-term conditions such as diabetes and high blood pressure.' },
      { id: 'd2', clinicId: 'c1', code: 'B', name: 'Dr. Daniel Lim', specialty: 'Paediatrics', room: 'Room 2', availability: 'available', freeSince: now - 90 * m,
        days: withToday([1, 2, 3, 4, 6]), start: '09:00', end: '18:00', breakStart: '13:30', breakEnd: '14:30', languages: 'English, Mandarin, Malay', years: 8,
        bio: "Children's health from newborns to teens, including vaccinations and developmental checks." },
      { id: 'd3', clinicId: 'c1', code: 'C', name: 'Dr. Priya Nair', specialty: 'General Practitioner', room: 'Room 3', availability: 'off_duty', freeSince: 0,
        days: withoutToday([1, 3, 5]), start: '08:00', end: '14:00', breakStart: '', breakEnd: '', languages: 'English, Tamil', years: 15,
        bio: "General practice with an interest in women's health and care for older patients." },
      { id: 'd4', clinicId: 'c2', code: 'A', name: 'Dr. Marcus Tan', specialty: 'General Practitioner', room: 'Room 1', availability: 'available', freeSince: now - 60 * m,
        days: withToday([1, 2, 3, 4, 5]), start: '08:00', end: '16:30', breakStart: '12:30', breakEnd: '13:30', languages: 'English, Cantonese', years: 10,
        bio: 'Everyday illnesses, minor procedures and health screening.' },
      { id: 'd5', clinicId: 'c2', code: 'B', name: 'Dr. Sarah Wong', specialty: "Women's health", room: 'Room 2', availability: 'on_break', freeSince: 0,
        days: withToday([2, 4, 6]), start: '10:00', end: '18:00', breakStart: '14:00', breakEnd: '15:00', languages: 'English, Malay', years: 9,
        bio: 'Prenatal check-ups, family planning and general women\'s health.' },
      { id: 'd6', clinicId: 'c3', code: 'A', name: 'Dr. Farid Hassan', specialty: 'General Practitioner', room: 'Room 1', availability: 'available', freeSince: now - 30 * m,
        days: [0, 1, 2, 3, 4, 5, 6], start: '08:00', end: '20:00', breakStart: '13:00', breakEnd: '14:00', languages: 'Malay, English, Arabic', years: 6,
        bio: 'General practice and travel health advice.' }
    ];
    const docById = {};
    doctors.forEach(d => { docById[d.id] = d; });
    const clinicById = {};
    clinics.forEach(c => { clinicById[c.id] = c; });
    // [clinic, queue ('G' or doctor id), served by, name, phone, joined (min ago), wait (min), consultation (min), outcome, channel]
    const V = [
      ['c1', 'd1', 'd1', 'Lee Mei Ling', '012-334 8812', 300, 6, 12, 'completed', 'whatsapp'],
      ['c1', 'G', 'd2', 'Ahmad Zaki', '013-781 4420', 292, 9, 10, 'completed', 'app'],
      ['c1', 'd2', 'd2', 'Arjun Pillai', '017-552 1093', 282, 14, 15, 'completed', 'sms'],
      ['c1', 'd1', 'd1', 'Nurul Huda', '019-877 2101', 268, 8, 11, 'completed', 'whatsapp'],
      ['c1', 'G', 'd1', 'Wong Kar Yee', '012-450 9921', 255, 13, 9, 'completed', 'app'],
      ['c1', 'd2', 'd2', 'Faizal Rahim', '016-220 7719', 238, 10, 0, 'no_show', 'sms'],
      ['c1', 'd1', 'd1', 'Christina Lau', '018-339 0045', 226, 12, 13, 'completed', 'whatsapp'],
      ['c1', 'G', 'd2', 'Muthu Rajan', '014-902 3318', 214, 11, 12, 'completed', 'app'],
      ['c1', 'G', null, 'Danish Iskandar', '011-1290 8834', 205, 20, 0, 'cancelled', 'app'],
      ['c1', 'd1', 'd1', 'Rosnah Ali', '013-664 2290', 188, 16, 10, 'completed', 'sms'],
      ['c1', 'd2', 'd2', 'Lim Jia Hui', '017-781 5530', 170, 12, 16, 'completed', 'whatsapp'],
      ['c1', 'G', 'd1', 'Hafizah Salleh', '019-551 7782', 148, 18, 12, 'completed', 'app'],
      ['c1', 'd1', 'd1', 'Gopal Krishnan', '012-883 1047', 126, 14, 11, 'completed', 'whatsapp'],
      ['c1', 'd2', 'd2', 'Aina Sofea', '016-447 9013', 108, 20, 13, 'completed', 'app'],
      ['c1', 'G', 'd2', 'Kenny Teo', '018-270 6651', 92, 22, 15, 'completed', 'sms'],
      ['c1', 'd2', 'd2', 'Zulkifli Omar', '014-338 2716', 62, 14, 0, 'no_show', 'whatsapp'],
      ['c1', 'd1', 'd1', 'Nur Aina', '019-224 6371', 24, 15, 0, 'in_consultation', 'whatsapp'],
      ['c1', 'd2', 'd2', 'Tan Wei Jie', '016-903 2258', 16, 14, 0, 'called', 'app'],
      ['c1', 'G', null, 'Ravi Kumar', '012-675 3302', 13, 0, 0, 'waiting', 'whatsapp'],
      ['c1', 'd1', null, 'Siti Hajar', '011-2390 4471', 11, 0, 0, 'waiting', 'sms'],
      ['c1', 'G', null, 'Jason Ong', '018-442 9910', 7, 0, 0, 'waiting', 'app'],
      ['c1', 'd2', null, 'Kavitha Ramesh', '014-618 2027', 4, 0, 0, 'waiting', 'whatsapp'],
      ['c2', 'd4', 'd4', 'Grace Chua', '012-998 1204', 180, 7, 14, 'completed', 'whatsapp'],
      ['c2', 'G', 'd4', 'Arif Hakim', '013-402 7713', 150, 12, 11, 'completed', 'app'],
      ['c2', 'd5', 'd5', 'Shalini Devi', '017-290 4482', 120, 10, 18, 'completed', 'sms'],
      ['c2', 'd4', 'd4', 'Peter Goh', '016-558 0391', 70, 9, 0, 'no_show', 'app'],
      ['c2', 'G', 'd4', 'Siew Ling', '019-310 6624', 30, 20, 0, 'in_consultation', 'whatsapp'],
      ['c2', 'G', null, 'Hafiz Osman', '017-330 5582', 15, 0, 0, 'waiting', 'sms'],
      ['c2', 'G', null, 'Mei Chen', '016-271 8846', 6, 0, 0, 'waiting', 'app'],
      ['c3', 'd6', 'd6', 'Azman Yusof', '012-771 3390', 140, 5, 12, 'completed', 'app'],
      ['c3', 'G', 'd6', 'Bella Tan', '018-660 2147', 95, 8, 10, 'completed', 'whatsapp'],
      ['c3', 'G', 'd6', 'Imran Shah', '013-205 8876', 40, 6, 11, 'completed', 'sms']
    ];
    // Reason for visit and where the patient is (sample data for the current patients).
    const SEED_REASONS = ['Fever, cough or flu', 'Follow-up visit', 'Medical certificate', 'Health check-up', 'Fever, cough or flu', 'Vaccination', 'Follow-up visit'];
    const REASON_BY_NAME = {
      'Nur Aina': ['Health check-up', ''], 'Tan Wei Jie': ['Fever, cough or flu', 'Sore throat for 3 days'], 'Ravi Kumar': ['Fever, cough or flu', 'Fever since yesterday'],
      'Siti Hajar': ['Follow-up visit', 'Blood pressure review'], 'Jason Ong': ['Medical certificate', ''], 'Kavitha Ramesh': ['Vaccination', "Child's routine vaccine"],
      'Siew Ling': ['Health check-up', ''], 'Hafiz Osman': ['Follow-up visit', 'Diabetes review'], 'Mei Chen': ['Fever, cough or flu', '']
    };
    const LOC_BY_NAME = { 'Tan Wei Jie': 'onway', 'Ravi Kumar': 'onway', 'Jason Ong': 'far', 'Hafiz Osman': 'onway' };
    const counters = {};
    const tickets = [];
    const rawNotes = [];
    V.slice().sort((a, b) => b[5] - a[5]).forEach((v, i) => {
      const [clinicId, queue, served, name, phone, ago, wait, consult, outcome, channel] = v;
      const isGeneral = queue === 'G';
      const prefix = isGeneral ? 'G' : docById[queue].code;
      const key = clinicId + ':' + prefix;
      counters[key] = (counters[key] || 0) + 1;
      const label = prefix + '-' + String(counters[key]).padStart(3, '0');
      const joinedAt = now - ago * m;
      const t = {
        id: 't' + (i + 1), n: i + 1, clinicId, label, type: isGeneral ? 'general' : 'doctor', doctorId: isGeneral ? served : queue,
        name, phone, channel, source: 'app', status: outcome, joinedAt, sortAt: joinedAt, approached: true, nextNotified: true, recalls: 0, skips: 0,
        reason: (REASON_BY_NAME[name] || [SEED_REASONS[i % SEED_REASONS.length]])[0], reasonNote: (REASON_BY_NAME[name] || ['', ''])[1],
        location: LOC_BY_NAME[name] || 'here', locationAt: joinedAt
      };
      const d = t.doctorId ? docById[t.doctorId] : null;
      const c = clinicById[clinicId];
      const note = (kind, text, at) => rawNotes.push({ ticketId: t.id, clinicId, label, kind, channel, text, at });
      note('joined', 'You joined ' + (d && !isGeneral ? d.name + "'s queue" : 'the general queue') + ' at ' + c.name + '. Your number is ' + label + '.', joinedAt);
      if (outcome === 'cancelled') {
        t.finishedAt = joinedAt + wait * m;
        note('cancelled', 'You left the queue. Your ticket has been cancelled.', t.finishedAt);
      } else if (outcome !== 'waiting') {
        t.calledAt = joinedAt + wait * m;
        note('called', "It's your turn! Please go to " + d.room + ' to see ' + d.name + '.', t.calledAt);
        if (outcome === 'completed' || outcome === 'in_consultation') t.startedAt = t.calledAt + 2 * m;
        if (outcome === 'completed') {
          t.finishedAt = t.startedAt + consult * m;
          note('completed', 'Your visit is complete. Thank you for visiting ' + c.name + '. Get well soon!', t.finishedAt);
        }
        if (outcome === 'no_show') {
          t.finishedAt = t.calledAt + 4 * m;
          note('no_show', "You were marked absent because you weren't there when called. Please speak to the reception counter if you're still nearby.", t.finishedAt);
        }
      }
      tickets.push(t);
    });
    const notes = rawNotes.filter(x => x.at <= now).sort((a, b) => a.at - b.at).map((x, i) => Object.assign({ id: i + 1 }, x));
    return {
      clinics, doctors, tickets, notes, counters,
      nextTicket: tickets.length + 1, nextNote: notes.length + 1, nextDoc: 7, nextClinic: 4,
      view: typeof window !== 'undefined' && window.innerWidth < 720 ? 'patient' : 'reception', showPhone: true, toast: '',
      pScreen: 'home', pSearch: '', pClinicId: null, pDoctorId: null, pChoice: null, pName: '', pPhone: '', pChannel: 'whatsapp', pError: '',
      pReason: '', pNote: '', pLocation: 'here', notesTab: 'log', setDraftN: null, setError: '', walkReason: '',
      myTicketId: null, myTicketIds: [], pBanner: null, msgSeen: 0,
      staffClinicId: 'c1', page: 'board', clinicMenu: false, modal: null, doctorViewId: 'd1', doctorMenu: false, doctorPage: 'queue',
      schedDraft: null, schedError: '',
      ptFilter: 'all', ptSearch: '', hoverHour: null, reportTable: false,
      walkName: '', walkPhone: '', walkQueue: 'general', walkChannel: 'sms', walkError: '',
      newDocName: '', newDocSpec: '', newDocRoom: '', docError: '',
      regName: '', regAddress: '', regPhone: '', regPerson: '', regEmail: '', regError: ''
    };
  }

  // Each clinic's notification settings (Could Have: advanced notification customization).
  defaultSettings() {
    return {
      approachOn: true, approachAt: 2, nextOn: true, walkChannel: 'sms',
      approachMsg: 'Your turn is approaching: only {ahead} ahead of you. Please start heading to the clinic.',
      nextMsg: "You're next in line ({number}). Please make sure you're at the clinic.",
      calledMsg: "It's your turn! {number}, please go to {room} to see {doctor}."
    };
  }

  fillTemplate(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  }

  msgVars(st, t, extra) {
    const d = t.doctorId ? st.doctors.find(x => x.id === t.doctorId) : null;
    const c = st.clinics.find(x => x.id === t.clinicId);
    return Object.assign({ number: t.label, doctor: d ? d.name : 'the next available doctor', room: d ? d.room : 'the consultation room', clinic: c ? c.name : '' }, extra || {});
  }

  settingsFor(st, clinicId) {
    const c = st.clinics.find(x => x.id === clinicId);
    return (c && c.settings) || this.defaultSettings();
  }

  // The patient tells the clinic where they are (Could Have: patient location information).
  setLocation(st, ticketId, loc) {
    const t = st.tickets.find(x => x.id === ticketId);
    if (!t || this.isFinal(t)) return;
    t.location = loc;
    t.locationAt = Date.now();
  }

  statusMeta() {
    return {
      waiting: { label: 'Waiting', bg: '#E9F0FD', fg: '#1E4FA8' },
      called: { label: 'Called', bg: '#FFF1DC', fg: '#8A4506' },
      in_consultation: { label: 'In consultation', bg: '#F1EAFB', fg: '#5B2C9E' },
      completed: { label: 'Completed', bg: '#E4F4EA', fg: '#17663A' },
      no_show: { label: 'No-show', bg: '#FCE8E7', fg: '#A8231F' },
      cancelled: { label: 'Cancelled', bg: '#EEF0F2', fg: '#4B5563' }
    };
  }

  doctorMeta() {
    return {
      available: { label: 'Available', bg: '#E4F4EA', fg: '#17663A' },
      busy: { label: 'With patient', bg: '#FFF1DC', fg: '#8A4506' },
      on_break: { label: 'On break', bg: '#F1EAFB', fg: '#5B2C9E' },
      off_duty: { label: 'Off duty', bg: '#EEF0F2', fg: '#4B5563' }
    };
  }

  // Queue order: by place in line (sortAt), which starts as the arrival time.
  byOrder(a, b) {
    return (a.sortAt - b.sortAt) || (a.n - b.n);
  }

  isActive(t) {
    return t.status === 'called' || t.status === 'in_consultation';
  }

  isFinal(t) {
    return t.status === 'completed' || t.status === 'no_show' || t.status === 'cancelled';
  }

  initials(name) {
    return String(name || '').replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }

  avatarBg(d) {
    const palette = ['#0E7A68', '#2F5BD3', '#7A3FC2', '#B5560B', '#0F6C8C'];
    const i = 'ABCDEFHJKLMNPRSTUVWXYZ'.indexOf(d.code);
    return palette[(i < 0 ? 0 : i) % palette.length];
  }

  fmtHM(hm) {
    if (!hm) return '';
    const parts = hm.split(':').map(Number);
    return new Date(2000, 0, 1, parts[0], parts[1]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  mean(arr) {
    return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  }

  // Copy the queue data so every change is applied to a fresh state object.
  draft() {
    const s = this.state;
    return Object.assign({}, s, {
      clinics: s.clinics.map(c => Object.assign({}, c, { settings: Object.assign({}, c.settings) })),
      doctors: s.doctors.map(d => Object.assign({}, d, { days: d.days.slice() })),
      tickets: s.tickets.map(t => Object.assign({}, t)),
      notes: s.notes.slice(),
      counters: Object.assign({}, s.counters),
      myTicketIds: s.myTicketIds.slice()
    });
  }

  // Apply a change, then run automatic doctor assignment and "turn approaching" alerts.
  act(fn, quiet) {
    const st = this.draft();
    if (!quiet) st.toast = '';
    if (fn) fn(st);
    this.dispatch(st);
    this.checkApproaching(st);
    const firstNew = this.state.nextNote;
    const mine = st.notes.filter(x => x.id >= firstNew && x.ticketId === st.myTicketId && x.kind !== 'joined');
    if (mine.length) st.pBanner = mine[mine.length - 1].id;
    this.setState(st);
    if (!quiet) {
      clearTimeout(this.toastTimer);
      if (st.toast) this.toastTimer = setTimeout(() => this.setState({ toast: '' }), 4500);
    }
  }

  notify(st, t, kind, text) {
    st.notes.push({ id: st.nextNote++, ticketId: t.id, clinicId: t.clinicId, label: t.label, kind, channel: t.channel, text, at: Date.now() });
  }

  aheadOf(st, t) {
    return st.tickets.filter(x => x.clinicId === t.clinicId && x.status === 'waiting' && x.doctorId === t.doctorId && x.id !== t.id && this.byOrder(x, t) < 0).length;
  }

  // ----- Estimated waiting time -----
  avgConsult(st, clinicId, doctorId) {
    const done = st.tickets.filter(t => t.status === 'completed' && t.startedAt && t.finishedAt && t.clinicId === clinicId && (!doctorId || t.doctorId === doctorId));
    const avg = this.mean(done.map(t => (t.finishedAt - t.startedAt) / 60000));
    if (avg !== null) return avg;
    return doctorId ? this.avgConsult(st, clinicId, null) : 12;
  }

  remainingFor(st, d) {
    const cur = st.tickets.find(t => t.doctorId === d.id && this.isActive(t));
    if (!cur) return 0;
    const avg = this.avgConsult(st, d.clinicId, d.id);
    if (cur.status === 'called') return avg;
    return Math.max(1, avg - (Date.now() - (cur.startedAt || Date.now())) / 60000);
  }

  // Minutes until a patient with `ahead` people in front of them is called; null if no doctor can see them.
  estimateMinutes(st, clinicId, doctorId, ahead) {
    if (doctorId) {
      const d = st.doctors.find(x => x.id === doctorId);
      if (!d || d.availability === 'off_duty') return null;
      return this.remainingFor(st, d) + ahead * this.avgConsult(st, clinicId, d.id) + (d.availability === 'on_break' ? 10 : 0);
    }
    const avail = st.doctors.filter(d => d.clinicId === clinicId && d.availability === 'available');
    if (!avail.length) return null;
    const firstFree = Math.min.apply(null, avail.map(d => {
      const own = st.tickets.filter(t => t.status === 'waiting' && t.doctorId === d.id).length;
      return this.remainingFor(st, d) + own * this.avgConsult(st, clinicId, d.id);
    }));
    return firstFree + (ahead / avail.length) * this.avgConsult(st, clinicId, null);
  }

  formatEstimate(min) {
    if (min === null || min === undefined) return { short: '–', long: '' };
    if (min < 3) return { short: '<3', long: 'any minute now' };
    const lo = Math.max(5, Math.floor(min / 5) * 5);
    return { short: lo + '–' + (lo + 5), long: 'about ' + lo + '–' + (lo + 5) + ' min' };
  }

  // Queue number generation: G-001 for the general queue, A-001 / B-001 for each doctor's queue.
  join(st, clinicId, choice, name, phone, channel, source, extra) {
    const visit = extra || {};
    const cfg = this.settingsFor(st, clinicId);
    const doc = choice && choice !== 'general' ? st.doctors.find(d => d.id === choice) : null;
    const prefix = doc ? doc.code : 'G';
    const key = clinicId + ':' + prefix;
    const seq = (st.counters[key] || 0) + 1;
    st.counters[key] = seq;
    const label = prefix + '-' + String(seq).padStart(3, '0');
    const doctorId = doc ? doc.id : null;
    const ahead = st.tickets.filter(t => t.clinicId === clinicId && t.status === 'waiting' && t.doctorId === doctorId).length;
    const n = st.nextTicket++;
    const at = Date.now();
    const t = {
      id: 't' + n, n, clinicId, label, type: doc ? 'doctor' : 'general', doctorId, name, phone, channel, source,
      status: 'waiting', joinedAt: at, sortAt: at, approached: ahead <= cfg.approachAt, nextNotified: ahead === 0, recalls: 0, skips: 0,
      reason: visit.reason || '', reasonNote: visit.reasonNote || '', location: visit.location || 'here', locationAt: at
    };
    st.tickets.push(t);
    const where = doc ? doc.name + "'s queue" : 'the general queue';
    const pos = ahead === 0 ? "You're first in line." : ahead + (ahead === 1 ? ' patient is' : ' patients are') + ' ahead of you.';
    const est = this.formatEstimate(this.estimateMinutes(st, clinicId, doctorId, ahead));
    this.notify(st, t, 'joined', 'You joined ' + where + '. Your number is ' + label + '. ' + pos + (est.long ? ' Estimated wait: ' + est.long + '.' : ''));
    return t;
  }

  // Automatic doctor assignment: a free, available doctor calls the next patient in their
  // own queue; when their own queue is empty they take the earliest general-queue patient.
  dispatch(st) {
    const now = Date.now();
    const ready = (t) => !t.holdUntil || t.holdUntil <= now;
    const busy = (d) => st.tickets.some(t => t.doctorId === d.id && this.isActive(t));
    const free = st.doctors.filter(d => d.availability === 'available' && !busy(d)).sort((a, b) => (a.freeSince || 0) - (b.freeSince || 0));
    free.forEach(d => {
      const waiting = st.tickets.filter(t => t.clinicId === d.clinicId && t.status === 'waiting' && ready(t)).sort((a, b) => this.byOrder(a, b));
      const next = waiting.find(t => t.doctorId === d.id) || waiting.find(t => t.doctorId === null);
      if (!next) return;
      next.doctorId = d.id;
      next.status = 'called';
      next.calledAt = now;
      next.recalls = 0;
      this.notify(st, next, 'called', this.fillTemplate(this.settingsFor(st, d.clinicId).calledMsg, this.msgVars(st, next)));
    });
  }

  // "Turn approaching" alerts, using each clinic's settings: once when few enough patients are
  // ahead, and again when next in line.
  checkApproaching(st) {
    const seen = {};
    st.tickets.filter(t => t.status === 'waiting').sort((a, b) => this.byOrder(a, b)).forEach(t => {
      const key = t.clinicId + ':' + (t.doctorId || 'G');
      const ahead = seen[key] || 0;
      seen[key] = ahead + 1;
      const cfg = this.settingsFor(st, t.clinicId);
      if (ahead === 0 && !t.nextNotified) {
        t.nextNotified = true;
        t.approached = true;
        if (cfg.nextOn) this.notify(st, t, 'approaching', this.fillTemplate(cfg.nextMsg, this.msgVars(st, t)));
      } else if (ahead > 0 && ahead <= cfg.approachAt && !t.approached) {
        t.approached = true;
        if (cfg.approachOn) this.notify(st, t, 'approaching', this.fillTemplate(cfg.approachMsg, this.msgVars(st, t, { ahead: ahead + (ahead === 1 ? ' patient' : ' patients') })));
      }
    });
  }

  freeDoctor(st, t) {
    const d = t.doctorId ? st.doctors.find(x => x.id === t.doctorId) : null;
    if (d) d.freeSince = Date.now();
  }

  setStatus(st, ticketId, status, by) {
    const t = st.tickets.find(x => x.id === ticketId);
    if (!t) return;
    const prev = t.status;
    const d = t.doctorId ? st.doctors.find(x => x.id === t.doctorId) : null;
    const c = st.clinics.find(x => x.id === t.clinicId);
    t.status = status;
    if (status === 'in_consultation') t.startedAt = Date.now();
    if (this.isFinal(t)) t.finishedAt = Date.now();
    if ((prev === 'called' || prev === 'in_consultation') && status !== 'in_consultation') this.freeDoctor(st, t);
    const msg = {
      in_consultation: 'Your consultation with ' + (d ? d.name : 'the doctor') + ' has started.',
      completed: 'Your visit is complete. Thank you for visiting ' + c.name + '. Get well soon!',
      no_show: "You were marked absent because you weren't there when called. Please speak to the reception counter if you're still nearby.",
      cancelled: by === 'patient' ? 'You left the queue. Your ticket has been cancelled.' : 'The clinic removed you from the queue. Please contact the reception counter if this is a mistake.'
    }[status];
    if (msg) this.notify(st, t, status, msg);
  }

  // Absent-patient handling: call again, skip (move back 2 places), or re-queue a no-show.
  recall(st, ticketId) {
    const t = st.tickets.find(x => x.id === ticketId);
    if (!t || t.status !== 'called') return;
    const d = st.doctors.find(x => x.id === t.doctorId);
    t.recalls = (t.recalls || 0) + 1;
    this.notify(st, t, 'recall', 'Second call for ' + t.label + ': please go to ' + d.room + ' now, ' + d.name + ' is waiting for you. If you are not there soon, you will be moved back in the queue.');
  }

  skip(st, ticketId) {
    const t = st.tickets.find(x => x.id === ticketId);
    if (!t || t.status !== 'called') return;
    this.freeDoctor(st, t);
    t.status = 'waiting';
    t.skips = (t.skips || 0) + 1;
    t.calledAt = null;
    if (t.type === 'general') t.doctorId = null;
    const others = st.tickets.filter(x => x.id !== t.id && x.clinicId === t.clinicId && x.status === 'waiting' && x.doctorId === t.doctorId).sort((a, b) => this.byOrder(a, b));
    if (others.length >= 2) t.sortAt = others[2] ? (others[1].sortAt + others[2].sortAt) / 2 : others[1].sortAt + 1;
    else if (others.length) t.sortAt = others[others.length - 1].sortAt + 1;
    t.holdUntil = Date.now() + 2 * 60000;
    t.approached = true;
    t.nextNotified = false;
    const place = this.aheadOf(st, t) + 1;
    this.notify(st, t, 'skipped', 'You missed your call, so you have been moved back to number ' + place + ' in line. Please stay close to the clinic.');
  }

  requeue(st, ticketId) {
    const t = st.tickets.find(x => x.id === ticketId);
    if (!t || t.status !== 'no_show') return;
    t.status = 'waiting';
    t.sortAt = Date.now();
    t.calledAt = null;
    t.startedAt = null;
    t.finishedAt = null;
    t.holdUntil = null;
    if (t.type === 'general') t.doctorId = null;
    t.approached = false;
    t.nextNotified = false;
    const place = this.aheadOf(st, t) + 1;
    this.notify(st, t, 'requeued', 'Welcome back! The clinic has put ' + t.label + ' back in the queue. You are number ' + place + ' in line.');
  }

  setAvailability(st, doctorId, av) {
    const d = st.doctors.find(x => x.id === doctorId);
    if (!d || d.availability === av) return;
    const prev = d.availability;
    d.availability = av;
    if (av === 'available') d.freeSince = Date.now();
    const msg = av === 'on_break' ? d.name + ' is on a short break. You keep your place in the queue.'
      : av === 'off_duty' ? d.name + ' has gone off duty. Please check with the reception counter about seeing another doctor.'
      : prev === 'on_break' ? d.name + ' is back from break and seeing patients again.'
      : d.name + ' is now on duty.';
    st.tickets.filter(t => t.doctorId === d.id && t.status === 'waiting').forEach(t => this.notify(st, t, 'doctor', msg));
  }

  assign(st, ticketId, doctorId) {
    const t = st.tickets.find(x => x.id === ticketId);
    const d = st.doctors.find(x => x.id === doctorId);
    if (!t || !d || t.status !== 'waiting') return;
    t.doctorId = d.id;
    t.approached = false;
    t.nextNotified = false;
    this.notify(st, t, 'assigned', 'The clinic has assigned you to ' + d.name + ' (' + d.room + '). You keep your place by arrival time.');
  }

  nextCode(st, clinicId) {
    const used = st.doctors.filter(d => d.clinicId === clinicId).map(d => d.code);
    const letters = 'ABCDEFHJKLMNPRSTUVWXYZ'.split('');
    return letters.find(l => used.indexOf(l) < 0) || ('D' + (used.length + 1));
  }

  checkPatient(name, phone) {
    if ((name || '').trim().length < 2) return 'Please enter a full name.';
    if (!/^\+?[0-9][0-9 -]{6,16}[0-9]$/.test((phone || '').trim())) return 'Please enter a valid phone number, e.g. 012-345 6789.';
    return '';
  }

  field(key, errKey) {
    return (e) => this.setState({ [key]: e.target.value, [errKey]: '' });
  }

  renderVals() {
    const s = this.state;
    const now = Date.now();
    const SM = this.statusMeta();
    const DM = this.doctorMeta();
    const fmt = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const minsBetween = (a, b) => Math.max(0, Math.round((b - a) / 60000)) + ' min';
    const mins = (ts) => minsBetween(ts, now);
    const plural = (num, one, many) => num + ' ' + (num === 1 ? one : many);
    const clinicOf = (id) => s.clinics.find(c => c.id === id);
    const docOf = (id) => s.doctors.find(d => d.id === id);
    const docStatus = (d) => (s.tickets.some(t => t.doctorId === d.id && this.isActive(t)) ? 'busy' : d.availability);
    const waitingIn = (clinicId, docId) => s.tickets.filter(t => t.clinicId === clinicId && t.status === 'waiting' && t.doctorId === docId).length;
    const pill = (on) => ({ bg: on ? '#0C2B27' : '#FFFFFF', fg: on ? '#FFFFFF' : '#33433F', bd: on ? '#0C2B27' : '#CFDBD6', pressed: on ? 'true' : 'false' });
    const radio = (on) => ({ bd: on ? '#0E7A68' : '#E2E9E6', bg: on ? '#EEF8F5' : '#FFFFFF', ring: on ? '#0E7A68' : '#A9B9B3', fill: on ? '#0E7A68' : '#FFFFFF', pressed: on ? 'true' : 'false' });
    const todayIdx = new Date(now).getDay();
    const DAYS = [[1, 'Mon', 'Monday'], [2, 'Tue', 'Tuesday'], [3, 'Wed', 'Wednesday'], [4, 'Thu', 'Thursday'], [5, 'Fri', 'Friday'], [6, 'Sat', 'Saturday'], [0, 'Sun', 'Sunday']];
    const worksToday = (d) => d.days.indexOf(todayIdx) >= 0;
    const hoursRange = (d) => this.fmtHM(d.start) + ' – ' + this.fmtHM(d.end);
    const hoursToday = (d) => (worksToday(d) ? 'Today ' + hoursRange(d) : 'Not working today');
    const breakText = (d) => (d.breakStart && d.breakEnd ? 'Break ' + this.fmtHM(d.breakStart) + ' – ' + this.fmtHM(d.breakEnd) : 'No fixed break');
    const week = (d) => DAYS.map(([idx, , long]) => {
      const works = d.days.indexOf(idx) >= 0;
      const isToday = idx === todayIdx;
      return { day: long + (isToday ? ' (today)' : ''), hours: works ? hoursRange(d) : 'Off', bg: isToday ? '#E2F2EE' : 'transparent', weight: isToday ? '700' : '500', color: works ? '#0F1F1C' : '#5A6B66' };
    });
    const channelName = { whatsapp: 'WhatsApp', sms: 'SMS', app: 'In-app' };
    const REASONS = ['Fever, cough or flu', 'Follow-up visit', 'Medical certificate', 'Vaccination', 'Health check-up', 'Other'];
    const LOC = {
      here: { long: 'At the clinic', short: 'At clinic', sub: 'Already in the waiting area', bg: '#E4F4EA', fg: '#17663A' },
      onway: { long: 'On my way', short: 'On the way', sub: "I'll be there in under 15 minutes", bg: '#FFF1DC', fg: '#8A4506' },
      far: { long: 'Further away', short: '15+ min away', sub: '15 minutes or more from the clinic', bg: '#EEF0F2', fg: '#4B5563' }
    };
    const locOf = (t) => LOC[t.location] || LOC.here;
    const visitText = (t) => (t.reason || 'No reason given') + (t.reasonNote ? ' · ' + t.reasonNote : '');

    // ----- Prototype bar -----
    const viewTabs = [['patient', 'Patient app'], ['reception', 'Reception'], ['doctor', 'Doctor'], ['tv', 'TV display']].map(([key, label]) => {
      const on = s.view === key;
      return { label, bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#0F1F1C' : '#DDE7E4', pressed: on ? 'true' : 'false', go: () => this.setState({ view: key, clinicMenu: false, doctorMenu: false, modal: null }) };
    });
    const showPortal = s.view === 'reception' || s.view === 'doctor';
    const showTV = s.view === 'tv';
    const showPhone = s.view === 'patient' || s.showPhone;

    // ----- Patient phone -----
    const pClinic = clinicOf(s.pClinicId) || null;
    const my = s.tickets.find(t => t.id === s.myTicketId) || null;
    const q = (s.pSearch || '').trim().toLowerCase();
    const clinicCards = s.clinics.filter(c => !q || c.name.toLowerCase().indexOf(q) >= 0 || c.address.toLowerCase().indexOf(q) >= 0).map(c => {
      const onDuty = s.doctors.filter(d => d.clinicId === c.id && d.availability !== 'off_duty').length;
      const waiting = s.tickets.filter(t => t.clinicId === c.id && t.status === 'waiting').length;
      return {
        initials: this.initials(c.name), name: c.name, address: c.address,
        onDutyText: plural(onDuty, 'doctor', 'doctors') + ' on duty',
        waitingText: waiting + ' waiting',
        open: () => this.setState({ pScreen: 'clinic', pClinicId: c.id })
      };
    });
    const pDocs = pClinic ? s.doctors.filter(d => d.clinicId === pClinic.id) : [];
    const newEst = (docId) => this.formatEstimate(pClinic ? this.estimateMinutes(s, pClinic.id, docId, waitingIn(pClinic.id, docId)) : null);
    const doctorChoices = pDocs.map(d => {
      const off = d.availability === 'off_duty';
      const meta = DM[docStatus(d)];
      const w = waitingIn(d.clinicId, d.id);
      const est = newEst(d.id);
      return {
        initials: this.initials(d.name), avatarBg: this.avatarBg(d),
        name: d.name, specialty: d.specialty, hoursText: hoursToday(d),
        statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
        waitingText: off ? 'Not seeing patients today' : (w === 0 ? 'No one waiting' : w + ' in queue') + (est.long ? ' · ' + est.long : ''),
        opacity: off ? '0.6' : '1',
        open: () => this.setState({ pScreen: 'doctor', pDoctorId: d.id })
      };
    });
    const gw = pClinic ? waitingIn(pClinic.id, null) : 0;
    const gEst = newEst(null);
    const nowServing = pClinic ? s.tickets.filter(t => t.clinicId === pClinic.id && this.isActive(t)).map(t => ({ label: t.label, room: (docOf(t.doctorId) || {}).room || '' })) : [];
    const choiceDoc = s.pChoice && s.pChoice !== 'general' ? docOf(s.pChoice) : null;

    const pdDoc = docOf(s.pDoctorId);
    let pd = { initials: '', avatarBg: '#0E7A68', name: '', specialty: '', room: '', statusLabel: '', bg: '#FFFFFF', fg: '#0F1F1C', queueText: '', estValue: '', yearsText: '', bio: '', languages: [], schedule: [], breakText: '', canJoin: false, cantJoin: false, joinLabel: '', join: () => {} };
    if (pdDoc) {
      const meta = DM[docStatus(pdDoc)];
      const off = pdDoc.availability === 'off_duty';
      pd = {
        initials: this.initials(pdDoc.name), avatarBg: this.avatarBg(pdDoc), name: pdDoc.name, specialty: pdDoc.specialty, room: pdDoc.room,
        statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
        queueText: String(waitingIn(pdDoc.clinicId, pdDoc.id)), estValue: off ? '–' : newEst(pdDoc.id).short, yearsText: pdDoc.years + ' yrs',
        bio: pdDoc.bio, languages: pdDoc.languages.split(',').map(x => ({ name: x.trim() })).filter(x => x.name),
        schedule: week(pdDoc), breakText: breakText(pdDoc) + (pdDoc.breakStart ? ' on working days' : ''),
        canJoin: !off, cantJoin: off, joinLabel: 'Join ' + pdDoc.name + "'s queue",
        join: () => this.setState({ pChoice: pdDoc.id, pScreen: 'details', pError: '' })
      };
    }

    let tk = { clinicName: '', label: '', queueType: '', statusLabel: '', bg: '#FFFFFF', fg: '#0F1F1C', aheadText: '', placeText: '', estValue: '', estNote: '', showEstNote: false, headline: '', subline: '', msgBg: '#FFFFFF', msgFg: '#0F1F1C', timeline: [], notes: [], canLeave: false, isFinal: false, reasonText: '', showLoc: false, locText: '', locBg: '#FFFFFF', locFg: '#0F1F1C', locButtons: [] };
    if (my) {
      const c = clinicOf(my.clinicId);
      const d = my.doctorId ? docOf(my.doctorId) : null;
      const meta = SM[my.status];
      const ahead = my.status === 'waiting' ? this.aheadOf(s, my) : 0;
      const queueName = d ? d.name + "'s queue" : 'the general queue';
      const estMin = my.status === 'waiting' ? this.estimateMinutes(s, my.clinicId, my.doctorId, ahead) : null;
      const est = this.formatEstimate(estMin);
      const avgC = Math.round(this.avgConsult(s, my.clinicId, my.doctorId));
      const copy = {
        waiting: [
          ahead === 0 ? "You're next in line" : "You're number " + (ahead + 1) + ' in line',
          (ahead === 0
            ? (d ? d.name + ' will call you as soon as they are free.' : "You'll go to the first doctor who becomes free.")
            : plural(ahead, 'patient is', 'patients are') + ' ahead of you in ' + queueName + '.') + (est.long ? ' Estimated wait: ' + est.long + '.' : ' No doctor is available right now.')
        ],
        called: ["It's your turn", 'Please go to ' + (d ? d.room : 'the consultation room') + ' now. ' + (d ? d.name : 'The doctor') + ' is ready for you.' + (my.recalls ? ' This is a second call.' : '')],
        in_consultation: ['In consultation', "You're with " + (d ? d.name + ' in ' + d.room : 'the doctor') + '.'],
        completed: ['Visit complete', 'Thank you for visiting ' + c.name + '. Get well soon!'],
        no_show: ['Marked as absent', "You weren't there when your number was called. Please speak to the reception counter."],
        cancelled: ['You left the queue', 'This ticket is cancelled. You can join again at any time.']
      }[my.status];
      const tone = {
        waiting: ['#E9F0FD', '#183A86'], called: ['#FFF1DC', '#6F3705'], in_consultation: ['#F1EAFB', '#4A2384'],
        completed: ['#E4F4EA', '#145A33'], no_show: ['#FCE8E7', '#8E1F1B'], cancelled: ['#EEF0F2', '#374151']
      }[my.status];
      const bad = my.status === 'no_show' || my.status === 'cancelled';
      const steps = [
        { label: 'Joined the queue', at: my.joinedAt },
        { label: 'Called to the doctor', at: my.calledAt },
        { label: 'In consultation', at: my.startedAt },
        { label: my.status === 'no_show' ? 'Marked absent' : my.status === 'cancelled' ? 'Left the queue' : 'Visit complete', at: this.isFinal(my) ? my.finishedAt : null }
      ];
      let lastDone = 0;
      steps.forEach((st, i) => { if (st.at) lastDone = i; });
      tk = {
        clinicName: c.name, label: my.label,
        queueType: my.type === 'general' ? (d ? 'General queue · ' + d.name + ' · ' + d.room : 'General queue · any available doctor') : d.name + "'s queue · " + d.room,
        statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
        aheadText: my.status === 'waiting' ? String(ahead) : '–',
        placeText: my.status === 'waiting' ? '#' + (ahead + 1) : (my.status === 'called' ? 'Now' : '–'),
        estValue: my.status === 'waiting' ? est.short : (my.status === 'called' ? 'Now' : '–'),
        estNote: 'Estimate based on today\'s average consultation of ' + avgC + ' min. It updates as the queue moves.',
        showEstNote: my.status === 'waiting' && estMin !== null,
        headline: copy[0], subline: copy[1], msgBg: tone[0], msgFg: tone[1],
        timeline: steps.map((st, i) => {
          const done = !!st.at;
          const col = bad && i === 3 ? '#A8231F' : '#0E7A68';
          return {
            label: st.label, time: done ? fmt(st.at) : '',
            dot: done ? col : '#FFFFFF', ring: done ? col : '#C9D5D1',
            line: i === steps.length - 1 ? 'transparent' : (steps[i + 1].at ? '#0E7A68' : '#DCE4E1'),
            color: done ? '#0F1F1C' : '#5A6B66', weight: i === lastDone ? '700' : '500'
          };
        }),
        notes: s.notes.filter(x => x.ticketId === my.id).slice().reverse().map(x => ({ time: fmt(x.at), text: x.text })),
        canLeave: my.status === 'waiting' || my.status === 'called',
        isFinal: this.isFinal(my),
        reasonText: visitText(my),
        showLoc: my.status === 'waiting' || my.status === 'called',
        locText: locOf(my).long, locBg: locOf(my).bg, locFg: locOf(my).fg,
        locButtons: [['here', "I'm at the clinic"], ['onway', "I'm on my way"], ['far', "I'm 15+ min away"]]
          .filter(([key]) => key !== (my.location || 'here'))
          .map(([key, label]) => ({ label, go: () => this.act(st => this.setLocation(st, my.id, key), true) }))
      };
    }

    // Messages tab: WhatsApp / SMS messages for this phone's tickets.
    const myMsgs = s.notes.filter(x => s.myTicketIds.indexOf(x.ticketId) >= 0 && (x.channel === 'whatsapp' || x.channel === 'sms'));
    let lastTicket = null;
    const msgItems = myMsgs.map(x => {
      const t = s.tickets.find(tt => tt.id === x.ticketId);
      const c = t ? clinicOf(t.clinicId) : null;
      const hasDivider = x.ticketId !== lastTicket;
      lastTicket = x.ticketId;
      return {
        hasDivider, dividerText: (t ? t.label : '') + ' · ' + (c ? c.name : ''),
        channelLabel: x.channel === 'whatsapp' ? 'WhatsApp message' : 'SMS',
        channelFg: x.channel === 'whatsapp' ? '#17663A' : '#1E4FA8',
        text: (x.channel === 'sms' ? 'HealthSafe: ' : '') + x.text, time: fmt(x.at)
      };
    });
    const maxMsgId = myMsgs.length ? myMsgs[myMsgs.length - 1].id : 0;
    const msgUnread = myMsgs.some(x => x.id > s.msgSeen) && s.pScreen !== 'messages';
    const lastMine = s.myTicketIds.length ? s.tickets.find(t => t.id === s.myTicketIds[s.myTicketIds.length - 1]) : null;
    const msgEmptyText = !lastMine ? 'Join a queue and choose WhatsApp or SMS to receive your updates as messages.'
      : lastMine.channel === 'app' ? 'You chose in-app updates for ' + lastMine.label + '. Choose WhatsApp or SMS next time to get messages here.'
      : 'No messages yet.';

    const banner = s.pBanner ? s.notes.find(x => x.id === s.pBanner) : null;
    const bannerChat = !!banner && (banner.channel === 'whatsapp' || banner.channel === 'sms');
    const pIsTicket = s.pScreen === 'ticket' && !!my;
    const pIsNoTicket = s.pScreen === 'noticket' || (s.pScreen === 'ticket' && !my);
    const onTicketTab = pIsTicket || pIsNoTicket;
    const onMsgTab = s.pScreen === 'messages';
    const onClinicsTab = !onTicketTab && !onMsgTab;
    const pTitle = s.pScreen === 'home' ? 'HealthSafe' : onTicketTab ? 'My ticket' : onMsgTab ? 'Messages'
      : s.pScreen === 'details' ? 'Join the queue' : s.pScreen === 'doctor' ? 'Doctor profile' : (pClinic ? pClinic.name : 'HealthSafe');
    const tabColor = (on) => (on ? '#0E7A68' : '#5A6B66');
    const backTarget = s.pScreen === 'details' ? (s.pChoice && s.pChoice !== 'general' ? 'doctor' : 'clinic') : s.pScreen === 'doctor' ? 'clinic' : 'home';
    const channelChoices = [['whatsapp', 'WhatsApp', 'Messages to your WhatsApp, plus updates in the app'], ['sms', 'SMS', 'Text messages to your phone, plus updates in the app'], ['app', 'App only', 'Keep this page open to see updates']].map(([key, label, sub]) => Object.assign({ label, sub, pick: () => this.setState({ pChannel: key }) }, radio(s.pChannel === key)));
    const reasonChips = REASONS.map(r => Object.assign({ label: r, pick: () => this.setState({ pReason: s.pReason === r ? '' : r }) }, pill(s.pReason === r)));
    const locationChoices = ['here', 'onway', 'far'].map(key => Object.assign({ label: LOC[key].long, sub: LOC[key].sub, pick: () => this.setState({ pLocation: key }) }, radio(s.pLocation === key)));

    // ----- Clinic portal -----
    const sc = clinicOf(s.staffClinicId) || s.clinics[0];
    const sDocs = s.doctors.filter(d => d.clinicId === sc.id);
    const sTickets = s.tickets.filter(t => t.clinicId === sc.id);
    const count = (status) => sTickets.filter(t => t.status === status).length;
    const onDutyDocs = sDocs.filter(d => d.availability !== 'off_duty');
    const generalWaiting = sTickets.filter(t => t.status === 'waiting' && t.doctorId === null).length;
    const waitMins = sTickets.filter(t => t.calledAt).map(t => (t.calledAt - t.joinedAt) / 60000);
    const consultMins = sTickets.filter(t => t.status === 'completed' && t.startedAt && t.finishedAt).map(t => (t.finishedAt - t.startedAt) / 60000);
    const avgWait = this.mean(waitMins);
    const minText = (x) => (x === null ? '–' : Math.round(x) + ' min');

    const card = (d) => {
      const meta = DM[docStatus(d)];
      const cur = s.tickets.find(t => t.doctorId === d.id && this.isActive(t)) || null;
      const cm = cur ? SM[cur.status] : SM.waiting;
      const queue = s.tickets.filter(t => t.doctorId === d.id && t.status === 'waiting').sort((a, b) => this.byOrder(a, b));
      const idle = d.availability === 'available' ? 'Ready. The next patient will be called automatically.'
        : d.availability === 'on_break' ? 'On break. No new patients until set to Available.'
        : 'Off duty. Not receiving patients.';
      const nowTone = !cur ? ['#F4F7F6', '#E2E9E6'] : cur.status === 'called' ? ['#FFF7EB', '#F3D9B2'] : ['#F7F2FD', '#E0D1F4'];
      const avgC = this.mean(s.tickets.filter(t => t.doctorId === d.id && t.status === 'completed' && t.startedAt && t.finishedAt).map(t => (t.finishedAt - t.startedAt) / 60000));
      return {
        code: d.code, name: d.name, specialty: d.specialty, room: d.room, hoursText: hoursToday(d), breakText: breakText(d),
        initials: this.initials(d.name), avatarBg: this.avatarBg(d),
        statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
        avButtons: [['available', 'Available'], ['on_break', 'On break'], ['off_duty', 'Off duty']].map(([key, label]) => {
          const on = d.availability === key;
          return { label, bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#0B6555' : '#4D5D58', shadow: on ? '0 1px 3px rgba(15,31,28,0.18)' : 'none', pressed: on ? 'true' : 'false', set: () => this.act(st => this.setAvailability(st, d.id, key)) };
        }),
        availHelp: d.availability === 'available' ? "You'll get the next patient automatically whenever you're free."
          : d.availability === 'on_break' ? 'No new patients will be called. Your queue keeps its order.'
          : "You're hidden from patients choosing a doctor.",
        hasCurrent: !!cur, noCurrent: !cur, idleText: idle,
        isCalled: !!cur && cur.status === 'called', isInConsult: !!cur && cur.status === 'in_consultation',
        idleDot: d.availability === 'available' ? '#1F9D55' : d.availability === 'on_break' ? '#7A3FC2' : '#9AA6A2',
        nowBg: nowTone[0], nowBd: nowTone[1],
        curLabel: cur ? cur.label : '', curName: cur ? cur.name : '', curPhone: cur ? cur.phone : '',
        curReason: cur ? visitText(cur) : '', curLocText: cur ? locOf(cur).short : '', curLocBg: cur ? locOf(cur).bg : '#FFFFFF', curLocFg: cur ? locOf(cur).fg : '#0F1F1C',
        curSince: cur ? (cur.status === 'called' ? 'Called at ' + fmt(cur.calledAt || now) + (cur.recalls ? ' · called ' + (cur.recalls + 1) + ' times' : '') : 'Started at ' + fmt(cur.startedAt || now)) : '',
        curStatusLabel: cm.label, curBg: cm.bg, curFg: cm.fg,
        start: () => { if (cur) this.act(st => this.setStatus(st, cur.id, 'in_consultation', 'staff')); },
        complete: () => { if (cur) this.act(st => { this.setStatus(st, cur.id, 'completed', 'staff'); st.toast = cur.label + ' completed.'; }); },
        noShow: () => { if (cur) this.act(st => { this.setStatus(st, cur.id, 'no_show', 'staff'); st.toast = cur.label + ' marked as no-show. You can re-queue them if they come back.'; }); },
        recall: () => { if (cur) this.act(st => { this.recall(st, cur.id); st.toast = 'Second call sent to ' + cur.label + '.'; }); },
        skip: () => { if (cur) this.act(st => { this.skip(st, cur.id); st.toast = cur.label + ' moved back in the queue. Calling the next patient.'; }); },
        queue: queue.map(t => ({ label: t.label, name: t.name, wait: mins(t.joinedAt), reason: visitText(t), locNote: t.location && t.location !== 'here' ? ' · ' + locOf(t).short.toLowerCase() : '' })),
        queueCount: queue.length, noQueue: queue.length === 0,
        completedToday: s.tickets.filter(t => t.doctorId === d.id && t.status === 'completed').length,
        avgConsultText: minText(avgC)
      };
    };

    const generalRows = sTickets.filter(t => t.status === 'waiting' && t.doctorId === null).sort((a, b) => this.byOrder(a, b)).map(t => ({
      label: t.label, name: t.name,
      sub: 'Waiting ' + mins(t.joinedAt) + (t.skips ? ' · moved back after a missed call' : '') + (t.source === 'walkin' ? ' · walk-in' : ''),
      reason: visitText(t), locText: locOf(t).short, locBg: locOf(t).bg, locFg: locOf(t).fg,
      assigns: onDutyDocs.map(d => ({ code: d.code, aria: 'Assign ' + t.label + ' to ' + d.name, go: () => this.act(st => { this.assign(st, t.id, d.id); st.toast = t.label + ' assigned to ' + d.name + '.'; }) })),
      removeAria: 'Remove ' + t.label + ' from the queue',
      remove: () => this.act(st => { this.setStatus(st, t.id, 'cancelled', 'staff'); st.toast = t.label + ' removed from the queue.'; })
    }));
    const requeueFn = (t) => () => this.act(st => { this.requeue(st, t.id); st.toast = t.label + ' is back in the queue.'; });
    const missedRows = sTickets.filter(t => t.status === 'no_show').sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0)).map(t => {
      const d = docOf(t.doctorId);
      return { label: t.label, name: t.name, sub: 'Missed at ' + fmt(t.finishedAt || now) + (d ? ' · ' + d.name : ''), aria: 'Re-queue ' + t.label, requeue: requeueFn(t) };
    });

    const nav = (key) => {
      const on = s.page === key;
      return { bg: on ? '#1F5A50' : 'transparent', fg: on ? '#FFFFFF' : '#CFE3DD', current: on ? 'page' : 'false', go: () => this.setState({ page: key, clinicMenu: false }) };
    };
    const dateText = new Date(now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
    const titles = {
      board: ['Queue board', sc.name + ' · ' + dateText],
      doctors: ['Doctors', sc.name + ' · ' + plural(sDocs.length, 'doctor', 'doctors')],
      patients: ['Patients today', sc.name + ' · ' + plural(sTickets.length, 'patient', 'patients')],
      reports: ['Reports', sc.name + ' · today so far'],
      notifications: ['Notifications', 'Messages sent to patients today, in the app and by WhatsApp or SMS'],
      register: ['Register a new clinic', 'Set up a clinic with its own queues, doctors and dashboard']
    }[s.page];

    const doctorRows = sDocs.map(d => {
      const meta = DM[docStatus(d)];
      return {
        initials: this.initials(d.name), avatarBg: this.avatarBg(d), name: d.name, specialty: d.specialty, code: d.code, room: d.room,
        hours: worksToday(d) ? hoursRange(d) : 'Not working today', breakText: worksToday(d) ? breakText(d) : 'Off today',
        statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
        inQueue: waitingIn(sc.id, d.id), seen: sTickets.filter(t => t.doctorId === d.id && t.status === 'completed').length
      };
    });

    const filterDefs = [['all', 'All'], ['waiting', 'Waiting'], ['active', 'With doctor'], ['completed', 'Completed'], ['no_show', 'No-show'], ['cancelled', 'Cancelled']];
    const matchF = (t, f) => f === 'all' || (f === 'active' ? this.isActive(t) : t.status === f);
    const filterChips = filterDefs.map(([key, label]) => {
      const on = s.ptFilter === key;
      return Object.assign(pill(on), { label, count: sTickets.filter(t => matchF(t, key)).length, countBg: on ? '#1F5A50' : '#EEF3F1', go: () => this.setState({ ptFilter: key }) });
    });
    const pq = (s.ptSearch || '').trim().toLowerCase();
    const patientRows = sTickets
      .filter(t => matchF(t, s.ptFilter) && (!pq || t.name.toLowerCase().indexOf(pq) >= 0 || t.label.toLowerCase().indexOf(pq) >= 0 || t.phone.indexOf(pq) >= 0))
      .sort((a, b) => b.joinedAt - a.joinedAt || b.n - a.n)
      .map(t => {
        const meta = SM[t.status];
        const d = t.doctorId ? docOf(t.doctorId) : null;
        return {
          label: t.label, name: t.name, phone: t.phone, channel: (t.source === 'walkin' ? 'Walk-in, ' : '') + channelName[t.channel],
          visit: visitText(t) + (t.status === 'waiting' || t.status === 'called' ? ' · ' + locOf(t).short : ''),
          queue: t.type === 'general' ? 'General queue' : 'Chose this doctor',
          doctor: d ? d.name : 'Not assigned yet',
          statusLabel: meta.label, bg: meta.bg, fg: meta.fg,
          joined: fmt(t.joinedAt),
          waited: t.calledAt ? minsBetween(t.joinedAt, t.calledAt) : (t.status === 'waiting' ? mins(t.joinedAt) : '–'),
          canRequeue: t.status === 'no_show', noAction: t.status !== 'no_show', requeue: requeueFn(t), requeueAria: 'Re-queue ' + t.label
        };
      });

    // ----- Reports -----
    const hourStart = new Date(now);
    hourStart.setMinutes(0, 0, 0);
    const hourLabel = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric' });
    const buckets = [5, 4, 3, 2, 1, 0].map(k => {
      const from = hourStart.getTime() - k * 3600000;
      const to = from + 3600000;
      return { from, to, cnt: sTickets.filter(t => t.joinedAt >= from && t.joinedAt < to).length };
    });
    const maxCnt = Math.max.apply(null, buckets.map(b => b.cnt));
    const top = maxCnt <= 4 ? 4 : maxCnt <= 6 ? 6 : maxCnt <= 8 ? 8 : Math.ceil(maxCnt / 5) * 5;
    const peakIdx = maxCnt > 0 ? buckets.findIndex(b => b.cnt === maxCnt) : -1;
    const hourCols = buckets.map((b, i) => {
      const h = Math.round(b.cnt / top * 150);
      const range = hourLabel(b.from) + ' – ' + hourLabel(b.to);
      return {
        label: hourLabel(b.from), range, count: b.cnt, h,
        aria: range + ': ' + plural(b.cnt, 'patient', 'patients') + ' joined',
        tip: range + ' · ' + plural(b.cnt, 'patient', 'patients'), tipBottom: h + 8,
        showPeak: i === peakIdx && s.hoverHour !== i, hover: s.hoverHour === i,
        enter: () => this.setState({ hoverHour: i }), leave: () => this.setState({ hoverHour: null })
      };
    });
    const total = sTickets.length;
    const pct = (c) => (total ? Math.round(c / total * 100) : 0);
    const outcomeDefs = [['completed', 'Completed', '#257de0', '#FFFFFF'], ['active', 'With a doctor', '#f47230', '#191919'], ['waiting', 'Waiting', '#00b894', '#191919'], ['no_show', 'No-show', '#f2a600', '#191919'], ['cancelled', 'Cancelled', '#ee7fac', '#191919']];
    const outcomeLegend = outcomeDefs.map(([key, label, color, ink]) => {
      const c = sTickets.filter(t => (key === 'active' ? this.isActive(t) : t.status === key)).length;
      return { label, color, ink, count: c, pctText: pct(c) + '%', showText: total > 0 && c / total >= 0.15, aria: label + ': ' + c + ' (' + pct(c) + '%)' };
    });
    const outcomeParts = outcomeLegend.filter(p => p.count > 0);
    const genCount = sTickets.filter(t => t.type === 'general').length;
    const docCount = total - genCount;
    const choiceLegend = [{ label: 'General queue', color: '#257de0', count: genCount }, { label: 'Chose a doctor', color: '#f47230', count: docCount }].map(x => Object.assign(x, { value: x.count + ' (' + pct(x.count) + '%)' }));
    const perDoctor = sDocs.map(d => {
      const mine = sTickets.filter(t => t.doctorId === d.id);
      return {
        name: d.name,
        seen: mine.filter(t => t.status === 'completed').length,
        avgConsult: minText(this.mean(mine.filter(t => t.status === 'completed' && t.startedAt && t.finishedAt).map(t => (t.finishedAt - t.startedAt) / 60000))),
        avgWait: minText(this.mean(mine.filter(t => t.calledAt).map(t => (t.calledAt - t.joinedAt) / 60000))),
        noShows: mine.filter(t => t.status === 'no_show').length,
        waiting: mine.filter(t => t.status === 'waiting').length
      };
    });
    const completed = count('completed');
    const noShows = count('no_show');
    const toggleBtn = (on, go) => ({ bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#0B6555' : '#4D5D58', pressed: on ? 'true' : 'false', go });

    // ----- Notifications log -----
    const kindMeta = {
      joined: ['Joined', '#0E7A68'], approaching: ['Turn approaching', '#2F5BD3'], called: ['Called', '#D97706'], recall: ['Second call', '#D97706'],
      skipped: ['Moved back', '#B5560B'], requeued: ['Re-queued', '#0E7A68'],
      in_consultation: ['Consultation', '#7A3FC2'], completed: ['Completed', '#1F9D55'], no_show: ['No-show', '#B42318'],
      cancelled: ['Cancelled', '#6B7280'], assigned: ['Assigned', '#7A3FC2'], doctor: ['Doctor update', '#0F6C8C']
    };
    const chTone = { whatsapp: ['#E4F4EA', '#17663A'], sms: ['#E9F0FD', '#1E4FA8'], app: ['#EEF3F1', '#33433F'] };
    const allNotes = s.notes.filter(x => x.clinicId === sc.id).slice().reverse().map(x => {
      const t = s.tickets.find(tt => tt.id === x.ticketId);
      const km = kindMeta[x.kind] || ['Update', '#5A6B66'];
      const ch = x.channel || 'app';
      const viaApp = t && t.source === 'app';
      return {
        label: x.label, name: t ? t.name : '', text: x.text, time: fmt(x.at), kindLabel: km[0], dot: km[1],
        channelLabel: ch === 'app' ? 'In-app' : (viaApp ? 'App + ' : '') + channelName[ch], chBg: chTone[ch][0], chFg: chTone[ch][1]
      };
    });

    // ----- Walk-in dialog -----
    const walkSel = s.walkQueue === 'general' || onDutyDocs.some(d => d.id === s.walkQueue) ? s.walkQueue : 'general';
    const walkChoices = [{ id: 'general', label: 'General queue', sub: 'First available doctor · ' + generalWaiting + ' waiting' }]
      .concat(onDutyDocs.map(d => ({ id: d.id, label: d.name, sub: d.specialty + ' · ' + waitingIn(sc.id, d.id) + ' in queue' })))
      .map(o => Object.assign({}, o, radio(o.id === walkSel), { pick: () => this.setState({ walkQueue: o.id, walkError: '' }) }));
    const walkChannels = [['sms', 'SMS'], ['whatsapp', 'WhatsApp']].map(([key, label]) => Object.assign({ label, pick: () => this.setState({ walkChannel: key }) }, pill(s.walkChannel === key)));
    const walkReasonChips = REASONS.map(r => Object.assign({ label: r, pick: () => this.setState({ walkReason: s.walkReason === r ? '' : r }) }, pill(s.walkReason === r)));

    // ----- Notification settings (per clinic) -----
    const cfgLive = sc.settings || this.defaultSettings();
    const nd = s.setDraftN && s.setDraftN.clinicId === sc.id ? s.setDraftN : Object.assign({ clinicId: sc.id }, cfgLive);
    const setN = (patch) => this.setState({ setDraftN: Object.assign({}, nd, patch), setError: '' });
    const sampleDoc = sDocs[0] || { name: 'Dr. Example', room: 'Room 1' };
    const sampleVars = { number: (sampleDoc.code || 'A') + '-012', doctor: sampleDoc.name, room: sampleDoc.room, clinic: sc.name, ahead: nd.approachAt + (nd.approachAt === 1 ? ' patient' : ' patients') };
    const switchVis = (on) => ({ checked: on ? 'true' : 'false', track: on ? '#0E7A68' : '#C3D1CC', justify: on ? 'flex-end' : 'flex-start', state: on ? 'On' : 'Off' });
    const ns = {
      approach: switchVis(nd.approachOn), next: switchVis(nd.nextOn),
      toggleApproach: () => setN({ approachOn: !nd.approachOn }),
      toggleNext: () => setN({ nextOn: !nd.nextOn }),
      showThreshold: nd.approachOn,
      thresholds: [1, 2, 3, 5].map(n => Object.assign({ label: String(n), aria: 'Alert when ' + n + ' ahead', go: () => setN({ approachAt: n }) }, pill(nd.approachAt === n))),
      approachMsg: nd.approachMsg, nextMsg: nd.nextMsg, calledMsg: nd.calledMsg,
      onApproachMsg: (e) => setN({ approachMsg: e.target.value }),
      onNextMsg: (e) => setN({ nextMsg: e.target.value }),
      onCalledMsg: (e) => setN({ calledMsg: e.target.value }),
      approachPreview: this.fillTemplate(nd.approachMsg, sampleVars),
      nextPreview: this.fillTemplate(nd.nextMsg, sampleVars),
      calledPreview: this.fillTemplate(nd.calledMsg, sampleVars),
      walkChannels: [['sms', 'SMS'], ['whatsapp', 'WhatsApp']].map(([key, label]) => Object.assign({ label, go: () => setN({ walkChannel: key }) }, pill(nd.walkChannel === key))),
      dirty: !!(s.setDraftN && s.setDraftN.clinicId === sc.id),
      help: 'Placeholders: {number} queue number, {doctor} doctor, {room} room, {clinic} clinic name, {ahead} patients ahead (approaching alert only).'
    };
    const saveSettings = () => {
      const msgs = [nd.approachMsg, nd.nextMsg, nd.calledMsg].map(x => String(x || '').trim());
      if (msgs.some(x => !x)) return this.setState({ setError: 'Messages cannot be empty.' });
      if (msgs.some(x => x.length > 220)) return this.setState({ setError: 'Keep each message under 220 characters so it fits in one SMS.' });
      this.act(st => {
        const c = st.clinics.find(x => x.id === sc.id);
        c.settings = { approachOn: nd.approachOn, approachAt: nd.approachAt, nextOn: nd.nextOn, walkChannel: nd.walkChannel, approachMsg: msgs[0], nextMsg: msgs[1], calledMsg: msgs[2] };
        st.setDraftN = null;
        st.setError = '';
        st.toast = 'Notification settings saved for ' + sc.name + '.';
      });
    };
    const tabBtn = (on, go) => ({ bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#0B6555' : '#4D5D58', shadow: on ? '0 1px 3px rgba(15,31,28,0.18)' : 'none', pressed: on ? 'true' : 'false', go });

    // ----- Doctor portal -----
    const dvDoc = sDocs.find(d => d.id === s.doctorViewId) || sDocs[0] || null;
    const dv = card(dvDoc || { id: 'none', clinicId: sc.id, code: '', name: '', specialty: '', room: '', availability: 'off_duty', days: [], start: '', end: '', breakStart: '', breakEnd: '' });
    const doctorOptions = sDocs.map(d => {
      const on = !!dvDoc && d.id === dvDoc.id;
      return { name: d.name, initials: this.initials(d.name), avatarBg: this.avatarBg(d), bg: on ? '#EEF8F5' : '#FFFFFF', pressed: on ? 'true' : 'false', go: () => this.setState({ doctorViewId: d.id, doctorMenu: false, schedDraft: null, schedError: '' }) };
    });
    const hour = new Date(now).getHours();
    const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const shortName = dvDoc ? 'Dr. ' + dvDoc.name.replace(/^dr\.?\s*/i, '').split(/\s+/)[0] : '';
    const isDoctorPortal = s.view === 'doctor';
    const docNav = (key) => {
      const on = s.doctorPage === key;
      return { bg: on ? '#1F5A50' : 'transparent', fg: on ? '#FFFFFF' : '#CFE3DD', current: on ? 'page' : 'false', go: () => this.setState({ doctorPage: key, doctorMenu: false }) };
    };
    const sd = s.schedDraft && dvDoc && s.schedDraft.doctorId === dvDoc.id ? s.schedDraft
      : (dvDoc ? { doctorId: dvDoc.id, days: dvDoc.days.slice(), start: dvDoc.start, end: dvDoc.end, breakStart: dvDoc.breakStart, breakEnd: dvDoc.breakEnd, languages: dvDoc.languages, years: String(dvDoc.years), bio: dvDoc.bio }
        : { doctorId: null, days: [], start: '', end: '', breakStart: '', breakEnd: '', languages: '', years: '', bio: '' });
    const setDraft = (patch) => this.setState({ schedDraft: Object.assign({}, sd, patch), schedError: '' });
    const dayToggles = DAYS.map(([idx, label]) => {
      const on = sd.days.indexOf(idx) >= 0;
      return { label, bg: on ? '#0E7A68' : '#FFFFFF', fg: on ? '#FFFFFF' : '#33433F', bd: on ? '#0E7A68' : '#CFDBD6', pressed: on ? 'true' : 'false', toggle: () => setDraft({ days: on ? sd.days.filter(x => x !== idx) : sd.days.concat([idx]) }) };
    });
    const saveSchedule = () => {
      if (!dvDoc) return;
      let err = '';
      if (!sd.start || !sd.end || sd.end <= sd.start) err = 'End time must be after start time.';
      else if ((sd.breakStart && !sd.breakEnd) || (!sd.breakStart && sd.breakEnd)) err = 'Please set both break times, or clear both.';
      else if (sd.breakStart && (sd.breakEnd <= sd.breakStart || sd.breakStart < sd.start || sd.breakEnd > sd.end)) err = 'The break must sit inside your working hours.';
      else if (!/^\d{1,2}$/.test(String(sd.years).trim())) err = 'Years of experience should be a number.';
      else if (!sd.days.length) err = 'Choose at least one working day.';
      if (err) return this.setState({ schedError: err });
      this.act(st => {
        const d = st.doctors.find(x => x.id === dvDoc.id);
        Object.assign(d, { days: sd.days.slice(), start: sd.start, end: sd.end, breakStart: sd.breakStart, breakEnd: sd.breakEnd, languages: sd.languages.trim(), years: Number(sd.years), bio: sd.bio.trim() });
        st.schedDraft = null;
        st.schedError = '';
        st.toast = 'Schedule and profile saved. Patients now see your updated hours.';
      });
    };

    // ----- TV display -----
    const tvDocs = onDutyDocs.map(d => {
      const cur = s.tickets.find(t => t.doctorId === d.id && this.isActive(t)) || null;
      const next = s.tickets.filter(t => t.doctorId === d.id && t.status === 'waiting').sort((a, b) => this.byOrder(a, b)).slice(0, 2).map(t => ({ label: t.label }));
      const st = !cur ? (d.availability === 'on_break' ? ['On a short break', '#2A2350', '#D9CCFF'] : ['Ready for the next patient', '#16403A', '#BFEFE2'])
        : cur.status === 'called' ? ['Please proceed', '#F5A524', '#1F1300'] : ['In consultation', '#2A2350', '#D9CCFF'];
      return { room: d.room, name: d.name, label: cur ? cur.label : '—', numColor: cur ? '#FFFFFF' : '#5E7F78', statusText: st[0], statusBg: st[1], statusFg: st[2], next, noNext: next.length === 0 };
    });
    const calling = sTickets.filter(t => t.status === 'called').sort((a, b) => (b.calledAt || 0) - (a.calledAt || 0))[0] || null;
    const callDoc = calling ? docOf(calling.doctorId) : null;
    const tvGen = sTickets.filter(t => t.status === 'waiting' && t.doctorId === null).sort((a, b) => this.byOrder(a, b)).slice(0, 3).map(t => t.label);

    // ----- Actions -----
    const joinAsPatient = () => {
      const err = this.checkPatient(s.pName, s.pPhone);
      if (err) return this.setState({ pError: err });
      if (choiceDoc && choiceDoc.availability === 'off_duty') return this.setState({ pError: choiceDoc.name + ' has just gone off duty. Please go back and choose another option.' });
      this.act(st => {
        const t = this.join(st, st.pClinicId, st.pChoice, st.pName.trim(), st.pPhone.trim(), st.pChannel, 'app',
          { reason: st.pReason, reasonNote: (st.pNote || '').trim(), location: st.pLocation });
        st.myTicketId = t.id;
        st.myTicketIds.push(t.id);
        st.pScreen = 'ticket';
        st.pName = '';
        st.pPhone = '';
        st.pReason = '';
        st.pNote = '';
        st.pLocation = 'here';
        st.pError = '';
      });
    };
    const addWalkIn = () => {
      const err = this.checkPatient(s.walkName, s.walkPhone);
      if (err) return this.setState({ walkError: err });
      this.act(st => {
        const t = this.join(st, sc.id, walkSel, st.walkName.trim(), st.walkPhone.trim(), st.walkChannel, 'walkin',
          { reason: st.walkReason, reasonNote: '', location: 'here' });
        st.toast = 'Queue number ' + t.label + ' issued to ' + t.name + '. Updates go by ' + channelName[t.channel] + '.';
        st.walkName = '';
        st.walkPhone = '';
        st.walkReason = '';
        st.walkError = '';
        st.modal = null;
      });
    };
    const addDoctor = () => {
      const name = (s.newDocName || '').trim();
      if (name.length < 3) return this.setState({ docError: "Please enter the doctor's name." });
      this.act(st => {
        const existing = st.doctors.filter(d => d.clinicId === sc.id).length;
        const doc = {
          id: 'd' + st.nextDoc++, clinicId: sc.id, code: this.nextCode(st, sc.id),
          name: /^dr\.?\s/i.test(name) ? name : 'Dr. ' + name,
          specialty: (st.newDocSpec || '').trim() || 'General Practitioner',
          room: (st.newDocRoom || '').trim() || 'Room ' + (existing + 1),
          availability: 'available', freeSince: Date.now(),
          days: [1, 2, 3, 4, 5].concat(todayIdx === 0 || todayIdx === 6 ? [todayIdx] : []), start: '09:00', end: '17:00', breakStart: '13:00', breakEnd: '14:00',
          languages: 'English', years: 0, bio: 'Profile not written yet.'
        };
        st.doctors.push(doc);
        st.newDocName = '';
        st.newDocSpec = '';
        st.newDocRoom = '';
        st.docError = '';
        st.modal = null;
        st.toast = doc.name + ' added with queue code ' + doc.code + ' and set to Available.';
      });
    };
    const registerClinic = () => {
      const name = (s.regName || '').trim();
      const address = (s.regAddress || '').trim();
      const phone = (s.regPhone || '').trim();
      const person = (s.regPerson || '').trim();
      const email = (s.regEmail || '').trim();
      let err = '';
      if (name.length < 3) err = 'Please enter the clinic name.';
      else if (address.length < 5) err = "Please enter the clinic's address.";
      else if (!/^\+?[0-9][0-9 -]{6,16}[0-9]$/.test(phone)) err = 'Please enter a valid clinic phone number.';
      else if (person.length < 2) err = "Please enter the receptionist's name.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) err = 'Please enter a valid email address.';
      if (err) return this.setState({ regError: err });
      this.act(st => {
        const id = 'c' + st.nextClinic++;
        st.clinics.push({ id, name, address, phone, settings: this.defaultSettings() });
        st.staffClinicId = id;
        st.page = 'board';
        st.doctorViewId = null;
        st.walkQueue = 'general';
        st.regName = '';
        st.regAddress = '';
        st.regPhone = '';
        st.regPerson = '';
        st.regEmail = '';
        st.regError = '';
        st.toast = name + ' is registered and now appears in the patient app.';
      });
    };

    return {
      // prototype bar
      viewTabs,
      showPhoneToggle: s.view !== 'patient',
      togglePhone: () => this.setState({ showPhone: !s.showPhone }),
      phonePressed: s.showPhone ? 'true' : 'false',
      switchTrack: s.showPhone ? '#0E7A68' : '#3A524D',
      switchJustify: s.showPhone ? 'flex-end' : 'flex-start',
      resetDemo: () => { clearTimeout(this.toastTimer); this.setState(this.initialState()); },
      phoneRef: this.setPhoneRef,
      portalRef: this.setPortalRef,
      showPhone,
      showPortal,
      showTV,
      mainJustify: s.view === 'patient' ? 'center' : 'flex-start',
      hasToast: !!s.toast,
      toastText: s.toast,

      // patient phone
      showBanner: !!banner,
      bannerTitle: !banner ? '' : banner.channel === 'whatsapp' ? 'WhatsApp · HealthSafe Alerts' : banner.channel === 'sms' ? 'Messages · HealthSafe' : 'HealthSafe · ' + banner.label,
      bannerText: banner ? banner.text : '',
      bannerIsChat: bannerChat,
      bannerIsApp: !bannerChat,
      bannerIconBg: !banner ? '#0E7A68' : banner.channel === 'whatsapp' ? '#1E9E57' : banner.channel === 'sms' ? '#2F5BD3' : '#0E7A68',
      dismissBanner: () => this.setState({ pBanner: null }),
      openBanner: () => this.setState(bannerChat ? { pBanner: null, pScreen: 'messages', msgSeen: maxMsgId } : { pBanner: null, pScreen: 'ticket' }),
      pShowBack: s.pScreen === 'clinic' || s.pScreen === 'details' || s.pScreen === 'doctor',
      pShowLogo: !(s.pScreen === 'clinic' || s.pScreen === 'details' || s.pScreen === 'doctor'),
      pGoBack: () => this.setState({ pScreen: backTarget, pError: '' }),
      pTitle,
      goHome: () => this.setState({ pScreen: 'home', pError: '' }),
      pIsHome: s.pScreen === 'home',
      pIsClinic: s.pScreen === 'clinic' && !!pClinic,
      pIsDoctor: s.pScreen === 'doctor' && !!pdDoc,
      pIsDetails: s.pScreen === 'details' && !!pClinic,
      pIsTicket,
      pIsNoTicket,
      pIsMessages: onMsgTab,
      tabClinics: { color: tabColor(onClinicsTab), current: onClinicsTab ? 'page' : 'false', go: () => this.setState({ pScreen: 'home', pError: '' }) },
      tabTicket: { color: tabColor(onTicketTab), current: onTicketTab ? 'page' : 'false', go: () => this.setState({ pScreen: my ? 'ticket' : 'noticket' }) },
      tabMessages: { color: tabColor(onMsgTab), current: onMsgTab ? 'page' : 'false', go: () => this.setState({ pScreen: 'messages', msgSeen: maxMsgId }) },
      msgUnread,
      msgItems,
      noMsgs: msgItems.length === 0,
      msgEmptyText,
      pSearch: s.pSearch,
      onPSearch: (e) => this.setState({ pSearch: e.target.value }),
      clinicCards,
      clinicCountText: plural(clinicCards.length, 'clinic', 'clinics') + ' on HealthSafe',
      noClinicMatch: clinicCards.length === 0,
      hasMyActive: !!my && !this.isFinal(my),
      openMyTicket: () => this.setState({ pScreen: 'ticket' }),
      myLabel: my ? my.label : '',
      myStatusLabel: my ? SM[my.status].label : '',
      myClinicName: my ? clinicOf(my.clinicId).name : '',
      pClinicName: pClinic ? pClinic.name : '',
      pClinicAddress: pClinic ? pClinic.address : '',
      pClinicPhone: pClinic ? pClinic.phone : '',
      pClinicInitials: pClinic ? this.initials(pClinic.name) : '',
      pDutyText: pClinic ? pDocs.filter(d => d.availability !== 'off_duty').length + ' of ' + plural(pDocs.length, 'doctor', 'doctors') + ' on duty today' : '',
      hasNowServing: nowServing.length > 0,
      nowServing,
      generalWaitingText: (gw === 0 ? 'No one waiting' : plural(gw, 'patient', 'patients') + ' waiting') + (gEst.long ? ' · ' + gEst.long : ''),
      pickGeneral: () => this.setState({ pChoice: 'general', pScreen: 'details', pError: '' }),
      doctorChoices,
      noDoctorChoices: doctorChoices.length === 0,
      pd,
      choiceTitle: choiceDoc ? choiceDoc.name + "'s queue" : 'General queue · any available doctor',
      choiceSub: pClinic ? pClinic.name + (choiceDoc ? ' · ' + choiceDoc.room : '') : '',
      changeChoice: () => this.setState({ pScreen: 'clinic', pError: '' }),
      pName: s.pName,
      pPhone: s.pPhone,
      onPName: this.field('pName', 'pError'),
      onPPhone: this.field('pPhone', 'pError'),
      channelChoices,
      reasonChips,
      locationChoices,
      pNote: s.pNote,
      onPNote: (e) => this.setState({ pNote: e.target.value }),
      hasPError: !!s.pError,
      pError: s.pError,
      joinAsPatient,
      tk,
      leaveQueue: () => { if (my) this.act(st => this.setStatus(st, my.id, 'cancelled', 'patient')); },

      // portal shell
      isReceptionPortal: s.view === 'reception',
      isDoctorPortal,
      portalLabel: isDoctorPortal ? 'Doctor portal' : 'Clinic portal',
      scName: sc.name,
      scInitials: this.initials(sc.name),
      clinicMenuOpen: s.clinicMenu,
      clinicMenuExpanded: s.clinicMenu ? 'true' : 'false',
      toggleClinicMenu: () => this.setState({ clinicMenu: !s.clinicMenu }),
      clinicOptions: s.clinics.map(c => {
        const on = c.id === sc.id;
        return { name: c.name, initials: this.initials(c.name), bg: on ? '#EEF8F5' : '#FFFFFF', pressed: on ? 'true' : 'false', go: () => this.setState({ staffClinicId: c.id, clinicMenu: false, doctorViewId: null, schedDraft: null, walkQueue: 'general', page: s.page === 'register' ? 'board' : s.page }) };
      }),
      goRegister: () => this.setState({ page: 'register', clinicMenu: false, regError: '' }),
      navBoard: nav('board'),
      navDoctors: nav('doctors'),
      navPatients: nav('patients'),
      navReports: nav('reports'),
      navNotes: nav('notifications'),
      pageTitle: isDoctorPortal ? (dvDoc ? (s.doctorPage === 'schedule' ? 'Schedule & profile' : greet + ', ' + shortName) : 'Doctor portal') : titles[0],
      pageSub: isDoctorPortal ? (dvDoc ? (s.doctorPage === 'schedule' ? dvDoc.name + ' · what patients see when choosing a doctor' : dvDoc.specialty + ' · ' + dvDoc.room + ' · ' + dateText) : sc.name) : titles[1],
      timeText: fmt(now),
      showWalkInBtn: s.view === 'reception' && (s.page === 'board' || s.page === 'patients'),
      showAddDoctorBtn: s.view === 'reception' && s.page === 'doctors',
      isBoard: s.view === 'reception' && s.page === 'board',
      isDoctorsPage: s.view === 'reception' && s.page === 'doctors',
      isPatientsPage: s.view === 'reception' && s.page === 'patients',
      isReportsPage: s.view === 'reception' && s.page === 'reports',
      isNotesPage: s.view === 'reception' && s.page === 'notifications',
      isRegisterPage: s.view === 'reception' && s.page === 'register',
      openWalkIn: () => this.setState({ modal: 'walkin', walkError: '', walkReason: '', walkChannel: cfgLive.walkChannel }),
      openAddDoctor: () => this.setState({ modal: 'doctor', docError: '' }),
      closeModal: () => this.setState({ modal: null }),
      isWalkInModal: s.modal === 'walkin',
      isDoctorModal: s.modal === 'doctor',

      // board
      kWaiting: count('waiting'),
      kWaitingNote: generalWaiting + ' general · ' + (count('waiting') - generalWaiting) + ' for a chosen doctor',
      kActive: count('called') + count('in_consultation'),
      kDone: completed,
      kNoShowNote: plural(noShows, 'no-show', 'no-shows') + ' today',
      kAvgWait: minText(avgWait),
      generalRows,
      generalCount: generalRows.length,
      noGeneral: generalRows.length === 0,
      doctorCards: sDocs.map(card),
      noDoctorsYet: sDocs.length === 0,
      hasMissed: missedRows.length > 0,
      missedRows,

      // other reception pages
      doctorRows,
      filterChips,
      ptSearch: s.ptSearch,
      onPtSearch: (e) => this.setState({ ptSearch: e.target.value }),
      patientRows,
      noPatientRows: patientRows.length === 0,
      rTotal: total,
      rSeen: completed,
      rAvgWait: minText(avgWait),
      rAvgConsult: minText(this.mean(consultMins)),
      rNoShowRate: completed + noShows ? Math.round(noShows / (completed + noShows) * 100) + '%' : '–',
      chartBtn: toggleBtn(!s.reportTable, () => this.setState({ reportTable: false })),
      tableBtn: toggleBtn(s.reportTable, () => this.setState({ reportTable: true })),
      showHourChart: !s.reportTable,
      showHourTable: s.reportTable,
      yTicks: [{ label: String(top) }, { label: String(top / 2) }, { label: '0' }],
      hourCols,
      outcomeParts,
      outcomeLegend,
      outcomeAria: outcomeLegend.map(p => p.aria).join(', '),
      choiceParts: choiceLegend.filter(x => x.count > 0),
      choiceLegend,
      choiceAria: choiceLegend.map(x => x.label + ' ' + x.value).join(', '),
      perDoctor,
      allNotes,
      noNotes: allNotes.length === 0,
      regName: s.regName,
      regAddress: s.regAddress,
      regPhone: s.regPhone,
      regPerson: s.regPerson,
      regEmail: s.regEmail,
      onRegName: this.field('regName', 'regError'),
      onRegAddress: this.field('regAddress', 'regError'),
      onRegPhone: this.field('regPhone', 'regError'),
      onRegPerson: this.field('regPerson', 'regError'),
      onRegEmail: this.field('regEmail', 'regError'),
      hasRegError: !!s.regError,
      regError: s.regError,
      registerClinic,
      cancelRegister: () => this.setState({ page: 'board', regError: '' }),

      // dialogs
      walkName: s.walkName,
      walkPhone: s.walkPhone,
      onWalkName: this.field('walkName', 'walkError'),
      onWalkPhone: this.field('walkPhone', 'walkError'),
      walkChoices,
      walkChannels,
      walkReasonChips,
      ns,
      saveSettings,
      discardSettings: () => this.setState({ setDraftN: null, setError: '' }),
      restoreDefaults: () => setN(this.defaultSettings()),
      hasSetError: !!s.setError,
      setError: s.setError,
      notesLogBtn: tabBtn(s.notesTab !== 'settings', () => this.setState({ notesTab: 'log' })),
      notesSetBtn: tabBtn(s.notesTab === 'settings', () => this.setState({ notesTab: 'settings' })),
      showNotesLog: s.notesTab !== 'settings',
      showNotesSettings: s.notesTab === 'settings',
      hasWalkError: !!s.walkError,
      walkError: s.walkError,
      addWalkIn,
      newDocName: s.newDocName,
      newDocSpec: s.newDocSpec,
      newDocRoom: s.newDocRoom,
      onNewDocName: this.field('newDocName', 'docError'),
      onNewDocSpec: this.field('newDocSpec', 'docError'),
      onNewDocRoom: this.field('newDocRoom', 'docError'),
      nextRoomHint: 'Room ' + (sDocs.length + 1),
      hasDocError: !!s.docError,
      docError: s.docError,
      addDoctor,

      // doctor portal
      hasDv: !!dvDoc,
      noDv: !dvDoc,
      dv,
      dvGeneral: generalWaiting,
      dvWeek: dvDoc ? week(dvDoc) : [],
      doctorMenuOpen: s.doctorMenu,
      doctorMenuExpanded: s.doctorMenu ? 'true' : 'false',
      toggleDoctorMenu: () => this.setState({ doctorMenu: !s.doctorMenu }),
      doctorOptions,
      navDocQueue: docNav('queue'),
      navDocSched: docNav('schedule'),
      isDocQueuePage: !!dvDoc && s.doctorPage === 'queue',
      isDocSchedPage: !!dvDoc && s.doctorPage === 'schedule',
      dayToggles,
      sdStart: sd.start,
      sdEnd: sd.end,
      sdBreakStart: sd.breakStart,
      sdBreakEnd: sd.breakEnd,
      sdLanguages: sd.languages,
      sdYears: sd.years,
      sdBio: sd.bio,
      onSdStart: (e) => setDraft({ start: e.target.value }),
      onSdEnd: (e) => setDraft({ end: e.target.value }),
      onSdBreakStart: (e) => setDraft({ breakStart: e.target.value }),
      onSdBreakEnd: (e) => setDraft({ breakEnd: e.target.value }),
      onSdLanguages: (e) => setDraft({ languages: e.target.value }),
      onSdYears: (e) => setDraft({ years: e.target.value }),
      onSdBio: (e) => setDraft({ bio: e.target.value }),
      hasSchedError: !!s.schedError,
      schedError: s.schedError,
      schedDirty: !!(s.schedDraft && dvDoc && s.schedDraft.doctorId === dvDoc.id),
      saveSchedule,
      discardSchedule: () => this.setState({ schedDraft: null, schedError: '' }),

      // TV display
      tvDate: dateText,
      tvDocs,
      noTvDocs: tvDocs.length === 0,
      tvHasCalling: !!calling,
      tvNoCalling: !calling,
      tvCallingLabel: calling ? calling.label : '',
      tvCallingRoom: callDoc ? callDoc.room : '',
      tvCallingDoctor: callDoc ? callDoc.name : '',
      tvGeneralNext: tvGen.length ? tvGen.join(' · ') : 'No one waiting'
    };
  }
}
