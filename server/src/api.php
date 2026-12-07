<?php
/* Career Buddha HRMS — REST endpoints. Paths and JSON shapes mirror the ROUTES table in assets/js/api.js,
   so the portal behaves the same in demo mode (browser data) and server mode (this API). */
declare(strict_types=1);

function annRow(array $a): array { return ['id' => $a['id'], 'title' => $a['title'], 'body' => $a['body'], 'category' => $a['category'], 'date' => $a['posted_on'], 'by' => $a['posted_by'], 'audience' => $a['audience'], 'pinned' => (bool) $a['pinned']]; }
function leadRow(array $l): array {
    $notes = array_map(fn($n) => ['on' => $n['noted_on'], 'by' => $n['noted_by'], 'text' => $n['note']], q('SELECT * FROM lead_notes WHERE lead_id = ? ORDER BY noted_on DESC, id DESC', [$l['id']]));
    return ['id' => $l['id'], 'name' => $l['name'], 'company' => $l['company'], 'email' => $l['email'], 'phone' => $l['phone'], 'service' => $l['service'], 'message' => $l['message'] ?? '', 'source' => $l['source'], 'status' => $l['status'], 'owner' => $l['owner'], 'createdOn' => $l['created_on'], 'notes' => $notes];
}
function ticketRow(array $t): array { return ['id' => $t['id'], 'empId' => $t['employee_id'], 'subject' => $t['subject'], 'category' => $t['category'], 'status' => $t['status'], 'date' => $t['raised_on'], 'message' => $t['message']]; }
function countBy(array $rows, callable $f): array { $o = []; foreach (groupBy($rows, $f) as $k => $v) $o[] = ['label' => (string) $k, 'value' => count($v)]; usort($o, fn($a, $b) => $b['value'] <=> $a['value']); return $o; }
function saveSlip(array $s): void { run('INSERT INTO payslips (employee_id, pay_month, basic, hra, special, incentive, gross, pf, pt, tds, lop, deductions, net, paid_days, lop_days, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', array_values($s)); }
function activeFor(string $month): array { return array_values(array_filter(emps(), fn($e) => ym($e['joinedOn']) <= $month && $e['status'] !== 'Inactive')); }

/* ── auth ── */
route('POST', '/auth/login', function (array $p) {
    $key = strtolower(trim((string) ($p['id'] ?? ''))); $pw = (string) ($p['password'] ?? '');
    if ($key === '' || $pw === '') fail('Enter your Employee ID and password.');
    $u = one('SELECT * FROM users WHERE login = ?', [$key]);
    if (!$u && ($e = one('SELECT id FROM employees WHERE email = ?', [$key]))) $u = one('SELECT * FROM users WHERE employee_id = ?', [$e['id']]);
    if (!$u || !password_verify($pw, $u['password_hash'])) { usleep(350000); fail('Incorrect ID or password.', 401); }
    $e = emp($u['employee_id']);
    if (!$u['active'] || ($e && $e['status'] === 'Inactive')) fail('This account is deactivated. Contact HR.', 403);
    session_regenerate_id(true);
    $role = $u['role'] === 'hr' ? 'hr' : (teamOf($u['employee_id']) ? 'supervisor' : 'employee');
    return $_SESSION['user'] = ['id' => $u['id'], 'empId' => $u['employee_id'], 'name' => $u['name'], 'role' => $role, 'designation' => $e['designation'] ?? 'HR Administrator', 'dept' => $e['dept'] ?? ''];
}, true);
route('POST', '/auth/logout', function () { unset($_SESSION['user']); session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(20)); return true; });
route('GET', '/auth/me', fn() => me());
route('POST', '/auth/password', function (array $p) {
    $me = need(); $u = one('SELECT * FROM users WHERE id = ?', [$me['id']]) ?? fail('Account not found.', 404); $next = (string) ($p['next'] ?? '');
    if (!password_verify((string) ($p['current'] ?? ''), $u['password_hash'])) { usleep(350000); fail('Your current password is not correct.'); }
    if (strlen($next) < 8) fail('Use at least 8 characters for the new password.');
    run('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($next, PASSWORD_DEFAULT), $u['id']]); audit($me, 'Password changed', $me['name']); return true;
});

/* ── dashboards ── */
route('GET', '/dashboard/employee', function () {
    $me = need(); $e = emp($me['empId']) ?? fail('No employee record is linked to this login.', 404); $t = today();
    $slip = one("SELECT * FROM payslips WHERE employee_id = ? AND status = 'Published' ORDER BY pay_month DESC LIMIT 1", [$e['id']]);
    $rv = one("SELECT * FROM reviews WHERE employee_id = ? AND status = 'Completed' ORDER BY reviewed_on DESC LIMIT 1", [$e['id']]);
    $label = ''; foreach (cycles() as $c) if ($rv && $c['key'] === $rv['cycle']) $label = $c['label'];
    $hol = null; foreach (holidays() as $d => $n) if ($d >= $t) { $hol = ['date' => $d, 'name' => $n]; break; }
    $bal = balances($e);
    return ['employee' => $e, 'manager' => brief(emp($e['managerId'])), 'lastSlip' => $slip ? slipRow($slip) : null, 'review' => $rv ? reviewRow($rv) : null, 'reviewLabel' => $label,
        'goal' => revGoal($e['id'], lastYM()), 'goalMonth' => lastYM(), 'goalNow' => revGoal($e['id'], ym($t)), 'balances' => $bal, 'leaveBalance' => sumBy($bal, fn($b) => $b['balance']), 'today' => dayInfo($e, $t, attIdx($t, $t)),
        'pendingLeaves' => (int) one("SELECT COUNT(*) c FROM leave_requests WHERE employee_id = ? AND status = 'Pending'", [$e['id']])['c'],
        'announcements' => array_map('annRow', q('SELECT * FROM announcements ORDER BY posted_on DESC LIMIT 4')), 'nextHoliday' => $hol,
        'openReview' => one("SELECT id FROM reviews WHERE employee_id = ? AND status = 'Self Review'", [$e['id']]) ? cycles()[0]['label'] : ''];
});
route('GET', '/dashboard/team', function () {
    $me = need('supervisor', 'hr'); $t = today(); $lm = lastYM(); $idx = attIdx($t, $t); $rows = [];
    foreach (teamOf($me['empId']) as $e) { $g = revGoal($e['id'], $lm); $rows[] = brief($e) + ['today' => dayInfo($e, $t, $idx), 'goal' => $g, 'pct' => $g ? pct($g['achieved'], $g['target']) : null]; }
    $n = fn(array $s) => count(array_filter($rows, fn($r) => in_array($r['today']['status'], $s, true))); $tg = array_filter($rows, fn($r) => $r['goal']);
    $pend = array_filter(q("SELECT * FROM leave_requests WHERE status = 'Pending' ORDER BY from_date"), fn($l) => manages($me, $l['employee_id']));
    return ['team' => $rows, 'present' => $n(['Present', 'Half Day']), 'notIn' => $n(['Not In']), 'onLeave' => $n(['On Leave']), 'pendingLeaves' => array_values(array_map('leaveRow', $pend)),
        'reviewsDue' => array_map('reviewRow', q("SELECT * FROM reviews WHERE status = 'Manager Review' AND reviewer_id = ?", [$me['empId']])), 'cycle' => cycles()[0],
        'target' => sumBy($tg, fn($r) => $r['goal']['target']), 'achieved' => sumBy($tg, fn($r) => $r['goal']['achieved']), 'month' => $lm, 'trend' => trend($lm, 6)];
});
route('GET', '/dashboard/hr', function (array $p) {
    need('hr'); $qo = (int) ($p['q'] ?? -1); $t = today(); $cur = ym($t); $lm = lastYM(); $per = quarter($cur, $qo); $end = $per['months'][2] < $cur ? $per['months'][2] : $lm; $E = array_values(emps());
    $idx = attIdx($t, $t); $st = array_map(fn($e) => dayInfo($e, $t, $idx)['status'], $E); $onLeave = count(array_filter($E, fn($e) => leaveOn($e['id'], $t)));
    $run = one('SELECT * FROM payroll_runs WHERE pay_month = ?', [$lm]); $done = (int) one("SELECT COUNT(*) c FROM payslips WHERE pay_month = ? AND status = 'Published'", [$lm])['c'];
    $eligible = count(array_filter($E, fn($e) => ym($e['joinedOn']) <= $lm)); $perf = [];
    foreach (q("SELECT * FROM goals WHERE goal_month = ? AND kind = 'revenue'", [$lm]) as $g) { $pc = pct($g['achieved'], $g['target']); $perf[] = ['employee' => brief(emp($g['employee_id'])), 'target' => (int) $g['target'], 'achieved' => (int) $g['achieved'], 'pct' => $pc, 'status' => perfStatus($pc)]; }
    usort($perf, fn($a, $b) => [$b['pct'], $b['achieved']] <=> [$a['pct'], $a['achieved']]);
    $joiners = array_values(array_filter($E, fn($e) => $e['joinedOn'] >= $per['from'] && $e['joinedOn'] <= $per['to']));
    return ['period' => $per, 'periods' => array_map(fn($o) => ['q' => $o, 'label' => quarter($cur, $o)['full']], [0, -1, -2, -3]), 'q' => $qo, 'total' => count($E), 'active' => count($E) - $onLeave, 'onLeave' => $onLeave, 'newJoiners' => count($joiners),
        'trend' => trend($end, 6), 'payroll' => ['month' => $lm, 'status' => $run['status'] ?? 'Not Started', 'processed' => $done, 'pending' => max(0, $eligible - $done), 'failed' => 0, 'pct' => pct($done, $eligible)], 'perf' => array_slice($perf, 0, 6), 'perfMonth' => $lm,
        'pendingLeaves' => (int) one("SELECT COUNT(*) c FROM leave_requests WHERE status = 'Pending'")['c'], 'newLeads' => (int) one("SELECT COUNT(*) c FROM leads WHERE status = 'New'")['c'],
        'attendance' => ['present' => count(array_filter($st, fn($s) => in_array($s, ['Present', 'Half Day'], true))), 'notIn' => count(array_filter($st, fn($s) => $s === 'Not In'))],
        'reviewsOpen' => (int) one("SELECT COUNT(*) c FROM reviews WHERE cycle = ? AND status <> 'Completed'", [cycles()[0]['key']])['c'], 'joiners' => array_map('brief', $joiners)];
});

/* ── employee records ── */
route('GET', '/employees/meta', function () {
    need(); $E = array_values(emps()); $u = fn(string $k) => (function () use ($E, $k) { $v = array_values(array_unique(array_column($E, $k))); sort($v); return $v; })();
    return ['depts' => $u('dept'), 'designations' => $u('designation'), 'managers' => array_values(array_map('brief', array_filter($E, fn($e) => teamOf($e['id'])))), 'locations' => $u('location')];
});
route('GET', '/employees', function (array $p) {
    $me = need('hr', 'supervisor'); $t = today(); $idx = attIdx($t, $t); $needle = strtolower((string) ($p['q'] ?? '')); $out = [];
    foreach (scopeEmps($me, $me['role'] === 'hr' ? ($p['scope'] ?? 'all') : 'team') as $e) {
        if (!empty($p['dept']) && $e['dept'] !== $p['dept']) continue; if (!empty($p['status']) && $e['status'] !== $p['status']) continue;
        if ($needle !== '' && !str_contains(strtolower($e['name'] . ' ' . $e['id'] . ' ' . $e['designation'] . ' ' . $e['email']), $needle)) continue;
        $out[] = brief($e) + ['email' => $e['email'], 'phone' => $e['phone'], 'joinedOn' => $e['joinedOn'], 'status' => $e['status'], 'type' => $e['type'], 'managerName' => emp($e['managerId'])['name'] ?? '—', 'today' => dayInfo($e, $t, $idx)['status']];
    }
    return $out;
});
route('GET', '/employees/:id', function (array $p) {
    $me = need(); $id = $p['id'] ?: $me['empId']; $e = emp($id) ?? fail('Employee not found.', 404);
    if (!canSee($me, $id)) fail('You can only view your own record or your team’s.', 403);
    $e += ['manager' => brief(emp($e['managerId'])), 'reports' => array_map('brief', teamOf($id)), 'balances' => balances($e)];
    if ($me['role'] !== 'hr' && $me['empId'] !== $id) unset($e['salary'], $e['bank'], $e['pan'], $e['uan'], $e['dob'], $e['address']);
    return $e;
});
route('POST', '/employees', function (array $p) {
    $me = need('hr'); foreach (['name', 'dept', 'designation', 'joinedOn'] as $k) if (empty($p[$k])) fail('Name, department, designation and joining date are required.');
    $id = nextId('employees', 'CB', 1000); $basic = max(10000, (int) ($p['basic'] ?? 24000)); $s = structure($basic); $tds = $basic >= 80000 ? 10 : ($basic >= 55000 ? 7.5 : ($basic >= 34000 ? 3 : 0));
    $email = !empty($p['email']) ? strtolower($p['email']) : preg_replace('/\s+/', '.', trim(preg_replace('/[^a-z ]/', '', strtolower($p['name'])))) . '@careerbuddha.in';
    if (one('SELECT id FROM employees WHERE email = ?', [$email])) $email = strtolower($id) . '.' . $email;
    run('INSERT INTO employees (id, name, gender, dept, designation, grade, manager_id, email, phone, joined_on, emp_type, location, dob, basic, hra, special, incentive, tds_rate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [$id, $p['name'], $p['gender'] ?? 'F', $p['dept'], $p['designation'], $p['grade'] ?? 'AC', ($p['managerId'] ?? '') ?: null, $email, $p['phone'] ?? '', $p['joinedOn'], $p['type'] ?? 'Permanent', $p['location'] ?? 'Bengaluru', $p['dob'] ?? '', $s['basic'], $s['hra'], $s['special'], $s['incentive'], $tds]);
    run('INSERT INTO users (id, employee_id, login, name, role, password_hash) VALUES (?,?,?,?,?,?)', [$id, $id, strtolower($id), $p['name'], $p['dept'] === 'Human Resources' ? 'hr' : 'employee', password_hash(cfg('initial_password', 'welcome@123'), PASSWORD_DEFAULT)]);
    audit($me, 'Employee added', "$id {$p['name']} — {$p['designation']}, {$p['dept']}"); return emps(true)[$id];
});
route('PUT', '/employees/:id', function (array $p) {
    $me = need(); $e = emp($p['id']) ?? fail('Employee not found.', 404); $hr = $me['role'] === 'hr';
    if (!$hr && $me['empId'] !== $e['id']) fail('You can only edit your own profile.', 403);
    $map = ['phone' => 'phone', 'address' => 'address', 'emergencyName' => 'emergency_name', 'emergencyRelation' => 'emergency_relation', 'emergencyPhone' => 'emergency_phone'];
    if ($hr) $map += ['name' => 'name', 'dept' => 'dept', 'designation' => 'designation', 'managerId' => 'manager_id', 'email' => 'email', 'status' => 'status', 'type' => 'emp_type', 'location' => 'location', 'joinedOn' => 'joined_on', 'dob' => 'dob', 'pan' => 'pan', 'uan' => 'uan', 'bankName' => 'bank_name', 'bankAccount' => 'bank_account', 'bankIfsc' => 'bank_ifsc'];
    $set = []; $val = []; foreach ($map as $k => $col) if (array_key_exists($k, $p)) { $set[] = "$col = ?"; $val[] = $k === 'managerId' ? ($p[$k] ?: null) : $p[$k]; }
    if ($hr && !empty($p['basic'])) { foreach (structure((int) $p['basic']) as $col => $v) { $set[] = "$col = ?"; $val[] = $v; } }
    if ($set) run('UPDATE employees SET ' . implode(', ', $set) . ' WHERE id = ?', [...$val, $e['id']]);
    if ($hr && isset($p['name'])) run('UPDATE users SET name = ? WHERE employee_id = ?', [$p['name'], $e['id']]);
    if ($hr && isset($p['status'])) run('UPDATE users SET active = ? WHERE employee_id = ?', [$p['status'] === 'Inactive' ? 0 : 1, $e['id']]);
    audit($me, 'Employee record updated', $e['id'] . ' ' . $e['name']); return emps(true)[$e['id']];
});

/* ── attendance: portal check-in / out and supervisor manual check-in ── */
route('GET', '/attendance/today', function () { $me = need(); $e = emp($me['empId']); $t = today(); return $e ? dayInfo($e, $t, attIdx($t, $t)) + ['shift' => setting('shift')] : null; });
route('POST', '/attendance/punch', function () {
    $me = need(); $e = emp($me['empId']) ?? fail('No employee record is linked to this login.'); $t = today(); $now = nowTime();
    $r = one('SELECT * FROM attendance WHERE employee_id = ? AND work_date = ?', [$e['id'], $t]);
    if (!$r) run("INSERT INTO attendance (employee_id, work_date, check_in, source) VALUES (?,?,?,'portal')", [$e['id'], $t, $now]);
    elseif (!$r['check_out']) run('UPDATE attendance SET check_out = ? WHERE employee_id = ? AND work_date = ?', [max($now, $r['check_in']), $e['id'], $t]);
    else fail('You have already checked out for today.');
    return dayInfo($e, $t, attIdx($t, $t));
});
route('GET', '/attendance/month', function (array $p) {
    $me = need(); $id = ($p['empId'] ?? '') ?: $me['empId']; $e = emp($id) ?? fail('Employee not found.', 404); if (!canSee($me, $id)) fail('Not allowed.', 403);
    $m = ($p['month'] ?? '') ?: ym(today()); $idx = attIdx("$m-01", monthEnd($m)); $days = array_map(fn($d) => dayInfo($e, $d, $idx), dateRange("$m-01", monthEnd($m)));
    $c = fn(string $s) => count(array_filter($days, fn($x) => $x['status'] === $s)); $worked = array_filter($days, fn($x) => !empty($x['hours']));
    return ['employee' => brief($e), 'month' => $m, 'days' => $days, 'summary' => ['present' => $c('Present'), 'half' => $c('Half Day'), 'leave' => $c('On Leave'), 'absent' => $c('Absent'), 'late' => count(array_filter($days, fn($x) => !empty($x['late']))),
        'manual' => count(array_filter($days, fn($x) => ($x['source'] ?? '') === 'Manual')), 'avgHours' => $worked ? sumBy($worked, fn($x) => $x['hours']) / count($worked) : 0]];
});
route('GET', '/attendance/daily', function (array $p) {
    $me = need('supervisor', 'hr'); $d = ($p['date'] ?? '') ?: today(); $idx = attIdx($d, $d); $scope = $me['role'] === 'hr' ? 'all' : 'team'; $rows = [];
    foreach (scopeEmps($me, $scope) as $e) if ($e['joinedOn'] <= $d) $rows[] = brief($e) + dayInfo($e, $d, $idx);
    return ['date' => $d, 'working' => isWork($d), 'holiday' => holidays()[$d] ?? '', 'rows' => $rows];
});
route('POST', '/attendance/manual', function (array $p) {
    $me = need('supervisor', 'hr'); $e = emp($p['empId'] ?? null) ?? fail('Employee not found.', 404);
    if ($me['role'] !== 'hr' && !manages($me, $e['id'])) fail('You can record attendance only for your own team.', 403);
    $d = ($p['date'] ?? '') ?: today(); $in = $p['in'] ?? ''; $out = ($p['out'] ?? '') ?: null; $note = trim((string) ($p['note'] ?? ''));
    if ($d > today()) fail('Attendance cannot be recorded for a future date.'); if ($d < addDays(today(), -31) && $me['role'] !== 'hr') fail('Entries older than 31 days need HR.');
    if (!preg_match('/^\d\d:\d\d$/', $in)) fail('Enter the check-in time.'); if ($out && $out <= $in) fail('Check-out must be after check-in.'); if (mb_strlen($note) < 4) fail('Add a short reason — it is kept in the audit trail.');
    $by = $me['empId'] ?: null;
    if (one('SELECT 1 x FROM attendance WHERE employee_id = ? AND work_date = ?', [$e['id'], $d])) run("UPDATE attendance SET check_in = ?, check_out = ?, source = 'manual', recorded_by = ?, note = ? WHERE employee_id = ? AND work_date = ?", [$in, $out, $by, $note, $e['id'], $d]);
    else run("INSERT INTO attendance (employee_id, work_date, check_in, check_out, source, recorded_by, note) VALUES (?,?,?,?,'manual',?,?)", [$e['id'], $d, $in, $out, $by, $note]);
    audit($me, 'Manual check-in recorded', "{$e['id']} {$e['name']} — " . fmtDate($d) . ', ' . time12($in) . ($out ? '–' . time12($out) : '') . " · $note"); return dayInfo($e, $d, attIdx($d, $d));
});

/* ── leave: apply → manager approves / rejects → balances and attendance follow ── */
route('GET', '/leaves/balances', function (array $p) { $me = need(); $id = ($p['empId'] ?? '') ?: $me['empId']; if (!$id) return []; if (!canSee($me, $id)) fail('Not allowed.', 403); $e = emp($id); return $e ? balances($e) : []; });
route('GET', '/leaves', function (array $p) {
    $me = need(); $s = $p['scope'] ?? 'mine'; $ids = array_flip(array_column(scopeEmps($me, $s === 'mine' ? 'self' : $s), 'id')); $rows = [];
    foreach (q('SELECT * FROM leave_requests ORDER BY from_date DESC') as $l) if (isset($ids[$l['employee_id']]) && (empty($p['status']) || $l['status'] === $p['status'])) $rows[] = $l;
    usort($rows, fn($a, $b) => [$a['status'] === 'Pending' ? 0 : 1, $b['from_date']] <=> [$b['status'] === 'Pending' ? 0 : 1, $a['from_date']]);
    return array_map('leaveRow', array_slice($rows, 0, 400));
});
route('POST', '/leaves', function (array $p) {
    $me = need(); $e = emp($me['empId']) ?? fail('No employee record is linked to this login.'); $type = $p['type'] ?? ''; $from = $p['from'] ?? ''; $to = $p['to'] ?? ''; $reason = trim((string) ($p['reason'] ?? ''));
    if (!$type || !$from || !$to) fail('Choose a leave type and dates.'); if ($to < $from) fail('The end date is before the start date.'); if (mb_strlen($reason) < 4) fail('Please add a reason for your manager.');
    $days = count(workdays($from, $to)); if (!$days) fail('Those dates fall on a weekend or holiday.');
    if (one("SELECT id FROM leave_requests WHERE employee_id = ? AND status IN ('Pending','Approved') AND from_date <= ? AND to_date >= ?", [$e['id'], $to, $from])) fail('You already have leave on one of those dates.');
    $b = current(array_filter(balances($e), fn($x) => $x['type'] === $type)) ?: fail('Unknown leave type.');
    if ($days > $b['balance'] - $b['pending']) fail('Only ' . ($b['balance'] - $b['pending']) . ' day(s) of ' . $b['name'] . ' available.');
    $id = nextId('leave_requests', 'LV', 5000);
    run("INSERT INTO leave_requests (id, employee_id, leave_type, from_date, to_date, days, reason, status, applied_on, approver_id) VALUES (?,?,?,?,?,?,?,'Pending',?,?)", [$id, $e['id'], $type, $from, $to, $days, $reason, today(), $e['managerId']]);
    return leaveRow(one('SELECT * FROM leave_requests WHERE id = ?', [$id]));
});
route('POST', '/leaves/:id/cancel', function (array $p) {
    $me = need(); $l = one('SELECT * FROM leave_requests WHERE id = ?', [$p['id']]); if (!$l || $l['employee_id'] !== $me['empId']) fail('Request not found.', 404);
    if ($l['status'] !== 'Pending') fail('Only pending requests can be withdrawn.'); run("UPDATE leave_requests SET status = 'Cancelled', decided_on = ? WHERE id = ?", [today(), $l['id']]);
    return leaveRow(one('SELECT * FROM leave_requests WHERE id = ?', [$l['id']]));
});
route('POST', '/leaves/:id/decision', function (array $p) {
    $me = need('supervisor', 'hr'); $l = one('SELECT * FROM leave_requests WHERE id = ?', [$p['id']]) ?? fail('Request not found.', 404); $dec = $p['decision'] ?? ''; $cm = trim((string) ($p['comment'] ?? ''));
    if ($me['role'] !== 'hr' && !manages($me, $l['employee_id'])) fail('Only the reporting manager or HR can decide this request.', 403);
    if ($l['status'] !== 'Pending') fail('This request was already ' . strtolower($l['status']) . '.'); if (!in_array($dec, ['Approved', 'Rejected'], true)) fail('Invalid decision.');
    if ($dec === 'Rejected' && mb_strlen($cm) < 4) fail('Add a note so the employee knows why.');
    run('UPDATE leave_requests SET status = ?, comment = ?, decided_on = ?, decided_by = ? WHERE id = ?', [$dec, $cm, today(), $me['name'], $l['id']]); approvedLeaves(true); $e = emp($l['employee_id']);
    audit($me, 'Leave ' . strtolower($dec), "{$e['id']} {$e['name']} — " . ltName($l['leave_type']) . ", {$l['days']} day" . ($l['days'] > 1 ? 's' : '')); return leaveRow(one('SELECT * FROM leave_requests WHERE id = ?', [$l['id']]));
});

/* ── payroll and payslips ── */
route('GET', '/payslips', function (array $p) {
    $me = need(); $id = ($p['empId'] ?? '') ?: $me['empId']; if ($me['role'] !== 'hr' && $me['empId'] !== $id) fail('Payslips are visible only to the employee and HR.', 403);
    return array_map('slipRow', q('SELECT * FROM payslips WHERE employee_id = ? ' . ($me['role'] === 'hr' ? '' : "AND status = 'Published' ") . 'ORDER BY pay_month DESC', [$id]));
});
route('GET', '/payslips/:month', function (array $p) {
    $me = need(); $id = ($p['empId'] ?? '') ?: $me['empId']; if ($me['role'] !== 'hr' && $me['empId'] !== $id) fail('Payslips are visible only to the employee and HR.', 403);
    $s = one('SELECT * FROM payslips WHERE employee_id = ? AND pay_month = ?', [$id, $p['month']]); if (!$s || ($me['role'] !== 'hr' && $s['status'] !== 'Published')) fail('No payslip for that month.', 404); return slipRow($s);
});
route('GET', '/payroll/runs', function () {
    need('hr'); $cur = ym(today()); $runs = array_column(q('SELECT * FROM payroll_runs'), null, 'pay_month'); $months = array_keys($runs); rsort($months); $months = array_values(array_unique([$cur, ...$months])); $out = [];
    foreach ($months as $m) { $t = one('SELECT COUNT(*) c, COALESCE(SUM(gross),0) g, COALESCE(SUM(deductions),0) d, COALESCE(SUM(net),0) n FROM payslips WHERE pay_month = ?', [$m]); $r = $runs[$m] ?? null;
        $out[] = ['month' => $m, 'status' => $r['status'] ?? 'Not Started', 'processedOn' => $r['processed_on'] ?? null, 'by' => $r['processed_by'] ?? '', 'count' => (int) $t['c'], 'gross' => (int) $t['g'], 'ded' => (int) $t['d'], 'net' => (int) $t['n'], 'eligible' => count(activeFor($m))]; }
    return $out;
});
$preview = function (string $month): array {
    $saved = q('SELECT * FROM payslips WHERE pay_month = ? ORDER BY employee_id', [$month]); $run = one('SELECT * FROM payroll_runs WHERE pay_month = ?', [$month]);
    if (!$saved) { $idx = attIdx("$month-01", monthEnd($month)); $saved = array_map(fn($e) => payCompute($e, $month, lopFor($e, $month, $idx)), activeFor($month)); }
    $rows = array_map('slipRow', $saved);
    return ['month' => $month, 'status' => $run['status'] ?? 'Not Started', 'rows' => $rows, 'totals' => ['gross' => sumBy($rows, fn($r) => $r['gross']), 'ded' => sumBy($rows, fn($r) => $r['ded']), 'net' => sumBy($rows, fn($r) => $r['net']),
        'pf' => sumBy($rows, fn($r) => $r['deductions']['pf']), 'tds' => sumBy($rows, fn($r) => $r['deductions']['tds']), 'lop' => count(array_filter($rows, fn($r) => $r['lopDays']))]];
};
route('GET', '/payroll/preview', function (array $p) use ($preview) { need('hr'); if (!preg_match('/^\d{4}-\d\d$/', $p['month'] ?? '')) fail('Choose a month.'); return $preview($p['month']); });
route('POST', '/payroll/generate', function (array $p) use ($preview) {
    $me = need('hr'); $m = $p['month'] ?? ''; if (!preg_match('/^\d{4}-\d\d$/', $m)) fail('Choose a month.'); $run = one('SELECT * FROM payroll_runs WHERE pay_month = ?', [$m]);
    if ($run && $run['status'] === 'Published') fail('Payroll for ' . monthName($m) . ' is already published.');
    run('DELETE FROM payslips WHERE pay_month = ?', [$m]); $idx = attIdx("$m-01", monthEnd($m)); $n = 0;
    foreach (activeFor($m) as $e) { saveSlip(payCompute($e, $m, lopFor($e, $m, $idx))); $n++; }
    if ($run) run("UPDATE payroll_runs SET status = 'Draft', processed_on = ?, processed_by = ? WHERE pay_month = ?", [today(), $me['name'], $m]); else run("INSERT INTO payroll_runs (pay_month, status, processed_on, processed_by) VALUES (?, 'Draft', ?, ?)", [$m, today(), $me['name']]);
    audit($me, 'Payroll generated', monthName($m) . " draft — $n payslips"); return $preview($m);
});
route('POST', '/payroll/publish', function (array $p) use ($preview) {
    $me = need('hr'); $m = $p['month'] ?? ''; $run = one('SELECT * FROM payroll_runs WHERE pay_month = ?', [$m]) ?? fail('Generate the payroll first.'); if ($run['status'] === 'Published') fail('Already published.');
    $n = run("UPDATE payslips SET status = 'Published' WHERE pay_month = ?", [$m]); run("UPDATE payroll_runs SET status = 'Published', processed_on = ? WHERE pay_month = ?", [today(), $m]);
    run('INSERT INTO announcements (id, title, body, category, posted_on, posted_by, audience) VALUES (?,?,?,?,?,?,?)', [uniqid('AN'), monthName($m) . ' payslips are now available', 'Payslips for ' . monthName($m) . ' have been published. Open Payslips to view or download yours.', 'Payroll', today(), $me['name'], 'All']);
    audit($me, 'Payroll published', monthName($m) . " — $n payslips"); return $preview($m);
});

/* ── performance reviews ── */
route('GET', '/reviews', function (array $p) {
    $me = need(); $s = $p['scope'] ?? 'mine'; $ids = array_flip(array_column(scopeEmps($me, $s === 'mine' ? 'self' : $s), 'id')); $cy = cycles(); $rows = [];
    foreach (q('SELECT * FROM reviews ORDER BY cycle DESC') as $r) { if (!isset($ids[$r['employee_id']]) || (!empty($p['cycle']) && $r['cycle'] !== $p['cycle'])) continue; $row = reviewRow($r); $c = current(array_filter($cy, fn($x) => $x['key'] === $r['cycle']));
        $rows[] = $row + ['cycleLabel' => $c ? $c['label'] : $r['cycle'], 'cycleRange' => $c ? $c['range'] : '']; }
    usort($rows, fn($a, $b) => [$b['cycle'], $a['employee']['name']] <=> [$a['cycle'], $b['employee']['name']]); $crit = [];
    foreach (CRITERIA as $k => $l) $crit[] = ['key' => $k, 'label' => $l];
    return ['cycles' => array_map(fn($c) => ['key' => $c['key'], 'label' => $c['label'], 'range' => $c['range']], $cy), 'criteria' => $crit, 'rows' => $rows];
});
route('POST', '/reviews/self', function (array $p) {
    $me = need(); $r = one('SELECT * FROM reviews WHERE employee_id = ? AND cycle = ?', [$me['empId'], $p['cycle'] ?? '']) ?? fail('No review is open for you in this cycle.', 404); $note = trim((string) ($p['note'] ?? ''));
    if ($r['status'] !== 'Self Review') fail('Your self-assessment was already submitted.'); if (mb_strlen($note) < 20) fail('Write at least a couple of sentences about your quarter.');
    run("UPDATE reviews SET self_note = ?, status = 'Manager Review' WHERE id = ?", [$note, $r['id']]); return reviewRow(one('SELECT * FROM reviews WHERE id = ?', [$r['id']]));
});
route('POST', '/reviews/rate', function (array $p) {
    $me = need('supervisor', 'hr'); $r = one('SELECT * FROM reviews WHERE employee_id = ? AND cycle = ?', [$p['empId'] ?? '', $p['cycle'] ?? '']) ?? fail('Review not found.', 404);
    if ($me['role'] !== 'hr' && !manages($me, $r['employee_id'])) fail('Only the reporting manager or HR can rate this review.', 403); $sc = [];
    foreach (CRITERIA as $k => $label) { $v = $p[$k] ?? null; if (!is_numeric($v) || $v < 0 || $v > 100) fail("Enter a 0–100 score for $label."); $sc[] = (int) round((float) $v); }
    run("UPDATE reviews SET score_delivery = ?, score_compliance = ?, score_collab = ?, score_quality = ?, overall = ?, manager_note = ?, status = 'Completed', reviewed_on = ?, reviewer_id = ? WHERE id = ?", [...$sc, (int) round(array_sum($sc) / 4), $p['note'] ?? '', today(), $me['empId'] ?: $r['reviewer_id'], $r['id']]);
    $out = reviewRow(one('SELECT * FROM reviews WHERE id = ?', [$r['id']])); audit($me, 'Performance review completed', "{$out['employee']['id']} {$out['employee']['name']} — {$out['overall']}%"); return $out;
});

/* ── targets & goals ── */
route('GET', '/goals', function (array $p) {
    $me = need(); $s = $p['scope'] ?? 'mine'; $m = ($p['month'] ?? '') ?: lastYM(); $cur = ym(today()); $ids = array_flip(array_column(scopeEmps($me, $s === 'mine' ? 'self' : $s), 'id')); $rows = []; $hist = [];
    foreach (q('SELECT * FROM goals WHERE goal_month = ?', [$m]) as $g) if (isset($ids[$g['employee_id']])) { $r = goalRow($g); $rows[] = $r + ['employee' => brief(emp($g['employee_id'])), 'pct' => pct($r['achieved'], $r['target'])]; }
    usort($rows, fn($a, $b) => $a['kind'] === $b['kind'] ? $b['pct'] <=> $a['pct'] : ($a['kind'] === 'revenue' ? -1 : 1));
    if ($s === 'mine' && $me['empId']) foreach ([5, 4, 3, 2, 1, 0] as $k) { $mm = addMonths($cur, -$k); $g = revGoal($me['empId'], $mm); $hist[] = ['month' => $mm, 'label' => mon3($mm), 'pct' => $g ? pct($g['achieved'], $g['target']) : 0, 'target' => $g['target'] ?? 0, 'achieved' => $g['achieved'] ?? 0]; }
    return ['month' => $m, 'months' => array_map(fn($k) => addMonths($cur, -$k), [0, 1, 2, 3, 4, 5]), 'rows' => $rows, 'history' => $hist];
});
route('POST', '/goals', function (array $p) {
    $me = need(); $g = !empty($p['id']) ? one('SELECT * FROM goals WHERE id = ?', [$p['id']]) : null;
    if ($g) {
        if ($g['employee_id'] !== $me['empId'] && $me['role'] !== 'hr' && !manages($me, $g['employee_id'])) fail('Not allowed.', 403);
        if (isset($p['achieved'])) run('UPDATE goals SET achieved = ? WHERE id = ?', [max(0, (int) $p['achieved']), $g['id']]);
        if ($me['role'] !== 'employee') { if (!empty($p['target'])) run('UPDATE goals SET target = ? WHERE id = ?', [(int) $p['target'], $g['id']]); if (!empty($p['title'])) run('UPDATE goals SET title = ? WHERE id = ?', [$p['title'], $g['id']]); }
        return goalRow(one('SELECT * FROM goals WHERE id = ?', [$g['id']]));
    }
    need('supervisor', 'hr'); $eid = $p['empId'] ?? ''; if ($me['role'] !== 'hr' && !manages($me, $eid)) fail('You can set goals only for your team.', 403);
    if (empty($p['title']) || (int) ($p['target'] ?? 0) <= 0) fail('Give the goal a title and a target.'); $id = nextId('goals', 'G', 7000); $unit = $p['unit'] ?? '';
    run('INSERT INTO goals (id, employee_id, goal_month, title, unit, target, achieved, kind) VALUES (?,?,?,?,?,?,?,?)', [$id, $eid, ($p['month'] ?? '') ?: ym(today()), $p['title'], $unit, (int) $p['target'], (int) ($p['achieved'] ?? 0), $unit === '₹' && preg_match('/revenue|billing/i', $p['title']) ? 'revenue' : 'kpi']);
    return goalRow(one('SELECT * FROM goals WHERE id = ?', [$id]));
});

/* ── information sharing, lead capture ── */
route('GET', '/announcements', fn() => array_map('annRow', q('SELECT * FROM announcements ORDER BY pinned DESC, posted_on DESC')));
route('POST', '/announcements', function (array $p) {
    $me = need('hr', 'supervisor'); if (empty($p['title']) || empty($p['body'])) fail('Add a title and a message.'); $id = uniqid('AN');
    run('INSERT INTO announcements (id, title, body, category, posted_on, posted_by, audience, pinned) VALUES (?,?,?,?,?,?,?,?)', [$id, $p['title'], $p['body'], ($p['category'] ?? '') ?: 'General', today(), $me['name'], ($p['audience'] ?? '') ?: 'All', empty($p['pinned']) ? 0 : 1]);
    audit($me, 'Announcement posted', $p['title']); return annRow(one('SELECT * FROM announcements WHERE id = ?', [$id]));
});
route('DELETE', '/announcements/:id', function (array $p) { need('hr'); run('DELETE FROM announcements WHERE id = ?', [$p['id']]); return true; });
route('POST', '/leads', function (array $p) {
    if (empty($p['name']) || !filter_var($p['email'] ?? '', FILTER_VALIDATE_EMAIL) || empty($p['phone'])) fail('Please share your name, a valid email and a phone number.'); $id = nextId('leads', 'LD', 2400);
    run("INSERT INTO leads (id, name, company, email, phone, service, message, source, status, created_on) VALUES (?,?,?,?,?,?,?,?,'New',?)", [$id, mb_substr($p['name'], 0, 120), mb_substr(($p['company'] ?? '') ?: '—', 0, 120), $p['email'], mb_substr($p['phone'], 0, 30), ($p['service'] ?? '') ?: 'General enquiry', mb_substr($p['message'] ?? '', 0, 2000), ($p['source'] ?? '') ?: 'Website form', today()]);
    audit(null, 'Lead captured', "{$p['name']} — " . (($p['company'] ?? '') ?: '—')); return ['id' => $id];
}, true);
route('GET', '/leads', function () { need('hr'); return array_map('leadRow', q('SELECT * FROM leads ORDER BY created_on DESC, id DESC')); });
route('PUT', '/leads/:id', function (array $p) {
    $me = need('hr'); $l = one('SELECT * FROM leads WHERE id = ?', [$p['id']]) ?? fail('Lead not found.', 404);
    if (!empty($p['status'])) { run('UPDATE leads SET status = ? WHERE id = ?', [$p['status'], $l['id']]); if ($p['status'] !== $l['status']) audit($me, 'Lead moved to ' . $p['status'], "{$l['name']} — {$l['company']}"); }
    if (isset($p['owner'])) run('UPDATE leads SET owner = ? WHERE id = ?', [$p['owner'], $l['id']]);
    if (!empty($p['note'])) run('INSERT INTO lead_notes (id, lead_id, noted_on, noted_by, note) VALUES (?,?,?,?,?)', [uniqid('n', true), $l['id'], today(), $me['name'], mb_substr($p['note'], 0, 250)]);
    return leadRow(one('SELECT * FROM leads WHERE id = ?', [$l['id']]));
});
route('GET', '/mandates', fn() => array_map(fn($m) => ['id' => $m['id'], 'title' => $m['title'], 'sector' => $m['sector'], 'location' => $m['location'], 'exp' => $m['experience'], 'openings' => (int) $m['openings'], 'type' => $m['mandate_type']], q('SELECT * FROM mandates ORDER BY id')), true);
route('GET', '/documents', function (array $p) {
    $me = need(); $id = ($p['empId'] ?? '') ?: $me['empId']; if ($me['role'] !== 'hr' && $me['empId'] !== $id) fail('Not allowed.', 403); $e = emp($id); if (!$e) return []; $fy = (int) substr(today(), 0, 4); $j = $e['joinedOn'];
    $docs = [['Offer Letter', 'Employment', $j, '184 KB'], ['Appointment Letter', 'Employment', addDays($j, 7), '212 KB'], ['PAN Card', 'KYC', addDays($j, 2), '96 KB'], ['Aadhaar (masked)', 'KYC', addDays($j, 2), '118 KB'], ['Form 16 — FY ' . ($fy - 1) . '-' . substr((string) $fy, 2), 'Tax', "$fy-06-12", '240 KB'], ['Group Mediclaim e-card', 'Benefits', "$fy-04-03", '75 KB'], ['Code of Conduct — signed', 'Policy', addDays($j, 1), '330 KB']];
    $out = []; foreach ($docs as $i => $d) if ($d[2] <= today()) $out[] = ['id' => "DOC$i", 'name' => $d[0], 'category' => $d[1], 'date' => $d[2], 'size' => $d[3]]; usort($out, fn($a, $b) => $b['date'] <=> $a['date']); return $out;
});
route('GET', '/tickets', function () { $me = need(); return array_map('ticketRow', $me['role'] === 'hr' ? q('SELECT * FROM tickets ORDER BY raised_on DESC') : q('SELECT * FROM tickets WHERE employee_id = ? ORDER BY raised_on DESC', [$me['empId']])); });
route('POST', '/tickets', function (array $p) {
    $me = need(); if (empty($p['subject']) || empty($p['message'])) fail('Add a subject and a few details.'); $id = nextId('tickets', 'HS', 1042);
    run("INSERT INTO tickets (id, employee_id, subject, category, status, raised_on, message) VALUES (?,?,?,?,'Open',?,?)", [$id, $me['empId'], $p['subject'], ($p['category'] ?? '') ?: 'General', today(), $p['message']]); return ticketRow(one('SELECT * FROM tickets WHERE id = ?', [$id]));
});

/* ── MIS reports ── */
route('GET', '/reports/mis', function () {
    need('hr'); $t = today(); $cur = ym($t); $lm = lastYM(); $E = array_values(emps()); $byId = emps(); $r1 = fn(float $v) => round($v * 10) / 10;
    $days = array_slice(workdays(addDays($t, -34), addDays($t, -1)), -20); $idx = attIdx(min($days[0] ?? $t, "$lm-01"), $t); $daily = [];
    foreach ($days as $d) { $el = array_filter($E, fn($e) => $e['joinedOn'] <= $d); $daily[] = ['date' => $d, 'label' => date('j M', strtotime($d)), 'pct' => $r1(count(array_filter($el, fn($e) => isset($idx[$e['id'] . '|' . $d]))) / max(1, count($el)) * 100)]; }
    $mdays = array_values(array_filter(workdays("$lm-01", addDays($t, -1)), fn($d) => ym($d) === $lm)); $recs = array_values(array_filter($idx, fn($r) => ym($r['work_date']) === $lm)); $deptAtt = [];
    foreach (groupBy($E, fn($e) => $e['dept']) as $dept => $list) { $ids = array_flip(array_column($list, 'id')); $deptAtt[] = ['label' => $dept, 'value' => $r1(count(array_filter($recs, fn($r) => isset($ids[$r['employee_id']]))) / max(1, count($list) * count($mdays)) * 100)]; }
    usort($deptAtt, fn($a, $b) => $b['value'] <=> $a['value']); $yr = substr($t, 0, 4); $lv = array_values(array_filter(approvedLeaves(), fn($l) => substr($l['from_date'], 0, 4) === $yr));
    $m6 = array_map(fn($k) => addMonths($cur, -$k), [6, 5, 4, 3, 2, 1]); $pay = [];
    foreach ($m6 as $m) { $s = one('SELECT COUNT(*) c, COALESCE(SUM(gross),0) g, COALESCE(SUM(net),0) n FROM payslips WHERE pay_month = ?', [$m]); $pay[] = ['month' => $m, 'label' => mon3($m), 'gross' => (int) $s['g'], 'net' => (int) $s['n'], 'count' => (int) $s['c']]; }
    $last = q('SELECT * FROM payslips WHERE pay_month = ?', [$lm]); $deptPay = [];
    foreach (groupBy($last, fn($s) => $byId[$s['employee_id']]['dept'] ?? '—') as $dept => $v) $deptPay[] = ['label' => $dept, 'value' => (int) sumBy($v, fn($x) => $x['gross'])]; usort($deptPay, fn($a, $b) => $b['value'] <=> $a['value']);
    $g = q("SELECT * FROM goals WHERE goal_month = ? AND kind = 'revenue'", [$lm]); $deptTgt = [];
    foreach (groupBy($g, fn($x) => $byId[$x['employee_id']]['dept'] ?? '—') as $dept => $v) { $tg = (int) sumBy($v, fn($x) => $x['target']); $ac = (int) sumBy($v, fn($x) => $x['achieved']); $deptTgt[] = ['label' => $dept, 'value' => pct($ac, $tg), 'target' => $tg, 'achieved' => $ac]; }
    usort($deptTgt, fn($a, $b) => $b['value'] <=> $a['value']); $leads = q('SELECT status, source FROM leads'); $lim = lateLimit(); $c = cycles()[1];
    $rv = q("SELECT overall FROM reviews WHERE cycle = ? AND status = 'Completed'", [$c['key']]); $onLeaveDays = 0; foreach ($mdays as $d) foreach ($E as $e) if (leaveOn($e['id'], $d)) $onLeaveDays++;
    $qs = array_map(fn($o) => quarter($cur, $o), [-5, -4, -3, -2, -1, 0]);
    return ['generatedOn' => $t, 'month' => $lm,
        'headcount' => ['total' => count($E), 'byDept' => countBy($E, fn($e) => $e['dept']), 'byGrade' => array_slice(countBy($E, fn($e) => $e['designation']), 0, 7), 'byLocation' => countBy($E, fn($e) => $e['location']), 'gender' => ['F' => count(array_filter($E, fn($e) => $e['gender'] === 'F')), 'M' => count(array_filter($E, fn($e) => $e['gender'] === 'M'))], 'byType' => countBy($E, fn($e) => $e['type']),
            'joiners' => array_map(fn($q) => ['label' => str_replace(' FY', ' ’', $q['label']), 'value' => count(array_filter($E, fn($e) => $e['joinedOn'] >= $q['from'] && $e['joinedOn'] <= $q['to']))], $qs)],
        'attendance' => ['daily' => $daily, 'avg' => $daily ? $r1(sumBy($daily, fn($d) => $d['pct']) / count($daily)) : 0, 'byDept' => $deptAtt, 'late' => count(array_filter($recs, function ($r) use ($lim) { [$h, $m] = array_map('intval', explode(':', $r['check_in'])); return $h * 60 + $m > $lim; })),
            'manual' => count(array_filter($recs, fn($r) => $r['source'] === 'manual')), 'punches' => count($recs), 'absentDays' => count($E) * count($mdays) - count($recs) - $onLeaveDays],
        'leave' => ['byType' => array_map(fn($ty) => ['label' => $ty['name'], 'value' => (int) sumBy(array_filter($lv, fn($l) => $l['leave_type'] === $ty['code']), fn($l) => $l['days'])], leaveTypes()), 'totalDays' => (int) sumBy($lv, fn($l) => $l['days']), 'pending' => (int) one("SELECT COUNT(*) c FROM leave_requests WHERE status = 'Pending'")['c'], 'requests' => count($lv),
            'byMonth' => array_map(fn($m) => ['label' => mon3($m), 'value' => (int) sumBy(array_filter($lv, fn($l) => ym($l['from_date']) === $m), fn($l) => $l['days'])], [...$m6, $cur])],
        'payroll' => ['byMonth' => $pay, 'last' => $pay[5], 'byDept' => $deptPay, 'pf' => (int) sumBy($last, fn($s) => $s['pf']), 'tds' => (int) sumBy($last, fn($s) => $s['tds']), 'pt' => (int) sumBy($last, fn($s) => $s['pt'])],
        'targets' => ['trend' => trend($lm, 6), 'byDept' => $deptTgt, 'target' => (int) sumBy($g, fn($x) => $x['target']), 'achieved' => (int) sumBy($g, fn($x) => $x['achieved']), 'above' => count(array_filter($g, fn($x) => $x['achieved'] >= $x['target'])), 'count' => count($g)],
        'leads' => ['byStatus' => array_map(fn($s) => ['label' => $s, 'value' => count(array_filter($leads, fn($l) => $l['status'] === $s))], ['New', 'Contacted', 'Qualified', 'Proposal', 'Won', 'Lost']), 'bySource' => countBy($leads, fn($l) => $l['source']), 'total' => count($leads), 'won' => count(array_filter($leads, fn($l) => $l['status'] === 'Won'))],
        'reviews' => ['cycle' => $c['label'], 'avg' => $rv ? (int) round(sumBy($rv, fn($x) => $x['overall']) / count($rv)) : 0, 'bands' => array_map(fn($b) => ['label' => $b[0], 'value' => count(array_filter($rv, fn($x) => $x['overall'] >= $b[1] && $x['overall'] < $b[2]))], [['90%+', 90, 101], ['80–89%', 80, 90], ['70–79%', 70, 80], ['Below 70%', 0, 70]])]];
});

/* ── settings, audit trail, notifications ── */
route('GET', '/settings', function () {
    need(); $h = []; foreach (holidays() as $d => $n) $h[] = ['date' => $d, 'name' => $n];
    return ['settings' => ['company' => setting('company'), 'shift' => setting('shift'), 'fyStartMonth' => (int) (setting('fyStartMonth') ?: 1), 'leaveTypes' => array_map(fn($t) => ['code' => $t['code'], 'name' => $t['name'], 'days' => (int) $t['days']], leaveTypes())], 'holidays' => $h, 'roles' => null];
});
route('PUT', '/settings', function (array $p) {
    $me = need('hr'); $put = function (string $k, mixed $v) { run('DELETE FROM settings WHERE name = ?', [$k]); run('INSERT INTO settings (name, value) VALUES (?, ?)', [$k, json_encode($v, JSON_UNESCAPED_UNICODE)]); };
    if (!empty($p['company'])) $put('company', array_merge(setting('company') ?? [], array_intersect_key($p['company'], array_flip(['name', 'city', 'email', 'phone', 'address', 'tagline']))));
    if (!empty($p['shift'])) $put('shift', ['start' => $p['shift']['start'], 'end' => $p['shift']['end'], 'graceMins' => (int) $p['shift']['graceMins']]);
    if (!empty($p['fyStartMonth'])) $put('fyStartMonth', (int) $p['fyStartMonth']);
    audit($me, 'Settings updated', implode(', ', array_keys($p))); return true;
});
route('GET', '/audit', function () { need('hr'); return array_map(fn($a) => ['ts' => $a['logged_at'], 'user' => $a['user_name'], 'action' => $a['action'], 'detail' => $a['detail']], q('SELECT * FROM audit_log ORDER BY logged_at DESC, id DESC LIMIT 60')); });
route('GET', '/notifications', function () {
    $me = need(); $out = []; $pl = fn(int $n, string $w) => $n . ' ' . $w . ($n > 1 ? 's' : '');
    if ($me['role'] !== 'employee') { $n = count(array_filter(q("SELECT employee_id FROM leave_requests WHERE status = 'Pending'"), fn($l) => $me['role'] === 'hr' || manages($me, $l['employee_id']))); if ($n) $out[] = ['icon' => 'calendarCheck', 'text' => $pl($n, 'leave request') . ' waiting for approval', 'href' => $me['role'] === 'hr' ? '#/app/hr-leaves' : '#/app/approvals']; }
    if ($me['role'] === 'supervisor') { $n = (int) one("SELECT COUNT(*) c FROM reviews WHERE status = 'Manager Review' AND reviewer_id = ?", [$me['empId']])['c']; if ($n) $out[] = ['icon' => 'bars', 'text' => $pl($n, 'review') . ' ready for your rating', 'href' => '#/app/reviews']; }
    if ($me['role'] === 'hr') { $n = (int) one("SELECT COUNT(*) c FROM leads WHERE status = 'New'")['c']; if ($n) $out[] = ['icon' => 'inbox', 'text' => $pl($n, 'new website lead'), 'href' => '#/app/recruitment']; }
    if ($me['empId']) {
        $d = one("SELECT * FROM leave_requests WHERE employee_id = ? AND decided_on >= ? AND status IN ('Approved','Rejected') ORDER BY decided_on DESC LIMIT 1", [$me['empId'], addDays(today(), -7)]);
        if ($d) $out[] = ['icon' => 'check', 'text' => 'Your ' . ltName($d['leave_type']) . ' request was ' . strtolower($d['status']), 'href' => '#/app/leaves'];
        if (one("SELECT id FROM reviews WHERE employee_id = ? AND status = 'Self Review'", [$me['empId']])) $out[] = ['icon' => 'edit', 'text' => 'Self-assessment for ' . cycles()[0]['label'] . ' is open', 'href' => '#/app/performance'];
    }
    if ($a = one('SELECT title FROM announcements ORDER BY posted_on DESC LIMIT 1')) $out[] = ['icon' => 'megaphone', 'text' => $a['title'], 'href' => '#/app/announcements'];
    return $out;
});
