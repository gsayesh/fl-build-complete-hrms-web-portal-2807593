<?php
/* Career Buddha HRMS — API core: config, PDO, session + CSRF, router, and the HR rules shared by the endpoints. */
declare(strict_types=1);

$CFG = require is_file(__DIR__ . '/../config.php') ? __DIR__ . '/../config.php' : __DIR__ . '/../config.sample.php';
date_default_timezone_set($CFG['timezone'] ?? 'Asia/Kolkata');

class ApiError extends Exception { public function __construct(string $m, public int $status = 400) { parent::__construct($m); } }
function fail(string $m, int $status = 400): never { throw new ApiError($m, $status); }
function cfg(string $k, mixed $d = null): mixed { global $CFG; return $CFG[$k] ?? $d; }

/* ── database (PDO, prepared statements only) ── */
function db(): PDO {
    static $pdo = null;
    if (!$pdo) {
        $pdo = new PDO(cfg('dsn'), cfg('user'), cfg('pass'), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
        $pdo->exec(str_starts_with(cfg('dsn'), 'sqlite') ? 'PRAGMA foreign_keys = ON' : 'SET NAMES utf8mb4');
    }
    return $pdo;
}
function q(string $sql, array $p = []): array { $s = db()->prepare($sql); $s->execute($p); return $s->fetchAll(); }
function one(string $sql, array $p = []): ?array { return q($sql, $p)[0] ?? null; }
function run(string $sql, array $p = []): int { $s = db()->prepare($sql); $s->execute($p); return $s->rowCount(); }
function nextId(string $table, string $prefix, int $floor): string {
    $max = $floor; foreach (q("SELECT id FROM $table") as $r) { $n = (int) substr($r['id'], strlen($prefix)); if ($n > $max) $max = $n; }
    return $prefix . ($max + 1);
}

/* ── dates (ISO strings everywhere, months as YYYY-MM) ── */
function today(): string { return date('Y-m-d'); }
function nowTime(): string { return date('H:i'); }
function ym(string $d): string { return substr($d, 0, 7); }
function addDays(string $d, int $n): string { return date('Y-m-d', strtotime(sprintf('%s %+d day', $d, $n))); }
function addMonths(string $ym, int $n): string { return date('Y-m', strtotime(sprintf('%s-01 %+d month', $ym, $n))); }
function daysIn(string $ym): int { return (int) date('t', strtotime("$ym-01")); }
function monthEnd(string $ym): string { return $ym . '-' . sprintf('%02d', daysIn($ym)); }
function isWeekend(string $d): bool { return (int) date('N', strtotime($d)) >= 6; }
function mon3(string $ym): string { return date('M', strtotime("$ym-01")); }
function monthName(string $ym): string { return date('F Y', strtotime("$ym-01")); }
function fmtDate(string $d): string { return date('j M Y', strtotime($d)); }
function fmtLong(string $d): string { return date('D, j F Y', strtotime($d)); }
function time12(?string $t): string { return $t ? date('g:i A', strtotime("2000-01-01 $t")) : '—'; }
function hoursBetween(?string $a, ?string $b): float { if (!$a || !$b) return 0.0; return max(0, (strtotime("2000-01-01 $b") - strtotime("2000-01-01 $a")) / 3600); }
function dateRange(string $a, string $b): array { $o = []; for ($d = $a; $d <= $b; $d = addDays($d, 1)) $o[] = $d; return $o; }
function holidays(): array { static $h = null; return $h ??= array_column(q('SELECT holiday_date, name FROM holidays ORDER BY holiday_date'), 'name', 'holiday_date'); }
function isWork(string $d): bool { return !isWeekend($d) && !isset(holidays()[$d]); }
function workdays(string $a, string $b): array { return array_values(array_filter(dateRange($a, $b), 'isWork')); }
function setting(string $name): mixed { static $s = null; $s ??= array_column(q('SELECT name, value FROM settings'), 'value', 'name'); return isset($s[$name]) ? json_decode($s[$name], true) : null; }
function quarter(string $ym, int $off = 0): array {
    $start = (int) (setting('fyStartMonth') ?: 1); [$y, $m] = array_map('intval', explode('-', $ym));
    $idx = intdiv(($m - $start + 12) % 12, 3) + $off; $fy = $m >= $start ? $y : $y - 1;
    $fy += (int) floor($idx / 4); $idx = (($idx % 4) + 4) % 4; $months = [];
    for ($i = 0; $i < 3; $i++) $months[] = date('Y-m', mktime(0, 0, 0, $start + $idx * 3 + $i, 1, $fy));
    $yy = substr((string) ($start === 1 ? $fy : $fy + 1), 2); $label = 'Q' . ($idx + 1) . ' FY' . $yy;
    $range = mon3($months[0]) . ' – ' . mon3($months[2]) . ' ' . substr($months[2], 0, 4);
    return ['key' => "FY$yy-Q" . ($idx + 1), 'label' => $label, 'range' => $range, 'months' => $months, 'from' => $months[0] . '-01', 'to' => monthEnd($months[2]), 'full' => "$label ($range)"];
}
function cycles(): array { return array_map(fn($o) => quarter(ym(today()), $o), [0, -1, -2]); }
function lastYM(): string { return addMonths(ym(today()), -1); }
function pct(float|int $a, float|int $b): int { return $b ? (int) round($a / $b * 100) : 0; }
function sumBy(array $rows, callable $f): float|int { return array_sum(array_map($f, $rows)); }
function groupBy(array $rows, callable $f): array { $g = []; foreach ($rows as $r) $g[$f($r)][] = $r; return $g; }

/* ── session, roles ── */
function startSession(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_name('cbhrms');
    session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
    session_start();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(20));
}
function me(): ?array { return $_SESSION['user'] ?? null; }
function need(string ...$roles): array {
    $u = me(); if (!$u) fail('Please sign in to continue.', 401);
    if ($roles && !in_array($u['role'], $roles, true)) fail('You do not have access to this action.', 403);
    return $u;
}
function audit(?array $me, string $action, string $detail): void {
    run('INSERT INTO audit_log (id, logged_at, user_name, action, detail) VALUES (?,?,?,?,?)', [uniqid('a', true), today() . ' ' . nowTime(), $me['name'] ?? 'Website', $action, mb_substr($detail, 0, 250)]);
}

/* ── employees (loaded once per request: an SME directory is a few hundred rows) ── */
function empShape(array $r): array {
    return ['id' => $r['id'], 'name' => $r['name'], 'gender' => $r['gender'], 'dept' => $r['dept'], 'designation' => $r['designation'], 'grade' => $r['grade'], 'managerId' => $r['manager_id'],
        'email' => $r['email'], 'phone' => $r['phone'], 'joinedOn' => $r['joined_on'], 'status' => $r['status'], 'type' => $r['emp_type'], 'location' => $r['location'], 'dob' => $r['dob'], 'pan' => $r['pan'], 'uan' => $r['uan'],
        'bank' => ['name' => $r['bank_name'], 'account' => $r['bank_account'], 'ifsc' => $r['bank_ifsc']], 'address' => $r['address'],
        'emergency' => ['name' => $r['emergency_name'], 'relation' => $r['emergency_relation'], 'phone' => $r['emergency_phone']],
        'salary' => ['basic' => (int) $r['basic'], 'hra' => (int) $r['hra'], 'special' => (int) $r['special'], 'incentive' => (int) $r['incentive'], 'tdsRate' => (float) $r['tds_rate']]];
}
function emps(bool $reload = false): array { static $e = null; if ($e === null || $reload) { $e = []; foreach (q('SELECT * FROM employees ORDER BY id') as $r) $e[$r['id']] = empShape($r); } return $e; }
function emp(?string $id): ?array { return $id ? (emps()[$id] ?? null) : null; }
function teamOf(?string $id): array { return $id ? array_values(array_filter(emps(), fn($e) => $e['managerId'] === $id)) : []; }
function brief(?array $e): ?array { return $e ? ['id' => $e['id'], 'name' => $e['name'], 'dept' => $e['dept'], 'designation' => $e['designation'], 'managerId' => $e['managerId'], 'location' => $e['location']] : null; }
function manages(array $me, string $id): bool { return !empty($me['empId']) && (emp($id)['managerId'] ?? null) === $me['empId']; }
function canSee(array $me, string $id): bool { return $me['role'] === 'hr' || $me['empId'] === $id || manages($me, $id); }
function scopeEmps(array $me, string $scope): array {
    if ($scope === 'all' && $me['role'] === 'hr') return array_values(emps());
    if ($scope === 'team') return $me['role'] === 'hr' ? array_values(emps()) : teamOf($me['empId']);
    return array_values(array_filter([emp($me['empId'])]));
}
function structure(int $basic): array { return ['basic' => $basic, 'hra' => (int) round($basic * 0.4), 'special' => (int) (round($basic / 3 / 100) * 100), 'incentive' => (int) (round($basic / 6 / 500) * 500)]; }

/* ── attendance: punches are stored; leave, holidays, weekly offs and absences are derived ── */
function attIdx(string $from, string $to): array { $i = []; foreach (q('SELECT * FROM attendance WHERE work_date BETWEEN ? AND ?', [$from, $to]) as $r) $i[$r['employee_id'] . '|' . $r['work_date']] = $r; return $i; }
function approvedLeaves(bool $reload = false): array { static $l = null; if ($l === null || $reload) $l = q("SELECT * FROM leave_requests WHERE status = 'Approved'"); return $l; }
function leaveOn(string $id, string $d): ?array { foreach (approvedLeaves() as $l) if ($l['employee_id'] === $id && $l['from_date'] <= $d && $l['to_date'] >= $d) return $l; return null; }
function leaveTypes(): array { static $t = null; return $t ??= q('SELECT code, name, days_per_year AS days FROM leave_types ORDER BY sort_order, code'); }
function ltName(string $code): string { foreach (leaveTypes() as $t) if ($t['code'] === $code) return $t['name']; return $code; }
function lateLimit(): int { $s = setting('shift'); [$h, $m] = array_map('intval', explode(':', $s['start'])); return $h * 60 + $m + (int) $s['graceMins']; }
function dayInfo(array $e, string $d, array $idx): array {
    $r = $idx[$e['id'] . '|' . $d] ?? null; $t = today(); $hol = holidays();
    if ($r) { $h = hoursBetween($r['check_in'], $r['check_out']); [$ih, $im] = array_map('intval', explode(':', $r['check_in']));
        return ['date' => $d, 'status' => $r['check_out'] && $h < 5 ? 'Half Day' : 'Present', 'in' => $r['check_in'], 'out' => $r['check_out'], 'hours' => $h, 'source' => $r['source'] === 'manual' ? 'Manual' : 'Portal',
            'by' => $r['recorded_by'] ? (emp($r['recorded_by'])['name'] ?? 'HR Admin') : '', 'note' => $r['note'] ?? '', 'late' => $ih * 60 + $im > lateLimit()]; }
    if ($d < $e['joinedOn'] || $d > $t) {
        $ahead = ($d > $t && !isWeekend($d) && !isset($hol[$d])) ? leaveOn($e['id'], $d) : null;   // approved leave shows on the calendar ahead of time
        return $ahead ? ['date' => $d, 'status' => 'On Leave', 'note' => ltName($ahead['leave_type'])]
                      : ['date' => $d, 'status' => isWeekend($d) ? 'Weekly Off' : (isset($hol[$d]) ? 'Holiday' : '—'), 'note' => $hol[$d] ?? ''];
    }
    if (isWeekend($d)) return ['date' => $d, 'status' => 'Weekly Off'];
    if (isset($hol[$d])) return ['date' => $d, 'status' => 'Holiday', 'note' => $hol[$d]];
    if ($lv = leaveOn($e['id'], $d)) return ['date' => $d, 'status' => 'On Leave', 'note' => ltName($lv['leave_type'])];
    return ['date' => $d, 'status' => $d === $t ? 'Not In' : 'Absent'];
}

/* ── leave ── */
function balances(array $e): array {
    $yr = substr(today(), 0, 4); $mine = q('SELECT leave_type, status, days FROM leave_requests WHERE employee_id = ? AND from_date BETWEEN ? AND ?', [$e['id'], "$yr-01-01", "$yr-12-31"]); $out = [];
    foreach (leaveTypes() as $t) {
        $ent = substr($e['joinedOn'], 0, 4) === $yr ? (int) round($t['days'] * (13 - (int) substr($e['joinedOn'], 5, 2)) / 12) : (int) $t['days'];
        $used = sumBy(array_filter($mine, fn($l) => $l['leave_type'] === $t['code'] && $l['status'] === 'Approved'), fn($l) => $l['days']);
        $pend = sumBy(array_filter($mine, fn($l) => $l['leave_type'] === $t['code'] && $l['status'] === 'Pending'), fn($l) => $l['days']);
        $out[] = ['type' => $t['code'], 'name' => $t['name'], 'entitled' => $ent, 'used' => (int) $used, 'pending' => (int) $pend, 'balance' => max(0, $ent - (int) $used)];
    }
    return $out;
}
function leaveRow(array $l): array {
    return ['id' => $l['id'], 'empId' => $l['employee_id'], 'type' => $l['leave_type'], 'from' => $l['from_date'], 'to' => $l['to_date'], 'days' => (int) $l['days'], 'reason' => $l['reason'], 'status' => $l['status'],
        'appliedOn' => $l['applied_on'], 'approver' => $l['approver_id'], 'decidedOn' => $l['decided_on'], 'decidedBy' => $l['decided_by'], 'comment' => $l['comment'],
        'typeName' => ltName($l['leave_type']), 'employee' => brief(emp($l['employee_id'])), 'approverName' => emp($l['approver_id'])['name'] ?? 'HR Admin'];
}

/* ── payroll ── */
function payCompute(array $e, string $month, int $lop = 0): array {
    $dim = daysIn($month); $s = $e['salary']; $f = ym($e['joinedOn']) === $month ? ($dim - (int) substr($e['joinedOn'], 8) + 1) / $dim : 1;
    $b = (int) round($s['basic'] * $f); $h = (int) round($s['hra'] * $f); $sp = (int) round($s['special'] * $f); $in = (int) round($s['incentive'] * $f); $gross = $b + $h + $sp + $in;
    $pf = (int) round($b * 0.12); $pt = $gross > 25000 ? 200 : 0; $tds = (int) (round($gross * $s['tdsRate'] / 10000) * 100); $lopAmt = (int) round($gross / $dim * $lop); $ded = $pf + $pt + $tds + $lopAmt;
    return ['employee_id' => $e['id'], 'pay_month' => $month, 'basic' => $b, 'hra' => $h, 'special' => $sp, 'incentive' => $in, 'gross' => $gross, 'pf' => $pf, 'pt' => $pt, 'tds' => $tds, 'lop' => $lopAmt, 'deductions' => $ded, 'net' => $gross - $ded, 'paid_days' => (int) round($dim * $f) - $lop, 'lop_days' => $lop, 'status' => 'Draft'];
}
function lopFor(array $e, string $month, array $idx): int {
    $end = monthEnd($month); $to = $end < today() ? $end : addDays(today(), -1); $n = 0;
    foreach (workdays("$month-01", $to) as $d) if ($d >= $e['joinedOn'] && !isset($idx[$e['id'] . '|' . $d]) && !leaveOn($e['id'], $d)) $n++;
    return $n;
}
function slipRow(array $p): array {
    $e = emp($p['employee_id']);
    return ['empId' => $p['employee_id'], 'month' => $p['pay_month'], 'earnings' => ['basic' => (int) $p['basic'], 'hra' => (int) $p['hra'], 'special' => (int) $p['special'], 'incentive' => (int) $p['incentive']],
        'deductions' => ['pf' => (int) $p['pf'], 'pt' => (int) $p['pt'], 'tds' => (int) $p['tds'], 'lop' => (int) $p['lop']], 'gross' => (int) $p['gross'], 'ded' => (int) $p['deductions'], 'net' => (int) $p['net'],
        'paidDays' => (int) $p['paid_days'], 'lopDays' => (int) $p['lop_days'], 'status' => $p['status'], 'employee' => brief($e), 'bank' => $e['bank'] ?? null, 'pan' => $e['pan'] ?? '', 'uan' => $e['uan'] ?? '', 'joinedOn' => $e['joinedOn'] ?? ''];
}

/* ── reviews, goals ── */
const CRITERIA = ['delivery' => 'Client Delivery', 'compliance' => 'Process Compliance', 'collab' => 'Team Collaboration', 'quality' => 'Quality & TAT'];
function reviewRow(array $r): array {
    $scores = $r['overall'] === null ? null : ['delivery' => (int) $r['score_delivery'], 'compliance' => (int) $r['score_compliance'], 'collab' => (int) $r['score_collab'], 'quality' => (int) $r['score_quality']]; $crit = [];
    foreach (CRITERIA as $k => $label) $crit[] = ['key' => $k, 'label' => $label, 'score' => $scores[$k] ?? null];
    return ['id' => $r['id'], 'empId' => $r['employee_id'], 'cycle' => $r['cycle'], 'reviewer' => $r['reviewer_id'], 'status' => $r['status'], 'scores' => $scores, 'overall' => $r['overall'] === null ? null : (int) $r['overall'],
        'selfNote' => $r['self_note'] ?? '', 'managerNote' => $r['manager_note'] ?? '', 'date' => $r['reviewed_on'], 'employee' => brief(emp($r['employee_id'])), 'reviewerName' => emp($r['reviewer_id'])['name'] ?? '—', 'criteria' => $crit];
}
function goalRow(array $g): array { return ['id' => $g['id'], 'empId' => $g['employee_id'], 'month' => $g['goal_month'], 'title' => $g['title'], 'unit' => $g['unit'], 'target' => (int) $g['target'], 'achieved' => (int) $g['achieved'], 'kind' => $g['kind']]; }
function revGoal(string $id, string $m): ?array { $g = one("SELECT * FROM goals WHERE employee_id = ? AND goal_month = ? AND kind = 'revenue'", [$id, $m]); return $g ? goalRow($g) : null; }
function perfStatus(int $p): string { return $p >= 115 ? 'Excellent' : ($p >= 100 ? 'Good' : ($p >= 90 ? 'On Track' : 'Needs Attention')); }
function trend(string $endYM, int $n): array {
    $out = [];
    for ($k = $n - 1; $k >= 0; $k--) { $m = addMonths($endYM, -$k); $g = q("SELECT target, achieved FROM goals WHERE goal_month = ? AND kind = 'revenue'", [$m]);
        $out[] = ['month' => $m, 'label' => mon3($m), 'pct' => $g ? (int) round(sumBy($g, fn($x) => $x['achieved'] / $x['target'] * 100) / count($g)) : 0]; }
    return $out;
}

/* ── router: "VERB /path/:param" → handler(array $params, ?array $me) ── */
$ROUTES = [];
function route(string $verb, string $path, callable $fn, bool $public = false): void { global $ROUTES; $ROUTES[] = [$verb, $path, $fn, $public]; }
function dispatch(): void {
    global $ROUTES;
    header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
    try {
        startSession();
        $path = $_SERVER['PATH_INFO'] ?? preg_replace('#^.*?index\.php#', '', parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)); $path = '/' . trim((string) $path, '/'); $verb = $_SERVER['REQUEST_METHOD'];
        foreach ($ROUTES as [$v, $tpl, $fn, $public]) {
            if ($v !== $verb || !preg_match('#^' . preg_replace('#:(\w+)#', '(?P<$1>[^/]+)', $tpl) . '$#', $path, $m)) continue;
            $p = $verb === 'GET' ? $_GET : (json_decode(file_get_contents('php://input') ?: '[]', true) ?: []);
            foreach ($m as $k => $val) if (is_string($k)) $p[$k] = $val === 'undefined' ? '' : rawurldecode($val);
            if ($verb !== 'GET' && !$public && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) fail('Your session has expired. Please reload the page.', 419);
            $data = db()->inTransaction() ? $fn($p, me()) : (function () use ($fn, $p) { db()->beginTransaction(); try { $r = $fn($p, me()); db()->commit(); return $r; } catch (Throwable $e) { db()->rollBack(); throw $e; } })();
            echo json_encode(['data' => $data, 'csrf' => $_SESSION['csrf']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); return;
        }
        fail('Unknown endpoint.', 404);
    } catch (ApiError $e) { http_response_code($e->status); echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $e) { error_log('[hrms] ' . $e); http_response_code(500); echo json_encode(['error' => cfg('debug') ? $e->getMessage() : 'Something went wrong on the server.']); }
}
