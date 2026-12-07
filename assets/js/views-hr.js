/* Career Buddha HRMS — HR / Admin views: dashboard, employee records, payroll, MIS reports, leads, settings. */
(function () {
  'use strict';
  const { util: U, ui, date: D, icon, chart, router: R, partials: P } = CB;
  const HR = ['hr'];
  const big = (s) => ui.stat(Object.assign({ tint: true }, s)).replace('stat-tint', 'stat-tint big');

  /* ───────── HR dashboard ───────── */
  CB.view('hr', { title: 'HR Dashboard', roles: HR,
    async render({ query }) {
      const d = await CB.api.dashboard.hr({ q: query.q || -1 }), p = d.payroll, qn = d.period.label.split(' ')[0];
      return ui.head('HR Dashboard', '', `<label>Period: ${ui.select('q', d.periods.map((x) => [x.q, x.label]), d.q, 'data-change="period"')}</label>`) +
        `<div class="grid g4">${big({ icon: 'users3', tone: 'blue', value: d.total, label: 'Total Employees', href: '#/app/employees' })}${big({ icon: 'userPlus', tone: 'green', value: d.active, label: 'Active Employees', href: '#/app/hr-attendance' })}${big({ icon: 'calendar', tone: 'pink', value: d.onLeave, label: 'On Leave', href: '#/app/hr-leaves?tab=all' })}${big({ icon: 'userPlus', tone: 'violet', value: d.newJoiners, label: 'New Joiners (' + qn + ')', href: '#/app/employees' })}</div>
        <div class="grid g211">
          ${ui.card('Monthly Performance Trend', chart.slot('area', { labels: d.trend.map((t) => t.label), values: d.trend.map((t) => t.pct), suffix: '%', min: 70, max: 100, name: 'Monthly performance', height: 232 }, 232), { sub: 'Average target achievement across delivery teams' })}
          ${ui.card('Payroll Status – ' + D.mon(p.month), `<div class="perf" style="gap:18px;margin:6px 0 18px">${chart.ring(p.pct, { size: 118, stroke: 14 })}${chart.legend([{ label: 'Processed', value: p.processed, color: 'var(--good)' }, { label: 'Pending', value: p.pending, color: '#B8ADA6' }, { label: 'Failed', value: p.failed, color: 'var(--bad)' }]).replace('class="legend"', 'class="legend line"')}</div><footer class="card-foot">${ui.badge(p.status)}<a href="#/app/payroll">Open payroll →</a></footer>`, { cls: 'col' })}
          ${ui.card('Quick Actions', `<div class="stack">${ui.btn('Add Employee', { icon: 'plus', kind: 'outline', size: 'lg', href: '#/app/employees?new=1' })}${ui.btn('Generate Payslips', { icon: 'upload', kind: 'outline', size: 'lg', href: '#/app/payroll' })}${ui.btn('Generate Report', { icon: 'report', kind: 'outline', size: 'lg', href: '#/app/reports' })}${ui.btn('Post Announcement', { icon: 'megaphone', kind: 'outline', size: 'lg', href: '#/app/announcements' })}</div>`)}
        </div>
        <div class="card pad0"><header class="card-h"><div><h3>Employee Performance (Top View)</h3><p>${D.month(d.perfMonth)} · revenue billed against target</p></div><a href="#/app/targets">All targets →</a></header>${ui.table([
          { label: 'Employee ID', cell: (r) => `<span class="strong">${r.employee.id}</span>` }, { label: 'Employee Name', cell: (r) => `<a href="#/app/employees/${r.employee.id}" style="color:inherit;font-weight:600">${U.esc(r.employee.name)}</a>` }, { label: 'Designation', cell: (r) => U.esc(r.employee.designation) },
          { label: 'Target (₹)', align: 'right', cell: (r) => U.inr(r.target) }, { label: 'Achieved (₹)', align: 'right', cell: (r) => U.inr(r.achieved) }, { label: 'Achievement', align: 'right', cell: (r) => `<span class="strong">${r.pct}%</span>` }, { label: 'Status', align: 'center', cell: (r) => ui.badge(r.status) }], d.perf, { cls: 'stackable' })}</div>
        <div class="grid g4">${ui.stat({ icon: 'calendarCheck', tone: 'amber', value: d.pendingLeaves, label: 'Leave requests pending', href: '#/app/hr-leaves' })}${ui.stat({ icon: 'clock', tone: 'pink', value: d.attendance.notIn, label: 'Not checked in today', href: '#/app/hr-attendance' })}${ui.stat({ icon: 'inbox', tone: 'peach', value: d.newLeads, label: 'New website leads', href: '#/app/recruitment' })}${ui.stat({ icon: 'bars', tone: 'blue', value: d.reviewsOpen, label: 'Reviews still open', href: '#/app/pms' })}</div>`;
    },
    actions: { period(el) { CB.setQuery({ q: el.value }); } },
  });

  /* ───────── employee records ───────── */
  const addForm = (m) => `<form data-submit="create" class="form-grid">
      ${ui.field('Full name', ui.input('name', '', 'required'))}${ui.field('Gender', ui.select('gender', [['F', 'Female'], ['M', 'Male']], 'F'))}
      ${ui.field('Department', ui.select('dept', m.depts, 'Recruitment'))}${ui.field('Designation', ui.input('designation', 'Associate Consultant', 'required list="desig"'))}<datalist id="desig">${m.designations.map((d) => `<option value="${U.esc(d)}">`).join('')}</datalist>
      ${ui.field('Reporting manager', ui.select('managerId', m.managers.map((x) => [x.id, x.name + ' · ' + x.dept]), 'CB1007'))}${ui.field('Date of joining', ui.input('joinedOn', D.today(), 'type="date" required'))}
      ${ui.field('Work location', ui.select('location', m.locations, 'Bengaluru'))}${ui.field('Employment type', ui.select('type', ['Permanent', 'Contract'], 'Permanent'))}
      ${ui.field('Mobile', ui.input('phone', '', 'type="tel" placeholder="+91"'))}${ui.field('Monthly basic (₹)', ui.input('basic', 24000, 'type="number" min="10000" step="500" required'), 'HRA, allowances, PF and TDS are derived')}
      <div class="full err"></div><div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Create employee</button></div></form>`;
  CB.view('employees', { title: 'Employees', roles: HR,
    async render({ params, query }) {
      const meta = await CB.api.employees.meta(); this.meta = meta;
      if (params[0]) {
        const [e, att, slips] = await Promise.all([CB.api.employees.get({ id: params[0] }), CB.api.attendance.month({ empId: params[0] }), CB.api.payroll.slips({ empId: params[0] })]); this.e = e; this.slips = slips; const s = att.summary;
        return `<a href="#/app/employees" style="font-weight:700;display:inline-flex;gap:6px;align-items:center">${icon('chevLeft', 16)}All employees</a>` + P.profile(e, { edit: true, hr: true }) +
          `<div class="grid g2">${ui.card('Attendance · ' + D.month(att.month), `<div class="mini-stats"><div><small>Present</small><b>${s.present + s.half}</b></div><div><small>On leave</small><b>${s.leave}</b></div><div><small>Absent</small><b>${s.absent}</b></div><div><small>Manual entries</small><b>${s.manual}</b></div></div>`)}
            ${ui.card('Leave balance', `<div class="mini-stats">${e.balances.map((b) => `<div><small>${U.esc(b.name)}</small><b>${b.balance}<span class="muted" style="font-size:12px"> / ${b.entitled}</span></b></div>`).join('')}<div><small>Pending</small><b>${U.sum(e.balances, (b) => b.pending)}</b></div></div>`)}</div>
          <div class="card pad0"><header class="card-h"><div><h3>Payslips</h3></div></header>${slips.length ? P.history(slips.slice(0, 6)) : ui.empty('No payslips yet', '')}</div>`;
      }
      const list = await CB.api.employees.list({ q: query.q || '', dept: query.dept || '', status: query.status || '' }); this.list = list;
      const per = 12, pg = Math.max(1, +query.p || 1), pages = Math.max(1, Math.ceil(list.length / per)), rows = list.slice((pg - 1) * per, pg * per);
      if (query.new) setTimeout(() => { ui.modal({ title: 'Add Employee', sub: 'Creates the record, login and salary structure', body: addForm(meta) }); }, 30);
      return ui.head('Employees', list.length + ' records' + (query.q || query.dept ? ' match your filters' : ' · ' + meta.depts.length + ' departments'), ui.btn('Export CSV', { icon: 'download', kind: 'ghost', act: 'csv' }) + ui.btn('Add Employee', { icon: 'plus', act: 'add' })) +
        `<div class="card pad0"><header class="card-h" style="padding-bottom:14px;flex-wrap:wrap;align-items:center"><form data-submit="search" class="search" style="flex:1;min-width:220px;max-width:360px">${icon('search', 16)}${ui.input('q', query.q || '', 'placeholder="Search by name, ID, designation or email"')}</form>
          <div class="row">${ui.select('dept', [['', 'All departments'], ...meta.depts], query.dept || '', 'data-change="dept" style="width:auto"')}</div></header>
        ${ui.table([{ label: 'Employee', cell: (e) => ui.person(e.name, e.designation, 38) }, { label: 'Employee ID', cell: (e) => `<span class="strong">${e.id}</span>` }, { label: 'Department', cell: (e) => U.esc(e.dept) }, { label: 'Reports to', cell: (e) => U.esc(e.managerName) }, { label: 'Joined', cell: (e) => D.fmt(e.joinedOn) },
          { label: 'Status', cell: (e) => ui.badge(e.status) }, { label: '', align: 'right', cell: (e) => ui.btn('Open', { kind: 'ghost', size: 'sm', href: '#/app/employees/' + e.id }) }], rows, { cls: 'stackable dense', empty: 'No employees match' })}
        <div class="split" style="padding:12px 20px;border-top:1px solid var(--line)"><span class="muted" style="font-weight:600">Showing ${list.length ? (pg - 1) * per + 1 : 0}–${Math.min(pg * per, list.length)} of ${list.length}</span><div class="row">${ui.btn('Previous', { kind: 'ghost', size: 'sm', act: 'page', attrs: `data-p="${pg - 1}" ${pg <= 1 ? 'disabled' : ''}` })}<span style="font-weight:700">Page ${pg} of ${pages}</span>${ui.btn('Next', { kind: 'ghost', size: 'sm', act: 'page', attrs: `data-p="${pg + 1}" ${pg >= pages ? 'disabled' : ''}` })}</div></div></div>`;
    },
    actions: {
      add() { ui.modal({ title: 'Add Employee', sub: 'Creates the record, login and salary structure', body: addForm(this.meta) }); }, dept(el) { CB.setQuery({ dept: el.value, p: '' }); }, page(el) { CB.setQuery({ p: el.dataset.p }); },
      csv() { U.csv('career-buddha-employees.csv', [['Employee ID', 'Name', 'Designation', 'Department', 'Reports to', 'Email', 'Phone', 'Joined', 'Type', 'Status']].concat(this.list.map((e) => [e.id, e.name, e.designation, e.dept, e.managerName, e.email, e.phone, e.joinedOn, e.type, e.status]))); ui.toast('Exported ' + this.list.length + ' records'); },
      edit() { ui.modal({ title: 'Edit employee record', sub: this.e.id + ' · ' + U.esc(this.e.name), body: P.editForm(this.e, true, this.meta) }); },
      async toggle() { const off = this.e.status !== 'Inactive'; if (!(await ui.confirm(off ? 'Deactivate ' + this.e.name + '?' : 'Reactivate ' + this.e.name + '?', off ? 'They will no longer be able to sign in and are left out of the next payroll run. History is kept.' : 'They can sign in again and are included in payroll.', off ? 'Deactivate' : 'Reactivate', off ? 'danger' : 'primary'))) return; await CB.api.employees.update({ id: this.e.id, status: off ? 'Inactive' : 'Active' }); ui.toast('Record updated'); R.refresh(); },
      dl(el) { P.openSlip(this.slips.find((x) => x.month === el.dataset.m), true); },
    },
    submit: {
      search(data) { CB.setQuery({ q: data.q, p: '' }); },
      async create(data) { const e = await CB.api.employees.create(data); ui.closeModal(); ui.toast(e.name + ' added as ' + e.id); R.go('app/employees/' + e.id); },
      async save(data) { await CB.api.employees.update(data); ui.closeModal(); ui.toast('Record saved'); R.refresh(); },
    },
  });

  /* ───────── payroll run & payslip generation ───────── */
  CB.view('payroll', { title: 'Payroll & Payslips', roles: HR,
    async render({ query }) {
      const runs = await CB.api.payroll.runs(), month = query.m || (runs.find((r) => r.status === 'Draft') || runs[1] || runs[0]).month, pv = await CB.api.payroll.preview({ month }), t = pv.totals; this.pv = pv;
      const q = (query.q || '').toLowerCase(), rows = pv.rows.filter((r) => !q || (r.employee.name + r.employee.id + r.employee.dept).toLowerCase().includes(q)), st = pv.status;
      const step = (n, label, on, done) => `<span class="${done ? 'done' : on ? 'wait' : ''}"><i>${done ? icon('check', 12) : n}</i></span>${label}`;
      return ui.head('Payroll & Payslips', 'Generate payslips from attendance and salary structures, review, then publish to employees.', `<label>Month ${ui.select('m', runs.map((r) => [r.month, D.month(r.month) + ' — ' + r.status]), month, 'data-change="month"')}</label>`) +
        `<div class="card"><div class="split" style="flex-wrap:wrap;gap:16px"><div><h3 style="font-size:18px;font-weight:800">${D.month(month)} payroll ${ui.badge(st)}</h3>
            <div class="steps" style="margin-top:12px;flex-wrap:wrap">${step(1, 'Attendance & leave', false, true)}<u></u>${step(2, 'Generate payslips', st === 'Not Started', st !== 'Not Started')}<u></u>${step(3, 'Review', st === 'Draft', st === 'Published')}<u></u>${step(4, 'Publish to employees', false, st === 'Published')}</div></div>
          <div class="row">${st === 'Not Started' ? ui.btn('Generate payslips', { icon: 'refresh', size: 'lg', act: 'generate' }) : ''}${st === 'Draft' ? ui.btn('Regenerate', { icon: 'refresh', kind: 'ghost', act: 'generate' }) + ui.btn('Publish ' + pv.rows.length + ' payslips', { icon: 'check', size: 'lg', act: 'publish' }) : ''}${st !== 'Not Started' ? ui.btn('Bank transfer file', { icon: 'download', kind: 'ghost', act: 'bank' }) : ''}</div></div>
          ${st === 'Not Started' ? `<div class="note info" style="margin-top:16px">${icon('info', 16)}<span>Preview below is calculated live from salary structures, attendance and approved leave up to yesterday. Nothing is saved until you generate.</span></div>` : ''}</div>
        <div class="grid g4">${ui.stat({ icon: 'users', tone: 'blue', value: pv.rows.length, label: 'Employees in run' })}${ui.stat({ icon: 'rupeeCircle', tone: 'peach', value: U.rsShort(t.gross), label: 'Gross earnings' })}${ui.stat({ icon: 'bank', tone: 'violet', value: U.rsShort(t.ded), label: 'Deductions', sub: 'PF ' + U.rsShort(t.pf) + ' · TDS ' + U.rsShort(t.tds) })}${ui.stat({ icon: 'receipt', tone: 'green', value: U.rsShort(t.net), label: 'Net payable', sub: t.lop + ' with loss-of-pay days' })}</div>
        <div class="card pad0"><header class="card-h" style="padding-bottom:14px;align-items:center"><div><h3>Payslips${st === 'Not Started' ? ' (preview)' : ''}</h3></div><form data-submit="search" class="search" style="width:280px">${icon('search', 16)}${ui.input('q', query.q || '', 'placeholder="Search employee or department" class="input input-sm"')}</form></header>
        ${ui.table([{ label: 'Employee', cell: (r) => ui.person(r.employee.name, r.employee.id + ' · ' + r.employee.dept) }, { label: 'Paid days', align: 'right', cell: (r) => r.paidDays + (r.lopDays ? ` <span class="badge badge-warn">${r.lopDays} LOP</span>` : '') }, { label: 'Gross (₹)', align: 'right', cell: (r) => U.inr(r.gross) }, { label: 'PF (₹)', align: 'right', cell: (r) => U.inr(r.deductions.pf) }, { label: 'TDS (₹)', align: 'right', cell: (r) => U.inr(r.deductions.tds) }, { label: 'Deductions (₹)', align: 'right', cell: (r) => U.inr(r.ded) }, { label: 'Net Pay (₹)', align: 'right', cell: (r) => `<span class="strong">${U.inr(r.net)}</span>` },
          { label: '', align: 'right', cell: (r) => ui.btn('Payslip', { kind: 'ghost', size: 'sm', icon: 'eye', act: 'view', attrs: `data-id="${r.empId}"` }) }], rows.slice(0, 12), { cls: 'stackable', empty: 'No employees match' })}
        <p class="muted" style="padding:12px 20px;border-top:1px solid var(--line);font-weight:600">Showing ${Math.min(12, rows.length)} of ${rows.length} payslips · search to find anyone</p></div>`;
    },
    actions: {
      month(el) { CB.setQuery({ m: el.value, q: '' }); }, view(el) { P.openSlip(this.pv.rows.find((r) => r.empId === el.dataset.id)); },
      async generate() { const r = await CB.api.payroll.generate({ month: this.pv.month }); ui.toast(r.rows.length + ' payslips generated as draft'); R.refresh(); },
      async publish() { if (!(await ui.confirm('Publish ' + D.month(this.pv.month) + ' payslips?', this.pv.rows.length + ' employees will see their payslip immediately and an announcement is posted. Published payslips cannot be regenerated.', 'Publish'))) return; await CB.api.payroll.publish({ month: this.pv.month }); ui.toast('Payslips published to employees'); R.refresh(); },
      bank() { U.csv('salary-transfer-' + this.pv.month + '.csv', [['Employee ID', 'Name', 'Bank', 'Account', 'IFSC', 'Net Pay']].concat(this.pv.rows.map((r) => [r.empId, r.employee.name, r.bank.name, r.bank.account, r.bank.ifsc, r.net]))); ui.toast('Bank file exported'); },
    },
    submit: { search(data) { CB.setQuery({ q: data.q }); } },
  });

  /* ───────── MIS reports ───────── */
  CB.view('reports', { title: 'Reports & MIS', roles: HR,
    async render() {
      const m = await CB.api.reports.mis(); this.m = m; const h = m.headcount, a = m.attendance, p = m.payroll, t = m.targets;
      const head = (title, key) => ({ action: ui.btn('CSV', { icon: 'download', kind: 'ghost', size: 'sm', act: 'csv', attrs: `data-k="${key}"` }) });
      const L = (v) => (v >= 1e5 ? Math.round(v / 1e5) + 'L' : U.inr(v));
      return ui.head('Reports & MIS', 'Live management information from attendance, leave, payroll, targets and the lead inbox. Generated ' + D.fmt(m.generatedOn) + '.', ui.btn('Print report', { icon: 'printer', kind: 'ghost', act: 'printPage' }) + ui.btn('Export all (CSV)', { icon: 'download', act: 'csv', attrs: 'data-k="all"' })) +
        `<div class="grid g4">${ui.stat({ icon: 'users3', tone: 'blue', value: h.total, label: 'Headcount', sub: h.gender.F + ' women · ' + h.gender.M + ' men' })}${ui.stat({ icon: 'calendarCheck', tone: 'green', value: a.avg + '%', label: 'Attendance', sub: 'Last 20 working days' })}${ui.stat({ icon: 'rupeeCircle', tone: 'peach', value: U.rsShort(p.last.gross), label: 'Payroll cost', sub: D.mon(m.month) + ' gross' })}${ui.stat({ icon: 'target', tone: 'violet', value: U.pct(t.achieved, t.target) + '%', label: 'Target achievement', sub: t.above + ' of ' + t.count + ' at or above target' })}</div>
        <div class="mis">
          ${ui.card('Headcount by department', chart.hbars(h.byDept, { fmt: (v) => v }), Object.assign({ sub: h.total + ' employees' }, head('', 'headcount')))}
          ${ui.card('Daily attendance', chart.slot('area', { labels: a.daily.map((d) => d.label), values: a.daily.map((d) => d.pct), suffix: '%', min: 85, max: 100, name: 'Attendance', height: 250 }, 250), Object.assign({ sub: a.late + ' late arrivals · ' + a.manual + ' supervisor entries · ' + a.absentDays + ' absent days in ' + D.mon3(m.month) }, head('', 'attendance')))}
          ${ui.card('Payroll cost by month', chart.slot('bars', { labels: p.byMonth.map((x) => x.label), values: p.byMonth.map((x) => x.gross), fmt: L, name: 'Gross payroll' }, 240), Object.assign({ sub: 'Gross earnings · PF ' + U.rsShort(p.pf) + ' and TDS ' + U.rsShort(p.tds) + ' deducted in ' + D.mon3(m.month) }, head('', 'payroll')))}
          ${ui.card('Target achievement by department', chart.hbars(t.byDept, { fmt: (v) => v + '%', max: 120, color: 'var(--c3)' }), Object.assign({ sub: D.month(m.month) + ' · ' + U.rsShort(t.achieved) + ' billed of ' + U.rsShort(t.target) }, head('', 'targets')))}
          ${ui.card('Review scores · ' + m.reviews.cycle, chart.hbars(m.reviews.bands, { fmt: (v) => v, color: 'var(--c5)' }), { sub: 'Company average ' + m.reviews.avg + '%' })}
          ${ui.card('Leave taken by type', chart.hbars(m.leave.byType, { fmt: (v) => v + ' days', color: 'var(--c4)' }) + `<div style="margin-top:18px">${chart.slot('bars', { labels: m.leave.byMonth.map((x) => x.label), values: m.leave.byMonth.map((x) => x.value), color: 'var(--c4)', fmt: (v) => Math.round(v), name: 'Leave days by month', height: 150 }, 150)}</div>`, Object.assign({ sub: m.leave.totalDays + ' days across ' + m.leave.requests + ' approved requests this year · ' + m.leave.pending + ' pending' }, head('', 'leave')))}
          ${ui.card('Lead pipeline', chart.hbars(m.leads.byStatus, { fmt: (v) => v, color: 'var(--c2)' }), Object.assign({ sub: m.leads.total + ' enquiries · ' + m.leads.won + ' won' }, head('', 'leads')))}
        </div>`;
    },
    actions: {
      printPage() { ui.toast('Use your browser’s print dialog (Ctrl/Cmd + P) — charts print as shown.', 'info'); },
      csv(el) { const m = this.m, k = el.dataset.k, S = {
          headcount: [['Department', 'Employees']].concat(m.headcount.byDept.map((x) => [x.label, x.value])), attendance: [['Date', 'Attendance %']].concat(m.attendance.daily.map((x) => [x.date, x.pct])),
          payroll: [['Month', 'Employees', 'Gross', 'Net']].concat(m.payroll.byMonth.map((x) => [x.month, x.count, x.gross, x.net])), targets: [['Department', 'Target', 'Achieved', 'Achievement %']].concat(m.targets.byDept.map((x) => [x.label, x.target, x.achieved, x.value])),
          leave: [['Leave type', 'Days taken']].concat(m.leave.byType.map((x) => [x.label, x.value])), leads: [['Stage', 'Leads']].concat(m.leads.byStatus.map((x) => [x.label, x.value])) };
        const rows = k === 'all' ? Object.entries(S).flatMap(([n, r]) => [[n.toUpperCase()], ...r, []]) : S[k]; U.csv('career-buddha-mis-' + k + '-' + m.generatedOn + '.csv', rows); ui.toast('Report exported'); },
    },
  });

  /* ───────── recruitment: website leads + mandates ───────── */
  const STAGES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Won'];
  CB.view('recruitment', { title: 'Recruitment & Leads', roles: HR,
    async render({ query }) {
      const [leads, mandates] = await Promise.all([CB.api.leads.list(), CB.api.mandates.list()]); this.leads = leads; const tab = query.tab || 'leads', lost = leads.filter((l) => l.status === 'Lost');
      return ui.head('Recruitment & Leads', 'Every “Talk to Our Team” enquiry from the website lands here. Move it through the pipeline as you work it.', ui.btn('View public form', { icon: 'external', kind: 'ghost', href: '#/' })) +
        `<div class="tabs"><a class="tab ${tab === 'leads' ? 'active' : ''}" href="#/app/recruitment">Lead pipeline <em>${leads.length - lost.length}</em></a><a class="tab ${tab === 'list' ? 'active' : ''}" href="#/app/recruitment?tab=list">All leads <em>${leads.length}</em></a><a class="tab ${tab === 'mandates' ? 'active' : ''}" href="#/app/recruitment?tab=mandates">Present mandates <em>${mandates.length}</em></a></div>` +
        (tab === 'leads' ? `<div class="kan">${STAGES.map((s) => { const col = leads.filter((l) => l.status === s); return `<div class="kan-col"><h4>${s}<em>${col.length}</em></h4>${col.map((l) => `<button class="kan-card" data-act="open" data-id="${l.id}"><span class="split"><b>${U.esc(l.company)}</b><small>${D.fmtShort(l.createdOn)}</small></span><small>${U.esc(l.name)} · ${U.esc(l.service)}</small><p>${U.esc(l.message)}</p><span class="row" style="gap:6px">${ui.badge(l.source, l.source === 'Website form' ? 'brand' : 'mute')}${l.owner ? `<span class="chip" style="height:24px">${U.esc(l.owner.split(' ')[0])}</span>` : ''}</span></button>`).join('') || '<p class="muted" style="padding:6px;font-size:12.5px">Nothing here</p>'}</div>`; }).join('')}</div>${lost.length ? `<p class="muted" style="font-weight:600">${lost.length} lead${lost.length > 1 ? 's' : ''} marked lost — see All leads.</p>` : ''}`
          : tab === 'list' ? `<div class="card pad0">${ui.table([{ label: 'Contact', cell: (l) => ui.person(l.name, (l.company && l.company !== '—' ? l.company + ' · ' : '') + l.id, 34) }, { label: 'Service', cell: (l) => U.esc(l.service) }, { label: 'Source', cell: (l) => ui.badge(l.source, 'mute') }, { label: 'Received', cell: (l) => `<span class="nowrap">${D.fmtShort(l.createdOn)}</span>` }, { label: 'Owner', cell: (l) => U.esc(l.owner) || '<span class="muted">Unassigned</span>' }, { label: 'Stage', cell: (l) => ui.badge(l.status) }, { label: '', align: 'right', cell: (l) => ui.btn('Open', { kind: 'ghost', size: 'sm', act: 'open', attrs: `data-id="${l.id}"` }) }], leads, { cls: 'stackable snug' })}</div>`
          : `<div class="card pad0">${ui.table([{ label: 'Role', cell: (m) => `<span class="strong">${U.esc(m.title)}</span>` }, { label: 'Sector', cell: (m) => ui.badge(m.sector, 'brand') }, { label: 'Location', cell: (m) => U.esc(m.location) }, { label: 'Experience', cell: (m) => U.esc(m.exp) }, { label: 'Type', cell: (m) => U.esc(m.type) }, { label: 'Openings', align: 'right', cell: (m) => m.openings }], mandates, { cls: 'stackable' })}<p class="muted" style="padding:12px 20px;border-top:1px solid var(--line);font-weight:600">These roles are shown on the public website under Present Mandates.</p></div>`);
    },
    actions: { open(el) { const l = this.leads.find((x) => x.id === el.dataset.id);
        ui.modal({ title: l.company === '—' ? l.name : l.company, sub: l.id + ' · received ' + D.fmt(l.createdOn) + ' via ' + U.esc(l.source), body: `${ui.kv([['Contact', U.esc(l.name)], ['Service', U.esc(l.service)], ['Email', `<a href="mailto:${U.esc(l.email)}">${U.esc(l.email)}</a>`], ['Phone', U.esc(l.phone)]])}<p style="margin:14px 0;padding:12px 14px;background:var(--bg);border-radius:12px;color:var(--ink2);line-height:1.6">${U.esc(l.message) || 'No message'}</p>
          <form data-submit="lead" class="form-grid"><input type="hidden" name="id" value="${l.id}">${ui.field('Stage', ui.select('status', [...STAGES, 'Lost'], l.status))}${ui.field('Owner', ui.select('owner', [['', 'Unassigned'], 'Kavita Menon', 'Sunita Hegde', 'Anjali Deshpande'], l.owner))}<div class="full">${ui.field('Add a note', ui.input('note', '', 'placeholder="e.g. Shared rate card, follow up Friday"'))}</div>
          ${l.notes.length ? `<div class="full list">${l.notes.map((n) => `<div class="list-item"><span class="list-ic">${icon('edit', 16)}</span><span><b>${U.esc(n.text)}</b><small>${D.fmt(n.on)} · ${U.esc(n.by)}</small></span></div>`).join('')}</div>` : ''}<div class="full err"></div><div class="full form-actions">${ui.btn('Close', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Save</button></div></form>` }); } },
    submit: { async lead(data) { await CB.api.leads.update(data); ui.closeModal(); ui.toast('Lead updated'); CB.refreshBell(); R.refresh(); } },
  });

  /* ───────── settings: roles, policy, audit ───────── */
  CB.view('settings', { title: 'Settings', roles: HR,
    async render({ query }) {
      const tab = query.tab || 'roles', s = await CB.api.settings.get(), c = s.settings.company, sh = s.settings.shift; const tabs = [['roles', 'Roles & permissions'], ['policy', 'Company & policy'], ['audit', 'Audit trail']];
      let body = '';
      if (tab === 'roles') body = `<div class="card pad0"><header class="card-h"><div><h3>Who can do what</h3><p>Access is decided by role and reporting line. The same rules are enforced on the server, not just hidden in the menu.</p></div></header>${ui.table([{ label: 'Area', cell: (r) => r.area }, { label: 'Employee', cell: (r) => r.employee }, { label: 'Supervisor', cell: (r) => r.supervisor }, { label: 'HR Admin', cell: (r) => r.hr }], s.roles || CB.ROLES, { cls: 'matrix' })}</div>
          <div class="note info">${icon('shield', 16)}<span>Supervisors are detected automatically: anyone with direct reports gets the supervisor menu for their own team only. Members of the Human Resources department get the HR Admin role.</span></div>`;
      else if (tab === 'policy') body = `<div class="grid g2">${ui.card('Company & working hours', `<form data-submit="company" class="form-grid">${ui.field('Company name', ui.input('name', c.name))}${ui.field('City', ui.input('city', c.city))}${ui.field('HR email', ui.input('email', c.email, 'type="email"'))}${ui.field('Phone', ui.input('phone', c.phone))}${ui.field('Shift starts', ui.input('start', sh.start, 'type="time"'))}${ui.field('Shift ends', ui.input('end', sh.end, 'type="time"'))}${ui.field('Late after (grace minutes)', ui.input('graceMins', sh.graceMins, 'type="number" min="0" max="60"'))}${ui.field('Financial year starts', ui.select('fyStartMonth', [[1, 'January'], [4, 'April']], s.settings.fyStartMonth), 'Controls quarter labels such as Q3 FY26')}<div class="full err"></div><div class="full form-actions"><button class="btn btn-primary" type="submit">Save settings</button></div></form>`)}
          <div class="stack" style="align-content:start">${ui.card('Leave policy', ui.table([{ label: 'Leave type', cell: (t) => `<span class="strong">${U.esc(t.name)}</span>` }, { label: 'Code', cell: (t) => t.code }, { label: 'Days per year', align: 'right', cell: (t) => t.days }], s.settings.leaveTypes), { sub: 'New joiners get a pro-rated entitlement in their first year' })}
          ${ui.card('Holiday calendar', `<div class="list">${s.holidays.map((h) => `<div class="list-item"><span class="list-ic">${icon('sun', 16)}</span><span><b>${U.esc(h.name)}</b><small>${D.fmtLong(h.date)}</small></span></div>`).join('')}</div>`)}</div></div>`;
      else { const log = await CB.api.audit.list(); body = `<div class="card pad0"><header class="card-h"><div><h3>Audit trail</h3><p>Sensitive actions are logged with who, what and when — including every supervisor manual check-in.</p></div></header>${ui.table([{ label: 'When', cell: (a) => `<span class="nowrap"><span class="strong">${D.fmt(a.ts.slice(0, 10))}</span> <span class="muted">${D.time12(a.ts.slice(11))}</span></span>` }, { label: 'User', cell: (a) => `<span class="nowrap">${U.esc(a.user)}</span>` }, { label: 'Action', cell: (a) => ui.badge(a.action, /Manual/.test(a.action) ? 'brand' : /Payroll/.test(a.action) ? 'good' : /Lead/.test(a.action) ? 'info' : 'mute') }, { label: 'Details', cell: (a) => U.esc(a.detail) }], log, { cls: 'stackable' })}</div>`; }
      return ui.head('Settings', 'Roles, company policy and the audit trail.') + `<div class="tabs">${tabs.map(([k, l]) => `<a class="tab ${tab === k ? 'active' : ''}" href="#/app/settings${k === 'roles' ? '' : '?tab=' + k}">${l}</a>`).join('')}</div>` + body;
    },
    submit: { async company(d) { await CB.api.settings.update({ company: { name: d.name, city: d.city, email: d.email, phone: d.phone }, shift: { start: d.start, end: d.end, graceMins: +d.graceMins }, fyStartMonth: d.fyStartMonth }); ui.toast('Settings saved'); R.refresh(); } },
  });
})();
