/* Career Buddha HRMS — core: namespace, utilities, icons, UI kit, charts, router.
   No framework, no build step. Every other file hangs off window.CB. */
(function () {
  'use strict';
  const CB = (window.CB = {
    views: {},
    state: { user: null, route: null },
    config: Object.assign({ mode: 'demo', apiBase: 'server/api', fyStartMonth: 1 }, window.CB_CONFIG || {}),
  });

  /* ───────────── utilities ───────────── */
  const U = (CB.util = {});
  U.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.inr = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n || 0));
  U.rs = (n) => '₹' + U.inr(n);
  U.rsShort = (n) => (n >= 1e7 ? '₹' + (n / 1e7).toFixed(2) + '\u00a0Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(1) + '\u00a0L' : U.rs(n));   /* no-break space keeps the unit with the figure */
  U.pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  U.initials = (name) => /^HR\b/.test(name || '') ? 'HR' : String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  U.uid = (p) => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.sum = (arr, f) => arr.reduce((t, x) => t + (f ? f(x) : x), 0);
  U.groupBy = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = m[f(x)] || []).push(x), m), {});
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.csv = (filename, rows) => {
    const body = rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' }));
    a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  /* dates are ISO strings (YYYY-MM-DD) everywhere; months are YYYY-MM */
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const D = (CB.date = {});
  const p2 = (n) => String(n).padStart(2, '0');
  D.parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d || 1); };
  D.iso = (dt) => dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate());
  D.today = () => { const q = /[?&]today=(\d{4}-\d{2}-\d{2})/.exec(location.search + location.hash); return q ? q[1] : D.iso(new Date()); };
  D.nowTime = () => { const n = new Date(); return p2(n.getHours()) + ':' + p2(n.getMinutes()); };
  D.add = (iso, days) => { const dt = D.parse(iso); dt.setDate(dt.getDate() + days); return D.iso(dt); };
  D.ym = (iso) => iso.slice(0, 7);
  D.addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const dt = new Date(y, m - 1 + n, 1); return dt.getFullYear() + '-' + p2(dt.getMonth() + 1); };
  D.daysIn = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
  D.dow = (iso) => D.parse(iso).getDay();
  D.isWeekend = (iso) => { const d = D.dow(iso); return d === 0 || d === 6; };
  D.fmt = (iso) => { if (!iso) return '—'; const dt = D.parse(iso); return dt.getDate() + ' ' + MON[dt.getMonth()].slice(0, 3) + ' ' + dt.getFullYear(); };
  D.fmtShort = (iso) => { const dt = D.parse(iso); return dt.getDate() + ' ' + MON[dt.getMonth()].slice(0, 3); };
  D.fmtLong = (iso) => { const dt = D.parse(iso); return DOW[dt.getDay()] + ', ' + dt.getDate() + ' ' + MON[dt.getMonth()] + ' ' + dt.getFullYear(); };
  D.dowName = (iso) => DOW[D.dow(iso)];
  D.month = (ym) => MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
  D.mon = (ym) => MON[+ym.slice(5, 7) - 1].slice(0, 3) + ' ' + ym.slice(0, 4);
  D.mon3 = (ym) => MON[+ym.slice(5, 7) - 1].slice(0, 3);
  D.range = (from, to) => { const out = []; for (let d = from; d <= to; d = D.add(d, 1)) out.push(d); return out; };
  D.time12 = (t) => { if (!t) return '—'; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + p2(m) + ' ' + ap; };
  D.hours = (a, b) => { if (!a || !b) return 0; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); return Math.max(0, (h2 * 60 + m2 - h1 * 60 - m1) / 60); };
  D.hm = (h) => Math.floor(h) + 'h ' + p2(Math.round((h % 1) * 60)) + 'm';
  /* quarter helper — financial year start is configurable (Settings); default January so labels read "Q3 FY26 (Jul – Sep 2026)" */
  D.quarter = (ym, offset = 0) => {
    const start = CB.config.fyStartMonth || 1;
    let [y, m] = ym.split('-').map(Number);
    let idx = Math.floor(((m - start + 12) % 12) / 3) + offset;               // 0..3 (+offset)
    let fyStartYear = m >= start ? y : y - 1;
    fyStartYear += Math.floor(idx / 4); idx = ((idx % 4) + 4) % 4;
    const first = new Date(fyStartYear, start - 1 + idx * 3, 1);
    const months = [0, 1, 2].map((i) => { const dt = new Date(first.getFullYear(), first.getMonth() + i, 1); return dt.getFullYear() + '-' + p2(dt.getMonth() + 1); });
    const fyEndYear = start === 1 ? fyStartYear : fyStartYear + 1;
    const key = 'FY' + String(fyEndYear).slice(2) + '-Q' + (idx + 1);
    const label = 'Q' + (idx + 1) + ' FY' + String(fyEndYear).slice(2);
    const range = D.mon3(months[0]) + ' – ' + D.mon(months[2]);
    return { key, label, range, months, from: months[0] + '-01', to: months[2] + '-' + p2(D.daysIn(months[2])), full: label + ' (' + range + ')' };
  };

  /* ───────────── icons (24px grid, stroke) ───────────── */
  const I = {
    home: 'M3 10.5 12 3l9 7.5M5 9.5V20h5v-6h4v6h5V9.500',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20a6.500 6.500 0 0 1 13 0M16 4.200a3.500 3.500 0 0 1 0 6.600M17.500 14.200a6.500 6.500 0 0 1 4 5.800',
    users3: 'M12 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM19 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7 20a5 5 0 0 1 10 0M1.500 19a3.500 3.500 0 0 1 4.500-3.300M22.500 19a3.500 3.500 0 0 0-4.500-3.300',
    userPlus: 'M10 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20a7 7 0 0 1 11.500-5.400M18 14v6M15 17h6',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    rupeeCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 7.500h7M8.500 10.500h7M8.500 7.500h2c3.300 0 3.300 6 0 6h-2l5 4',
    rupee: 'M7 5h10M7 9h10M7 5h3.500c4.500 0 4.500 8 0 8H7l7 7',
    bars: 'M4 20v-5M9 20v-8M14 20v-6M19 20V9M3 9l5-4 4 3 7-5',
    trending: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12h.01',
    calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
    calendarCheck: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
    megaphone: 'M4 10v4a1 1 0 0 0 1 1h2l8 4V5L7 9H5a1 1 0 0 0-1 1zM18.500 9.500a3.500 3.500 0 0 1 0 5M8 15v4',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700M12 17h.01',
    settings: 'M12.220 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.730l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.730.73l-.22.38a2 2 0 0 0 .73 2.730l.15.1a2 2 0 0 1 1 1.720v.51a2 2 0 0 1-1 1.740l-.15.09a2 2 0 0 0-.73 2.730l.22.38a2 2 0 0 0 2.730.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.730l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.730-.73l.22-.39a2 2 0 0 0-.73-2.730l-.15-.08a2 2 0 0 1-1-1.740v-.5a2 2 0 0 1 1-1.740l.15-.09a2 2 0 0 0 .73-2.730l-.22-.38a2 2 0 0 0-2.730-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    bell: 'M6 9a6 6 0 1 1 12 0c0 5 2 6.500 2 6.500H4S6 14 6 9zM10 19.500a2 2 0 0 0 4 0',
    chevDown: 'M6 9l6 6 6-6', chevRight: 'M9 6l6 6-6 6', chevLeft: 'M15 6l-6 6 6 6',
    download: 'M12 4v11M7 11l5 5 5-5M5 20h14', upload: 'M12 16V5M7 9l5-5 5 5M5 20h14',
    plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.800-3.800',
    logout: 'M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9',
    login: 'M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M9 8l4 4-4 4M13 12H3',
    briefcase: 'M4 8h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18',
    org: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
    arrowRight: 'M5 12h14M13 6l6 6-6 6',
    phone: 'M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
    mail: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM3 7l9 6.500L21 7',
    pin: 'M12 21s7-6.200 7-11.500a7 7 0 1 0-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
    menu: 'M4 7h16M4 12h16M4 17h16',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4',
    eye: 'M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    printer: 'M7 8V3h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v7H7z',
    shield: 'M12 3l8 3v6c0 4.500-3.200 7.800-8 9-4.800-1.200-8-4.500-8-9V6zM9 12l2 2 4-4',
    inbox: 'M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5',
    lock: 'M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3',
    star: 'M12 3.500l2.600 5.300 5.900.9-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800L3.500 9.700l5.900-.9z',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
    alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
    handshake: 'm11 17 2 2a1 1 0 1 0 3-3M14 14l2.500 2.500a1 1 0 1 0 3-3l-3.880-3.880a3 3 0 0 0-4.240 0l-.88.88a1 1 0 1 1-3-3l2.810-2.810a5.790 5.790 0 0 1 7.060-.87l.47.28a2 2 0 0 0 1.420.25L21 4M21 3l1 11h-2M3 3 2 14l6.500 6.500a1 1 0 1 0 3-3M3 4h8',
    refresh: 'M20 11a8 8 0 0 0-14.500-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 4L20 15M20 20v-5h-5',
    report: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 17v-4M12 17V9M16 17v-6',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400',
    idcard: 'M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM8.500 12.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.500 16a3 3 0 0 1 6 0M14 10h5M14 14h4',
    bank: 'M3 9l9-5 9 5v1H3zM5 10v8M9.700 10v8M14.300 10v8M19 10v8M3 20h18',
    trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
    external: 'M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-5',
    filter: 'M4 5h16l-6 7.500V19l-4 1.500v-8z',
    dot: 'M12 12h.01',
  };
  CB.icon = (name, size = 18, cls = '') =>
    `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[name] || I.dot}"/></svg>`;

  /* ───────────── UI kit ───────────── */
  const ui = (CB.ui = {});
  const TONE = {
    Approved: 'good', Present: 'good', Active: 'good', Published: 'good', Completed: 'good', Processed: 'good', Excellent: 'good', Good: 'good', Won: 'good', Paid: 'good', Open: 'info', Resolved: 'good',
    Pending: 'warn', Draft: 'warn', 'On Track': 'info', 'Half Day': 'warn', 'In Review': 'warn', 'Self Review': 'warn', 'Manager Review': 'info', New: 'brand', Contacted: 'info', Qualified: 'violet', Proposal: 'warn',
    Rejected: 'bad', Absent: 'bad', Failed: 'bad', Lost: 'mute', Cancelled: 'mute', Inactive: 'mute', 'Needs Attention': 'bad', 'On Leave': 'violet', 'Weekly Off': 'mute', Holiday: 'info', 'Not Started': 'mute', 'On Notice': 'warn', Manual: 'brand', Portal: 'mute',
  };
  ui.badge = (text, tone) => `<span class="badge badge-${tone || TONE[text] || 'mute'}">${U.esc(text)}</span>`;
  const AV = ['#E8590C', '#2563EB', '#0F9D8A', '#7C3AED', '#D6336C', '#B45309', '#0E7490', '#4D7C0F'];
  ui.avatar = (name, size = 36) => {
    let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `<span class="avatar" style="--s:${size}px;--c:${AV[h % AV.length]}">${U.esc(U.initials(name))}</span>`;
  };
  ui.person = (name, sub, size = 36) => `<span class="person">${ui.avatar(name, size)}<span><b>${U.esc(name)}</b>${sub ? `<small>${U.esc(sub)}</small>` : ''}</span></span>`;
  ui.empty = (title, text, icon = 'inbox') => `<div class="empty">${CB.icon(icon, 28)}<b>${U.esc(title)}</b><p>${U.esc(text || '')}</p></div>`;
  ui.head = (title, sub, actions = '') => `<div class="page-head"><div><h1>${U.esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="page-actions">${actions}</div></div>`;
  ui.stat = ({ icon, tone = 'peach', value, label, sub, tint = false, href }) =>
    `<${href ? `a href="${href}"` : 'div'} class="stat ${tint ? 'stat-tint' : ''} tone-${tone}"><span class="stat-ic">${CB.icon(icon, 26)}</span><span class="stat-tx"><b>${value}</b><span>${U.esc(label)}</span>${sub ? `<small>${U.esc(sub)}</small>` : ''}</span></${href ? 'a' : 'div'}>`;
  ui.btn = (label, { icon, kind = 'primary', act, href, attrs = '', size = '' } = {}) => {
    const inner = `${icon ? CB.icon(icon, 16) : ''}<span>${U.esc(label)}</span>`;
    const cls = `btn btn-${kind} ${size ? 'btn-' + size : ''}`;
    return href ? `<a class="${cls}" href="${href}" ${attrs}>${inner}</a>` : `<button type="button" class="${cls}" ${act ? `data-act="${act}"` : ''} ${attrs}>${inner}</button>`;
  };
  ui.select = (name, options, value, attrs = '') =>
    `<select name="${name}" class="input" ${attrs}>${options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${U.esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${U.esc(l)}</option>`; }).join('')}</select>`;
  ui.field = (label, control, hint) => `<label class="field"><span>${U.esc(label)}</span>${control}${hint ? `<small>${U.esc(hint)}</small>` : ''}</label>`;
  ui.input = (name, value = '', attrs = '') => `<input class="input" name="${name}" value="${U.esc(value)}" ${attrs}>`;
  /* table: cols = [{label, align, cell(row) -> html, w}] */
  ui.table = (cols, rows, { empty = 'Nothing to show yet', cls = '', rowAttr } = {}) =>
    rows.length
      ? `<div class="table-wrap"><table class="table ${cls}"><thead><tr>${cols.map((c) => `<th class="${c.align ? 'ta-' + c.align : ''}" ${c.w ? `style="width:${c.w}"` : ''}>${c.label}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r, i) => `<tr ${rowAttr ? rowAttr(r) : ''}>${cols.map((c) => `<td class="${c.align ? 'ta-' + c.align : ''}" data-label="${U.esc(String(c.label).replace(/<[^>]+>/g, ''))}">${c.cell(r, i)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`
      : ui.empty(empty, '');
  ui.card = (title, body, { action = '', cls = '', sub = '' } = {}) =>
    `<section class="card ${cls}">${title ? `<header class="card-h"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>${action}</header>` : ''}${body}</section>`;
  ui.kv = (pairs) => `<dl class="kv">${pairs.map(([k, v]) => `<div><dt>${U.esc(k)}</dt><dd>${v ?? '—'}</dd></div>`).join('')}</dl>`;
  ui.progress = (pct, tone = 'good') => `<span class="bar"><i class="bar-${tone}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></span>`;

  ui.toast = (msg, type = 'ok') => {
    let host = document.getElementById('toasts');
    if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const t = document.createElement('div');
    t.className = 'toast toast-' + type;
    t.innerHTML = CB.icon(type === 'ok' ? 'check' : type === 'err' ? 'alert' : 'info', 16) + '<span>' + U.esc(msg) + '</span>';
    host.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  };
  ui.modal = ({ title, body, size = 'md', sub = '' }) => {
    ui.closeModal();
    const m = document.createElement('div');
    m.className = 'modal-back'; m.id = 'modal';
    m.innerHTML = `<div class="modal modal-${size}" role="dialog" aria-modal="true" aria-label="${U.esc(title)}"><header class="modal-h"><div><h3>${U.esc(title)}</h3>${sub ? `<p>${sub}</p>` : ''}</div><button class="icon-btn" data-close aria-label="Close">${CB.icon('x', 18)}</button></header><div class="modal-b">${body}</div></div>`;
    m.addEventListener('mousedown', (e) => { if (e.target === m) ui.closeModal(); });
    document.body.appendChild(m); document.body.classList.add('has-modal');
    const f = m.querySelector('input:not([type=hidden]),select,textarea'); if (f) setTimeout(() => f.focus(), 30);
    CB.chart.mountAll(m);
    return m;
  };
  ui.closeModal = () => { const m = document.getElementById('modal'); if (m) m.remove(); document.body.classList.remove('has-modal'); };
  ui.confirm = (title, text, okLabel = 'Confirm', kind = 'primary') =>
    new Promise((res) => {
      const m = ui.modal({ title, size: 'sm', body: `<p class="muted" style="margin:0 0 20px">${U.esc(text)}</p><div class="form-actions"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-${kind}" id="cf-ok">${U.esc(okLabel)}</button></div>` });
      let done = false;
      m.querySelector('#cf-ok').onclick = () => { done = true; ui.closeModal(); res(true); };
      const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (!done) res(false); } });
      obs.observe(document.body, { childList: true });
    });
  ui.formData = (form) => { const o = {}; new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; }); return o; };

  /* ───────────── charts (inline SVG drawn at the container's real pixel width) ───────────── */
  const chart = (CB.chart = {});
  const specs = new WeakMap();
  let seq = 0; const registry = {};
  /* usage in a template: ${CB.chart.slot('area', {...})} — drawn after the view is in the DOM */
  chart.slot = (type, spec, height) => { const id = 'ch' + ++seq; registry[id] = { type, spec }; return `<div class="chart" data-chart="${id}" style="min-height:${height || spec.height || 220}px"></div>`; };
  chart.mountAll = (root = document) => {
    root.querySelectorAll('[data-chart]').forEach((el) => {
      const reg = registry[el.dataset.chart] || specs.get(el); if (!reg) return;
      specs.set(el, reg); delete registry[el.dataset.chart];
      const w = Math.max(220, Math.floor(el.clientWidth)); el.innerHTML = chart[reg.type](reg.spec, w);
    });
  };
  window.addEventListener('resize', U.debounce(() => chart.mountAll(document), 150));
  const tick = (lo, hi, n) => { const out = []; for (let i = 0; i <= n; i++) out.push(lo + ((hi - lo) * i) / n); return out; };
  const steps = (lo, hi) => { const st = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (hi - lo) / s <= 6) || (hi - lo) / 4, out = []; for (let v = lo; v <= hi + 1e-9; v += st) out.push(v); return out; };
  const nice = (max) => { const p = Math.pow(10, Math.floor(Math.log10(max || 1))); const f = max / p; return ([1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((s) => f <= s) || 10) * p; };

  chart.area = ({ labels, values, min, max, suffix = '', height = 220, fmt, color = 'var(--c1)', name = '' }, W) => {
    const H = height, pl = 44, pr = 20, pt = 22, pb = 30, n = values.length;
    const lo = min ?? Math.floor(Math.min(...values) / 5) * 5 - 5, hi = max ?? Math.ceil(Math.max(...values) / 5) * 5 + 5;
    const f = fmt || ((v) => Math.round(v) + suffix);
    const x = (i) => pl + (n > 1 ? (i * (W - pl - pr)) / (n - 1) : (W - pl - pr) / 2), y = (v) => pt + ((hi - v) / (hi - lo)) * (H - pt - pb);
    const pts = values.map((v, i) => [x(i), y(v)]);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const gid = 'g' + ++seq, step = n > 1 ? (W - pl - pr) / (n - 1) : W;
    const skip = Math.ceil(n / Math.max(2, Math.floor((W - pl - pr) / 46)));
    const lab = new Set([0, n - 1]);
    /* a value label sits above the highest point it overlaps, so it never crosses the line */
    const labY = (i) => { const from = i === 0 ? pts[i][0] - 4 : pts[i][0] - 46, to = i === 0 ? pts[i][0] + 46 : pts[i][0] + 4; return Math.max(12, Math.min(...pts.filter((q) => q[0] >= from && q[0] <= to).map((q) => q[1])) - 11); };
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(name)} trend"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity=".02"/></linearGradient></defs>
      ${steps(lo, hi).map((t) => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="axis" x="${pl - 10}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${f(t)}</text>`).join('')}
      <path d="${line}L${x(n - 1).toFixed(1)} ${y(lo)}L${x(0).toFixed(1)} ${y(lo)}Z" fill="url(#${gid})"/>
      <path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${labels.map((l, i) => ((n - 1 - i) % skip === 0 ? `<text class="axis" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${U.esc(l)}</text>` : '')).join('')}
      ${pts.map((p, i) => `<g class="pt"><line class="guide" x1="${p[0].toFixed(1)}" x2="${p[0].toFixed(1)}" y1="${pt}" y2="${H - pb}"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" fill="${color}" stroke="#fff" stroke-width="2"/>${lab.has(i) ? `<text class="val" x="${p[0].toFixed(1)}" y="${labY(i).toFixed(1)}" text-anchor="${i === 0 ? 'start' : 'end'}">${f(values[i])}</text>` : ''}<rect x="${(p[0] - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent" data-tip="${U.esc(labels[i])}|${U.esc(f(values[i]))}"/></g>`).join('')}
    </svg>`;
  };
  chart.bars = ({ labels, values, height = 220, fmt, color = 'var(--c1)', name = '', highlightLast = false }, W) => {
    const H = height, pl = 52, pr = 12, pt = 16, pb = 30, n = values.length;
    const hi = nice(Math.max(...values, 1)), f = fmt || U.inr;
    const band = (W - pl - pr) / n, bw = Math.min(34, band * 0.56), y = (v) => pt + ((hi - v) / hi) * (H - pt - pb);
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(name)}">
      ${tick(0, hi, 4).map((t) => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="axis" x="${pl - 10}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${f(t)}</text>`).join('')}
      ${values.map((v, i) => { const bx = pl + band * i + (band - bw) / 2, by = y(v), bh = Math.max(1, H - pb - by), r = Math.min(4, bh);
        return `<g class="bar-g"><path d="M${bx.toFixed(1)} ${H - pb}V${(by + r).toFixed(1)}q0-${r} ${r}-${r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${H - pb}z" fill="${color}" opacity="${highlightLast && i < n - 1 ? 0.45 : 1}"/><text class="axis" x="${(bx + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${U.esc(labels[i])}</text><rect x="${(pl + band * i).toFixed(1)}" y="0" width="${band.toFixed(1)}" height="${H - pb}" fill="transparent" data-tip="${U.esc(labels[i])}|${U.esc(f(v))}"/></g>`; }).join('')}
      <line class="base" x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}"/></svg>`;
  };
  /* single-value ring, e.g. performance score */
  chart.ring = (value, { size = 132, stroke = 13, color = 'var(--good)', label } = {}) => {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value));
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${v}%"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${((c * v) / 100).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" class="ring-t" style="font-size:${Math.round(size * 0.215)}px">${label ?? v + '%'}</text></svg>`;
  };
  /* multi-segment donut with 2px gaps; segments = [{label, value, color}] */
  chart.donut = (segments, { size = 150, stroke = 20, center = '', sub = '' } = {}) => {
    const total = U.sum(segments, (s) => s.value) || 1, r = (size - stroke) / 2, c = 2 * Math.PI * r; let acc = 0;
    const arcs = segments.filter((s) => s.value > 0).map((s) => { const len = (s.value / total) * c, gap = segments.filter((q) => q.value > 0).length > 1 ? 2 : 0;
      const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})" data-tip="${U.esc(s.label)}|${U.esc(s.tip ?? U.inr(s.value))}"/>`; acc += len; return el; }).join('');
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>${arcs}<text x="50%" y="${sub ? '47%' : '50%'}" dy=".35em" text-anchor="middle" class="ring-t" style="font-size:${Math.round(size * 0.17)}px">${center}</text>${sub ? `<text x="50%" y="64%" text-anchor="middle" class="axis">${U.esc(sub)}</text>` : ''}</svg>`;
  };
  /* horizontal bars (HTML) — categories on the left, value on the right, one hue = magnitude */
  chart.hbars = (items, { fmt = U.inr, max, color = 'var(--c1)' } = {}) => {
    const hi = max || Math.max(...items.map((i) => i.value), 1);
    return `<div class="hbars">${items.map((i) => `<div class="hbar" data-tip="${U.esc(i.label)}|${U.esc(i.tip ?? fmt(i.value))}"><span class="hbar-l">${U.esc(i.label)}</span><span class="hbar-t"><i style="width:${Math.max(1.5, (i.value / hi) * 100).toFixed(1)}%;background:${i.color || color}"></i></span><b class="hbar-v">${fmt(i.value)}</b></div>`).join('')}</div>`;
  };
  chart.legend = (items) => `<ul class="legend">${items.map((i) => `<li><i style="background:${i.color}"></i><span>${U.esc(i.label)}</span>${i.value !== undefined ? `<b>${i.value}</b>` : ''}</li>`).join('')}</ul>`;
  chart.spark = (values, { w = 96, h = 30, color = 'var(--c1)' } = {}) => {
    const lo = Math.min(...values), hi = Math.max(...values), n = values.length;
    const pts = values.map((v, i) => ((i * (w - 6)) / (n - 1) + 3).toFixed(1) + ' ' + (h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8)).toFixed(1));
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M${pts.join('L')}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[n - 1].split(' ')[0]}" cy="${pts[n - 1].split(' ')[1]}" r="3" fill="${color}"/></svg>`;
  };
  /* shared hover tooltip for every [data-tip="title|value"] mark */
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tip));
  document.addEventListener('mousemove', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { tip.hidden = true; return; }
    const [a, b] = t.dataset.tip.split('|');
    tip.innerHTML = `<span>${U.esc(a)}</span>${b ? `<b>${U.esc(b)}</b>` : ''}`; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(window.innerWidth - r.width - 8, Math.max(8, e.clientX - r.width / 2)) + 'px';
    tip.style.top = Math.max(8, e.clientY - r.height - 14) + 'px';
  });

  /* ───────────── router (hash based: #/login, #/app/leaves, #/app/employees/CB1024?tab=pay) ───────────── */
  const R = (CB.router = {});
  R.parse = () => {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const seg = path.split('/').filter(Boolean);
    const query = {}; new URLSearchParams(qs || '').forEach((v, k) => (query[k] = v));
    return { path, seg, query };
  };
  R.go = (path) => { const h = '#/' + path.replace(/^#?\/?/, ''); if (location.hash === h) R.render(); else location.hash = h; };
  R.refresh = () => R.render({ keepScroll: true });
  R.render = () => {};                       /* installed by app.js */
  window.addEventListener('hashchange', () => R.render());

  /* register a view: CB.view('leaves', { title, roles, render(ctx), actions{}, submit{}, mounted(root, ctx) }) */
  CB.view = (name, def) => { CB.views[name] = Object.assign({ name, actions: {}, submit: {} }, def); };
  CB.can = (roles) => !!CB.state.user && (!roles || roles.includes(CB.state.user.role));
})();
