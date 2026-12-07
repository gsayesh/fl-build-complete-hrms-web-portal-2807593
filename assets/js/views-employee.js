/* Career Buddha HRMS — employee self-service views (also available to supervisors under "My Space"). */
(function () {
  'use strict';
  const { util: U, ui, date: D, icon, chart, router: R } = CB;
  const SELF = ['employee', 'supervisor'];
  const P = (CB.partials = {});

  P.skyline = () => `<svg class="skyline" viewBox="0 0 420 84" aria-hidden="true"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F98A3A" stop-opacity=".9"/><stop offset="1" stop-color="#FDBA74" stop-opacity=".35"/></linearGradient></defs>
    <ellipse cx="215" cy="86" rx="205" ry="26" fill="#FFE3CB" opacity=".8"/><g fill="#FFD9B8" opacity=".9"><ellipse cx="96" cy="20" rx="20" ry="5"/><ellipse cx="112" cy="16" rx="12" ry="5"/><ellipse cx="322" cy="12" rx="16" ry="4"/></g>
    <path fill="#FDD0A6" opacity=".75" d="M40 84V58h14V46h10v38zM70 84V52h16v32zM118 84V40h12v-8h6v8h10v44zM196 84V50h20v34zM252 84V36h16v48zM300 84V54h22v30zM342 84V48h12v36z"/>
    <path fill="url(#sk)" d="M20 84V66h18v18zM52 84V60h12v-6h8v30zM84 84V44h6V30h4v14h8v40zM112 84V62h10v22zM130 84V58c0-9 8-15 17-15s17 6 17 15v26zM145 43v-9h4v9zM170 84V50h14v34zM192 84V28h10l5 7v49zM214 84V58h16v26zM238 84V20h6v-9h3v9h7v64zM262 84V46h18v38zM288 84V62h12v22zM306 84V38h8v-7h6v7h6v46zM334 84V56h16v28zM356 84V66h14v18zM376 84V70h20v14z"/></svg>`;

  const EARN = [['basic', 'Basic Salary'], ['hra', 'House Rent Allowance (HRA)'], ['special', 'Special Allowance'], ['incentive', 'Performance Incentive']];
  const DED = [['pf', 'Provident Fund (PF)'], ['pt', 'Professional Tax'], ['tds', 'Income Tax (TDS)'], ['lop', 'Loss of Pay']];
  const slipTables = (s) => `<div class="slip-cols">
      <table class="slip-t"><thead><tr><th>Earnings</th><th>Amount (₹)</th></tr></thead><tbody>${EARN.map(([k, l]) => `<tr><td>${l}</td><td>${U.inr(s.earnings[k])}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total Earnings (A)</td><td>${U.inr(s.gross)}</td></tr></tfoot></table>
      <table class="slip-t"><thead><tr><th>Deductions</th><th>Amount (₹)</th></tr></thead><tbody>${DED.filter(([k]) => k !== 'lop' || s.deductions.lop).map(([k, l]) => `<tr><td>${l}${k === 'lop' ? ' (' + s.lopDays + ' day' + (s.lopDays > 1 ? 's' : '') + ')' : ''}</td><td>${U.inr(s.deductions[k])}</td></tr>`).join('')}${s.deductions.lop ? '' : '<tr><td>&nbsp;</td><td></td></tr>'}</tbody><tfoot><tr><td>Total Deductions (B)</td><td>${U.inr(s.ded)}</td></tr></tfoot></table>
    </div><div class="netpay"><span>Net Pay (A – B)</span><b>${U.rs(s.net)}</b></div>`;
  P.slip = (s) => `<div class="slip"><div class="split"><h3>Payslip – ${D.month(s.month)}</h3>${s.status === 'Draft' ? ui.badge('Draft') : ''}</div>
      <div class="slip-meta">Employee ID: ${s.employee.id}<i>|</i>Name: ${U.esc(s.employee.name)}<br>Designation: ${U.esc(s.employee.designation)}<i>|</i>Department: ${U.esc(s.employee.dept)}</div>${slipTables(s)}</div>`;
  P.slipDoc = (s) => `<div class="doc"><div class="doc-h"><img src="assets/img/logo.svg" alt="Career Buddha"><div><h4>Payslip for ${D.month(s.month)}</h4><span class="muted">Career Buddha · Bengaluru, India</span></div></div>
      ${ui.kv([['Employee ID', s.employee.id], ['Name', U.esc(s.employee.name)], ['Designation', U.esc(s.employee.designation)], ['Department', U.esc(s.employee.dept)], ['Date of joining', D.fmt(s.joinedOn)], ['PAN', s.pan || '—'], ['UAN', s.uan || '—'], ['Bank account', s.bank && s.bank.account ? s.bank.name + ' · ' + s.bank.account : '—'], ['Days in month', D.daysIn(s.month)], ['Paid days', s.paidDays], ['Loss of pay days', s.lopDays], ['Pay date', D.fmt(s.month + '-' + D.daysIn(s.month))]])}
      ${slipTables(s)}<p class="words">Amount in words: Rupees ${U.words(s.net)} Only</p>
      <div class="doc-foot"><span>This is a system-generated payslip and does not require a signature.</span><span>Generated ${D.fmt(D.today())}</span></div></div>`;
  P.openSlip = (s, print) => { ui.modal({ title: 'Payslip — ' + D.month(s.month), size: 'lg', body: P.slipDoc(s) + `<div class="form-actions no-print">${ui.btn('Close', { kind: 'ghost', attrs: 'data-close' })}${ui.btn('Print / Save as PDF', { icon: 'printer', act: 'print' })}</div>` }); if (print) setTimeout(() => window.print(), 250); };

  P.review = (r) => `<div class="perf">${chart.ring(r.overall)}${chart.legend(r.criteria.map((c) => ({ label: c.label, value: c.score + '%', color: c.score >= 90 ? 'var(--good)' : c.score >= 80 ? '#F5A524' : 'var(--bad)' }))).replace('class="legend"', 'class="legend line"')}</div>`;
  P.steps = (l) => { const d = l.status === 'Approved', rj = l.status === 'Rejected', c = l.status === 'Cancelled';
    return `<div class="steps"><span class="done"><i>${icon('check', 12)}</i></span>Applied<u></u><span class="${d ? 'done' : rj ? 'rej' : c ? '' : 'wait'}"><i>${icon(d ? 'check' : rj ? 'x' : 'clock', 12)}</i></span>${d ? 'Approved by ' + U.esc(l.approverName) : rj ? 'Rejected by ' + U.esc(l.approverName) : c ? 'Withdrawn' : 'With ' + U.esc(l.approverName)}</div>`; };
  const TONES = { CL: 'peach', SL: 'blue', EL: 'green' };
  P.balances = (b) => `<div class="grid g4">${b.map((x) => `<div class="bal tone-${TONES[x.type] || 'violet'}"><span>${U.esc(x.name)}</span><b>${x.balance} <small>/ ${x.entitled} days</small></b>${ui.progress(U.pct(x.used, x.entitled), 'brand')}<em>${x.used} used${x.pending ? ' · ' + x.pending + ' pending' : ''}</em></div>`).join('')}<div class="bal tone-violet"><span>Total balance</span><b>${U.sum(b, (x) => x.balance)} <small>days</small></b><em>Calendar year ${D.today().slice(0, 4)}</em><em>${U.sum(b, (x) => x.used)} days taken so far</em></div></div>`;
  const CAL = { Present: 's-present', 'Half Day': 's-half', 'On Leave': 's-leave', Absent: 's-absent', 'Weekly Off': 's-off', Holiday: 's-hol', 'Not In': 's-none', '—': 's-none' };
  P.calendar = (m) => { const lead = D.dow(m.days[0].date), t = D.today();
    return `<div class="cal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="cal-h">${d}</div>`).join('')}${'<span></span>'.repeat(lead)}${m.days.map((d) => `<div class="cal-d ${CAL[d.status]} ${d.date === t ? 'today' : ''} ${d.source === 'Manual' ? 'manual' : ''}" data-tip="${D.fmt(d.date)}|${d.status}${d.in ? ' · ' + D.time12(d.in) + (d.out ? '–' + D.time12(d.out) : '') : ''}"><b>${+d.date.slice(8)}</b><small>${d.in ? D.time12(d.in).replace(' ', '') : d.status === 'On Leave' ? 'Leave' : d.status === 'Holiday' ? U.esc(d.note) : d.status === 'Absent' ? 'Absent' : ''}</small></div>`).join('')}</div>
      <div class="cal-legend"><span><i style="background:#BFE8CB"></i>Present</span><span><i style="background:#D9CCFF"></i>Leave</span><span><i style="background:#FFD98A"></i>Half day</span><span><i style="background:#FFC9C9"></i>Absent</span><span><i style="background:#C9DCFF"></i>Holiday</span><span><b style="color:var(--o700)">M</b>&nbsp; recorded by supervisor</span></div>`; };
  P.punch = (t) => { const inn = t && t.in, out = t && t.out, off = t && ['On Leave', 'Holiday', 'Weekly Off'].includes(t.status);
    return `<div class="punch"><div><small>Today · ${D.fmtShort(D.today())}</small><b><span class="dot ${inn && !out ? 'on' : inn ? '' : 'off'}"></span>${off ? t.status : out ? 'Checked out ' + D.time12(t.out) : inn ? 'Checked in ' + D.time12(t.in) : 'Not checked in yet'}</b></div>${off || out ? '' : ui.btn(inn ? 'Check Out' : 'Check In', { icon: inn ? 'logout' : 'login', kind: inn ? 'outline' : 'primary', act: 'punch' })}</div>`; };

  /* ───────── dashboard ───────── */
  CB.view('dashboard', { title: 'Dashboard', roles: SELF,
    async render() {
      const d = await CB.api.dashboard.employee(), e = d.employee, s = d.lastSlip, g = d.goal, r = d.review, gp = g ? U.pct(g.achieved, g.target) : 0;
      return `<div class="welcome"><div><h1>Welcome Back, ${U.esc(e.name.split(' ')[0])}!</h1><p>Here’s a quick summary of your work.</p></div>${P.skyline()}${P.punch(d.today)}</div>
      <div class="grid g4">
        ${ui.stat({ icon: 'user', tone: 'peach', tint: true, label: 'Employee ID', value: e.id })}${ui.stat({ icon: 'briefcase', tone: 'blue', tint: true, label: 'Designation', value: U.esc(e.designation) })}
        ${ui.stat({ icon: 'org', tone: 'green', tint: true, label: 'Department', value: U.esc(e.dept) })}${ui.stat({ icon: 'calendar', tone: 'violet', tint: true, label: 'Joined On', value: D.fmt(e.joinedOn) })}
      </div>
      <div class="grid g4">
        ${ui.stat({ icon: 'receipt', tone: 'pink', value: s ? U.rs(s.net) : '—', label: 'Last Payslip', sub: s ? '(' + D.mon(s.month) + ')' : '', href: '#/app/payslips' })}
        ${ui.stat({ icon: 'bars', tone: 'blue', value: r ? r.overall + '%' : '—', label: 'Performance Score', sub: r ? '(' + d.reviewLabel + ')' : 'No review yet', href: '#/app/performance' })}
        ${ui.stat({ icon: 'target', tone: 'green', value: g ? gp + '%' : '—', label: 'Target Achievement', sub: g ? '(' + D.mon(d.goalMonth) + ')' : '', href: '#/app/goals' })}
        ${ui.stat({ icon: 'calendar', tone: 'peach', value: d.leaveBalance + ' Days', label: 'Leave Balance', sub: d.pendingLeaves ? d.pendingLeaves + ' request pending' : '', href: '#/app/leaves' })}
      </div>
      <div class="grid g2">
        ${ui.card('My Payslip', s ? `<div class="slip-mini"><span class="list-ic">${icon('receipt', 28)}</span><div class="stack" style="gap:8px"><div><span style="font-weight:600">${D.month(s.month)} Payslip</span><br><b>${U.rs(s.net)} (Net Pay)</b></div>${ui.btn('Download Payslip (PDF)', { icon: 'download', kind: 'outline', act: 'slip' })}</div></div>` : ui.empty('No payslip yet', 'Your first payslip appears here after payroll is published.'), { cls: 'tint' })}
        ${ui.card('Monthly Target Progress ' + `<span data-tip="Revenue billed against your monthly target|${D.mon(d.goalMonth)}" style="color:var(--muted);display:inline-flex">${icon('info', 16)}</span>`, g ? `<div class="target-top"><span>Revenue / Billing Target</span><b>${U.rs(g.target)}</b></div><div class="target-bar">${ui.progress(gp, 'good').replace('class="bar"', 'class="bar lg"')}<span>${gp}%</span></div><div style="font-weight:600;color:var(--ink2)">Achieved: <b style="color:var(--ink);font-size:15px">&nbsp;${U.rs(g.achieved)}</b></div>` : ui.empty('No revenue target', 'Targets set by your manager show up here.', 'target'))}
      </div>
      <div class="grid g2">
        ${ui.card('Performance' + (r ? ' (' + d.reviewLabel + ')' : ''), r ? P.review(r) : ui.empty('No completed review yet', 'Your first review appears after the current cycle closes.', 'bars'), { action: d.openReview ? `<a href="#/app/performance">Self-assessment open →</a>` : '' })}
        ${ui.card(`<span style="color:var(--o600);display:inline-flex">${icon('megaphone', 20)}</span>Recent Announcements`, `<div class="list">${d.announcements.slice(0, 3).map((a) => `<a class="list-item" href="#/app/announcements" style="color:inherit;text-decoration:none"><span class="list-ic">${icon(a.category === 'Holiday' ? 'calendar' : a.category === 'Payroll' ? 'receipt' : 'file', 18)}</span><span><b>${U.esc(a.title)}</b><small>${D.fmt(a.date)}</small></span></a>`).join('')}</div>`, { action: '<a href="#/app/announcements">View All</a>' })}
      </div>`;
    },
    actions: { async slip() { const s = (await CB.api.payroll.slips())[0]; P.openSlip(s, true); } },
  });

  /* ───────── my profile ───────── */
  P.profile = (e, { edit = false, hr = false } = {}) => `<div class="card"><div class="split" style="flex-wrap:wrap"><div class="profile-top">${ui.avatar(e.name, 72)}<div><h2>${U.esc(e.name)}</h2><p>${U.esc(e.designation)} · ${U.esc(e.dept)}</p><div class="row" style="margin-top:8px;gap:8px"><span class="chip">${icon('idcard', 14)}${e.id}</span>${ui.badge(e.status)}<span class="chip">${icon('pin', 14)}${U.esc(e.location)}</span><span class="chip">${U.esc(e.type)}</span></div></div></div>
      <div class="row">${edit ? ui.btn(hr ? 'Edit record' : 'Edit contact details', { icon: 'edit', kind: 'outline', act: 'edit' }) : ''}${hr ? ui.btn(e.status === 'Inactive' ? 'Reactivate' : 'Deactivate', { kind: e.status === 'Inactive' ? 'ghost' : 'danger', act: 'toggle' }) : ''}</div></div></div>
    <div class="grid g2">
      ${ui.card('Employment', ui.kv([['Employee ID', e.id], ['Date of joining', D.fmt(e.joinedOn)], ['Department', U.esc(e.dept)], ['Designation', U.esc(e.designation)], ['Reporting manager', e.manager ? U.esc(e.manager.name) + ' (' + e.manager.id + ')' : '—'], ['Employment type', U.esc(e.type)], ['Work location', U.esc(e.location)], ['Team members', e.reports && e.reports.length ? e.reports.length + ' direct reports' : '—']]))}
      ${ui.card('Contact', ui.kv([['Work email', U.esc(e.email)], ['Mobile', U.esc(e.phone) || '—'], ['Address', U.esc(e.address) || '—'], ['Date of birth', e.dob ? D.fmt(e.dob) : '—'], ['Emergency contact', e.emergency && e.emergency.name ? U.esc(e.emergency.name) + ' (' + U.esc(e.emergency.relation) + ')' : '—'], ['Emergency phone', e.emergency ? U.esc(e.emergency.phone) || '—' : '—']]))}
      ${e.salary ? ui.card('Bank & statutory', ui.kv([['Bank', U.esc(e.bank.name) || '—'], ['Account number', U.esc(e.bank.account) || '—'], ['IFSC', U.esc(e.bank.ifsc) || '—'], ['PAN', U.esc(e.pan) || '—'], ['UAN (PF)', U.esc(e.uan) || '—'], ['Professional tax', 'Karnataka']]), { sub: 'Visible only to you and HR' }) : ''}
      ${e.salary ? ui.card('Salary structure (monthly)', ui.kv([['Basic', U.rs(e.salary.basic)], ['HRA', U.rs(e.salary.hra)], ['Special allowance', U.rs(e.salary.special)], ['Performance incentive', U.rs(e.salary.incentive)], ['Gross', '<b>' + U.rs(e.salary.basic + e.salary.hra + e.salary.special + e.salary.incentive) + '</b>'], ['Annual CTC (approx.)', U.rs((e.salary.basic * 1.12 + e.salary.hra + e.salary.special + e.salary.incentive) * 12)]]), { sub: 'Visible only to you and HR' }) : ''}
    </div>`;
  P.editForm = (e, hr, meta) => `<form data-submit="save" class="form-grid"><input type="hidden" name="id" value="${e.id}">
      ${hr ? ui.field('Full name', ui.input('name', e.name, 'required')) + ui.field('Work email', ui.input('email', e.email, 'type="email"')) + ui.field('Department', ui.select('dept', meta.depts, e.dept)) + ui.field('Designation', ui.input('designation', e.designation, 'required')) + ui.field('Reporting manager', ui.select('managerId', [['', '— None —'], ...meta.managers.map((m) => [m.id, m.name + ' · ' + m.dept])], e.managerId || '')) + ui.field('Work location', ui.select('location', meta.locations, e.location)) + ui.field('Monthly basic (₹)', ui.input('basic', e.salary ? e.salary.basic : '', 'type="number" min="10000" step="500"'), 'HRA, allowances and deductions are recalculated') + ui.field('Employment type', ui.select('type', ['Permanent', 'Contract'], e.type)) : ''}
      ${ui.field('Mobile', ui.input('phone', e.phone, 'type="tel"'))}${ui.field('Emergency contact name', ui.input('emergencyName', e.emergency.name))}${ui.field('Relationship', ui.input('emergencyRelation', e.emergency.relation))}${ui.field('Emergency phone', ui.input('emergencyPhone', e.emergency.phone, 'type="tel"'))}
      <div class="full">${ui.field('Address', ui.input('address', e.address))}</div><div class="full err"></div>
      <div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Save changes</button></div></form>`;
  CB.view('profile', { title: 'My Profile', roles: SELF,
    async render() { const e = await CB.api.employees.get({}); this.e = e; return ui.head('My Profile', 'Keep your contact details current — everything else is maintained by HR.') + P.profile(e, { edit: true }); },
    actions: { edit() { ui.modal({ title: 'Edit contact details', body: P.editForm(this.e, false) }); } },
    submit: { async save(data) { await CB.api.employees.update(data); ui.closeModal(); ui.toast('Profile updated'); R.refresh(); } },
  });

  /* ───────── attendance (portal check-in / out) ───────── */
  CB.view('attendance', { title: 'Attendance', roles: SELF,
    async render({ query }) {
      const cur = D.ym(D.today()), month = query.m || cur, [t, m] = await Promise.all([CB.api.attendance.today(), CB.api.attendance.month({ month })]), s = m.summary;
      const log = m.days.filter((d) => d.in || ['On Leave', 'Absent'].includes(d.status)).reverse();
      return ui.head('Attendance', 'Check in when you start and check out when you finish. Missed one? Your supervisor can record it for you.', `<label>Month ${ui.select('m', [0, 1].map((k) => [D.addMonths(cur, -k), D.month(D.addMonths(cur, -k))]), month, 'data-change="month"')}</label>`) +
        `<div class="grid g12">
          <div class="card clock-card"><span class="badge badge-${t.in && !t.out ? 'good' : 'mute'}"><span class="dot ${t.in && !t.out ? 'on' : ''}"></span>${t.out ? 'Day complete' : t.in ? 'On the clock' : ['On Leave', 'Holiday', 'Weekly Off'].includes(t.status) ? t.status : 'Not checked in'}</span>
            <div class="clock-time" id="clock">${D.time12(D.nowTime())}</div><div class="muted" style="font-weight:600;line-height:1.6">${D.fmtLong(D.today())}<br>Shift ${D.time12(t.shift.start)} – ${D.time12(t.shift.end)}</div>
            ${t.out ? '' : ui.btn(t.in ? 'Check Out' : 'Check In', { icon: t.in ? 'logout' : 'login', size: 'lg', kind: t.in ? 'outline' : 'primary', act: 'punch', attrs: 'style="min-width:200px"' })}
            <div class="clock-meta"><div><small>Check-in</small><b>${D.time12(t.in)}</b></div><div><small>Check-out</small><b>${D.time12(t.out)}</b></div><div><small>Hours</small><b>${t.in && t.out ? D.hm(t.hours) : '—'}</b></div></div>
            ${t.source === 'Manual' ? `<div class="note info">${icon('info', 16)}<span>Recorded by ${U.esc(t.by)}: ${U.esc(t.note)}</span></div>` : ''}</div>
          ${ui.card(D.month(month), `<div class="mini-stats" style="margin-bottom:16px"><div><small>Present</small><b>${s.present + s.half}</b></div><div><small>On leave</small><b>${s.leave}</b></div><div><small>Absent</small><b>${s.absent}</b></div><div><small>Avg. hours</small><b>${s.avgHours ? s.avgHours.toFixed(1) : '—'}</b></div></div>${P.calendar(m)}`)}
        </div>
        <div class="card pad0">${`<header class="card-h"><div><h3>Daily log</h3><p>${s.late} late arrival${s.late === 1 ? '' : 's'} · ${s.manual} recorded by supervisor</p></div></header>`}${ui.table([
          { label: 'Date', cell: (d) => `<span class="strong">${D.fmt(d.date)}</span> <span class="muted">${D.dowName(d.date)}</span>` }, { label: 'Status', cell: (d) => ui.badge(d.status) + (d.late ? ' ' + ui.badge('Late', 'warn') : '') },
          { label: 'Check-in', cell: (d) => D.time12(d.in) }, { label: 'Check-out', cell: (d) => D.time12(d.out) }, { label: 'Hours', align: 'right', cell: (d) => (d.hours ? D.hm(d.hours) : '—') },
          { label: 'Source', cell: (d) => (d.in ? ui.badge(d.source) + (d.source === 'Manual' ? ` <span class="muted">by ${U.esc(d.by)}</span>` : '') : d.note ? `<span class="muted">${U.esc(d.note)}</span>` : '') }], log, { cls: 'stackable', empty: 'No entries for this month yet' })}</div>`;
    },
    mounted(root) { const c = root.querySelector('#clock'); if (c) CB.state.timers.push(setInterval(() => (c.textContent = D.time12(D.nowTime())), 20000)); },
    actions: { month(el) { CB.setQuery({ m: el.value }); } },
  });

  /* ───────── payslips + salary history ───────── */
  CB.view('payslips', { title: 'Payslips', roles: SELF,
    async render({ query }) {
      const slips = await CB.api.payroll.slips(); this.slips = slips;
      if (!slips.length) return ui.head('My Payslip') + `<div class="card">${ui.empty('No payslips yet', 'Your payslip appears here as soon as HR publishes payroll.', 'receipt')}</div>`;
      const s = slips.find((x) => x.month === query.m) || slips[0]; this.s = s;
      return ui.head('My Payslip', '', `<label>Select Month ${ui.select('m', slips.map((x) => [x.month, D.month(x.month)]), s.month, 'data-change="month"')}</label>`) +
        `<div class="grid slip-layout" style="grid-template-columns:1fr 300px">${P.slip(s)}<div class="slip-side">${ui.btn('Download Payslip (PDF)', { icon: 'download', size: 'lg', act: 'pdf' })}${ui.btn('View Full Payslip', { kind: 'outline', size: 'lg', act: 'view' })}<div class="slip-art">${icon('file', 56)}<span>Your official payslip with detailed earnings and deductions.</span></div></div></div>
        <div class="card pad0"><header class="card-h"><div><h3>Salary History</h3></div><a href="#/app/salary">Full history →</a></header>${P.history(slips.slice(0, 3))}</div>`;
    },
    actions: { month(el) { CB.setQuery({ m: el.value }); }, pdf() { P.openSlip(this.s, true); }, view() { P.openSlip(this.s); }, dl(el) { P.openSlip(this.slips.find((x) => x.month === el.dataset.m), true); } },
  });
  P.history = (slips) => ui.table([{ label: 'Month', cell: (s) => `<span class="strong">${D.month(s.month)}</span>` }, { label: 'Gross Salary (₹)', align: 'right', cell: (s) => U.inr(s.gross) }, { label: 'Deductions (₹)', align: 'right', cell: (s) => U.inr(s.ded) }, { label: 'Net Pay (₹)', align: 'right', cell: (s) => `<span class="strong">${U.inr(s.net)}</span>` },
    { label: 'Payslip', align: 'right', cell: (s) => `<a href="#" data-act="dl" data-m="${s.month}" style="display:inline-flex;gap:8px;align-items:center;font-weight:700">${icon('download', 16)}Download PDF</a>` }], slips, { cls: 'stackable' });
  CB.view('salary', { title: 'Salary History', roles: SELF,
    async render() {
      const [slips, e] = await Promise.all([CB.api.payroll.slips(), CB.api.employees.get({})]); this.slips = slips; const asc = slips.slice().reverse(), ytd = U.sum(slips, (s) => s.net);
      return ui.head('Salary History', 'Every published payslip, with year-to-date totals.') + `<div class="grid g4">
        ${ui.stat({ icon: 'receipt', tone: 'peach', value: slips[0] ? U.rs(slips[0].net) : '—', label: 'Latest net pay', sub: slips[0] ? D.mon(slips[0].month) : '' })}${ui.stat({ icon: 'rupeeCircle', tone: 'green', value: U.rs(ytd), label: 'Net paid', sub: 'Last ' + slips.length + ' months' })}
        ${ui.stat({ icon: 'bank', tone: 'blue', value: U.rs(U.sum(slips, (s) => s.deductions.pf)), label: 'PF contribution', sub: 'Employee share' })}${ui.stat({ icon: 'file', tone: 'violet', value: U.rs(U.sum(slips, (s) => s.deductions.tds)), label: 'Income tax (TDS)', sub: 'Deducted at source' })}</div>
        <div class="grid g21">${ui.card('Net pay by month', chart.slot('bars', { labels: asc.map((s) => D.mon3(s.month)), values: asc.map((s) => s.net), name: 'Net pay', fmt: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v) }, 230))}${ui.card('Current structure', ui.kv([['Basic', U.rs(e.salary.basic)], ['HRA', U.rs(e.salary.hra)], ['Special allowance', U.rs(e.salary.special)], ['Incentive', U.rs(e.salary.incentive)]]), { sub: 'Monthly, before deductions' })}</div>
        <div class="card pad0">${P.history(slips)}</div>`;
    },
    actions: { dl(el) { P.openSlip(this.slips.find((x) => x.month === el.dataset.m), true); } },
  });

  /* ───────── performance ───────── */
  CB.view('performance', { title: 'Performance', roles: SELF,
    async render() {
      const { rows } = await CB.api.reviews.list({}), open = rows.find((r) => r.status !== 'Completed'), done = rows.filter((r) => r.status === 'Completed'), last = done[0]; this.open = open;
      return ui.head('Performance', 'Quarterly reviews: you write a self-assessment, your manager rates four criteria, HR publishes the result.') +
        (open ? `<div class="card tint"><div class="split" style="flex-wrap:wrap"><div><h3 style="font-size:17px">${open.cycleLabel} review · ${open.cycleRange}</h3><p class="muted" style="margin-top:4px">${open.status === 'Self Review' ? 'Your self-assessment is due. Two or three specific outcomes work best.' : 'Self-assessment submitted — waiting for ' + U.esc(open.reviewerName) + ' to complete the rating.'}</p></div>${ui.badge(open.status)}</div>
          ${open.status === 'Self Review' ? `<form data-submit="self" class="stack" style="margin-top:14px"><input type="hidden" name="cycle" value="${open.cycle}"><textarea class="input" name="note" rows="4" placeholder="What did you deliver this quarter? Mention numbers, clients and anything you want your manager to consider."></textarea><div class="err"></div><div><button class="btn btn-primary" type="submit">Submit self-assessment</button></div></form>` : `<q style="display:block;margin-top:12px;color:var(--ink2)">${U.esc(open.selfNote)}</q>`}</div>` : '') +
        (last ? `<div class="grid g2">${ui.card('Latest result · ' + last.cycleLabel, P.review(last), { sub: 'Reviewed by ' + U.esc(last.reviewerName) + ' on ' + D.fmt(last.date) })}${ui.card('Manager’s feedback', `<p style="line-height:1.65;color:var(--ink2)">${U.esc(last.managerNote)}</p><hr style="border:0;border-top:1px dashed var(--line2);margin:14px 0"><small class="muted" style="font-weight:700">YOUR SELF-ASSESSMENT</small><p style="line-height:1.65;color:var(--ink2);margin-top:4px">${U.esc(last.selfNote)}</p>`)}</div>` : '') +
        `<div class="card pad0"><header class="card-h"><div><h3>Review history</h3></div></header>${ui.table([{ label: 'Cycle', cell: (r) => `<span class="strong">${r.cycleLabel}</span> <span class="muted">${r.cycleRange}</span>` }, ...CB.api.criteria.map((c) => ({ label: c.label, align: 'right', cell: (r) => (r.scores ? r.scores[c.key] + '%' : '—') })), { label: 'Overall', align: 'right', cell: (r) => (r.overall ? `<span class="strong">${r.overall}%</span>` : '—') }, { label: 'Status', cell: (r) => ui.badge(r.status) }], rows, { cls: 'stackable' })}</div>`;
    },
    submit: { async self(data) { await CB.api.reviews.self(data); ui.toast('Self-assessment sent to your manager'); CB.refreshBell(); R.refresh(); } },
  });

  /* ───────── targets & goals ───────── */
  const goalVal = (g, v) => (g.unit === '₹' ? U.rs(v) : v + (g.unit || ''));
  CB.view('goals', { title: 'Targets & Goals', roles: SELF,
    async render({ query }) {
      const cur = D.ym(D.today()), g = await CB.api.goals.list({ month: query.m || '' }), rev = g.rows.find((x) => x.kind === 'revenue'), rest = g.rows.filter((x) => x.kind !== 'revenue'); this.rows = g.rows;
      const card = (x) => `<div class="goal"><div class="split"><b>${U.esc(x.title)}</b>${ui.badge(x.pct >= 100 ? 'Achieved' : g.month === cur ? 'In progress' : 'Missed', x.pct >= 100 ? 'good' : g.month === cur ? 'info' : 'warn')}</div><div class="row" style="flex-wrap:nowrap">${ui.progress(x.pct, x.pct >= 100 ? 'good' : 'brand')}<b style="min-width:46px;text-align:right">${x.pct}%</b></div><div class="goal-n"><span>Achieved ${goalVal(x, x.achieved)}</span><span>Target ${goalVal(x, x.target)}</span></div>${g.month === cur ? `<div>${ui.btn('Update progress', { kind: 'ghost', size: 'sm', icon: 'edit', act: 'update', attrs: `data-id="${x.id}"` })}</div>` : ''}</div>`;
      return ui.head('Targets & Goals', 'Targets are set by your manager each month. Update progress on the current month as you go.', `<label>Month ${ui.select('m', g.months.map((m) => [m, D.month(m)]), g.month, 'data-change="month"')}</label>`) +
        (g.rows.length ? `<div class="grid g21"><div class="stack">${rev ? `<div class="card"><div class="card-h"><div><h3>Revenue / Billing Target</h3><p>${D.month(g.month)}</p></div>${ui.badge(rev.pct >= 100 ? 'Achieved' : g.month === cur ? 'In progress' : 'Missed', rev.pct >= 100 ? 'good' : g.month === cur ? 'info' : 'warn')}</div><div class="target-top"><span>Target</span><b>${U.rs(rev.target)}</b></div><div class="target-bar">${ui.progress(rev.pct, 'good').replace('class="bar"', 'class="bar lg"')}<span>${rev.pct}%</span></div><div class="split"><span style="font-weight:600;color:var(--ink2)">Achieved: <b style="color:var(--ink);font-size:15px">${U.rs(rev.achieved)}</b></span>${g.month === cur ? ui.btn('Update progress', { kind: 'ghost', size: 'sm', icon: 'edit', act: 'update', attrs: `data-id="${rev.id}"` }) : ''}</div></div>` : ''}${rest.map(card).join('')}</div>
          ${ui.card('Achievement, last 6 months', chart.slot('bars', { labels: g.history.map((h) => h.label), values: g.history.map((h) => h.pct), fmt: (v) => Math.round(v) + '%', name: 'Target achievement', highlightLast: false }, 240), { sub: 'Revenue billed vs. target' })}</div>` : `<div class="card">${ui.empty('No goals for ' + D.month(g.month), 'Your manager has not set targets for this month.', 'target')}</div>`);
    },
    actions: { month(el) { CB.setQuery({ m: el.value }); },
      update(el) { const g = this.rows.find((x) => x.id === el.dataset.id); ui.modal({ title: 'Update progress', sub: U.esc(g.title) + ' · target ' + goalVal(g, g.target), size: 'sm', body: `<form data-submit="progress" class="stack"><input type="hidden" name="id" value="${g.id}">${ui.field('Achieved so far' + (g.unit ? ' (' + g.unit + ')' : ''), ui.input('achieved', g.achieved, 'type="number" min="0" required'))}<div class="err"></div><div class="form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Save</button></div></form>` }); } },
    submit: { async progress(data) { await CB.api.goals.save(data); ui.closeModal(); ui.toast('Progress updated'); R.refresh(); } },
  });

  /* ───────── leave: apply, track, withdraw ───────── */
  P.leaveReq = (l, actions = '') => `<div class="req"><div><div class="row" style="gap:10px"><b style="font-size:15px">${U.esc(l.typeName)}</b>${ui.badge(l.status)}<span class="muted" style="font-weight:600">${l.id}</span></div>
      <div class="req-meta"><span>${icon('calendar', 15)}${D.fmt(l.from)}${l.to !== l.from ? ' – ' + D.fmt(l.to) : ''}</span><span>${icon('clock', 15)}${l.days} working day${l.days > 1 ? 's' : ''}</span><span>${icon('edit', 15)}Applied ${D.fmt(l.appliedOn)}</span></div>
      <q>${U.esc(l.reason)}</q>${l.comment ? `<div class="note" style="margin-top:10px">${icon('info', 16)}<span>${U.esc(l.approverName)}: ${U.esc(l.comment)}</span></div>` : ''}<div style="margin-top:12px">${P.steps(l)}</div></div><div class="row">${actions}</div></div>`;
  CB.view('leaves', { title: 'Leaves', roles: SELF,
    async render({ query }) {
      const [bal, list, st] = await Promise.all([CB.api.leaves.balances({}), CB.api.leaves.list({}), CB.api.settings.get()]); this.bal = bal;
      const tab = query.tab || 'open', t = D.today(), open = list.filter((l) => l.status === 'Pending' || (l.status === 'Approved' && l.to >= t)), shown = tab === 'open' ? open : list;
      return ui.head('Leaves', 'Apply, follow the approval and see what you have left.', ui.btn('Apply for Leave', { icon: 'plus', act: 'apply' })) + P.balances(bal) +
        `<div class="grid g21"><div class="card"><div class="tabs" style="margin-bottom:16px"><a class="tab ${tab === 'open' ? 'active' : ''}" href="#/app/leaves">Pending & upcoming <em>${open.length}</em></a><a class="tab ${tab === 'all' ? 'active' : ''}" href="#/app/leaves?tab=all">All requests <em>${list.length}</em></a></div>
          <div class="stack">${shown.length ? shown.map((l) => P.leaveReq(l, l.status === 'Pending' ? ui.btn('Withdraw', { kind: 'ghost', size: 'sm', act: 'cancel', attrs: `data-id="${l.id}"` }) : '')).join('') : ui.empty('Nothing pending', 'Approved and upcoming leave shows here.', 'calendar')}</div></div>
          ${ui.card('Upcoming holidays', `<div class="list">${st.holidays.filter((h) => h.date >= t).slice(0, 4).map((h) => `<div class="list-item"><span class="list-ic">${icon('sun', 18)}</span><span><b>${U.esc(h.name)}</b><small>${D.fmtLong(h.date)}</small></span></div>`).join('')}</div>`)}</div>`;
    },
    actions: {
      apply() { const t = D.add(D.today(), 1); ui.modal({ title: 'Apply for Leave', sub: 'Goes to your reporting manager for approval', body: `<form data-submit="apply" class="form-grid">
          <div class="full">${ui.field('Leave type', ui.select('type', this.bal.map((b) => [b.type, b.name + ' — ' + (b.balance - b.pending) + ' day(s) available']), 'CL'))}</div>
          ${ui.field('From', ui.input('from', t, 'type="date" required min="' + D.add(D.today(), -7) + '"'))}${ui.field('To', ui.input('to', t, 'type="date" required'))}
          <div class="full">${ui.field('Reason', '<textarea class="input" name="reason" required placeholder="A line for your manager"></textarea>', 'Weekends and company holidays are not counted.')}</div><div class="full err"></div>
          <div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Submit request</button></div></form>` }); },
      async cancel(el) { if (!(await ui.confirm('Withdraw this request?', 'Your manager will no longer see it in their approval queue.', 'Withdraw'))) return; await CB.api.leaves.cancel({ id: el.dataset.id }); ui.toast('Request withdrawn'); R.refresh(); },
    },
    submit: { async apply(data) { const l = await CB.api.leaves.apply(data); ui.closeModal(); ui.toast('Request sent to ' + l.approverName + ' · ' + l.days + ' day' + (l.days > 1 ? 's' : '')); R.refresh(); } },
  });

  /* ───────── documents, announcements, help ───────── */
  CB.view('documents', { title: 'Documents', roles: SELF,
    async render() { const docs = await CB.api.documents.list({});
      return ui.head('Documents', 'Letters, KYC and tax documents issued to you.') + `<div class="card pad0">${ui.table([{ label: 'Document', cell: (d) => `<span class="person"><span class="list-ic">${icon('file', 18)}</span><span><b>${U.esc(d.name)}</b><small>PDF · ${d.size}</small></span></span>` }, { label: 'Category', cell: (d) => ui.badge(d.category, 'mute') }, { label: 'Issued on', cell: (d) => D.fmt(d.date) },
        { label: '', align: 'right', cell: () => ui.btn('Download', { icon: 'download', kind: 'ghost', size: 'sm', act: 'soon', attrs: 'data-msg="Demo: files download from your secure document store once connected."' }) }], docs, { cls: 'stackable' })}</div>`; },
  });
  CB.view('announcements', { title: 'Announcements', roles: ['employee', 'supervisor', 'hr'],
    async render({ user }) { const list = await CB.api.announcements.list(), post = user.role !== 'employee';
      return ui.head('Announcements', 'Company news, holidays and HR notices.', post ? ui.btn('Post announcement', { icon: 'plus', act: 'post' }) : '') + `<div class="stack">${list.map((a) => `<article class="ann ${a.pinned ? 'pinned' : ''}"><div class="split"><div class="row" style="gap:8px">${ui.badge(a.category, 'brand')}${a.pinned ? ui.badge('Pinned', 'warn') : ''}<span class="muted" style="font-weight:600">${D.fmt(a.date)} · ${U.esc(a.by)} · ${U.esc(a.audience === 'All' ? 'All employees' : a.audience)}</span></div>${user.role === 'hr' ? `<button class="icon-btn" data-act="del" data-id="${a.id}" aria-label="Remove">${icon('trash', 16)}</button>` : ''}</div><h3>${U.esc(a.title)}</h3><p>${U.esc(a.body)}</p></article>`).join('')}</div>`; },
    actions: {
      async post() { const meta = await CB.api.employees.meta(); ui.modal({ title: 'Post announcement', body: `<form data-submit="post" class="form-grid"><div class="full">${ui.field('Title', ui.input('title', '', 'required'))}</div>${ui.field('Category', ui.select('category', ['General', 'Holiday', 'Payroll', 'Performance', 'Benefits', 'People', 'Business'], 'General'))}${ui.field('Audience', ui.select('audience', ['All', ...meta.depts], 'All'))}<div class="full">${ui.field('Message', '<textarea class="input" name="body" rows="5" required></textarea>')}</div><div class="full err"></div><div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Publish</button></div></form>` }); },
      async del(el) { if (!(await ui.confirm('Remove this announcement?', 'It disappears for everyone immediately.', 'Remove', 'danger'))) return; await CB.api.announcements.remove({ id: el.dataset.id }); R.refresh(); },
    },
    submit: { async post(data) { await CB.api.announcements.create(data); ui.closeModal(); ui.toast('Announcement published'); R.refresh(); } },
  });
  CB.view('help', { title: 'Help & Support', roles: SELF,
    async render() { const t = await CB.api.tickets.list();
      const faq = [['How do I correct a missed check-in?', 'Ask your supervisor to record a manual check-in from Team Attendance. The entry shows on your log with their name and reason.'], ['When are payslips published?', 'On the last working day of the month. You get an announcement as soon as HR publishes them.'], ['How is my leave balance calculated?', 'Annual entitlement minus approved leave in the calendar year. Weekends and company holidays inside a request are not counted.'], ['Who can see my salary details?', 'Only you and HR. Supervisors see your attendance, leave and targets — never pay information.']];
      return ui.head('Help & Support', 'Answers to common questions, or raise a ticket with the HR desk.') + `<div class="grid g2">${ui.card('Frequently asked', `<div class="faq">${faq.map((f) => `<details><summary>${f[0]}${icon('chevDown', 16)}</summary><p>${f[1]}</p></details>`).join('')}</div>`)}
        ${ui.card('Raise a ticket', `<form data-submit="ticket" class="stack">${ui.field('Subject', ui.input('subject', '', 'required'))}${ui.field('Category', ui.select('category', ['Payroll', 'Leave', 'Attendance', 'Tax', 'Documents', 'General'], 'Payroll'))}${ui.field('Details', '<textarea class="input" name="message" required></textarea>')}<div class="err"></div><div><button class="btn btn-primary" type="submit">Send to HR desk</button></div></form>`)}</div>
        <div class="card pad0"><header class="card-h"><div><h3>My tickets</h3></div></header>${ui.table([{ label: 'Ticket', cell: (x) => `<span class="strong">${x.id}</span>` }, { label: 'Subject', cell: (x) => U.esc(x.subject) }, { label: 'Category', cell: (x) => ui.badge(x.category, 'mute') }, { label: 'Raised on', cell: (x) => D.fmt(x.date) }, { label: 'Status', cell: (x) => ui.badge(x.status) }], t, { cls: 'stackable', empty: 'No tickets raised' })}</div>`; },
    submit: { async ticket(data) { const t = await CB.api.tickets.create(data); ui.toast('Ticket ' + t.id + ' raised'); R.refresh(); } },
  });
})();
