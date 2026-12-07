/* Career Buddha HRMS — supervisor views. The same screens serve HR with company-wide scope
   (team-attendance ↔ hr-attendance, approvals ↔ hr-leaves, reviews ↔ pms, team-goals ↔ targets). */
(function () {
  'use strict';
  const { util: U, ui, date: D, icon, chart, router: R, partials: P } = CB;
  const person = (e) => ui.person(e.name, e.designation + (e.dept ? ' · ' + e.id : ''));
  const perfStatus = (p) => (p >= 115 ? 'Excellent' : p >= 100 ? 'Good' : p >= 90 ? 'On Track' : 'Needs Attention');

  /* manual check-in dialog — used from the team dashboard and both attendance registers */
  const REASONS = ['Forgot to check in — confirmed present', 'Client-site visit — no portal access', 'Network / device issue', 'Field recruitment drive', 'Other'];
  function manualDialog(row, date, shift) {
    ui.modal({ title: 'Record manual check-in', sub: U.esc(row.name) + ' · ' + row.id + ' · ' + D.fmtLong(date), body: `<form data-submit="manual" class="form-grid"><input type="hidden" name="empId" value="${row.id}"><input type="hidden" name="date" value="${date}">
      ${ui.field('Check-in time', ui.input('in', row.in || (date === D.today() ? D.nowTime() : shift.start), 'type="time" required'))}${ui.field('Check-out time', ui.input('out', row.out || '', 'type="time"'), 'Leave blank if still at work')}
      <div class="full">${ui.field('Reason', ui.select('why', REASONS, REASONS[0]))}</div><div class="full">${ui.field('Note (optional)', ui.input('more', row.source === 'Manual' ? '' : '', 'placeholder="e.g. at client office in Whitefield till 2 PM"'))}</div>
      <div class="full note">${icon('shield', 16)}<span>Saved with your name, time and reason. The employee sees it on their log and HR sees it in the audit trail.</span></div><div class="full err"></div>
      <div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">${icon('check', 16)}<span>Save check-in</span></button></div></form>` });
  }
  const manualSubmit = async (data) => { const r = await CB.api.attendance.manual({ empId: data.empId, date: data.date, in: data.in, out: data.out, note: data.why === 'Other' ? data.more : data.why + (data.more ? ' — ' + data.more : '') }); ui.closeModal(); ui.toast('Check-in recorded · ' + D.time12(r.in)); R.refresh(); };
  const SHIFT = { start: '09:30', end: '18:30' };

  /* ───────── supervisor dashboard ───────── */
  CB.view('team', { title: 'Team Dashboard', roles: ['supervisor'],
    async render({ user }) {
      const d = await CB.api.dashboard.team(); this.d = d; const pct = U.pct(d.achieved, d.target);
      return ui.head('Team Dashboard', U.esc(user.dept || '') + ' · ' + d.team.length + ' direct reports · ' + D.fmtLong(D.today())) + `<div class="grid g4">
        ${ui.stat({ icon: 'calendarCheck', tone: 'green', tint: true, value: d.present, label: 'Checked in today', href: '#/app/team-attendance' }).replace('stat-tint', 'stat-tint big')}${ui.stat({ icon: 'clock', tone: 'amber', tint: true, value: d.notIn, label: 'Not checked in', href: '#/app/team-attendance' }).replace('stat-tint', 'stat-tint big')}
        ${ui.stat({ icon: 'calendar', tone: 'violet', tint: true, value: d.onLeave, label: 'On leave today', href: '#/app/approvals?tab=all' }).replace('stat-tint', 'stat-tint big')}${ui.stat({ icon: 'check', tone: 'peach', tint: true, value: d.pendingLeaves.length, label: 'Leave approvals pending', href: '#/app/approvals' }).replace('stat-tint', 'stat-tint big')}</div>
      <div class="grid g21">
        <div class="card pad0"><header class="card-h"><div><h3>My team today</h3><p>Record a manual check-in for anyone who could not use the portal.</p></div><a href="#/app/team-attendance">Open register →</a></header>${ui.table([
          { label: 'Employee', cell: person }, { label: 'Today', cell: (r) => `<span class="row" style="gap:8px;flex-wrap:nowrap">${ui.badge(r.today.status === 'Not In' ? 'Not checked in' : r.today.status, r.today.status === 'Not In' ? 'warn' : undefined)}${r.today.in ? `<span class="muted" style="font-weight:600;white-space:nowrap">${D.time12(r.today.in)}${r.today.source === 'Manual' ? ' · manual' : ''}</span>` : r.today.status === 'Not In' ? ui.btn('Check in', { kind: 'outline', size: 'sm', icon: 'login', act: 'manual', attrs: `data-id="${r.id}"` }) : ''}</span>` },
          { label: D.mon3(d.month) + ' target', align: 'right', cell: (r) => (r.pct === null ? '—' : `<span class="strong">${r.pct}%</span>`) }], d.team, { cls: 'stackable' })}</div>
        <div class="stack" style="align-content:start">
          ${ui.card('Leave approvals', d.pendingLeaves.length ? `<div class="list">${d.pendingLeaves.slice(0, 4).map((l) => `<div class="list-item">${ui.avatar(l.employee.name, 36)}<span style="flex:1;min-width:0"><b>${U.esc(l.employee.name)}</b><small>${U.esc(l.typeName)} · ${D.fmtShort(l.from)}${l.to !== l.from ? '–' + D.fmtShort(l.to) : ''} · ${l.days} day${l.days > 1 ? 's' : ''}</small></span>${ui.btn('Review', { kind: 'ghost', size: 'sm', href: '#/app/approvals' })}</div>`).join('')}</div>` : ui.empty('All caught up', 'No requests waiting for you.', 'check'), { action: '<a href="#/app/approvals">View all</a>' })}
          ${ui.card('Reviews to complete · ' + d.cycle.label, d.reviewsDue.length ? `<div class="list">${d.reviewsDue.map((r) => `<div class="list-item">${ui.avatar(r.employee.name, 36)}<span style="flex:1"><b>${U.esc(r.employee.name)}</b><small>Self-assessment submitted</small></span>${ui.btn('Rate', { kind: 'ghost', size: 'sm', href: '#/app/reviews' })}</div>`).join('')}</div>` : ui.empty('Nothing due', 'Self-assessments appear here once submitted.', 'bars'))}
        </div></div>
      <div class="grid g12">${ui.card('Team target · ' + D.mon(d.month), `<div class="target-top"><span>Revenue / Billing Target</span><b>${U.rs(d.target)}</b></div><div class="target-bar">${ui.progress(pct, 'good').replace('class="bar"', 'class="bar lg"')}<span>${pct}%</span></div><div style="font-weight:600;color:var(--ink2)">Achieved: <b style="color:var(--ink);font-size:15px">${U.rs(d.achieved)}</b></div>`, { action: '<a href="#/app/team-goals">Details →</a>' })}
        ${ui.card('Company performance trend', chart.slot('area', { labels: d.trend.map((t) => t.label), values: d.trend.map((t) => t.pct), suffix: '%', min: 70, max: 100, name: 'Average target achievement', height: 200 }, 200), { sub: 'Average target achievement, all delivery teams' })}</div>`;
    },
    actions: { manual(el) { manualDialog(this.d.team.map((r) => Object.assign({}, r, r.today)).find((r) => r.id === el.dataset.id), D.today(), SHIFT); } },
    submit: { manual: manualSubmit },
  });

  /* ───────── attendance register + manual check-in ───────── */
  const register = (name, hr) => CB.view(name, { title: hr ? 'Attendance' : 'Team Attendance', roles: hr ? ['hr'] : ['supervisor'],
    async render({ query }) {
      const t = D.today(), date = query.d || t, r = await CB.api.attendance.daily({ date, scope: hr ? 'all' : 'team' }); this.r = r;
      const q = (query.q || '').toLowerCase(), f = query.f || '', rows = r.rows.filter((x) => (!q || (x.name + x.id + x.dept).toLowerCase().includes(q)) && (!f || x.status === f)), c = (s) => r.rows.filter((x) => x.status === s).length;
      const missing = c('Not In') + c('Absent'), tabs = [['', 'All', r.rows.length], ['Present', 'Present', c('Present') + c('Half Day')], [date === t ? 'Not In' : 'Absent', date === t ? 'Not checked in' : 'Absent', missing], ['On Leave', 'On leave', c('On Leave')]];
      return ui.head(hr ? 'Attendance' : 'Team Attendance', hr ? 'Company-wide daily register. Portal check-ins and supervisor entries in one place.' : 'Daily register for your team. Record a manual check-in when someone could not use the portal.',
        `<div class="row" style="gap:6px"><button class="icon-btn" data-act="day" data-d="${D.add(date, -1)}" aria-label="Previous day">${icon('chevLeft', 18)}</button><input class="input" type="date" value="${date}" max="${t}" data-change="date" style="width:160px"><button class="icon-btn" data-act="day" data-d="${D.add(date, 1)}" ${date >= t ? 'disabled' : ''} aria-label="Next day">${icon('chevRight', 18)}</button>${date !== t ? ui.btn('Today', { kind: 'ghost', act: 'day', attrs: `data-d="${t}"` }) : ''}</div>`) +
        (!r.working ? `<div class="note info">${icon('info', 16)}<span>${D.fmtLong(date)} is ${r.holiday ? 'a company holiday (' + U.esc(r.holiday) + ')' : 'a weekly off'}. Entries recorded here count as extra working days.</span></div>` : missing && date <= t ? `<div class="note">${icon('alert', 16)}<span><b>${missing} ${missing === 1 ? 'person has' : 'people have'} no check-in</b> for ${date === t ? 'today' : D.fmt(date)}. Use “Record check-in” to add a supervisor entry with a reason.</span></div>` : '') +
        `<div class="card pad0"><header class="card-h" style="padding-bottom:14px;align-items:center;flex-wrap:wrap"><div class="seg">${tabs.map(([k, l, n]) => `<a href="#" data-act="filter" data-f="${k}" class="${f === k ? 'active' : ''}">${l} · ${n}</a>`).join('')}</div>
          ${hr ? `<form data-submit="search" class="search" style="width:260px">${icon('search', 16)}${ui.input('q', query.q || '', 'placeholder="Search name, ID or department" class="input input-sm"')}</form>` : `<span class="muted" style="font-weight:600">${D.fmtLong(date)}</span>`}</header>
        ${ui.table([{ label: hr ? 'Employee · department' : 'Employee', cell: hr ? (x) => ui.person(x.name, x.dept + ' · ' + x.id) : person }, { label: 'Status', cell: (x) => `<span class="row" style="gap:6px;flex-wrap:nowrap">${ui.badge(x.status === 'Not In' ? 'Not checked in' : x.status, x.status === 'Not In' ? 'warn' : undefined) + (x.late ? ui.badge('Late', 'warn') : '')}</span>` },
          { label: 'Check-in', cell: (x) => D.time12(x.in) }, { label: 'Check-out', cell: (x) => D.time12(x.out) }, { label: 'Hours', align: 'right', cell: (x) => (x.hours ? D.hm(x.hours) : '—') },
          { label: 'Source', cell: (x) => (x.in ? ui.badge(x.source) + (x.source === 'Manual' ? `<div class="muted" style="font-size:12px;margin-top:3px;max-width:230px">${U.esc(x.by)} · ${U.esc(x.note)}</div>` : '') : x.note ? `<span class="muted">${U.esc(x.note)}</span>` : '—') },
          { label: '', align: 'right', cell: (x) => (['Not In', 'Absent'].includes(x.status) ? ui.btn('Record check-in', { kind: 'primary', size: 'sm', icon: 'login', act: 'manual', attrs: `data-id="${x.id}"` }) : x.in ? ui.btn('Edit', { kind: 'ghost', size: 'sm', icon: 'edit', act: 'manual', attrs: `data-id="${x.id}"` }) : '') }],
          rows.slice(0, 60), { cls: 'stackable' + (hr ? ' snug' : ''), empty: 'No one matches this filter', rowAttr: (x) => (['Not In', 'Absent'].includes(x.status) ? 'class="reg-row missing"' : '') })}${rows.length > 60 ? `<p class="muted" style="padding:12px 20px">Showing 60 of ${rows.length}. Search or filter to narrow down.</p>` : ''}</div>`;
    },
    actions: { day(el) { CB.setQuery({ d: el.dataset.d === D.today() ? '' : el.dataset.d }); }, date(el) { CB.setQuery({ d: el.value === D.today() ? '' : el.value }); }, filter(el) { CB.setQuery({ f: el.dataset.f }); },
      manual(el) { manualDialog(this.r.rows.find((x) => x.id === el.dataset.id), this.r.date, SHIFT); } },
    submit: { manual: manualSubmit, search(data) { CB.setQuery({ q: data.q }); } },
  });
  register('team-attendance', false); register('hr-attendance', true);

  /* ───────── leave approvals ───────── */
  const approvals = (name, hr) => CB.view(name, { title: hr ? 'Leave Management' : 'Leave Approvals', roles: hr ? ['hr'] : ['supervisor'],
    async render({ query }) {
      const list = await CB.api.leaves.list({ scope: hr ? 'all' : 'team' }), pend = list.filter((l) => l.status === 'Pending'), tab = query.tab || 'pending'; this.list = list;
      const bals = tab === 'pending' ? await Promise.all(pend.map((l) => CB.api.leaves.balances({ empId: l.empId }))) : [];
      const t = D.today(), away = list.filter((l) => l.status === 'Approved' && l.from <= t && l.to >= t);
      return ui.head(hr ? 'Leave Management' : 'Leave Approvals', hr ? 'Every request in the company. Managers approve their own teams; HR can step in on any request.' : 'Requests from your team. Approving updates the balance and the attendance register straight away.') +
        `<div class="grid g4">${ui.stat({ icon: 'clock', tone: 'amber', value: pend.length, label: 'Waiting for a decision' })}${ui.stat({ icon: 'calendar', tone: 'violet', value: away.length, label: 'On leave today' })}${ui.stat({ icon: 'check', tone: 'green', value: list.filter((l) => l.status === 'Approved' && l.from > t).length, label: 'Approved & upcoming' })}${ui.stat({ icon: 'x', tone: 'pink', value: list.filter((l) => l.status === 'Rejected').length, label: 'Rejected this year' })}</div>
        <div class="card"><div class="tabs" style="margin-bottom:16px"><a class="tab ${tab === 'pending' ? 'active' : ''}" href="#/app/${name}">Pending <em>${pend.length}</em></a><a class="tab ${tab === 'all' ? 'active' : ''}" href="#/app/${name}?tab=all">All requests <em>${list.length}</em></a></div>
        ${tab === 'pending' ? `<div class="stack">${pend.length ? pend.map((l, i) => { const b = bals[i].find((x) => x.type === l.type) || { balance: 0, entitled: 0 };
            return `<div class="req"><div><div class="row" style="justify-content:space-between">${ui.person(l.employee.name, l.employee.designation + ' · ' + l.employee.id, 40)}<span class="chip">${U.esc(l.typeName)} balance: <b>${b.balance}</b> of ${b.entitled}</span></div>
              <div class="req-meta"><span>${icon('calendar', 15)}<b>${U.esc(l.typeName)}</b></span><span>${icon('calendar', 15)}${D.fmt(l.from)}${l.to !== l.from ? ' – ' + D.fmt(l.to) : ''}</span><span>${icon('clock', 15)}${l.days} working day${l.days > 1 ? 's' : ''}</span><span>${icon('edit', 15)}Applied ${D.fmt(l.appliedOn)}</span>${hr ? `<span>${icon('user', 15)}Approver: ${U.esc(l.approverName)}</span>` : ''}</div><q>${U.esc(l.reason)}</q></div>
              <div class="row">${ui.btn('Reject', { kind: 'danger', icon: 'x', act: 'reject', attrs: `data-id="${l.id}"` })}${ui.btn('Approve', { kind: 'good', icon: 'check', act: 'approve', attrs: `data-id="${l.id}"` })}</div></div>`; }).join('') : ui.empty('No requests waiting', 'New requests appear here the moment they are submitted.', 'check')}</div>`
          : ui.table([{ label: 'Employee', cell: (l) => person(l.employee) }, { label: 'Type', cell: (l) => U.esc(l.typeName) }, { label: 'Dates', cell: (l) => D.fmt(l.from) + (l.to !== l.from ? ' – ' + D.fmt(l.to) : '') }, { label: 'Days', align: 'right', cell: (l) => l.days }, { label: 'Applied', cell: (l) => D.fmt(l.appliedOn) }, { label: 'Status', cell: (l) => ui.badge(l.status) }, { label: 'Decided by', cell: (l) => (l.status === 'Pending' ? '—' : U.esc(l.decidedBy || l.approverName)) }], list.slice(0, 80), { cls: 'stackable' })}</div>`;
    },
    actions: {
      async approve(el) { const l = await CB.api.leaves.decide({ id: el.dataset.id, decision: 'Approved' }); ui.toast('Approved — ' + l.employee.name + ' is notified'); CB.refreshBell(); R.refresh(); },
      reject(el) { const l = this.list.find((x) => x.id === el.dataset.id); ui.modal({ title: 'Reject request', sub: U.esc(l.employee.name) + ' · ' + U.esc(l.typeName) + ' · ' + l.days + ' day' + (l.days > 1 ? 's' : ''), size: 'sm', body: `<form data-submit="reject" class="stack"><input type="hidden" name="id" value="${l.id}">${ui.field('Reason shown to the employee', '<textarea class="input" name="comment" required placeholder="e.g. Client audit that week — can we look at the following Monday?"></textarea>')}<div class="err"></div><div class="form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-danger" type="submit">Reject request</button></div></form>` }); },
    },
    submit: { async reject(data) { await CB.api.leaves.decide({ id: data.id, decision: 'Rejected', comment: data.comment }); ui.closeModal(); ui.toast('Request rejected with your note'); CB.refreshBell(); R.refresh(); } },
  });
  approvals('approvals', false); approvals('hr-leaves', true);

  /* ───────── performance reviews ───────── */
  const reviews = (name, hr) => CB.view(name, { title: hr ? 'Performance (PMS)' : 'Team Reviews', roles: hr ? ['hr'] : ['supervisor'],
    async render({ query }) {
      const all = await CB.api.reviews.list({ scope: hr ? 'all' : 'team' }), cycle = query.c || all.cycles[0].key, rows = all.rows.filter((r) => r.cycle === cycle), cy = all.cycles.find((c) => c.key === cycle); this.rows = rows;
      const done = rows.filter((r) => r.status === 'Completed'), avg = done.length ? Math.round(U.sum(done, (r) => r.overall) / done.length) : 0, n = (s) => rows.filter((r) => r.status === s).length;
      const bands = [['90% and above', 90, 101], ['80 – 89%', 80, 90], ['70 – 79%', 70, 80], ['Below 70%', 0, 70]].map(([label, lo, hi]) => ({ label, value: done.filter((r) => r.overall >= lo && r.overall < hi).length }));
      return ui.head(hr ? 'Performance (PMS)' : 'Team Reviews', 'Quarterly cycle: self-assessment → manager rating on four criteria → published result.', `<label>Cycle ${ui.select('c', all.cycles.map((c) => [c.key, c.label + ' (' + c.range + ')']), cycle, 'data-change="cycle"')}</label>`) +
        `<div class="grid g4">${ui.stat({ icon: 'check', tone: 'green', value: done.length + ' / ' + rows.length, label: 'Reviews completed' })}${ui.stat({ icon: 'edit', tone: 'blue', value: n('Manager Review'), label: 'Waiting for manager rating' })}${ui.stat({ icon: 'clock', tone: 'amber', value: n('Self Review'), label: 'Waiting for self-assessment' })}${ui.stat({ icon: 'star', tone: 'peach', value: avg ? avg + '%' : '—', label: 'Average score' })}</div>
        ${hr && done.length ? `<div class="grid g12">${ui.card('Score distribution · ' + cy.label, chart.hbars(bands, { fmt: (v) => v }), { sub: done.length + ' completed reviews' })}${ui.card('How the score is built', `<div class="legend line" style="display:grid">${all.criteria.map((c) => { const a = Math.round(U.sum(done, (r) => r.scores[c.key]) / done.length); return `<li style="display:flex;gap:12px;align-items:center;list-style:none"><span style="width:170px;font-weight:600;color:var(--ink2)">${c.label}</span>${ui.progress(a, a >= 85 ? 'good' : 'warn')}<b style="width:44px;text-align:right">${a}%</b></li>`; }).join('')}</div>`, { sub: 'Company average per criterion — overall is the mean of the four' })}</div>` : ''}
        <div class="card pad0">${ui.table([{ label: 'Employee', cell: (r) => person(r.employee) }, { label: hr ? 'Status · reviewer' : 'Status', cell: (r) => ui.badge(r.status) + (hr ? `<small class="muted nowrap" style="display:block;margin-top:4px;font-size:12px">${U.esc(r.reviewerName)}</small>` : '') },
          { label: 'Self-assessment', cell: (r) => (r.selfNote ? `<span class="muted" style="display:block;max-width:${hr ? 190 : 310}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${U.esc(r.selfNote)}</span>` : '<span class="muted">Not submitted</span>') },
          { label: 'Overall', align: 'right', cell: (r) => (r.overall ? `<span class="strong">${r.overall}%</span>` : '—') },
          { label: '', align: 'right', cell: (r) => (r.status === 'Completed' ? ui.btn('View', { kind: 'ghost', size: 'sm', icon: 'eye', act: 'open', attrs: `data-id="${r.id}"` }) : ui.btn(r.status === 'Manager Review' ? 'Rate now' : 'Rate', { kind: r.status === 'Manager Review' ? 'primary' : 'ghost', size: 'sm', icon: 'star', act: 'open', attrs: `data-id="${r.id}"` })) }],
          rows.slice().sort((a, b) => (a.status === 'Manager Review' ? 0 : 1) - (b.status === 'Manager Review' ? 0 : 1)).slice(0, 80), { cls: 'stackable', empty: 'No reviews in this cycle' })}</div>`;
    },
    actions: { cycle(el) { CB.setQuery({ c: el.value }); },
      open(el) { const r = this.rows.find((x) => x.id === el.dataset.id), done = r.status === 'Completed';
        ui.modal({ title: (done ? 'Review — ' : 'Rate — ') + r.employee.name, sub: U.esc(r.employee.designation) + ' · ' + r.cycleLabel + ' (' + r.cycleRange + ')', body: `<form data-submit="rate"><input type="hidden" name="empId" value="${r.empId}"><input type="hidden" name="cycle" value="${r.cycle}">
          <small class="muted" style="font-weight:700">SELF-ASSESSMENT</small><p style="margin:4px 0 14px;color:var(--ink2);line-height:1.6">${r.selfNote ? U.esc(r.selfNote) : 'Not submitted yet — you can still record your rating.'}</p>
          ${r.criteria.map((c) => `<div class="score-row"><label>${c.label}</label><input type="range" name="${c.key}" min="40" max="100" value="${c.score || 80}" ${done ? 'disabled' : ''}><output>${c.score || 80}</output></div>`).join('')}
          <div style="margin-top:12px">${ui.field('Manager’s feedback', `<textarea class="input" name="note" ${done ? 'disabled' : ''} placeholder="What went well, and one thing to focus on next quarter">${U.esc(r.managerNote || '')}</textarea>`)}</div><div class="err"></div>
          <div class="form-actions">${ui.btn(done ? 'Close' : 'Cancel', { kind: 'ghost', attrs: 'data-close' })}${done ? '' : '<button class="btn btn-primary" type="submit">Complete review</button>'}</div></form>` }); } },
    submit: { async rate(data) { const r = await CB.api.reviews.rate(data); ui.closeModal(); ui.toast('Review completed · overall ' + r.overall + '%'); CB.refreshBell(); R.refresh(); } },
  });
  reviews('reviews', false); reviews('pms', true);

  /* ───────── team / company targets ───────── */
  const goals = (name, hr) => CB.view(name, { title: hr ? 'Targets & Goals' : 'Team Targets', roles: hr ? ['hr'] : ['supervisor'],
    async render({ query }) {
      const g = await CB.api.goals.list({ scope: hr ? 'all' : 'team', month: query.m || '' }), rows = g.rows.filter((x) => x.kind === 'revenue'), tt = U.sum(rows, (x) => x.target), ta = U.sum(rows, (x) => x.achieved); this.g = g;
      return ui.head(hr ? 'Targets & Goals' : 'Team Targets', 'Monthly revenue / billing targets and what was achieved against them.', `<label>Month ${ui.select('m', g.months.map((m) => [m, D.month(m)]), g.month, 'data-change="month"')}</label>${ui.btn('Set a goal', { icon: 'plus', act: 'add' })}`) +
        `<div class="grid g4">${ui.stat({ icon: 'target', tone: 'peach', value: U.rsShort(tt), label: 'Target', sub: D.mon(g.month) })}${ui.stat({ icon: 'rupeeCircle', tone: 'green', value: U.rsShort(ta), label: 'Achieved' })}${ui.stat({ icon: 'trending', tone: 'blue', value: U.pct(ta, tt) + '%', label: 'Achievement' })}${ui.stat({ icon: 'star', tone: 'violet', value: rows.filter((x) => x.pct >= 100).length + ' / ' + rows.length, label: 'At or above target' })}</div>
        <div class="card pad0">${ui.table([{ label: 'Employee ID', cell: (x) => `<span class="strong">${x.employee.id}</span>` }, { label: 'Employee Name', cell: (x) => U.esc(x.employee.name) }, { label: 'Designation', cell: (x) => U.esc(x.employee.designation) }, ...(hr ? [{ label: 'Department', cell: (x) => U.esc(x.employee.dept) }] : []),
          { label: 'Target (₹)', align: 'right', cell: (x) => U.inr(x.target) }, { label: 'Achieved (₹)', align: 'right', cell: (x) => U.inr(x.achieved) }, { label: 'Achievement', cell: (x) => `<span class="row" style="flex-wrap:nowrap;min-width:${hr ? 104 : 150}px">${ui.progress(x.pct, x.pct >= 100 ? 'good' : x.pct >= 90 ? 'brand' : 'warn')}<b style="min-width:42px;text-align:right">${x.pct}%</b></span>` }, { label: 'Status', cell: (x) => ui.badge(perfStatus(x.pct)) }], rows.slice(0, 80), { cls: 'stackable', empty: 'No targets set for this month' })}</div>`;
    },
    actions: { month(el) { CB.setQuery({ m: el.value }); },
      async add() { const emps = await CB.api.employees.list({ scope: hr ? 'all' : 'team' }); ui.modal({ title: 'Set a goal', sub: 'For ' + D.month(D.ym(D.today())), body: `<form data-submit="goal" class="form-grid"><div class="full">${ui.field('Employee', ui.select('empId', emps.map((e) => [e.id, e.name + ' · ' + e.id])))}</div><div class="full">${ui.field('Goal', ui.input('title', '', 'required placeholder="e.g. Client interviews scheduled"'))}</div>${ui.field('Target', ui.input('target', '', 'type="number" min="1" required'))}${ui.field('Unit', ui.select('unit', [['', 'Count'], ['%', 'Percent'], ['₹', 'Rupees']], ''))}<div class="full err"></div><div class="full form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Save goal</button></div></form>` }); } },
    submit: { async goal(data) { await CB.api.goals.save(data); ui.closeModal(); ui.toast('Goal added — the employee sees it under Targets & Goals'); R.refresh(); } },
  });
  goals('team-goals', false); goals('targets', true);
  CB.perfStatus = perfStatus; CB.manualDialog = manualDialog;
})();
