/* Career Buddha HRMS — application shell: role menus, route guard, global actions, boot. */
(function () {
  'use strict';
  const { util: U, ui, date: D, router: R, icon } = CB;

  /* each role gets its own menu — nothing outside it is routable for that role (guard below + API checks) */
  const SELF = [['dashboard', 'Dashboard', 'home'], ['profile', 'My Profile', 'user'], ['attendance', 'Attendance', 'clock'], ['payslips', 'Payslips', 'receipt'], ['salary', 'Salary History', 'rupeeCircle'], ['performance', 'Performance', 'bars'], ['goals', 'Targets & Goals', 'target'], ['leaves', 'Leaves', 'calendar'], ['documents', 'Documents', 'file'], ['announcements', 'Announcements', 'megaphone'], ['help', 'Help & Support', 'help']];
  CB.MENU = {
    employee: SELF,
    supervisor: [['#', 'My Team'], ['team', 'Team Dashboard', 'users'], ['team-attendance', 'Team Attendance', 'calendarCheck'], ['approvals', 'Leave Approvals', 'check'], ['reviews', 'Team Reviews', 'bars'], ['team-goals', 'Team Targets', 'target'], ['#', 'My Space'], ...SELF.map((i) => (i[0] === 'dashboard' ? ['dashboard', 'My Dashboard', 'home'] : i))],
    hr: [['hr', 'Dashboard', 'home'], ['employees', 'Employees', 'users'], ['hr-attendance', 'Attendance', 'calendarCheck'], ['hr-leaves', 'Leave Management', 'calendar'], ['payroll', 'Payroll & Payslips', 'receipt'], ['pms', 'Performance (PMS)', 'bars'], ['targets', 'Targets & Goals', 'target'], ['reports', 'Reports & MIS', 'report'], ['recruitment', 'Recruitment', 'inbox'], ['announcements', 'Announcements', 'megaphone'], ['settings', 'Settings', 'settings']],
  };
  const HOME = { employee: 'dashboard', supervisor: 'team', hr: 'hr' };
  const PORTAL = { employee: 'Employee Portal', supervisor: 'Supervisor Portal', hr: 'HR / Admin Portal' };
  const ROLE = { employee: 'Employee', supervisor: 'Supervisor', hr: 'HR Admin' };
  CB.home = () => '#/app/' + HOME[CB.state.user.role];

  function shell(user) {
    const nav = CB.MENU[user.role].map((i) => (i[0] === '#' ? `<div class="nav-label">${i[1]}</div>` : `<a class="nav-item" data-route="${i[0]}" href="#/app/${i[0]}">${icon(i[2], 20)}<span>${i[1]}</span></a>`)).join('');
    return `<div class="app">
      <header class="topbar">
        <button class="icon-btn menu-btn" data-act="nav" aria-label="Open menu">${icon('menu', 22)}</button>
        <a class="logo" href="${CB.home()}"><img src="assets/img/logo.svg" alt="Career Buddha — Enlightening Careers"></a>
        <h2>${PORTAL[user.role]}</h2><span class="sp"></span>
        <span class="top-date">${D.fmtLong(D.today())}</span>
        <button class="icon-btn bell" data-act="bell" aria-label="Notifications">${icon('bell', 22)}<i hidden></i></button>
        <button class="user-btn" data-act="user-menu" aria-haspopup="true">${ui.avatar(user.name, 40)}<span class="nm">${U.esc(user.name)}<small>${U.esc(user.role === 'hr' && !user.empId ? 'Administrator' : user.designation || ROLE[user.role])}</small></span>${icon('chevDown', 16)}</button>
      </header>
      <nav class="side" aria-label="Main menu">${nav}<div class="side-foot"><b>${ROLE[user.role]} access</b>${user.role === 'hr' ? 'All employees, payroll, reports and settings.' : user.role === 'supervisor' ? 'Your team’s attendance, leave and reviews, plus your own space.' : 'Your own records, leave, attendance and payslips.'}</div></nav>
      <div class="scrim" data-act="nav"></div>
      <main class="main" id="main"></main>
    </div>`;
  }
  const denied = (title, text) => `<div class="card denied"><span class="list-ic">${icon('lock', 28)}</span><h2>${title}</h2><p class="muted">${text}</p>${ui.btn('Back to my dashboard', { href: CB.home(), kind: 'outline' })}</div>`;

  let booted = false, shellFor = null, token = 0;
  R.render = async function (opt = {}) {
    const my = ++token, root = document.getElementById('root'), r = R.parse();
    (CB.state.timers || []).forEach(clearInterval); CB.state.timers = [];
    closePop(); if (!opt.keepScroll) ui.closeModal(); document.body.classList.remove('nav-open');
    try {
      if (!booted) { CB.state.user = await CB.api.auth.me(); booted = true; }
      const user = CB.state.user, area = r.seg[0] || 'home';
      CB.state.route = r;
      if (area !== 'app') {
        shellFor = null; const view = CB.views[area === 'login' ? 'login' : 'home']; CB.state.view = view;
        const html = await view.render({ query: r.query, user }); if (my !== token) return;
        root.innerHTML = html; CB.chart.mountAll(root); if (view.mounted) view.mounted(root, { query: r.query });
        if (!opt.keepScroll) window.scrollTo(0, 0); return;
      }
      if (!user) { R.go('login'); return; }
      const name = r.seg[1] || HOME[user.role], view = CB.views[name], ctx = { params: r.seg.slice(2), query: r.query, user, name };
      if (shellFor !== user.id) { root.innerHTML = shell(user); shellFor = user.id; refreshBell(); }
      const main = document.getElementById('main');
      document.querySelectorAll('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.route === name));
      let html;
      if (!view) html = denied('Page not found', 'That page does not exist in this portal.');
      else if (view.roles && !view.roles.includes(user.role)) html = denied('This area is restricted', 'Your ' + ROLE[user.role] + ' role does not include ' + (view.title || 'this page') + '. Ask HR if you need access.');
      else { CB.state.view = view; CB.state.ctx = ctx; html = await view.render(ctx); }
      if (my !== token) return;
      main.innerHTML = `<div class="page">${html}</div>`; CB.chart.mountAll(main);
      if (view && view.mounted && CB.can(view.roles)) view.mounted(main, ctx);
      document.title = (view && view.title ? view.title + ' · ' : '') + 'Career Buddha HRMS';
      if (!opt.keepScroll) window.scrollTo(0, 0);
    } catch (e) {
      console.error(e);
      if (e.status === 401) { CB.state.user = null; R.go('login'); return; }
      const main = document.getElementById('main') || root;
      main.innerHTML = `<div class="page"><div class="card denied"><span class="list-ic">${icon('alert', 28)}</span><h2>Something went wrong</h2><p class="muted">${U.esc(e.message || 'Unexpected error')}</p>${ui.btn('Try again', { act: 'reload', kind: 'outline' })}</div></div>`;
    }
  };

  /* ── notifications bell + nav badges ── */
  async function refreshBell() {
    try {
      const list = await CB.api.notifications.list(); CB.state.notes = list;
      const dot = document.querySelector('.bell i'); if (dot) dot.hidden = !list.length;
      document.querySelectorAll('.nav-item em').forEach((e) => e.remove());
      list.forEach((n) => { const m = /^(\d+)/.exec(n.text), a = m && document.querySelector('.nav-item[data-route="' + n.href.replace('#/app/', '') + '"]'); if (a) a.insertAdjacentHTML('beforeend', '<em>' + m[1] + '</em>'); });
    } catch (e) { /* signed out */ }
  }
  CB.refreshBell = refreshBell;
  function closePop() { const p = document.getElementById('pop'); if (p) p.remove(); }
  function pop(html) { closePop(); const d = document.createElement('div'); d.id = 'pop'; d.className = 'menu'; d.innerHTML = html; document.body.appendChild(d); }

  /* ── global actions (any view can add its own in view.actions) ── */
  CB.actions = {
    nav() { document.body.classList.toggle('nav-open'); },
    reload() { R.render(); },
    bell() { const n = CB.state.notes || []; pop('<h5>Notifications</h5>' + (n.length ? n.map((x) => `<a href="${x.href}">${icon(x.icon, 18)}<span>${U.esc(x.text)}</span></a>`).join('') : '<p class="muted" style="padding:8px 12px">You are all caught up.</p>')); },
    'user-menu'() {
      const u = CB.state.user;
      pop(`<h5>${U.esc(u.name)} · ${u.empId || 'Admin'}</h5>${u.empId ? `<a href="#/app/profile">${icon('user', 18)}My Profile</a>` : ''}
        ${CB.config.mode === 'demo' ? `<hr><h5>Preview another role (demo)</h5>
        <button data-act="as" data-id="CB1024">${icon('user', 18)}<span>Employee — Amit Roy</span></button>
        <button data-act="as" data-id="CB1007">${icon('users', 18)}<span>Supervisor — Kavita Menon</span></button>
        <button data-act="as" data-id="hradmin">${icon('shield', 18)}<span>HR Admin</span></button>` : ''}
        <hr>${CB.config.mode === 'demo' ? `<button data-act="reset-demo">${icon('refresh', 18)}Reset demo data</button>` : ''}<a href="#/">${icon('external', 18)}Public website</a><button data-act="password">${icon('lock', 18)}Change password</button><button data-act="logout">${icon('logout', 18)}Sign out</button>`);
    },
    async as(el) { await CB.api.auth.login({ id: el.dataset.id, password: 'demo123' }); shellFor = null; location.hash = CB.home(); R.render(); },
    async logout() { await CB.api.auth.logout(); shellFor = null; R.go('login'); },
    async 'reset-demo'() { if (!(await ui.confirm('Reset demo data?', 'All changes made in this browser are discarded and the sample data is rebuilt for today.', 'Reset'))) return; await CB.api.demo.reset(); ui.toast('Demo data reset'); R.render(); },
    async punch() { const r = await CB.api.attendance.punch(); ui.toast(r.out ? 'Checked out at ' + D.time12(r.out) + ' — have a good evening' : 'Checked in at ' + D.time12(r.in)); R.refresh(); },
    print() { window.print(); },
    password() { ui.modal({ title: 'Change password', size: 'sm', body: `<form data-submit="password" class="stack">${ui.field('Current password', ui.input('current', '', 'type="password" required autocomplete="current-password"'))}${ui.field('New password', ui.input('next', '', 'type="password" required autocomplete="new-password"'), 'At least 8 characters')}${ui.field('Confirm new password', ui.input('again', '', 'type="password" required autocomplete="new-password"'))}<div class="err"></div><div class="form-actions">${ui.btn('Cancel', { kind: 'ghost', attrs: 'data-close' })}<button class="btn btn-primary" type="submit">Update password</button></div></form>` }); },
    soon(el) { ui.toast(el.dataset.msg || 'Available once the portal is connected to your file storage.', 'info'); },
  };
  CB.submits = {
    async password(d) { if (d.next !== d.again) throw new Error('The new passwords do not match.'); await CB.api.auth.password({ current: d.current, next: d.next }); ui.closeModal(); ui.toast(CB.config.mode === 'demo' ? 'Password accepted — demo accounts keep demo123' : 'Password updated'); },
  };

  document.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-close]')) { ui.closeModal(); return; }
    const a = t.closest('[data-act]');
    if (!t.closest('#pop') && !(a && ['bell', 'user-menu'].includes(a.dataset.act))) closePop();
    if (!a) { if (t.closest('.nav-item')) document.body.classList.remove('nav-open'); return; }
    const v = CB.state.view, fn = (v && v.actions[a.dataset.act]) || CB.actions[a.dataset.act]; if (!fn) return;
    e.preventDefault();
    try { await fn.call(v, a, CB.state.ctx || {}, e); } catch (err) { console.error(err); ui.toast(err.message || 'Could not complete that action', 'err'); }
    if (t.closest('#pop') && a.dataset.act !== 'as') closePop();
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-submit]'); if (!f) return; e.preventDefault();
    const v = CB.state.view, fn = (v && v.submit[f.dataset.submit]) || CB.submits[f.dataset.submit]; if (!fn) return;
    const btn = f.querySelector('[type=submit]'); if (btn) btn.disabled = true;
    try { await fn.call(v, ui.formData(f), f, CB.state.ctx || {}); } catch (err) { const box = f.querySelector('.err'); if (box) box.textContent = err.message; else ui.toast(err.message || 'Please check the form', 'err'); }
    if (btn) btn.disabled = false;
  });
  document.addEventListener('change', async (e) => {
    const el = e.target.closest('[data-change]'); if (!el) return;
    const v = CB.state.view, fn = v && v.actions[el.dataset.change]; if (!fn) return;
    try { await fn.call(v, el, CB.state.ctx || {}, e); } catch (err) { ui.toast(err.message, 'err'); }
  });
  document.addEventListener('input', (e) => { const o = e.target.closest('input[type=range]'); if (o && o.nextElementSibling) o.nextElementSibling.textContent = o.value; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { ui.closeModal(); closePop(); document.body.classList.remove('nav-open'); } });

  /* helpers shared by views */
  CB.setQuery = (patch) => { const r = R.parse(), q = Object.assign({}, r.query, patch); Object.keys(q).forEach((k) => (q[k] === '' || q[k] == null) && delete q[k]); const qs = new URLSearchParams(q).toString(); location.hash = '#/' + r.path + (qs ? '?' + qs : ''); };
  U.words = (n) => {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? '-' + a[x % 10] : '')), three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + two(x % 100);
    const out = [], cr = Math.floor(n / 1e7), lk = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1e3) % 100, rest = n % 1000;
    if (cr) out.push(two(cr) + ' Crore'); if (lk) out.push(two(lk) + ' Lakh'); if (th) out.push(two(th) + ' Thousand'); if (rest) out.push(three(rest));
    return out.join(' ') || 'Zero';
  };

  document.addEventListener('DOMContentLoaded', () => R.render());
})();
