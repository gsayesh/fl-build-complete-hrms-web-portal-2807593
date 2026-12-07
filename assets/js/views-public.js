/* Career Buddha HRMS — public website (information + lead capture) and sign-in. */
(function () {
  'use strict';
  const { util: U, ui, icon, router: R } = CB;
  const SERVICES = [
    ['users', 'Permanent Recruitment', 'End-to-end hiring for long-term talent needs'],
    ['handshake', 'Contract Staffing', 'Flexible staffing solutions for dynamic business needs'],
    ['users3', 'Bulk Hiring', 'Large-scale recruitment for rapid business growth'],
    ['settings', 'HR Consulting', 'HR processes, policies and talent management advisory'],
  ];
  const leadForm = (service = '', source = 'Website form') => `<form data-submit="lead" class="form-grid" novalidate>
      <input type="hidden" name="source" value="${source}">
      ${ui.field('Your name', ui.input('name', '', 'required autocomplete="name" placeholder="Full name"'))}
      ${ui.field('Company', ui.input('company', '', 'autocomplete="organization" placeholder="Company name"'))}
      ${ui.field('Work email', ui.input('email', '', 'type="email" required autocomplete="email" placeholder="name@company.com"'))}
      ${ui.field('Phone', ui.input('phone', '', 'type="tel" required autocomplete="tel" placeholder="+91"'))}
      <div class="full">${ui.field('What do you need?', ui.select('service', [...SERVICES.map((s) => s[1]), 'Client Login', 'Looking for a job', 'General enquiry'], service))}</div>
      <div class="full">${ui.field('Tell us a little more', '<textarea class="input" name="message" placeholder="Roles, locations, timelines…"></textarea>')}</div>
      <div class="full err" role="alert"></div>
      <div class="full"><button type="submit" class="btn btn-primary btn-lg btn-block">${icon('arrowRight', 18)}<span>Request a call back</span></button></div>
    </form>`;

  CB.view('home', {
    async render() {
      const mandates = await CB.api.mandates.list();
      return `<div class="pub">
      <header class="pub-header"><div class="wrap">
        <div class="pub-top"><a href="#/"><img src="assets/img/logo.svg" alt="Career Buddha — Enlightening Careers"></a>
          <div class="row">${ui.btn('Employee Login', { icon: 'user', kind: 'outline', href: '#/login' })}${ui.btn('Client Login', { icon: 'users', kind: 'primary', href: '#/login?as=client' })}</div></div>
        <nav class="pub-nav" aria-label="Website">${[['top', 'Home'], ['about', 'About Us'], ['services', 'Services'], ['about', 'Work with Us'], ['mandates', 'Present Mandates'], ['clients', 'Our Clients'], ['insights', 'Insights'], ['testimonials', 'Testimonials']].map(([id, l], i) => `<a href="#/" data-act="jump" data-to="${id}" class="${i ? '' : 'active'}">${l}</a>`).join('')}</nav>
      </div></header>

      <section class="hero" id="top">
        <svg class="swoosh" viewBox="0 0 900 190" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FDBA74" stop-opacity="0"/><stop offset=".45" stop-color="#F98A3A"/><stop offset="1" stop-color="#E8590C"/></linearGradient></defs><path d="M0 190C320 186 640 150 900 20V78C650 170 330 190 0 190z" fill="url(#sw)"/><path d="M180 190C470 190 720 160 900 96v94z" fill="#fff"/></svg>
        <div class="wrap">
          <div><h1>Enlightening Careers<i>.</i><span>Connecting Talent<i>.</i></span></h1>
            <p>Your trusted partner for HR Staffing and Recruitment Solutions across IT/ITES, Banking, Automobile, Real Estate and Service Industries.</p>
            <div class="row">${ui.btn('Explore Our Services', { kind: 'primary', size: 'lg', act: 'jump', attrs: 'data-to="services"' }).replace('</span>', '</span>' + icon('arrowRight', 18))}${ui.btn('Talk to Our Team', { kind: 'outline', size: 'lg', act: 'jump', attrs: 'data-to="contact"' })}</div></div>
          <div class="hero-art" aria-hidden="true">
            <div class="ringz"></div><div class="ringz r2"></div>
            <div class="fl fl-main"><div class="split"><span class="badge badge-brand">Mandate</span><small>IT / ITES · Bengaluru</small></div><h4>Senior Java Developer</h4>
              <div class="pipe"><div>Sourced<i style="width:100%"></i><b>42</b></div><div>Shortlisted<i style="width:58%"></i><b>12</b></div><div>Interviews<i style="width:34%"></i><b>5</b></div><div>Offers<i style="width:16%"></i><b>2</b></div></div>
              <div class="split"><span class="row" style="gap:0">${['Ananya I', 'Rohan D', 'Meera K'].map((n, i) => `<span style="margin-left:${i ? -8 : 0}px;border:2px solid #fff;border-radius:50%;display:inline-flex">${ui.avatar(n, 30)}</span>`).join('')}</span><small>3 consultants on this desk</small></div></div>
            <div class="fl fl-chip fl-a">${ui.avatar('Sneha Reddy', 38)}<span>Sneha Reddy<small><span class="ok">●</span> Offer accepted</small></span></div>
            <div class="fl fl-chip fl-b">${ui.avatar('Karthik Rao', 38)}<span>Karthik Rao<small>Interview · Thu 11:00 AM</small></span></div>
            <div class="fl fl-chip fl-c">${ui.avatar('Fatima Khan', 38)}<span>Fatima Khan<small>Shortlisted · Branch Manager</small></span></div>
            <div class="fl fl-d"><small class="muted" style="font-weight:700">Time to shortlist</small><b>48 hrs</b></div>
          </div>
        </div>
      </section>

      <div class="wrap" id="services"><div class="svc">${SERVICES.map((s) => `<article>${icon(s[0], 40)}<div><h3>${s[1]}</h3><p>${s[2]}</p></div></article>`).join('')}</div>
        <div class="clients" id="clients"><h4>Trusted across<br>industries</h4>${[['settings', 'IT / ITES'], ['bank', 'Banking'], ['target', 'Automobile'], ['home', 'Real Estate'], ['handshake', 'Services'], ['org', 'Engineering']].map((c) => `<span>${icon(c[0], 20)}${c[1]}</span>`).join('')}</div></div>

      <section class="sec" id="about"><div class="wrap">
        <div class="sec-head"><small>Work with us</small><h2>A recruitment partner that stays accountable</h2><p>Every mandate gets a named consultant, a weekly status note and a shortlist you can act on — whether you need one niche specialist or a hundred joiners by quarter-end.</p></div>
        <div class="why">${[['target', 'Role-fit shortlists', 'Screened on skills, compensation fit and notice period before a profile reaches your inbox.'], ['clock', 'Clear turnaround times', 'First shortlist in 48 working hours for most mid-level roles, tracked on every mandate.'], ['shield', 'Compliant staffing', 'Contract staff on our rolls with PF, ESI and statutory paperwork handled end to end.']].map((w) => `<article><span class="list-ic">${icon(w[0], 22)}</span><h3>${w[1]}</h3><p>${w[2]}</p></article>`).join('')}</div>
      </div></section>

      <section class="sec alt" id="mandates"><div class="wrap">
        <div class="sec-head"><small>Present mandates</small><h2>Roles we are hiring for right now</h2><p>A live list from our delivery desks. Share your profile or refer someone — a consultant will call back within one working day.</p></div>
        <div class="mandates">${mandates.map((m) => `<article class="mandate"><div class="split"><span class="badge badge-brand">${U.esc(m.sector)}</span><span class="badge badge-mute">${U.esc(m.type)}</span></div><h3>${U.esc(m.title)}</h3>
          <div class="row"><span>${icon('pin', 16)}${U.esc(m.location)}</span><span>${icon('briefcase', 16)}${U.esc(m.exp)}</span><span>${icon('users', 16)}${m.openings} opening${m.openings > 1 ? 's' : ''}</span></div>
          ${ui.btn('Share your profile', { kind: 'outline', size: 'sm', act: 'apply', attrs: `data-role="${U.esc(m.title)}"` })}</article>`).join('')}</div>
      </div></section>

      <section class="sec" id="insights"><div class="wrap">
        <div class="sec-head"><small>Information centre</small><h2>Insights and updates</h2><p>Short, practical notes from our consultants for HR heads and hiring managers.</p></div>
        <div class="insights">${[['Hiring outlook', 'Mid-level BFSI hiring: what candidates expect this quarter', 'Notice-period buyouts, hybrid work and joining bonuses — the three levers that are closing offers.'], ['Compliance', 'Contract staffing checklist for growing teams', 'A one-page view of the registers, challans and agreements auditors ask for first.'], ['Playbook', 'Bulk hiring without the drop-offs', 'How a structured pre-joining cadence took offer-to-join ratios past 85% on plant ramp-ups.']].map((a) => `<article class="insight"><span class="top"></span><div><small>${a[0]}</small><h3>${a[1]}</h3><p>${a[2]}</p></div></article>`).join('')}</div>
      </div></section>

      <section class="sec alt" id="testimonials"><div class="wrap">
        <div class="sec-head"><small>Testimonials</small><h2>What hiring teams say</h2></div>
        <div class="quotes">${[['They closed eleven branch roles across three cities inside the quarter, and every shortlist came with honest notes on fit.', 'Head of HR — private sector bank'], ['Our contract developers were onboarded with paperwork in order from day one. Audits have been uneventful since.', 'Delivery Director — IT services firm'], ['For the plant ramp-up we needed 150 joiners in six weeks. The weekly tracker meant no surprises.', 'Plant HR Manager — auto components manufacturer']].map((q) => `<figure class="quote" style="margin:0"><p>${q[0]}</p><small>${q[1]}</small></figure>`).join('')}</div>
      </div></section>

      <section class="sec lead" id="contact"><div class="wrap">
        <div><h2>Talk to our team.<br><span>We call back within one working day.</span></h2><p>Tell us what you are hiring for. Your enquiry goes straight to the Career Buddha HR desk and is tracked until it is closed.</p>
          <ul><li>${icon('check', 20)}A named consultant for every enquiry</li><li>${icon('check', 20)}Rate card and timelines in the first conversation</li><li>${icon('check', 20)}Offices in Bengaluru, serving clients across India</li></ul></div>
        <div class="lead-card" id="lead-card"><h3>Request a call back</h3>${leadForm()}</div>
      </div></section>

      <footer class="footer"><div class="wrap"><img src="assets/img/logo-light.svg" alt="Career Buddha"><span>© ${new Date().getFullYear()} Career Buddha · Bengaluru, India</span><span><a href="#/login">Employee Login</a><a href="#/login?as=client">Client Login</a></span></div></footer>
    </div>`;
    },
    actions: {
      jump(el) { const s = document.getElementById(el.dataset.to); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 110, behavior: 'smooth' }); document.querySelectorAll('.pub-nav a').forEach((a) => a.classList.toggle('active', a === el)); },
      apply(el) { ui.modal({ title: 'Share your profile', sub: 'For: ' + U.esc(el.dataset.role), body: leadForm('Looking for a job', 'Mandate: ' + el.dataset.role) }); },
    },
    submit: {
      async lead(data, form) {
        const r = await CB.api.leads.create(data);
        const ok = `<div class="lead-ok"><span class="list-ic">${icon('check', 28)}</span><h3>Thank you, ${U.esc(data.name.split(' ')[0])}.</h3><p class="muted">Your enquiry <b>${r.id}</b> is with our HR desk. A consultant will call you within one working day.</p></div>`;
        if (form.closest('.modal')) form.closest('.modal-b').innerHTML = ok; else form.closest('.lead-card').innerHTML = ok;
      },
    },
  });

  CB.view('login', {
    async render({ query, user }) {
      if (user && query.as !== 'client') { setTimeout(() => R.go(CB.home().slice(2)), 0); return ''; }
      const client = query.as === 'client';
      return `<div class="auth">
        <aside class="auth-side"><a href="#/"><img src="assets/img/logo-light.svg" alt="Career Buddha"></a>
          <div><h1>One portal for<br>your <span>work life.</span></h1><p>Check in, apply for leave, download payslips and follow your reviews — and for managers and HR, everything needed to run the day.</p></div>
          <div class="auth-feats">${[['clock', 'Attendance'], ['calendar', 'Leave'], ['receipt', 'Payslips'], ['bars', 'Performance'], ['users', 'Employee records'], ['report', 'MIS reports']].map((f) => `<div>${icon(f[0], 20)}${f[1]}</div>`).join('')}</div>
        </aside>
        <main class="auth-main"><div class="auth-card">
          <div class="seg" style="justify-self:start"><a href="#/login" class="${client ? '' : 'active'}">Employee login</a><a href="#/login?as=client" class="${client ? 'active' : ''}">Client login</a></div>
          ${client ? `<h2>Client access</h2><p>Client logins are issued by your Career Buddha account manager. Request access below and we will set it up.</p><div class="lead-card" style="padding:0;box-shadow:none">${leadForm('Client Login', 'Client login request')}</div>`
            : `<h2>Sign in</h2><p>Use your Employee ID or work email.</p>
          <form data-submit="login" class="stack" novalidate>
            ${ui.field('Employee ID or email', ui.input('id', '', 'autocomplete="username" placeholder="e.g. CB1024" required'))}
            ${ui.field('Password', ui.input('password', '', 'type="password" autocomplete="current-password" placeholder="••••••••" required'))}
            <div class="err" role="alert"></div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">${icon('login', 18)}<span>Sign in</span></button>
          </form>
          ${CB.config.mode === 'demo' ? `<div class="or">or open a demo role</div>
          <div class="role-pick">
            <button data-act="demo" data-id="CB1024">${icon('user', 24)}<b>Employee</b><small>Amit Roy<br>CB1024</small></button>
            <button data-act="demo" data-id="CB1007">${icon('users', 24)}<b>Supervisor</b><small>Kavita Menon<br>CB1007</small></button>
            <button data-act="demo" data-id="hradmin">${icon('shield', 24)}<b>HR Admin</b><small>All modules<br>hradmin</small></button>
          </div><p class="muted" style="font-size:12.5px;text-align:center">Demo password for every account: <b>demo123</b></p>` : ''}`}
          <a href="#/" style="justify-self:center;font-weight:700">← Back to website</a>
        </div></main></div>`;
    },
    actions: { async demo(el) { await CB.api.auth.login({ id: el.dataset.id, password: 'demo123' }); R.go(CB.home().slice(2)); } },
    submit: {
      async login(data) { await CB.api.auth.login(data); R.go(CB.home().slice(2)); },
      async lead(data, form) { const r = await CB.api.leads.create(data); form.parentElement.innerHTML = `<div class="lead-ok"><span class="list-ic">${icon('check', 28)}</span><h3>Request received</h3><p class="muted">Reference <b>${r.id}</b>. Your account manager will share login details shortly.</p></div>`; },
    },
  });
})();
