<?php
// Lumen Tide anonymous counters, for ordinary PHP web hosting (PHP 7.4+ with PDO SQLite).
// Record:  https://your-domain/path/stats.php?e=boot|nogpu|run_end|rush_end&r=<reason>&b=<browser>&o=<os>
// View:    https://your-domain/path/stats.php?view=<VIEW_KEY>
// Stored per day: event, reason, browser family, OS family and a count. No IDs, no cookies, no IP addresses.

// ---- settings ------------------------------------------------------------------------------------
// The database file. Best outside the public web folder (e.g. one level above public_html); the folder must be writable by PHP.
const DB_FILE = __DIR__ . '/../lt_stats.sqlite';
// Change this to your own long random string; it is the password for the ?view= page.
const VIEW_KEY = 'change-me-to-a-long-random-string';
// --------------------------------------------------------------------------------------------------

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }

$OK = [
  'e' => ['boot', 'nogpu', 'run_end', 'rush_end'],
  'r' => ['', 'nogpu', 'noadapter', 'nodevice', 'lost', '<1m', '1-3', '3-6', '6-10', '10+'],
  'b' => ['chrome', 'edge', 'firefox', 'safari', 'opera', 'samsung', 'other'],
  'o' => ['windows', 'mac', 'linux', 'chromeos', 'android', 'ios', 'other'],
];

try {
  $db = new PDO('sqlite:' . DB_FILE, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  $db->exec('PRAGMA busy_timeout = 3000');
  $db->exec('CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, ev TEXT NOT NULL, reason TEXT NOT NULL, browser TEXT NOT NULL, os TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, ev, reason, browser, os))');
} catch (Exception $x) { http_response_code(500); exit('db error'); }

// ---- the stats page ------------------------------------------------------------------------------
if (isset($_GET['view'])) {
  if (VIEW_KEY === 'change-me-to-a-long-random-string' || !hash_equals(VIEW_KEY, (string)$_GET['view'])) { http_response_code(403); exit('forbidden'); }
  header('Content-Type: text/html; charset=utf-8');
  $h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES);
  $tot = $db->query("SELECT ev, SUM(n) AS n FROM counts GROUP BY ev")->fetchAll(PDO::FETCH_KEY_PAIR);
  $boot = (int)($tot['boot'] ?? 0); $nog = (int)($tot['nogpu'] ?? 0);
  echo '<!doctype html><meta name=viewport content="width=device-width"><title>Lumen Tide stats</title><style>body{font:15px system-ui;margin:24px;max-width:760px}table{border-collapse:collapse;margin:8px 0 22px}td,th{padding:4px 12px;border-bottom:1px solid #ddd;text-align:left}td.n{text-align:right}</style>';
  echo '<h1>Lumen Tide: WebGPU reach</h1><p>Page loads: <b>' . $boot . '</b> · hit the "needs WebGPU" screen: <b>' . $nog . '</b> (' . ($boot ? round($nog * 100 / $boot, 2) : 0) . '%)</p>';
  $tbl = function ($title, $sql) use ($db, $h) { echo '<h3>' . $h($title) . '</h3><table>'; $first = true;
    foreach ($db->query($sql, PDO::FETCH_ASSOC) as $row) { if ($first) { echo '<tr><th>' . implode('</th><th>', array_map($h, array_keys($row))) . '</th></tr>'; $first = false; }
      echo '<tr>'; foreach ($row as $k => $v) echo '<td' . ($k === 'n' ? ' class=n' : '') . '>' . $h($v) . '</td>'; echo '</tr>'; }
    echo $first ? '<tr><td>no data yet</td></tr></table>' : '</table>'; };
  $tbl('Who hits it', "SELECT browser, os, reason, SUM(n) AS n FROM counts WHERE ev = 'nogpu' GROUP BY browser, os, reason ORDER BY n DESC");
  $tbl('All page loads by browser and OS', "SELECT browser, os, SUM(n) AS n FROM counts WHERE ev = 'boot' GROUP BY browser, os ORDER BY n DESC");
  $tbl('Riptide lengths', "SELECT reason AS length, SUM(n) AS runs FROM counts WHERE ev = 'rush_end' GROUP BY reason ORDER BY runs DESC");
  $tbl('Tide Run lengths', "SELECT reason AS length, SUM(n) AS runs FROM counts WHERE ev = 'run_end' GROUP BY reason ORDER BY runs DESC");
  $tbl('Per day', "SELECT day, SUM(CASE WHEN ev = 'boot' THEN n ELSE 0 END) AS loads, SUM(CASE WHEN ev = 'nogpu' THEN n ELSE 0 END) AS nogpu FROM counts GROUP BY day ORDER BY day DESC");
  exit;
}

// ---- record one event ----------------------------------------------------------------------------
$v = fn($k) => (string)($_GET[$k] ?? '');
$e = $v('e'); $r = $v('r'); $b = $v('b'); $o = $v('o');
if (!in_array($e, $OK['e'], true) || !in_array($r, $OK['r'], true) || !in_array($b, $OK['b'], true) || !in_array($o, $OK['o'], true)) { http_response_code(400); exit('bad request'); }
$day = gmdate('Y-m-d');
try {
  $db->prepare('INSERT OR IGNORE INTO counts (day, ev, reason, browser, os, n) VALUES (?, ?, ?, ?, ?, 0)')->execute([$day, $e, $r, $b, $o]);
  $db->prepare('UPDATE counts SET n = n + 1 WHERE day = ? AND ev = ? AND reason = ? AND browser = ? AND os = ?')->execute([$day, $e, $r, $b, $o]);
} catch (Exception $x) { http_response_code(500); exit('db error'); }
http_response_code(204);
