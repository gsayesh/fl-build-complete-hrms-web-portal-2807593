/* Career Buddha HRMS — data layer.
   Views only ever call CB.api.<module>.<method>({…}) and get a Promise back.
   mode "demo"   → LocalAdapter below (business rules in JS, data in localStorage)
   mode "server" → the same call is sent to the PHP REST API using the ROUTES table (see /server). */
(function () {
  'use strict';
  const { date: D, util: U } = CB;
  const KEY = 'cb.hrms.db.v4', SKEY = 'cb.hrms.session';

  /* name → [HTTP verb, path]. :params are taken from the argument object. This table is the API contract. */
  const ROUTES = {
    'auth.login': ['POST', '/auth/login'], 'auth.logout': ['POST', '/auth/logout'], 'auth.me': ['GET', '/auth/me'], 'auth.password': ['POST', '/auth/password'],
    'dashboard.employee': ['GET', '/dashboard/employee'], 'dashboard.team': ['GET', '/dashboard/team'], 'dashboard.hr': ['GET', '/dashboard/hr'],
    'employees.list': ['GET', '/employees'], 'employees.meta': ['GET', '/employees/meta'], 'employees.get': ['GET', '/employees/:id'], 'employees.create': ['POST', '/employees'], 'employees.update': ['PUT', '/employees/:id'],
    'attendance.today': ['GET', '/attendance/today'], 'attendance.punch': ['POST', '/attendance/punch'], 'attendance.month': ['GET', '/attendance/month'], 'attendance.daily': ['GET', '/attendance/daily'], 'attendance.manual': ['POST', '/attendance/manual'],
    'leaves.balances': ['GET', '/leaves/balances'], 'leaves.list': ['GET', '/leaves'], 'leaves.apply': ['POST', '/leaves'], 'leaves.cancel': ['POST', '/leaves/:id/cancel'], 'leaves.decide': ['POST', '/leaves/:id/decision'],
    'payroll.slips': ['GET', '/payslips'], 'payroll.slip': ['GET', '/payslips/:month'], 'payroll.runs': ['GET', '/payroll/runs'], 'payroll.preview': ['GET', '/payroll/preview'], 'payroll.generate': ['POST', '/payroll/generate'], 'payroll.publish': ['POST', '/payroll/publish'],
    'reviews.list': ['GET', '/reviews'], 'reviews.self': ['POST', '/reviews/self'], 'reviews.rate': ['POST', '/reviews/rate'],
    'goals.list': ['GET', '/goals'], 'goals.save': ['POST', '/goals'],
    'announcements.list': ['GET', '/announcements'], 'announcements.create': ['POST', '/announcements'], 'announcements.remove': ['DELETE', '/announcements/:id'],
    'leads.create': ['POST', '/leads'], 'leads.list': ['GET', '/leads'], 'leads.update': ['PUT', '/leads/:id'], 'mandates.list': ['GET', '/mandates'],
    'documents.list': ['GET', '/documents'], 'tickets.list': ['GET', '/tickets'], 'tickets.create': ['POST', '/tickets'],
    'reports.mis': ['GET', '/reports/mis'], 'settings.get': ['GET', '/settings'], 'settings.update': ['PUT', '/settings'], 'audit.list': ['GET', '/audit'], 'notifications.list': ['GET', '/notifications'],
    'demo.reset': ['POST', '/demo/reset'],
  };

  /* ───────────── demo database ───────────── */
  let db = null, idx = null, hol = null;
  const today = () => D.today();
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || !db.meta || db.meta.version !== 4 || D.ym(db.meta.seededOn) !== D.ym(today())) { db = CB.seed(today()); save(); }
    reindex();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked: demo keeps working in memory */ } }
  function reindex() {
    idx = new Map(); db.attendance.forEach((r) => idx.set(r.e + '|' + r.d, r));
    hol = new Map(db.holidays.map((h) => [h.date, h.name]));
    CB.config.fyStartMonth = db.settings.fyStartMonth || 1;
  }
  const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
  const need = (me, ...roles) => { if (!me) throw fail('Please sign in to continue.', 401); if (roles.length && !roles.includes(me.role)) throw fail('You do not have access to this action.', 403); };
  const emp = (id) => db.employees.find((e) => e.id === id);
  const teamOf = (id) => db.employees.filter((e) => e.managerId === id);
  const manages = (me, id) => !!me.empId && (emp(id) || {}).managerId === me.empId;
  const canSee = (me, id) => me.role === 'hr' || me.empId === id || manages(me, id);
  const scope = (me, s) => (s === 'all' && me.role === 'hr' ? db.employees : s === 'team' ? (me.role === 'hr' ? db.employees : teamOf(me.empId)) : [emp(me.empId)].filter(Boolean));
  const brief = (e) => e && { id: e.id, name: e.name, dept: e.dept, designation: e.designation, managerId: e.managerId, location: e.location };
  const isWork = (d) => !D.isWeekend(d) && !hol.has(d);
  const workdays = (from, to) => D.range(from, to).filter(isWork);
  const log = (me, action, detail) => db.audit.unshift({ ts: today() + ' ' + D.nowTime(), user: me ? me.name : 'Website', action, detail });
  const ltName = (code) => (db.settings.leaveTypes.find((t) => t.code === code) || { name: code }).name;
  const leaveOn = (id, d) => db.leaves.find((l) => l.empId === id && l.status === 'Approved' && l.from <= d && l.to >= d);

  function dayInfo(e, d) {
    const r = idx.get(e.id + '|' + d), t = today();
    if (r) { const h = D.hours(r.i, r.o); const lateAt = db.settings.shift.start; const [lh, lm] = lateAt.split(':').map(Number); const lim = lh * 60 + lm + db.settings.shift.graceMins; const [ih, im] = r.i.split(':').map(Number);
      return { date: d, status: r.o && h < 5 ? 'Half Day' : 'Present', in: r.i, out: r.o, hours: h, source: r.s === 'manual' ? 'Manual' : 'Portal', by: r.b ? (emp(r.b) || { name: r.b }).name : '', note: r.n || '', late: ih * 60 + im > lim }; }
    if (d < e.joinedOn || d > t) {
      const ahead = d > t && !D.isWeekend(d) && !hol.has(d) ? leaveOn(e.id, d) : null;   /* approved leave shows on the calendar ahead of time */
      return ahead ? { date: d, status: 'On Leave', note: ltName(ahead.type) } : { date: d, status: D.isWeekend(d) ? 'Weekly Off' : hol.has(d) ? 'Holiday' : '—', note: hol.get(d) || '' };
    }
    if (D.isWeekend(d)) return { date: d, status: 'Weekly Off' };
    if (hol.has(d)) return { date: d, status: 'Holiday', note: hol.get(d) };
    const lv = leaveOn(e.id, d); if (lv) return { date: d, status: 'On Leave', note: ltName(lv.type) };
    return { date: d, status: d === t ? 'Not In' : 'Absent' };
  }
  function balances(e) {
    const yr = today().slice(0, 4);
    return db.settings.leaveTypes.map((t) => {
      const entitled = e.joinedOn.slice(0, 4) === yr ? Math.round((t.days * (13 - +e.joinedOn.slice(5, 7))) / 12) : t.days;
      const mine = db.leaves.filter((l) => l.empId === e.id && l.type === t.code && l.from.slice(0, 4) === yr);
      const used = U.sum(mine.filter((l) => l.status === 'Approved'), (l) => l.days), pending = U.sum(mine.filter((l) => l.status === 'Pending'), (l) => l.days);
      return { type: t.code, name: t.name, entitled, used, pending, balance: Math.max(0, entitled - used) };
    });
  }
  const leaveRow = (l) => Object.assign({}, l, { typeName: ltName(l.type), employee: brief(emp(l.empId)), approverName: (emp(l.approver) || { name: 'HR Admin' }).name });
  const revGoal = (id, m) => db.goals.find((g) => g.empId === id && g.month === m && g.kind === 'revenue');
  const perfStatus = (p) => (p >= 115 ? 'Excellent' : p >= 100 ? 'Good' : p >= 90 ? 'On Track' : 'Needs Attention');
  const CRIT = [['delivery', 'Client Delivery'], ['compliance', 'Process Compliance'], ['collab', 'Team Collaboration'], ['quality', 'Quality & TAT']];
  const lastYM = () => D.addMonths(D.ym(today()), -1);
  const cycles = () => [0, -1, -2].map((o) => D.quarter(D.ym(today()), o));
  const reviewRow = (r) => Object.assign({}, r, { employee: brief(emp(r.empId)), reviewerName: (emp(r.reviewer) || { name: '—' }).name, criteria: CRIT.map(([k, label]) => ({ key: k, label, score: r.scores ? r.scores[k] : null })) });
  function trend(endYM, n) { const out = []; for (let k = n - 1; k >= 0; k--) { const m = D.addMonths(endYM, -k), g = db.goals.filter((x) => x.month === m && x.kind === 'revenue'); out.push({ month: m, label: D.mon3(m), pct: g.length ? Math.round(U.sum(g, (x) => (x.achieved / x.target) * 100) / g.length) : 0 }); } return out; }
  function slipRow(p) { const e = emp(p.empId); return Object.assign({}, p, { employee: brief(e), bank: e ? e.bank : null, pan: e ? e.pan : '', uan: e ? e.uan : '', joinedOn: e ? e.joinedOn : '' }); }
  function lopFor(e, m) { const t = today(), end = m + '-' + String(D.daysIn(m)).padStart(2, '0'); return workdays(m + '-01', end < t ? end : D.add(t, -1)).filter((d) => d >= e.joinedOn && !idx.has(e.id + '|' + d) && !leaveOn(e.id, d)).length; }

  const L = {
    /* ── auth: Employee ID or work email + password (demo password for every account: demo123) ── */
    'auth.login'({ id, password }) {
      const key = String(id || '').trim().toLowerCase();
      if (!key || !password) throw fail('Enter your Employee ID and password.');
      if (password !== 'demo123') throw fail('Incorrect ID or password. Demo password is demo123.', 401);
      let user;
      if (key === 'hradmin' || key === 'hr@careerbuddha.in') user = { id: 'HRADMIN', empId: null, name: 'HR Admin', role: 'hr', designation: 'HR Administrator' };
      else { const e = db.employees.find((x) => x.id.toLowerCase() === key || x.email === key); if (!e) throw fail('No account found for that ID.', 401); if (e.status === 'Inactive') throw fail('This account is deactivated. Contact HR.', 403);
        user = { id: e.id, empId: e.id, name: e.name, role: e.dept === 'Human Resources' ? 'hr' : teamOf(e.id).length ? 'supervisor' : 'employee', designation: e.designation, dept: e.dept }; }
      localStorage.setItem(SKEY, JSON.stringify(user)); CB.state.user = user; return user;
    },
    'auth.password'({ current, next }, me) { need(me); if (current !== 'demo123') throw fail('Your current password is not correct.'); if (!next || next.length < 8) throw fail('Use at least 8 characters for the new password.'); return true; },
    'auth.logout'() { localStorage.removeItem(SKEY); CB.state.user = null; return true; },
    'auth.me'() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } },

    /* ── dashboards ── */
    'dashboard.employee'(p, me) {
      need(me); const e = emp(me.empId); if (!e) throw fail('No employee record is linked to this login.', 404);
      const slips = db.payslips.filter((s) => s.empId === e.id && s.status === 'Published').sort((a, b) => (a.month < b.month ? 1 : -1));
      const rv = db.reviews.filter((r) => r.empId === e.id && r.status === 'Completed').sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      const lq = cycles().find((c) => rv && c.key === rv.cycle), g = revGoal(e.id, lastYM()), gNow = revGoal(e.id, D.ym(today())), bal = balances(e);
      return { employee: e, manager: brief(emp(e.managerId)), lastSlip: slips[0] || null, review: rv ? reviewRow(rv) : null, reviewLabel: lq ? lq.label : '', goal: g || null, goalMonth: lastYM(), goalNow: gNow || null,
        balances: bal, leaveBalance: U.sum(bal, (b) => b.balance), today: dayInfo(e, today()), pendingLeaves: db.leaves.filter((l) => l.empId === e.id && l.status === 'Pending').length,
        announcements: db.announcements.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4), nextHoliday: db.holidays.find((h) => h.date >= today()) || null, openReview: db.reviews.find((r) => r.empId === e.id && r.status === 'Self Review') ? cycles()[0].label : '' };
    },
    'dashboard.team'(p, me) {
      need(me, 'supervisor', 'hr'); const team = teamOf(me.empId), t = today(), lm = lastYM();
      const rows = team.map((e) => { const g = revGoal(e.id, lm); return Object.assign(brief(e), { today: dayInfo(e, t), goal: g, pct: g ? U.pct(g.achieved, g.target) : null }); });
      const tg = rows.filter((r) => r.goal);
      return { team: rows, present: rows.filter((r) => r.today.status === 'Present' || r.today.status === 'Half Day').length, notIn: rows.filter((r) => r.today.status === 'Not In').length, onLeave: rows.filter((r) => r.today.status === 'On Leave').length,
        pendingLeaves: db.leaves.filter((l) => l.status === 'Pending' && manages(me, l.empId)).map(leaveRow), reviewsDue: db.reviews.filter((r) => r.status === 'Manager Review' && r.reviewer === me.empId).map(reviewRow), cycle: cycles()[0],
        target: U.sum(tg, (r) => r.goal.target), achieved: U.sum(tg, (r) => r.goal.achieved), month: lm, trend: trend(lm, 6) };
    },
    'dashboard.hr'({ q = -1 }, me) {
      need(me, 'hr'); const t = today(), cur = D.ym(t), lm = lastYM(), per = D.quarter(cur, +q), end = per.months[2] < cur ? per.months[2] : lm;
      const onLeave = db.employees.filter((e) => leaveOn(e.id, t)).length, slips = db.payslips.filter((s) => s.month === lm), run = db.payruns.find((r) => r.month === lm);
      const eligible = db.employees.filter((e) => D.ym(e.joinedOn) <= lm).length, done = slips.filter((s) => s.status === 'Published').length;
      const perf = db.goals.filter((g) => g.month === lm && g.kind === 'revenue').map((g) => ({ employee: brief(emp(g.empId)), target: g.target, achieved: g.achieved, pct: U.pct(g.achieved, g.target) })).sort((a, b) => b.pct - a.pct || b.achieved - a.achieved);
      const key = ['CB1024', 'CB1156', 'CB1108', 'CB1122'], top = perf.filter((r) => key.includes(r.employee.id)).concat(perf.filter((r) => !key.includes(r.employee.id)).slice(0, 2)).sort((a, b) => b.pct - a.pct);
      const todayRows = db.employees.map((e) => dayInfo(e, t).status);
      return { period: per, periods: [0, -1, -2, -3].map((o) => ({ q: o, label: D.quarter(cur, o).full })), q: +q, total: db.employees.length, active: db.employees.length - onLeave, onLeave, newJoiners: db.employees.filter((e) => e.joinedOn >= per.from && e.joinedOn <= per.to).length,
        trend: trend(end, 6), payroll: { month: lm, status: run ? run.status : 'Not Started', processed: done, pending: Math.max(0, eligible - done), failed: 0, pct: U.pct(done, eligible) }, perf: top.map((r) => Object.assign(r, { status: perfStatus(r.pct) })), perfMonth: lm,
        pendingLeaves: db.leaves.filter((l) => l.status === 'Pending').length, newLeads: db.leads.filter((l) => l.status === 'New').length, attendance: { present: todayRows.filter((s) => s === 'Present' || s === 'Half Day').length, notIn: todayRows.filter((s) => s === 'Not In').length },
        reviewsOpen: db.reviews.filter((r) => r.cycle === cycles()[0].key && r.status !== 'Completed').length, joiners: db.employees.filter((e) => e.joinedOn >= per.from && e.joinedOn <= per.to).map(brief) };
    },

    /* ── employee records ── */
    'employees.list'({ q = '', dept = '', status = '', scope: s = 'all' }, me) {
      need(me, 'hr', 'supervisor'); const t = today(), needle = q.toLowerCase();
      return scope(me, me.role === 'hr' ? s : 'team').filter((e) => (!dept || e.dept === dept) && (!status || e.status === status) && (!needle || (e.name + ' ' + e.id + ' ' + e.designation + ' ' + e.email).toLowerCase().includes(needle)))
        .map((e) => Object.assign(brief(e), { email: e.email, phone: e.phone, joinedOn: e.joinedOn, status: e.status, type: e.type, managerName: (emp(e.managerId) || { name: '—' }).name, today: dayInfo(e, t).status }));
    },
    'employees.meta'(p, me) { need(me); return { depts: [...new Set(db.employees.map((e) => e.dept))].sort(), designations: [...new Set(db.employees.map((e) => e.designation))].sort(), managers: db.employees.filter((e) => teamOf(e.id).length).map(brief), locations: [...new Set(db.employees.map((e) => e.location))].sort() }; },
    'employees.get'({ id }, me) {
      need(me); id = id || me.empId; const e = emp(id); if (!e) throw fail('Employee not found.', 404); if (!canSee(me, id)) throw fail('You can only view your own record or your team’s.', 403);
      const out = Object.assign({}, e, { manager: brief(emp(e.managerId)), reports: teamOf(e.id).map(brief), balances: balances(e) });
      if (me.role !== 'hr' && me.empId !== id) { delete out.salary; delete out.bank; delete out.pan; delete out.uan; delete out.dob; delete out.address; }
      return out;
    },
    'employees.create'(p, me) {
      need(me, 'hr'); if (!p.name || !p.dept || !p.designation || !p.joinedOn) throw fail('Name, department, designation and joining date are required.');
      const n = Math.max(...db.employees.map((e) => +e.id.slice(2))) + 1, basic = Math.max(10000, +p.basic || 24000);
      const e = { id: 'CB' + n, name: p.name, gender: p.gender || 'F', dept: p.dept, designation: p.designation, grade: p.grade || 'AC', managerId: p.managerId || null, email: p.email || p.name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@careerbuddha.in',
        phone: p.phone || '', joinedOn: p.joinedOn, status: 'Active', type: p.type || 'Permanent', location: p.location || 'Bengaluru', dob: p.dob || '', pan: '', uan: '', bank: { name: '', account: '', ifsc: '' }, address: '', emergency: { name: '', relation: '', phone: '' },
        salary: Object.assign(CB.payroll.structure(basic), { tdsRate: basic >= 80000 ? 10 : basic >= 55000 ? 7.5 : basic >= 34000 ? 3 : 0 }) };
      db.employees.push(e); log(me, 'Employee added', e.id + ' ' + e.name + ' — ' + e.designation + ', ' + e.dept); save(); return e;
    },
    'employees.update'(p, me) {
      need(me); const e = emp(p.id); if (!e) throw fail('Employee not found.', 404);
      const self = ['phone', 'address'], hr = ['name', 'dept', 'designation', 'managerId', 'email', 'phone', 'address', 'status', 'type', 'location', 'joinedOn', 'dob', 'pan', 'uan'];
      if (me.role !== 'hr' && me.empId !== e.id) throw fail('You can only edit your own profile.', 403);
      (me.role === 'hr' ? hr : self).forEach((k) => { if (p[k] !== undefined) e[k] = p[k]; });
      ['emergencyName:name', 'emergencyRelation:relation', 'emergencyPhone:phone'].forEach((m) => { const [a, b] = m.split(':'); if (p[a] !== undefined) e.emergency[b] = p[a]; });
      if (me.role === 'hr') { if (p.bankName !== undefined) e.bank = { name: p.bankName, account: p.bankAccount, ifsc: p.bankIfsc }; if (p.basic) e.salary = Object.assign(CB.payroll.structure(+p.basic), { tdsRate: e.salary.tdsRate }); }
      log(me, 'Employee record updated', e.id + ' ' + e.name); save(); return e;
    },

    /* ── attendance: portal check-in/out + supervisor manual check-in ── */
    'attendance.today'(p, me) { need(me); const e = emp(me.empId); return e ? Object.assign(dayInfo(e, today()), { shift: db.settings.shift }) : null; },
    'attendance.punch'(p, me) {
      need(me); const e = emp(me.empId); if (!e) throw fail('No employee record is linked to this login.'); const t = today(), k = e.id + '|' + t, now = D.nowTime(); let r = idx.get(k);
      if (!r) { r = { e: e.id, d: t, i: now, o: null, s: 'portal' }; db.attendance.push(r); idx.set(k, r); } else if (!r.o) r.o = now > r.i ? now : r.i; else throw fail('You have already checked out for today.');
      save(); return dayInfo(e, t);
    },
    'attendance.month'({ empId, month }, me) {
      need(me); const id = empId || me.empId, e = emp(id); if (!e) throw fail('Employee not found.', 404); if (!canSee(me, id)) throw fail('Not allowed.', 403);
      const m = month || D.ym(today()), days = D.range(m + '-01', m + '-' + String(D.daysIn(m)).padStart(2, '0')).map((d) => dayInfo(e, d)), c = (s) => days.filter((x) => x.status === s).length, worked = days.filter((x) => x.hours);
      return { employee: brief(e), month: m, days, summary: { present: c('Present'), half: c('Half Day'), leave: c('On Leave'), absent: c('Absent'), late: days.filter((x) => x.late).length, manual: days.filter((x) => x.source === 'Manual').length, avgHours: worked.length ? U.sum(worked, (x) => x.hours) / worked.length : 0 } };
    },
    'attendance.daily'({ date, scope: s = 'team' }, me) {
      need(me, 'supervisor', 'hr'); const d = date || today();
      return { date: d, working: isWork(d), holiday: hol.get(d) || '', rows: scope(me, me.role === 'hr' ? s === 'team' && me.empId ? 'team' : 'all' : 'team').filter((e) => e.joinedOn <= d).map((e) => Object.assign(brief(e), dayInfo(e, d))) };
    },
    'attendance.manual'({ empId, date, in: tin, out, note }, me) {
      need(me, 'supervisor', 'hr'); const e = emp(empId); if (!e) throw fail('Employee not found.', 404);
      if (me.role !== 'hr' && !manages(me, empId)) throw fail('You can record attendance only for your own team.', 403);
      const d = date || today(); if (d > today()) throw fail('Attendance cannot be recorded for a future date.'); if (d < D.add(today(), -31) && me.role !== 'hr') throw fail('Entries older than 31 days need HR.');
      if (!tin) throw fail('Enter the check-in time.'); if (out && out <= tin) throw fail('Check-out must be after check-in.'); if (!note || note.length < 4) throw fail('Add a short reason — it is kept in the audit trail.');
      const k = e.id + '|' + d; let r = idx.get(k); if (!r) { r = { e: e.id, d }; db.attendance.push(r); idx.set(k, r); }
      Object.assign(r, { i: tin, o: out || null, s: 'manual', b: me.empId || 'HRADMIN', n: note });
      log(me, 'Manual check-in recorded', e.id + ' ' + e.name + ' — ' + D.fmt(d) + ', ' + D.time12(tin) + (out ? '–' + D.time12(out) : '') + ' · ' + note); save(); return dayInfo(e, d);
    },

    /* ── leave: apply → manager approves/rejects → balances and attendance update ── */
    'leaves.balances'({ empId }, me) { need(me); const id = empId || me.empId; if (!canSee(me, id)) throw fail('Not allowed.', 403); const e = emp(id); return e ? balances(e) : []; },
    'leaves.list'({ scope: s = 'mine', status = '' }, me) {
      need(me); const ids = new Set(scope(me, s === 'mine' ? 'self' : s).map((e) => e.id));
      return db.leaves.filter((l) => ids.has(l.empId) && (!status || l.status === status)).sort((a, b) => (a.status === 'Pending' ? 0 : 1) - (b.status === 'Pending' ? 0 : 1) || (a.from < b.from ? 1 : -1)).slice(0, 400).map(leaveRow);
    },
    'leaves.apply'({ type, from, to, reason }, me) {
      need(me); const e = emp(me.empId); if (!e) throw fail('No employee record is linked to this login.');
      if (!type || !from || !to) throw fail('Choose a leave type and dates.'); if (to < from) throw fail('The end date is before the start date.'); if (!reason || reason.length < 4) throw fail('Please add a reason for your manager.');
      const days = workdays(from, to).length; if (!days) throw fail('Those dates fall on a weekend or holiday.');
      if (db.leaves.some((l) => l.empId === e.id && ['Pending', 'Approved'].includes(l.status) && l.from <= to && l.to >= from)) throw fail('You already have leave on one of those dates.');
      const b = balances(e).find((x) => x.type === type); if (!b) throw fail('Unknown leave type.'); if (days > b.balance - b.pending) throw fail('Only ' + (b.balance - b.pending) + ' day(s) of ' + b.name + ' available.');
      const l = { id: 'LV' + (Math.max(5000, ...db.leaves.map((x) => +x.id.slice(2))) + 1), empId: e.id, type, from, to, days, reason, status: 'Pending', appliedOn: today(), approver: e.managerId, decidedOn: null, comment: '' };
      db.leaves.push(l); save(); return leaveRow(l);
    },
    'leaves.cancel'({ id }, me) { need(me); const l = db.leaves.find((x) => x.id === id); if (!l || l.empId !== me.empId) throw fail('Request not found.', 404); if (l.status !== 'Pending') throw fail('Only pending requests can be withdrawn.'); l.status = 'Cancelled'; l.decidedOn = today(); save(); return leaveRow(l); },
    'leaves.decide'({ id, decision, comment = '' }, me) {
      need(me, 'supervisor', 'hr'); const l = db.leaves.find((x) => x.id === id); if (!l) throw fail('Request not found.', 404);
      if (me.role !== 'hr' && !manages(me, l.empId)) throw fail('Only the reporting manager or HR can decide this request.', 403);
      if (l.status !== 'Pending') throw fail('This request was already ' + l.status.toLowerCase() + '.'); if (!['Approved', 'Rejected'].includes(decision)) throw fail('Invalid decision.');
      if (decision === 'Rejected' && comment.length < 4) throw fail('Add a note so the employee knows why.');
      Object.assign(l, { status: decision, comment, decidedOn: today(), decidedBy: me.name }); const e = emp(l.empId);
      log(me, 'Leave ' + decision.toLowerCase(), e.id + ' ' + e.name + ' — ' + ltName(l.type) + ', ' + l.days + ' day' + (l.days > 1 ? 's' : '')); save(); return leaveRow(l);
    },

    /* ── payroll & payslips ── */
    'payroll.slips'({ empId }, me) { need(me); const id = empId || me.empId; if (me.role !== 'hr' && me.empId !== id) throw fail('Payslips are visible only to the employee and HR.', 403); return db.payslips.filter((s) => s.empId === id && (me.role === 'hr' || s.status === 'Published')).sort((a, b) => (a.month < b.month ? 1 : -1)).map(slipRow); },
    'payroll.slip'({ empId, month }, me) { need(me); const id = empId || me.empId; if (me.role !== 'hr' && me.empId !== id) throw fail('Payslips are visible only to the employee and HR.', 403); const s = db.payslips.find((x) => x.empId === id && x.month === month && (me.role === 'hr' || x.status === 'Published')); if (!s) throw fail('No payslip for that month.', 404); return slipRow(s); },
    'payroll.runs'(p, me) {
      need(me, 'hr'); const cur = D.ym(today()), months = [cur, ...db.payruns.map((r) => r.month).filter((m) => m !== cur).sort().reverse()];
      return months.map((m) => { const run = db.payruns.find((r) => r.month === m), s = db.payslips.filter((x) => x.month === m);
        return { month: m, status: run ? run.status : 'Not Started', processedOn: run ? run.processedOn : null, by: run ? run.by : '', count: s.length, gross: U.sum(s, (x) => x.gross), ded: U.sum(s, (x) => x.ded), net: U.sum(s, (x) => x.net), eligible: db.employees.filter((e) => D.ym(e.joinedOn) <= m && e.status !== 'Inactive').length }; });
    },
    'payroll.preview'({ month }, me) {
      need(me, 'hr'); const saved = db.payslips.filter((s) => s.month === month), run = db.payruns.find((r) => r.month === month);
      const rows = (saved.length ? saved : db.employees.filter((e) => D.ym(e.joinedOn) <= month && e.status !== 'Inactive').map((e) => CB.payroll.compute(e, month, lopFor(e, month)))).map(slipRow);
      return { month, status: run ? run.status : 'Not Started', rows, totals: { gross: U.sum(rows, (r) => r.gross), ded: U.sum(rows, (r) => r.ded), net: U.sum(rows, (r) => r.net), pf: U.sum(rows, (r) => r.deductions.pf), tds: U.sum(rows, (r) => r.deductions.tds), lop: rows.filter((r) => r.lopDays).length } };
    },
    'payroll.generate'({ month }, me) {
      need(me, 'hr'); const run = db.payruns.find((r) => r.month === month); if (run && run.status === 'Published') throw fail('Payroll for ' + D.month(month) + ' is already published.');
      db.payslips = db.payslips.filter((s) => s.month !== month);
      db.employees.filter((e) => D.ym(e.joinedOn) <= month && e.status !== 'Inactive').forEach((e) => db.payslips.push(Object.assign(CB.payroll.compute(e, month, lopFor(e, month)), { status: 'Draft' })));
      if (run) Object.assign(run, { status: 'Draft', processedOn: today(), by: me.name }); else db.payruns.push({ month, status: 'Draft', processedOn: today(), by: me.name });
      log(me, 'Payroll generated', D.month(month) + ' draft — ' + db.payslips.filter((s) => s.month === month).length + ' payslips'); save(); return L['payroll.preview']({ month }, me);
    },
    'payroll.publish'({ month }, me) {
      need(me, 'hr'); const run = db.payruns.find((r) => r.month === month); if (!run) throw fail('Generate the payroll first.'); if (run.status === 'Published') throw fail('Already published.');
      db.payslips.forEach((s) => { if (s.month === month) s.status = 'Published'; }); run.status = 'Published'; run.processedOn = today();
      db.announcements.unshift({ id: U.uid('AN'), title: D.month(month) + ' payslips are now available', category: 'Payroll', date: today(), by: me.name, audience: 'All', pinned: false, body: 'Payslips for ' + D.month(month) + ' have been published. Open Payslips to view or download yours.' });
      log(me, 'Payroll published', D.month(month) + ' — ' + db.payslips.filter((s) => s.month === month).length + ' payslips'); save(); return L['payroll.preview']({ month }, me);
    },

    /* ── performance reviews ── */
    'reviews.list'({ scope: s = 'mine', cycle = '' }, me) {
      need(me); const ids = new Set(scope(me, s === 'mine' ? 'self' : s).map((e) => e.id)), cy = cycles();
      const rows = db.reviews.filter((r) => ids.has(r.empId) && (!cycle || r.cycle === cycle)).map(reviewRow).map((r) => { const c = cy.find((x) => x.key === r.cycle); return Object.assign(r, { cycleLabel: c ? c.label : r.cycle, cycleRange: c ? c.range : '' }); });
      return { cycles: cy.map((c) => ({ key: c.key, label: c.label, range: c.range })), criteria: CRIT.map(([key, label]) => ({ key, label })), rows: rows.sort((a, b) => (a.cycle < b.cycle ? 1 : a.cycle > b.cycle ? -1 : a.employee.name.localeCompare(b.employee.name))) };
    },
    'reviews.self'({ cycle, note }, me) { need(me); const r = db.reviews.find((x) => x.empId === me.empId && x.cycle === cycle); if (!r) throw fail('No review is open for you in this cycle.', 404); if (r.status !== 'Self Review') throw fail('Your self-assessment was already submitted.'); if (!note || note.length < 20) throw fail('Write at least a couple of sentences about your quarter.'); r.selfNote = note; r.status = 'Manager Review'; save(); return reviewRow(r); },
    'reviews.rate'(p, me) {
      need(me, 'supervisor', 'hr'); const r = db.reviews.find((x) => x.empId === p.empId && x.cycle === p.cycle); if (!r) throw fail('Review not found.', 404);
      if (me.role !== 'hr' && !manages(me, p.empId)) throw fail('Only the reporting manager or HR can rate this review.', 403);
      const sc = {}; for (const [k, label] of CRIT) { const v = +p[k]; if (!(v >= 0 && v <= 100)) throw fail('Enter a 0–100 score for ' + label + '.'); sc[k] = Math.round(v); }
      Object.assign(r, { scores: sc, overall: Math.round(U.sum(Object.values(sc)) / 4), managerNote: p.note || '', status: 'Completed', date: today(), reviewer: me.empId || r.reviewer });
      const e = emp(r.empId); log(me, 'Performance review completed', e.id + ' ' + e.name + ' — ' + r.overall + '%'); save(); return reviewRow(r);
    },

    /* ── targets & goals ── */
    'goals.list'({ scope: s = 'mine', month }, me) {
      need(me); const m = month || lastYM(), ids = new Set(scope(me, s === 'mine' ? 'self' : s).map((e) => e.id)), cur = D.ym(today());
      const rows = db.goals.filter((g) => g.month === m && ids.has(g.empId)).map((g) => Object.assign({}, g, { employee: brief(emp(g.empId)), pct: U.pct(g.achieved, g.target) }));
      const mine = s === 'mine' ? [5, 4, 3, 2, 1, 0].map((k) => { const mm = D.addMonths(cur, -k), g = revGoal(me.empId, mm); return { month: mm, label: D.mon3(mm), pct: g ? U.pct(g.achieved, g.target) : 0, target: g ? g.target : 0, achieved: g ? g.achieved : 0 }; }) : [];
      return { month: m, months: [0, 1, 2, 3, 4, 5].map((k) => D.addMonths(cur, -k)), rows: rows.sort((a, b) => (a.kind === b.kind ? b.pct - a.pct : a.kind === 'revenue' ? -1 : 1)), history: mine };
    },
    'goals.save'(p, me) {
      need(me); let g = p.id ? db.goals.find((x) => x.id === p.id) : null;
      if (g) { if (me.role === 'employee' && g.empId !== me.empId) throw fail('Not allowed.', 403); if (me.role === 'supervisor' && g.empId !== me.empId && !manages(me, g.empId)) throw fail('Not allowed.', 403);
        if (p.achieved !== undefined) g.achieved = Math.max(0, +p.achieved || 0); if (me.role !== 'employee') { if (p.target) g.target = +p.target; if (p.title) g.title = p.title; } }
      else { need(me, 'supervisor', 'hr'); if (me.role !== 'hr' && !manages(me, p.empId)) throw fail('You can set goals only for your team.', 403); if (!p.title || !(+p.target > 0)) throw fail('Give the goal a title and a target.');
        g = { id: 'G' + (Math.max(7000, ...db.goals.map((x) => +x.id.slice(1))) + 1), empId: p.empId, month: p.month || D.ym(today()), title: p.title, unit: p.unit || '', target: +p.target, achieved: +p.achieved || 0, kind: p.unit === '₹' && /revenue|billing/i.test(p.title) ? 'revenue' : 'kpi' }; db.goals.push(g); }
      save(); return g;
    },

    /* ── information sharing ── */
    'announcements.list'() { return db.announcements.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.date < b.date ? 1 : -1)); },
    'announcements.create'(p, me) { need(me, 'hr', 'supervisor'); if (!p.title || !p.body) throw fail('Add a title and a message.'); const a = { id: U.uid('AN'), title: p.title, body: p.body, category: p.category || 'General', date: today(), by: me.name, audience: p.audience || 'All', pinned: !!p.pinned }; db.announcements.unshift(a); log(me, 'Announcement posted', a.title); save(); return a; },
    'announcements.remove'({ id }, me) { need(me, 'hr'); db.announcements = db.announcements.filter((a) => a.id !== id); save(); return true; },

    /* ── lead capture (public website form → HR inbox) ── */
    'leads.create'(p) {
      if (!p.name || !/^\S+@\S+\.\S+$/.test(p.email || '') || !p.phone) throw fail('Please share your name, a valid email and a phone number.');
      const l = { id: 'LD' + (Math.max(2400, ...db.leads.map((x) => +x.id.slice(2))) + 1), name: p.name, company: p.company || '—', email: p.email, phone: p.phone, service: p.service || 'General enquiry', message: p.message || '', source: p.source || 'Website form', status: 'New', owner: '', createdOn: today(), notes: [] };
      db.leads.unshift(l); log(null, 'Lead captured', l.name + ' — ' + l.company + ' (' + l.service + ')'); save(); return { id: l.id };
    },
    'leads.list'(p, me) { need(me, 'hr'); return db.leads.slice().sort((a, b) => (a.createdOn < b.createdOn ? 1 : a.createdOn > b.createdOn ? -1 : a.id < b.id ? 1 : -1)); },
    'leads.update'(p, me) { need(me, 'hr'); const l = db.leads.find((x) => x.id === p.id); if (!l) throw fail('Lead not found.', 404); if (p.status) l.status = p.status; if (p.owner !== undefined) l.owner = p.owner; if (p.note) l.notes.unshift({ on: today(), by: me.name, text: p.note }); if (p.status) log(me, 'Lead moved to ' + p.status, l.name + ' — ' + l.company); save(); return l; },
    'mandates.list'() { return db.mandates; },

    'documents.list'({ empId }, me) {
      need(me); const id = empId || me.empId; if (me.role !== 'hr' && me.empId !== id) throw fail('Not allowed.', 403); const e = emp(id); if (!e) return [];
      const fy = today().slice(0, 4), docs = [['Offer Letter', 'Employment', e.joinedOn, '184 KB'], ['Appointment Letter', 'Employment', D.add(e.joinedOn, 7), '212 KB'], ['PAN Card', 'KYC', D.add(e.joinedOn, 2), '96 KB'], ['Aadhaar (masked)', 'KYC', D.add(e.joinedOn, 2), '118 KB'], ['Form 16 — FY ' + (fy - 1) + '-' + String(fy).slice(2), 'Tax', fy + '-06-12', '240 KB'], ['Group Mediclaim e-card', 'Benefits', fy + '-04-03', '75 KB'], ['Code of Conduct — signed', 'Policy', D.add(e.joinedOn, 1), '330 KB']];
      return docs.filter((d) => d[2] <= today()).map((d, i) => ({ id: 'DOC' + i, name: d[0], category: d[1], date: d[2], size: d[3] })).sort((a, b) => (a.date < b.date ? 1 : -1));
    },
    'tickets.list'(p, me) { need(me); return db.tickets.filter((t) => me.role === 'hr' || t.empId === me.empId).sort((a, b) => (a.date < b.date ? 1 : -1)); },
    'tickets.create'(p, me) { need(me); if (!p.subject || !p.message) throw fail('Add a subject and a few details.'); const t = { id: 'HS' + (Math.max(1042, ...db.tickets.map((x) => +x.id.slice(2))) + 1), empId: me.empId, subject: p.subject, category: p.category || 'General', status: 'Open', date: today(), message: p.message }; db.tickets.unshift(t); save(); return t; },

    /* ── MIS reports ── */
    'reports.mis'(p, me) {
      need(me, 'hr'); const t = today(), cur = D.ym(t), lm = lastYM(), E = db.employees, cnt = (arr, f) => Object.entries(U.groupBy(arr, f)).map(([label, v]) => ({ label, value: v.length })).sort((a, b) => b.value - a.value);
      const days = workdays(D.add(t, -34), D.add(t, -1)).slice(-20), dayPct = days.map((d) => { const el = E.filter((e) => e.joinedOn <= d); return { date: d, label: D.fmtShort(d), pct: Math.round((el.filter((e) => idx.has(e.id + '|' + d)).length / el.length) * 1000) / 10 }; });
      const from = lm + '-01', monthDays = workdays(from, D.add(t, -1)).filter((d) => D.ym(d) === lm), recs = db.attendance.filter((r) => D.ym(r.d) === lm);
      const deptAtt = Object.entries(U.groupBy(E, (e) => e.dept)).map(([label, list]) => { const ids = new Set(list.map((e) => e.id)); return { label, value: Math.round((recs.filter((r) => ids.has(r.e)).length / (list.length * monthDays.length)) * 1000) / 10 }; }).sort((a, b) => b.value - a.value);
      const yr = t.slice(0, 4), lv = db.leaves.filter((l) => l.status === 'Approved' && l.from.slice(0, 4) === yr);
      const months6 = [6, 5, 4, 3, 2, 1].map((k) => D.addMonths(cur, -k)), pay = months6.map((m) => { const s = db.payslips.filter((x) => x.month === m); return { month: m, label: D.mon3(m), gross: U.sum(s, (x) => x.gross), net: U.sum(s, (x) => x.net), count: s.length }; });
      const lastSlips = db.payslips.filter((x) => x.month === lm), deptPay = Object.entries(U.groupBy(lastSlips, (s) => (emp(s.empId) || {}).dept)).map(([label, v]) => ({ label, value: U.sum(v, (x) => x.gross) })).sort((a, b) => b.value - a.value);
      const g = db.goals.filter((x) => x.month === lm && x.kind === 'revenue'), deptTgt = Object.entries(U.groupBy(g, (x) => emp(x.empId).dept)).map(([label, v]) => ({ label, value: U.pct(U.sum(v, (x) => x.achieved), U.sum(v, (x) => x.target)), target: U.sum(v, (x) => x.target), achieved: U.sum(v, (x) => x.achieved) })).sort((a, b) => b.value - a.value);
      const qs = [-5, -4, -3, -2, -1, 0].map((o) => D.quarter(cur, o)), ST = ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost'];
      const punches = recs.length, lateLim = (() => { const [h, m] = db.settings.shift.start.split(':').map(Number); return h * 60 + m + db.settings.shift.graceMins; })();
      return {
        generatedOn: t, month: lm, headcount: { total: E.length, byDept: cnt(E, (e) => e.dept), byGrade: cnt(E, (e) => e.designation).slice(0, 7), byLocation: cnt(E, (e) => e.location), gender: { F: E.filter((e) => e.gender === 'F').length, M: E.filter((e) => e.gender === 'M').length }, byType: cnt(E, (e) => e.type), joiners: qs.map((q) => ({ label: q.label.replace(' FY', ' ’'), value: E.filter((e) => e.joinedOn >= q.from && e.joinedOn <= q.to).length })) },
        attendance: { daily: dayPct, avg: Math.round((U.sum(dayPct, (d) => d.pct) / dayPct.length) * 10) / 10, byDept: deptAtt, late: recs.filter((r) => { const [h, m] = r.i.split(':').map(Number); return h * 60 + m > lateLim; }).length, manual: recs.filter((r) => r.s === 'manual').length, punches, absentDays: E.length * monthDays.length - punches - U.sum(monthDays, (d) => E.filter((e) => leaveOn(e.id, d)).length) },
        leave: { byType: db.settings.leaveTypes.map((ty) => ({ label: ty.name, value: U.sum(lv.filter((l) => l.type === ty.code), (l) => l.days) })), totalDays: U.sum(lv, (l) => l.days), pending: db.leaves.filter((l) => l.status === 'Pending').length, requests: lv.length, byMonth: months6.concat(cur).map((m) => ({ label: D.mon3(m), value: U.sum(lv.filter((l) => D.ym(l.from) === m), (l) => l.days) })) },
        payroll: { byMonth: pay, last: pay[5], byDept: deptPay, pf: U.sum(lastSlips, (s) => s.deductions.pf), tds: U.sum(lastSlips, (s) => s.deductions.tds), pt: U.sum(lastSlips, (s) => s.deductions.pt) },
        targets: { trend: trend(lm, 6), byDept: deptTgt, target: U.sum(g, (x) => x.target), achieved: U.sum(g, (x) => x.achieved), above: g.filter((x) => x.achieved >= x.target).length, count: g.length },
        leads: { byStatus: ST.map((s) => ({ label: s, value: db.leads.filter((l) => l.status === s).length })), bySource: cnt(db.leads, (l) => l.source), total: db.leads.length, won: db.leads.filter((l) => l.status === 'Won').length },
        reviews: (() => { const c = cycles()[1], r = db.reviews.filter((x) => x.cycle === c.key && x.status === 'Completed'); return { cycle: c.label, avg: r.length ? Math.round(U.sum(r, (x) => x.overall) / r.length) : 0, bands: [['90%+', 90, 101], ['80–89%', 80, 90], ['70–79%', 70, 80], ['Below 70%', 0, 70]].map(([label, lo, hi]) => ({ label, value: r.filter((x) => x.overall >= lo && x.overall < hi).length })) }; })(),
      };
    },

    /* ── settings, audit trail, notifications ── */
    'settings.get'(p, me) { need(me); return { settings: db.settings, holidays: db.holidays, roles: CB.ROLES }; },
    'settings.update'(p, me) { need(me, 'hr'); if (p.company) Object.assign(db.settings.company, p.company); if (p.shift) Object.assign(db.settings.shift, p.shift); if (p.fyStartMonth) db.settings.fyStartMonth = +p.fyStartMonth; if (p.leaveTypes) db.settings.leaveTypes = p.leaveTypes; reindex(); log(me, 'Settings updated', Object.keys(p).join(', ')); save(); return db.settings; },
    'audit.list'(p, me) { need(me, 'hr'); return db.audit.slice(0, 60); },
    'notifications.list'(p, me) {
      need(me); const out = [];
      if (me.role !== 'employee') { const n = db.leaves.filter((l) => l.status === 'Pending' && (me.role === 'hr' || manages(me, l.empId))).length; if (n) out.push({ icon: 'calendarCheck', text: n + ' leave request' + (n > 1 ? 's' : '') + ' waiting for approval', href: me.role === 'hr' ? '#/app/hr-leaves' : '#/app/approvals' }); }
      if (me.role === 'supervisor') { const n = db.reviews.filter((r) => r.status === 'Manager Review' && r.reviewer === me.empId).length; if (n) out.push({ icon: 'bars', text: n + ' review' + (n > 1 ? 's' : '') + ' ready for your rating', href: '#/app/reviews' }); }
      if (me.role === 'hr') { const n = db.leads.filter((l) => l.status === 'New').length; if (n) out.push({ icon: 'inbox', text: n + ' new website lead' + (n > 1 ? 's' : ''), href: '#/app/recruitment' }); }
      if (me.empId) { const d = db.leaves.filter((l) => l.empId === me.empId && l.decidedOn && l.decidedOn >= D.add(today(), -7) && l.status !== 'Cancelled')[0]; if (d) out.push({ icon: 'check', text: 'Your ' + ltName(d.type) + ' request was ' + d.status.toLowerCase(), href: '#/app/leaves' });
        if (db.reviews.find((r) => r.empId === me.empId && r.status === 'Self Review')) out.push({ icon: 'edit', text: 'Self-assessment for ' + cycles()[0].label + ' is open', href: '#/app/performance' }); }
      const a = db.announcements.slice().sort((x, y) => (x.date < y.date ? 1 : -1))[0]; if (a) out.push({ icon: 'megaphone', text: a.title, href: '#/app/announcements' });
      return out;
    },
    'demo.reset'() { db = CB.seed(today()); save(); reindex(); return true; },
  };

  /* role → what each role can do (shown in Settings; the same matrix is enforced by need() above and by the PHP API) */
  CB.ROLES = [
    { area: 'Own profile, payslips, documents', employee: 'View · edit contact', supervisor: 'View · edit contact', hr: 'Full' },
    { area: 'Attendance', employee: 'Check in / out · own log', supervisor: 'Team register · manual check-in', hr: 'All staff · manual entries' },
    { area: 'Leave', employee: 'Apply · track · withdraw', supervisor: 'Approve / reject team', hr: 'All requests · policy' },
    { area: 'Performance reviews', employee: 'Self-assessment · results', supervisor: 'Rate team', hr: 'All cycles' },
    { area: 'Targets & goals', employee: 'View · update progress', supervisor: 'Set for team', hr: 'All' },
    { area: 'Employee records', employee: '—', supervisor: 'Team (no salary data)', hr: 'Create · edit · deactivate' },
    { area: 'Payroll run & payslip generation', employee: '—', supervisor: '—', hr: 'Generate · publish' },
    { area: 'MIS reports & exports', employee: '—', supervisor: 'Team dashboard', hr: 'Full' },
    { area: 'Website leads', employee: '—', supervisor: '—', hr: 'Inbox · pipeline' },
    { area: 'Announcements', employee: 'Read', supervisor: 'Read · post', hr: 'Post · remove' },
    { area: 'Settings, roles, audit trail', employee: '—', supervisor: '—', hr: 'Full' },
  ];

  /* ───────────── HTTP adapter (PHP REST API) ───────────── */
  async function http(name, p) {
    const [verb, tpl] = ROUTES[name]; const body = Object.assign({}, p);
    let path = tpl.replace(/:(\w+)/g, (_, k) => { const v = body[k]; delete body[k]; return encodeURIComponent(v); });
    const opt = { method: verb, credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'fetch' } };
    if (verb === 'GET') { const qs = new URLSearchParams(Object.entries(body).filter(([, v]) => v !== undefined && v !== '')).toString(); if (qs) path += '?' + qs; }
    else { opt.headers['Content-Type'] = 'application/json'; opt.headers['X-CSRF-Token'] = CB.state.csrf || ''; opt.body = JSON.stringify(body); }
    const res = await fetch(CB.config.apiBase + path, opt); const json = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(json.error || 'Request failed (' + res.status + ')'); e.status = res.status; throw e; }
    if (json.csrf) CB.state.csrf = json.csrf;
    if (name === 'auth.login' || name === 'auth.me') CB.state.user = json.data || null;
    if (name === 'auth.logout') CB.state.user = null;
    return json.data;
  }

  const api = (CB.api = { routes: ROUTES });
  Object.keys(ROUTES).forEach((name) => {
    const [ns, fn] = name.split('.');
    (api[ns] = api[ns] || {})[fn] = (p = {}) => {
      if (CB.config.mode === 'server') return http(name, p);
      return new Promise((resolve, reject) => { try { if (!db) load(); const out = L[name](p, CB.state.user); resolve(out === undefined || out === null ? out : U.clone(out)); } catch (e) { reject(e); } });
    };
  });
  api.criteria = CRIT.map(([key, label]) => ({ key, label }));
})();
