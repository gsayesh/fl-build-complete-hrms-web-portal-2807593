/* Career Buddha HRMS — deterministic demo dataset (124 employees) generated relative to "today".
   Used only by the browser demo (localStorage). The PHP/MySQL install ships its own seed.sql. */
(function () {
  'use strict';
  const { date: D, util: U } = CB;

  /* salary structure → payslip. Shared by the seed and by payroll.generate so numbers always reconcile. */
  CB.payroll = {
    structure(basic) { return { basic, hra: Math.round(basic * 0.4), special: Math.round(basic / 3 / 100) * 100, incentive: Math.round(basic / 6 / 500) * 500 }; },
    compute(emp, month, lopDays = 0) {
      const dim = D.daysIn(month), s = emp.salary;
      let f = 1;
      if (D.ym(emp.joinedOn) === month) f = (dim - +emp.joinedOn.slice(8) + 1) / dim;
      const e = { basic: Math.round(s.basic * f), hra: Math.round(s.hra * f), special: Math.round(s.special * f), incentive: Math.round(s.incentive * f) };
      const gross = e.basic + e.hra + e.special + e.incentive;
      const d = { pf: Math.round(e.basic * 0.12), pt: gross > 25000 ? 200 : 0, tds: Math.round((gross * s.tdsRate) / 10000) * 100, lop: Math.round((gross / dim) * lopDays) };
      const ded = d.pf + d.pt + d.tds + d.lop;
      return { empId: emp.id, month, earnings: e, deductions: d, gross, ded, net: gross - ded, paidDays: Math.round(dim * f) - lopDays, lopDays };
    },
  };

  CB.seed = function (today) {
    let a = 20261207;
    const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const p2 = (n) => String(n).padStart(2, '0');
    const curYM = D.ym(today), lastYM = D.addMonths(curYM, -1), year = today.slice(0, 4);
    const lastQ = D.quarter(curYM, -1), curQ = D.quarter(curYM, 0), prevQ = D.quarter(curYM, -2);
    const weekday = (iso) => { while (D.isWeekend(iso)) iso = D.add(iso, 1); return iso; };

    const holidays = [
      { date: year + '-01-26', name: 'Republic Day' }, { date: year + '-05-01', name: 'May Day' }, { date: year + '-08-15', name: 'Independence Day' },
      { date: year + '-10-02', name: 'Gandhi Jayanti' }, { date: year + '-11-09', name: 'Deepavali' }, { date: year + '-12-25', name: 'Christmas' },
      { date: +year + 1 + '-01-01', name: 'New Year’s Day' }, { date: +year + 1 + '-01-26', name: 'Republic Day' },
    ];
    const hol = new Set(holidays.map((h) => h.date));
    const isWork = (iso) => !D.isWeekend(iso) && !hol.has(iso);
    const nextWork = (iso) => { while (!isWork(iso)) iso = D.add(iso, 1); return iso; };
    const span = (from, n) => { let d = nextWork(from), left = n - 1, to = d; while (left > 0) { to = nextWork(D.add(to, 1)); left--; } return { from: d, to, days: n }; };

    /* ── people ── */
    const FIXED = {
      1001: ['Raghav Kulkarni', 'M', 'Operations', 'Managing Director', 'D'], 1002: ['Sunita Hegde', 'F', 'Recruitment', 'Director – Delivery', 'D'],
      1004: ['Anjali Deshpande', 'F', 'Human Resources', 'HR Manager', 'M'], 1007: ['Kavita Menon', 'F', 'Recruitment', 'Team Lead', 'TL'],
      1024: ['Amit Roy', 'M', 'Recruitment', 'Senior Consultant', 'SC'], 1108: ['Neha Sharma', 'F', 'Recruitment', 'Consultant', 'C'],
      1122: ['Rahul Verma', 'M', 'Recruitment', 'Consultant', 'C'], 1156: ['Priya Nair', 'F', 'Recruitment', 'Associate Consultant', 'AC'],
    };
    const FM = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Karthik', 'Rohan', 'Vikram', 'Nikhil', 'Varun', 'Manish', 'Deepak', 'Suresh', 'Ganesh', 'Harish', 'Naveen', 'Pranav', 'Siddharth', 'Abhishek', 'Rakesh', 'Tarun', 'Yash', 'Imran', 'Farhan', 'Joseph', 'Sandeep', 'Ajay', 'Mohit', 'Kiran', 'Girish', 'Vinay', 'Santosh', 'Prakash'];
    const FF = ['Ananya', 'Diya', 'Isha', 'Kavya', 'Meera', 'Pooja', 'Sneha', 'Divya', 'Lakshmi', 'Swati', 'Shruti', 'Nandini', 'Aishwarya', 'Bhavana', 'Chitra', 'Deepika', 'Gayatri', 'Harini', 'Jyoti', 'Keerthi', 'Madhuri', 'Nisha', 'Pallavi', 'Rashmi', 'Sahana', 'Tanvi', 'Uma', 'Vidya', 'Zoya', 'Fatima', 'Rekha', 'Sowmya'];
    const LN = ['Sharma', 'Verma', 'Nair', 'Iyer', 'Reddy', 'Rao', 'Gowda', 'Shetty', 'Hegde', 'Kulkarni', 'Desai', 'Patil', 'Joshi', 'Mehta', 'Shah', 'Gupta', 'Agarwal', 'Bansal', 'Singh', 'Kapoor', 'Malhotra', 'Das', 'Ghosh', 'Mukherjee', 'Banerjee', 'Pillai', 'Menon', 'Krishnan', 'Naidu', 'Bhat', 'Kamath', 'Pai', 'D’Souza', 'Fernandes', 'Khan', 'Thomas', 'Mathew', 'Rajan', 'Murthy', 'Acharya'];
    const DEPTS = { Recruitment: 46, 'Contract Staffing': 22, 'Bulk Hiring': 16, 'HR Consulting': 10, 'Business Development': 10, Operations: 8, Finance: 6, 'Human Resources': 4, 'IT & Admin': 2 };
    const DELIVERY = ['Recruitment', 'Contract Staffing', 'Bulk Hiring', 'HR Consulting', 'Business Development'];
    const TITLE = (dept, g) => g === 'M' ? 'Manager – ' + dept : g === 'TL' ? 'Team Lead' :
      DELIVERY.includes(dept) ? (dept === 'Business Development' ? { AC: 'Business Development Executive', C: 'Account Manager', SC: 'Senior Account Manager' }[g] : { AC: 'Associate Consultant', C: 'Consultant', SC: 'Senior Consultant' }[g])
        : { AC: 'Executive', C: 'Senior Executive', SC: 'Assistant Manager' }[g];
    const BASIC = { AC: 24000, C: 36000, SC: 60000, TL: 82000, M: 110000, D: 175000 }, TDS = { AC: 0, C: 3, SC: 7.5, TL: 10, M: 14, D: 20 };
    const TARGET = { AC: 300000, C: 400000, SC: 600000, TL: 1500000, M: 0, D: 0 };

    const recent = [1183, 1185, 1186, 1188, 1189, 1190, 1191, 1192];
    const pool = []; for (let i = 1001; i <= 1180; i++) if (!FIXED[i]) pool.push(i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const ids = Object.keys(FIXED).map(Number).concat(pool.slice(0, 108), recent).sort((x, y) => x - y);

    const anchors = [[1001, '2019-06-03'], [1024, '2022-04-15'], [1108, '2024-03-04'], [1122, '2024-08-19'], [1156, '2025-07-07'], [1182, D.add(lastQ.from, -24)]];
    const dayNo = (iso) => Math.round(D.parse(iso).getTime() / 864e5);
    const joinFor = (id) => {
      const k = recent.indexOf(id);
      if (k >= 0) {
        const plan = [lastQ.months[0] + '-06', lastQ.months[0] + '-20', lastQ.months[1] + '-03', lastQ.months[1] + '-17', lastQ.months[2] + '-07', curQ.months[0] + '-05', curQ.months[1] + '-02', curQ.months[1] + '-16'][k];
        return weekday(plan < today ? plan : D.add(today, -20 + k));
      }
      for (let i = 0; i < anchors.length - 1; i++) {
        const [a1, d1] = anchors[i], [a2, d2] = anchors[i + 1];
        if (id >= a1 && id <= a2) { if (id === a1) return d1; if (id === a2) return d2; return weekday(D.add(d1, Math.round(((id - a1) / (a2 - a1)) * (dayNo(d2) - dayNo(d1))) + ri(-4, 4))); }
      }
      return anchors[anchors.length - 1][1];
    };

    const deptBag = [];
    Object.entries(DEPTS).forEach(([d, n]) => { const fixed = Object.values(FIXED).filter((f) => f[2] === d).length; for (let i = 0; i < n - fixed; i++) deptBag.push(d); });
    for (let i = deptBag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deptBag[i], deptBag[j]] = [deptBag[j], deptBag[i]]; }
    const used = new Set(Object.values(FIXED).map((f) => f[0]));
    const mkName = () => { for (;;) { const g = rnd() < 0.52 ? 'F' : 'M'; const n = pick(g === 'F' ? FF : FM) + ' ' + pick(LN); if (!used.has(n)) { used.add(n); return [n, g]; } } };
    const LOC = ['Bengaluru', 'Bengaluru', 'Bengaluru', 'Bengaluru', 'Mysuru', 'Hyderabad', 'Chennai', 'Pune'];
    const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra Bank', 'Canara Bank'];

    const employees = ids.map((n) => {
      const fx = FIXED[n]; const [name, gender] = fx ? [fx[0], fx[1]] : mkName();
      const first = name.split(' ')[0];
      const mail = name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@careerbuddha.in';
      return {
        id: 'CB' + n, name, gender, dept: fx ? fx[2] : deptBag.pop(), designation: fx ? fx[3] : '', grade: fx ? fx[4] : '', managerId: null,
        email: mail, phone: '+91 9' + ri(6000, 9999) + ' ' + p2(ri(0, 99)) + ri(100, 999), joinedOn: joinFor(n), status: 'Active', type: rnd() < 0.9 || fx ? 'Permanent' : 'Contract',
        location: fx ? 'Bengaluru' : pick(LOC), dob: ri(1978, 2001) + '-' + p2(ri(1, 12)) + '-' + p2(ri(1, 28)),
        pan: 'A' + String.fromCharCode(65 + ri(0, 25)) + String.fromCharCode(65 + ri(0, 25)) + 'P' + first[0].toUpperCase() + ri(1000, 9999) + String.fromCharCode(65 + ri(0, 25)),
        uan: '1009' + ri(10000000, 99999999), bank: { name: pick(BANKS), account: 'XXXXXX' + ri(1000, 9999), ifsc: 'IFSC0' + ri(100000, 999999) },
        address: ri(11, 480) + ', ' + pick(['Indiranagar', 'Koramangala', 'Jayanagar', 'HSR Layout', 'Malleshwaram', 'Whitefield', 'JP Nagar', 'Rajajinagar']) + ', Bengaluru 5600' + p2(ri(1, 99)),
        emergency: { name: pick(gender === 'F' ? FM : FF) + ' ' + name.split(' ').slice(-1)[0], relation: pick(['Spouse', 'Parent', 'Sibling']), phone: '+91 9' + ri(6000, 9999) + ' ' + p2(ri(0, 99)) + ri(100, 999) },
      };
    });
    const byId = Object.fromEntries(employees.map((e) => [e.id, e]));
    /* reporting lines: MD → department heads → team leads → members */
    Object.keys(DEPTS).forEach((dept) => {
      const team = employees.filter((e) => e.dept === dept), open = team.filter((e) => !e.grade);
      let head = team.find((e) => e.grade === 'D' || e.grade === 'M');
      if (!head) { head = open.shift(); head.grade = 'M'; }
      const leads = team.filter((e) => e.grade === 'TL');
      const want = team.length > 7 ? Math.ceil((team.length - 1) / 9) : 0;
      while (leads.length < want) { const l = open.shift(); l.grade = 'TL'; leads.push(l); }
      leads.forEach((l) => (l.managerId = head.id));
      let k = 0;
      team.filter((e) => e !== head && e.grade !== 'TL').forEach((e) => {
        if (!e.grade) { const yrs = (dayNo(today) - dayNo(e.joinedOn)) / 365; e.grade = yrs >= 3.5 ? 'SC' : yrs >= 2 ? 'C' : 'AC'; }
        if (['CB1024', 'CB1108', 'CB1122', 'CB1156'].includes(e.id)) e.managerId = 'CB1007';
        else if (leads.length) { let l = leads[k++ % leads.length]; if (l.id === 'CB1007' && employees.filter((x) => x.managerId === 'CB1007').length >= 8) l = leads[k++ % leads.length]; e.managerId = l.id; }
        else e.managerId = head.id;
      });
      if (head.id !== 'CB1001') head.managerId = 'CB1001';
    });
    employees.forEach((e) => {
      if (!e.designation) e.designation = TITLE(e.dept, e.grade);
      const fixed = FIXED[+e.id.slice(2)];
      e.salary = Object.assign(CB.payroll.structure(BASIC[e.grade] + (fixed ? 0 : ri(-2, 3) * 1000)), { tdsRate: TDS[e.grade] });
    });
    const amit = byId.CB1024, kTeam = employees.filter((e) => e.managerId === 'CB1007').map((e) => e.id);

    /* ── leave ── */
    const leaves = []; let lid = 5000;
    const addLeave = (empId, type, sp, status, reason, extra = {}) => {
      const e = byId[empId]; if (sp.from < e.joinedOn) return;
      leaves.push(Object.assign({ id: 'LV' + ++lid, empId, type, from: sp.from, to: sp.to, days: sp.days, reason, status, appliedOn: D.add(sp.from, -ri(3, 12)), approver: e.managerId,
        decidedOn: status === 'Pending' ? null : D.add(sp.from, -ri(1, 3)), comment: status === 'Approved' ? '' : '' }, extra));
    };
    const WHY = { CL: ['Personal work', 'Family function', 'Bank and document work', 'Travelling to hometown', 'House shifting'], SL: ['Viral fever', 'Doctor’s appointment', 'Migraine — advised rest', 'Dental procedure'], EL: ['Family vacation', 'Wedding in the family', 'Annual trip home', 'Festival travel'] };
    [[330, 'EL', 5], [300, 'CL', 2], [270, 'SL', 2], [240, 'CL', 1], [215, 'CL', 2], [180, 'EL', 6], [150, 'SL', 1], [120, 'CL', 1], [95, 'CL', 2], [60, 'SL', 3], [25, 'CL', 2]]
      .forEach(([ago, t, n]) => addLeave('CB1024', t, span(D.add(today, -ago), n), 'Approved', pick(WHY[t])));
    addLeave('CB1024', 'EL', span(D.add(today, -45), 3), 'Rejected', 'Short trip to Coorg', { comment: 'Quarter-end closures that week — please pick dates after the 20th.' });
    addLeave('CB1024', 'CL', span(D.add(today, 14), 1), 'Pending', 'Personal work at the passport office', { appliedOn: D.add(today, -1) });
    const onLeaveToday = [kTeam.find((id) => !FIXED[+id.slice(2)])].concat(employees.filter((e) => !kTeam.includes(e.id) && !FIXED[+e.id.slice(2)] && e.joinedOn < D.add(today, -200)).filter((_, i) => i % 19 === 3).slice(0, 5).map((e) => e.id));
    onLeaveToday.forEach((id, i) => { const n = 1 + (i % 3); addLeave(id, ['SL', 'CL', 'EL'][i % 3], span(D.add(today, -(n - 1) - (D.dow(today) === 1 && n > 1 ? 2 : 0)), n + (i % 2)), 'Approved', pick(WHY[['SL', 'CL', 'EL'][i % 3]])); });
    employees.forEach((e) => {
      if (e.id === 'CB1024' || onLeaveToday.includes(e.id)) return;
      const n = ri(2, 5);
      for (let i = 0; i < n; i++) { const t = pick(['CL', 'CL', 'SL', 'EL']); addLeave(e.id, t, span(D.add(today, -ri(12, 320)), t === 'EL' ? ri(2, 4) : ri(1, 2)), 'Approved', pick(WHY[t])); }
    });
    /* pending queue: a few for Kavita's team (supervisor demo) and a few across the company (HR view) */
    addLeave('CB1108', 'SL', span(D.add(today, 2), 2), 'Pending', 'Minor surgery follow-up — doctor advised two days rest', { appliedOn: today });
    addLeave('CB1122', 'EL', span(D.add(today, 21), 4), 'Pending', 'Year-end family trip to Kerala', { appliedOn: D.add(today, -2) });
    addLeave('CB1156', 'CL', span(D.add(today, 4), 1), 'Pending', 'Sister’s engagement ceremony', { appliedOn: D.add(today, -1) });
    employees.filter((e) => !kTeam.includes(e.id) && e.managerId).filter((_, i) => i % 16 === 5).slice(0, 6).forEach((e) => { const t = pick(['CL', 'EL', 'SL']); addLeave(e.id, t, span(D.add(today, ri(3, 25)), ri(1, 3)), 'Pending', pick(WHY[t]), { appliedOn: D.add(today, -ri(0, 3)) }); });
    const onLeave = (id, d) => leaves.some((l) => l.empId === id && l.status === 'Approved' && l.from <= d && l.to >= d);

    /* ── attendance punches: first day of last month → today ── */
    const attendance = []; const hm = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
    D.range(lastYM + '-01', today).filter(isWork).forEach((d) => {
      employees.forEach((e) => {
        if (e.joinedOn > d || onLeave(e.id, d)) return;
        const r = rnd(), tIn = 540 + ri(0, 42) + (rnd() < 0.08 ? ri(20, 50) : 0), tOut = 1085 + ri(0, 70);
        if (d === today) { if (e.id === 'CB1024' || e.id === 'CB1122' || (r < 0.07 && e.id !== 'CB1156' && e.id !== 'CB1108')) return; attendance.push({ e: e.id, d, i: hm(tIn), o: null, s: 'portal' }); return; }
        if (e.id !== 'CB1024' && r < 0.011) return;                                   /* absent */
        const rec = { e: e.id, d, i: hm(tIn), o: r < 0.03 && e.id !== 'CB1024' ? hm(810 + ri(0, 30)) : hm(tOut), s: 'portal' };
        if (r > 0.985 && e.managerId) { rec.s = 'manual'; rec.b = e.managerId; rec.n = pick(['Client-site visit — biometric not available', 'Forgot to check in, confirmed on call', 'Network outage at branch']); }
        attendance.push(rec);
      });
    });

    /* ── targets & goals (revenue target per month for delivery roles) ── */
    const goals = []; let gid = 7000; const MEAN = [0, 0.94, 0.93, 0.92, 0.91, 0.88, 0.86, 0.84, 0.82];
    const FIXG = { CB1024: 720000, CB1108: 420000, CB1122: 380000, CB1156: 330000 };
    for (let k = 8; k >= 0; k--) {
      const m = D.addMonths(curYM, -k), cohort = employees.filter((e) => TARGET[e.grade] && DELIVERY.includes(e.dept) && D.ym(e.joinedOn) < m);
      const noise = cohort.map(() => rnd() * 0.36 - 0.18), avg = U.sum(noise) / (noise.length || 1);
      cohort.forEach((e, i) => {
        const target = TARGET[e.grade]; let ach;
        if (k === 0) ach = Math.round((target * (0.14 + rnd() * 0.2)) / 5000) * 5000;
        else if (k === 1 && FIXG[e.id]) ach = FIXG[e.id];
        else ach = Math.round((target * Math.min(1.17, MEAN[k] + noise[i] - avg + (e.id === 'CB1024' ? 0.18 : 0))) / 5000) * 5000;
        goals.push({ id: 'G' + ++gid, empId: e.id, month: m, title: 'Revenue / Billing Target', unit: '₹', target, achieved: ach, kind: 'revenue' });
        if (k <= 1) {
          const t1 = { AC: 4, C: 5, SC: 6, TL: 14 }[e.grade];
          goals.push({ id: 'G' + ++gid, empId: e.id, month: m, title: 'Positions closed', unit: '', target: t1, achieved: k ? Math.max(1, t1 + ri(-2, 2)) : ri(0, 2), kind: 'kpi' });
          goals.push({ id: 'G' + ++gid, empId: e.id, month: m, title: 'Offer-to-join ratio', unit: '%', target: 85, achieved: k ? ri(74, 96) : ri(60, 90), kind: 'kpi' });
        }
      });
    }

    /* ── performance reviews (quarterly) ── */
    const CRIT = ['delivery', 'compliance', 'collab', 'quality'];
    const FIXR = { CB1024: [95, 90, 88, 93], CB1108: [88, 90, 86, 89], CB1122: [82, 85, 84, 80], CB1156: [90, 86, 92, 88] };
    const reviews = []; let rid = 3000;
    [prevQ, lastQ, curQ].forEach((q, qi) => employees.forEach((e) => {
      if (e.joinedOn > q.to || !e.managerId) return;
      const base = ri(74, 93), sc = qi === 1 && FIXR[e.id] ? FIXR[e.id] : CRIT.map(() => Math.max(60, Math.min(98, base + ri(-6, 6))));
      const r = { id: 'RV' + ++rid, empId: e.id, cycle: q.key, reviewer: e.managerId, status: 'Completed', scores: Object.fromEntries(CRIT.map((c, i) => [c, sc[i]])), overall: Math.round(U.sum(sc) / 4),
        selfNote: 'Met delivery commitments for the quarter and supported two new client accounts.', managerNote: pick(['Consistent delivery and dependable with clients. Focus next quarter on mentoring juniors.', 'Strong quarter. Keep turnaround times tight on niche roles.', 'Good progress on process compliance; pipeline hygiene needs attention.', 'Reliable performer — ready for larger mandates.']), date: D.add(q.to, ri(8, 20)) };
      if (qi === 2) { Object.assign(r, { status: rnd() < 0.3 ? 'Manager Review' : 'Self Review', scores: null, overall: null, managerNote: '', date: null }); if (r.status === 'Self Review') r.selfNote = ''; }
      if (qi === 2 && e.id === 'CB1024') Object.assign(r, { status: 'Self Review', selfNote: '' });
      if (qi === 2 && e.id === 'CB1108') Object.assign(r, { status: 'Manager Review', selfNote: 'Closed 6 positions for two BFSI clients, improved submission-to-interview ratio to 42% and onboarded one new account with the BD team.' });
      reviews.push(r);
    }));

    /* ── payroll: last 6 completed months published ── */
    const payslips = [], payruns = [];
    for (let k = 6; k >= 1; k--) {
      const m = D.addMonths(curYM, -k), end = m + '-' + p2(D.daysIn(m));
      employees.filter((e) => e.joinedOn <= end).forEach((e) => {
        let lop = 0;
        if (k === 1) lop = D.range(m + '-01', end).filter((d) => isWork(d) && d >= e.joinedOn && !onLeave(e.id, d) && !attendance.some((x) => x.e === e.id && x.d === d)).length;
        payslips.push(Object.assign(CB.payroll.compute(e, m, lop), { status: 'Published' }));
      });
      let pd = end; while (!isWork(pd)) pd = D.add(pd, -1);
      payruns.push({ month: m, status: 'Published', processedOn: pd, by: 'HR Admin' });
    }

    const nextHol = holidays.find((h) => h.date > today) || holidays[0];
    const announcements = [
      { id: 'AN6', title: D.month(lastYM) + ' payslips are now available', category: 'Payroll', date: curYM + '-01', by: 'HR Admin', audience: 'All', pinned: false, body: 'Payslips for ' + D.month(lastYM) + ' have been published. Open Payslips to view or download yours. Write to payroll@careerbuddha.in for corrections before the 10th.' },
      { id: 'AN5', title: lastQ.label.split(' ')[0] + ' Performance Review Schedule', category: 'Performance', date: lastYM + '-28', by: 'HR Admin', audience: 'All', pinned: true, body: 'Self-assessments for the current cycle open on the 1st and close on the 12th. Managers complete ratings by the 20th; one-on-one discussions follow in the last week of the month.' },
      { id: 'AN4', title: 'Holiday Notice – ' + D.fmt(nextHol.date), category: 'Holiday', date: lastYM + '-20', by: 'HR Admin', audience: 'All', pinned: false, body: 'All Career Buddha offices will remain closed on ' + D.fmtLong(nextHol.date) + ' for ' + nextHol.name + '. Client-critical desks will run on a volunteer roster — speak to your team lead.' },
      { id: 'AN3', title: 'Group mediclaim renewal — update dependants', category: 'Benefits', date: lastYM + '-14', by: 'Anjali Deshpande', audience: 'All', pinned: false, body: 'The group health policy renews next month. Check your dependants under My Profile and raise a Help & Support ticket for additions or corrections.' },
      { id: 'AN2', title: 'Welcome to our new joiners', category: 'People', date: lastYM + '-06', by: 'Anjali Deshpande', audience: 'All', pinned: false, body: 'Please welcome the colleagues who joined us this quarter across Recruitment, Contract Staffing and Bulk Hiring. Induction batch details are with your team leads.' },
      { id: 'AN1', title: 'New mandate desk for automobile clients', category: 'Business', date: D.addMonths(curYM, -2) + '-22', by: 'Sunita Hegde', audience: 'Recruitment', pinned: false, body: 'A dedicated desk for automobile and auto-component mandates goes live next month. Consultants with plant or engineering hiring experience can register interest with their manager.' },
    ];
    const LEADS = [
      ['Arvind Swaminathan', 'Aurum Fintech', 'Permanent Recruitment', 'New', 0, 'Website form', 'Looking to hire 12 relationship managers across Bengaluru and Chennai by next quarter.'],
      ['Meghana Rao', 'BlueOrbit Software', 'Contract Staffing', 'New', 1, 'Website form', 'Need 8 contract Java developers for a 9-month programme. Please share your rate card.'],
      ['Rohit Bajaj', 'Kaveri Motors', 'Bulk Hiring', 'Contacted', 2, 'Website form', 'Plant ramp-up in Hosur — 150 apprentices and 20 line supervisors.'],
      ['Shalini Pinto', 'Sahyadri Realty', 'Permanent Recruitment', 'Contacted', 4, 'Referral', 'Sales managers for two new residential launches.'],
      ['Client access request', 'Lotus Bay Hospitals', 'Client Login', 'New', 1, 'Client login request', 'Requesting client portal access to track open nursing mandates.'],
      ['Dinesh Gowda', 'Nandi Infra Projects', 'HR Consulting', 'Qualified', 6, 'Website form', 'Want help drafting HR policies and a performance framework for 300 site staff.'],
      ['Farah Siddiqui', 'Peninsula Insurance Brokers', 'Permanent Recruitment', 'Qualified', 8, 'LinkedIn', 'Branch heads for Mysuru, Hubballi and Mangaluru.'],
      ['Vivek Narang', 'Indus Edge Analytics', 'Contract Staffing', 'Proposal', 11, 'Website form', 'Data engineers on contract-to-hire; 6 positions.'],
      ['Lavanya Krishnan', 'Garden City Retail', 'Bulk Hiring', 'Proposal', 13, 'Referral', 'Festive-season store staff across 14 outlets.'],
      ['Sanjay Kulkarni', 'Trishul Logistics', 'Permanent Recruitment', 'Won', 17, 'Website form', 'Regional operations managers — 4 positions.'],
      ['Preethi Shenoy', 'Vayu Aerospace Components', 'HR Consulting', 'Won', 22, 'Referral', 'Compensation benchmarking for engineering grades.'],
      ['Harsh Vardhan', 'Malnad Foods', 'Contract Staffing', 'Lost', 26, 'Website form', 'Seasonal packaging staff — went with an in-house contractor.'],
    ];
    const leads = LEADS.map((l, i) => ({ id: 'LD' + (2400 + LEADS.length - i), name: l[0], company: l[1], service: l[2], status: l[3], createdOn: D.add(today, -l[4]), source: l[5], message: l[6],
      email: l[0] === 'Client access request' ? 'hr@lotusbayhospitals.example' : l[0].toLowerCase().split(' ')[0] + '@' + l[1].toLowerCase().replace(/[^a-z]/g, '') + '.example', phone: '+91 9' + ri(6000, 9999) + ' ' + p2(ri(0, 99)) + ri(100, 999),
      owner: l[3] === 'New' ? '' : pick(['Kavita Menon', 'Sunita Hegde', 'Anjali Deshpande']), notes: l[3] === 'New' ? [] : [{ on: D.add(today, -Math.max(0, l[4] - 1)), by: 'HR Admin', text: 'Called back and shared the company profile.' }] }));
    const mandates = [
      { id: 'M1', title: 'Senior Java Developer', sector: 'IT / ITES', location: 'Bengaluru', exp: '6–9 yrs', openings: 4, type: 'Permanent' },
      { id: 'M2', title: 'Branch Sales Manager', sector: 'Banking', location: 'Mysuru', exp: '5–8 yrs', openings: 3, type: 'Permanent' },
      { id: 'M3', title: 'Plant HR Business Partner', sector: 'Automobile', location: 'Hosur', exp: '8–12 yrs', openings: 1, type: 'Permanent' },
      { id: 'M4', title: 'Sales Manager — Residential', sector: 'Real Estate', location: 'Bengaluru', exp: '4–7 yrs', openings: 6, type: 'Permanent' },
      { id: 'M5', title: 'Customer Support Associates', sector: 'Services', location: 'Bengaluru', exp: '0–2 yrs', openings: 40, type: 'Bulk Hiring' },
      { id: 'M6', title: 'Data Engineer', sector: 'IT / ITES', location: 'Hyderabad', exp: '3–6 yrs', openings: 5, type: 'Contract' },
    ];
    const tickets = [
      { id: 'HS1042', empId: 'CB1024', subject: 'Update bank account for salary credit', category: 'Payroll', status: 'Open', date: D.add(today, -3), message: 'I have moved my salary account. Please update before the next payroll.' },
      { id: 'HS1017', empId: 'CB1024', subject: 'Form 16 — address correction', category: 'Tax', status: 'Resolved', date: D.add(today, -41), message: 'Address on Form 16 shows my old flat number.' },
    ];
    const audit = [
      { ts: D.add(today, -1) + ' 17:42', user: 'Kavita Menon', action: 'Manual check-in recorded', detail: 'CB1156 Priya Nair — client-site visit' },
      { ts: D.add(today, -2) + ' 11:05', user: 'Kavita Menon', action: 'Leave approved', detail: 'CB1108 Neha Sharma — Casual Leave, 1 day' },
      { ts: payruns[5].processedOn + ' 16:30', user: 'HR Admin', action: 'Payroll published', detail: D.month(lastYM) + ' — ' + payslips.filter((p) => p.month === lastYM).length + ' payslips' },
      { ts: payruns[5].processedOn + ' 15:10', user: 'HR Admin', action: 'Payroll generated', detail: D.month(lastYM) + ' draft created' },
      { ts: lastYM + '-20 10:12', user: 'HR Admin', action: 'Announcement posted', detail: 'Holiday Notice' },
    ];
    return {
      meta: { version: 4, seededOn: today },
      settings: { company: { name: 'Career Buddha', tagline: 'Enlightening Careers', city: 'Bengaluru', email: 'hr@careerbuddha.in', phone: '+91 80 0000 0000', address: 'Bengaluru, Karnataka, India' }, shift: { start: '09:30', end: '18:30', graceMins: 15 }, fyStartMonth: 1,
        leaveTypes: [{ code: 'CL', name: 'Casual Leave', days: 12 }, { code: 'SL', name: 'Sick Leave', days: 8 }, { code: 'EL', name: 'Earned Leave', days: 15 }] },
      holidays, employees, leaves, attendance, goals, reviews, payslips, payruns, announcements, leads, mandates, tickets, audit,
    };
  };
})();
