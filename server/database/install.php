<?php
/* Career Buddha HRMS — installer (command line only).
     php install.php                 create the tables + an HR admin login
     php install.php --demo          also load the 124-employee sample data set (logins use password demo123)
     php install.php --fresh --demo  drop existing tables first
     php install.php --admin-password=Secret123   choose the hradmin password                                   */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../src/lib.php';
$opt = getopt('', ['demo', 'fresh', 'admin-password::']); $sqlite = str_starts_with(cfg('dsn'), 'sqlite'); $pdo = db();
$tables = ['settings', 'leave_types', 'holidays', 'employees', 'users', 'attendance', 'leave_requests', 'payroll_runs', 'payslips', 'reviews', 'goals', 'announcements', 'leads', 'lead_notes', 'mandates', 'tickets', 'audit_log'];
if (isset($opt['fresh'])) foreach ($tables as $t) $pdo->exec("DROP TABLE IF EXISTS $t");

$sql = preg_replace('/--.*$/m', '', file_get_contents(__DIR__ . '/schema.sql'));
if ($sqlite) $sql = str_replace(' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4', '', $sql);
foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
    try { $pdo->exec($stmt); } catch (PDOException $e) { if (!preg_match('/already exists|Duplicate key name/i', $e->getMessage())) throw $e; }
}
echo "Tables ready (" . count($tables) . ").\n";

$ins = function (string $table, array $row) use ($pdo) { static $st = []; $k = $table . '|' . implode(',', array_keys($row));
    $st[$k] ??= $pdo->prepare("INSERT INTO $table (" . implode(', ', array_keys($row)) . ') VALUES (' . implode(', ', array_fill(0, count($row), '?')) . ')'); $st[$k]->execute(array_values($row)); };
$pdo->beginTransaction();
if (!one('SELECT name FROM settings LIMIT 1')) {
    $ins('settings', ['name' => 'company', 'value' => json_encode(['name' => 'Career Buddha', 'tagline' => 'Enlightening Careers', 'city' => 'Bengaluru', 'email' => 'hr@careerbuddha.in', 'phone' => '', 'address' => 'Bengaluru, Karnataka, India'])]);
    $ins('settings', ['name' => 'shift', 'value' => json_encode(['start' => '09:30', 'end' => '18:30', 'graceMins' => 15])]);
    $ins('settings', ['name' => 'fyStartMonth', 'value' => '1']);
    foreach ([['CL', 'Casual Leave', 12], ['SL', 'Sick Leave', 8], ['EL', 'Earned Leave', 15]] as $i => [$c, $n, $d]) $ins('leave_types', ['code' => $c, 'name' => $n, 'days_per_year' => $d, 'sort_order' => $i + 1]);
}
$demo = isset($opt['demo']); $adminPw = $opt['admin-password'] ?? ($demo ? 'demo123' : 'ChangeMe@123');
if (!one("SELECT id FROM users WHERE login = 'hradmin'")) { $ins('users', ['id' => 'HRADMIN', 'employee_id' => null, 'login' => 'hradmin', 'name' => 'HR Admin', 'role' => 'hr', 'password_hash' => password_hash($adminPw, PASSWORD_DEFAULT)]); echo "HR admin login: hradmin / $adminPw\n"; }

if ($demo && !one('SELECT id FROM employees LIMIT 1')) {
    $d = json_decode(file_get_contents(__DIR__ . '/demo-data.json'), true); $hash = password_hash('demo123', PASSWORD_DEFAULT); $managers = array_flip(array_filter(array_column($d['employees'], 'managerId')));
    foreach ($d['holidays'] as $h) if (!one('SELECT name FROM holidays WHERE holiday_date = ?', [$h['date']])) $ins('holidays', ['holiday_date' => $h['date'], 'name' => $h['name']]);
    foreach ($d['employees'] as $e) {
        $ins('employees', ['id' => $e['id'], 'name' => $e['name'], 'gender' => $e['gender'], 'dept' => $e['dept'], 'designation' => $e['designation'], 'grade' => $e['grade'], 'manager_id' => $e['managerId'], 'email' => $e['email'], 'phone' => $e['phone'], 'joined_on' => $e['joinedOn'], 'status' => $e['status'], 'emp_type' => $e['type'], 'location' => $e['location'], 'dob' => $e['dob'], 'pan' => $e['pan'], 'uan' => $e['uan'],
            'bank_name' => $e['bank']['name'], 'bank_account' => $e['bank']['account'], 'bank_ifsc' => $e['bank']['ifsc'], 'address' => $e['address'], 'emergency_name' => $e['emergency']['name'], 'emergency_relation' => $e['emergency']['relation'], 'emergency_phone' => $e['emergency']['phone'],
            'basic' => $e['salary']['basic'], 'hra' => $e['salary']['hra'], 'special' => $e['salary']['special'], 'incentive' => $e['salary']['incentive'], 'tds_rate' => $e['salary']['tdsRate']]);
        $ins('users', ['id' => $e['id'], 'employee_id' => $e['id'], 'login' => strtolower($e['id']), 'name' => $e['name'], 'role' => $e['dept'] === 'Human Resources' ? 'hr' : 'employee', 'password_hash' => $hash]);
    }
    foreach ($d['attendance'] as $a) $ins('attendance', ['employee_id' => $a['e'], 'work_date' => $a['d'], 'check_in' => $a['i'], 'check_out' => $a['o'] ?? null, 'source' => $a['s'], 'recorded_by' => $a['b'] ?? null, 'note' => $a['n'] ?? null]);
    foreach ($d['leaves'] as $l) $ins('leave_requests', ['id' => $l['id'], 'employee_id' => $l['empId'], 'leave_type' => $l['type'], 'from_date' => $l['from'], 'to_date' => $l['to'], 'days' => $l['days'], 'reason' => $l['reason'], 'status' => $l['status'], 'applied_on' => $l['appliedOn'], 'approver_id' => $l['approver'], 'decided_on' => $l['decidedOn'], 'decided_by' => null, 'comment' => $l['comment'] ?? '']);
    foreach ($d['payruns'] as $r) $ins('payroll_runs', ['pay_month' => $r['month'], 'status' => $r['status'], 'processed_on' => $r['processedOn'], 'processed_by' => $r['by']]);
    foreach ($d['payslips'] as $p) $ins('payslips', ['employee_id' => $p['empId'], 'pay_month' => $p['month'], 'basic' => $p['earnings']['basic'], 'hra' => $p['earnings']['hra'], 'special' => $p['earnings']['special'], 'incentive' => $p['earnings']['incentive'], 'gross' => $p['gross'], 'pf' => $p['deductions']['pf'], 'pt' => $p['deductions']['pt'], 'tds' => $p['deductions']['tds'], 'lop' => $p['deductions']['lop'], 'deductions' => $p['ded'], 'net' => $p['net'], 'paid_days' => $p['paidDays'], 'lop_days' => $p['lopDays'], 'status' => $p['status']]);
    foreach ($d['reviews'] as $r) $ins('reviews', ['id' => $r['id'], 'employee_id' => $r['empId'], 'cycle' => $r['cycle'], 'reviewer_id' => $r['reviewer'], 'status' => $r['status'], 'score_delivery' => $r['scores']['delivery'] ?? null, 'score_compliance' => $r['scores']['compliance'] ?? null, 'score_collab' => $r['scores']['collab'] ?? null, 'score_quality' => $r['scores']['quality'] ?? null, 'overall' => $r['overall'], 'self_note' => $r['selfNote'], 'manager_note' => $r['managerNote'], 'reviewed_on' => $r['date']]);
    foreach ($d['goals'] as $g) $ins('goals', ['id' => $g['id'], 'employee_id' => $g['empId'], 'goal_month' => $g['month'], 'title' => $g['title'], 'unit' => $g['unit'], 'target' => $g['target'], 'achieved' => $g['achieved'], 'kind' => $g['kind']]);
    foreach ($d['announcements'] as $a) $ins('announcements', ['id' => $a['id'], 'title' => $a['title'], 'body' => $a['body'], 'category' => $a['category'], 'posted_on' => $a['date'], 'posted_by' => $a['by'], 'audience' => $a['audience'], 'pinned' => $a['pinned'] ? 1 : 0]);
    foreach ($d['leads'] as $l) { $ins('leads', ['id' => $l['id'], 'name' => $l['name'], 'company' => $l['company'], 'email' => $l['email'], 'phone' => $l['phone'], 'service' => $l['service'], 'message' => $l['message'], 'source' => $l['source'], 'status' => $l['status'], 'owner' => $l['owner'], 'created_on' => $l['createdOn']]);
        foreach ($l['notes'] as $i => $n) $ins('lead_notes', ['id' => $l['id'] . '-' . $i, 'lead_id' => $l['id'], 'noted_on' => $n['on'], 'noted_by' => $n['by'], 'note' => $n['text']]); }
    foreach ($d['mandates'] as $m) $ins('mandates', ['id' => $m['id'], 'title' => $m['title'], 'sector' => $m['sector'], 'location' => $m['location'], 'experience' => $m['exp'], 'openings' => $m['openings'], 'mandate_type' => $m['type']]);
    foreach ($d['tickets'] as $t) $ins('tickets', ['id' => $t['id'], 'employee_id' => $t['empId'], 'subject' => $t['subject'], 'category' => $t['category'], 'status' => $t['status'], 'raised_on' => $t['date'], 'message' => $t['message']]);
    foreach ($d['audit'] as $i => $a) $ins('audit_log', ['id' => 'seed' . sprintf('%03d', 999 - $i), 'logged_at' => $a['ts'], 'user_name' => $a['user'], 'action' => $a['action'], 'detail' => $a['detail']]);
    echo 'Demo data loaded: ' . count($d['employees']) . ' employees, ' . count($d['attendance']) . ' attendance rows, ' . count($d['payslips']) . " payslips. Every demo login uses password demo123.\n";
}
$pdo->commit();
echo "Done.\n";
