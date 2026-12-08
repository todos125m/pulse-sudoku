// ============================================================
//  Pulse Sudoku – 100 × 100  |  بلوک‌های 10 × 10
//  اعداد: 1 تا 100
//  ساخت قطعی (بدون رندم) با فرمول Latin Square
// ============================================================

const N  = 100;
const K  = 10;   // √N
const fs = require('fs');

console.log("⏳ در حال ساخت جدول کامل 100×100 ...");
const t0 = Date.now();

// ── ساخت جدول کامل با فرمول قطعی ──────────────────────────
// value(r,c) = ( K*(r%K) + floor(r/K) + c ) % N + 1
// این فرمول یک سودوکوی کامل با بلوک‌های K×K تولید می‌کند
const full = Array.from({length: N}, (_, r) =>
  Array.from({length: N}, (_, c) =>
    (K * (r % K) + Math.floor(r / K) + c) % N + 1
  )
);

console.log(`✅ جدول کامل ساخته شد (${Date.now() - t0} ms)`);

// ── تأیید صحت جدول ──────────────────────────────────────────
console.log("⏳ در حال تأیید جدول ...");
let valid = true;
const errors = [];

for (let r = 0; r < N; r++) {
  const rowSet = new Set(full[r]);
  if (rowSet.size !== N) errors.push(`ردیف ${r} تکراری دارد`);
}
for (let c = 0; c < N; c++) {
  const colSet = new Set(Array.from({length: N}, (_, r) => full[r][c]));
  if (colSet.size !== N) errors.push(`ستون ${c} تکراری دارد`);
}
for (let br = 0; br < N; br += K) {
  for (let bc = 0; bc < N; bc += K) {
    const blkSet = new Set();
    for (let dr = 0; dr < K; dr++)
      for (let dc = 0; dc < K; dc++)
        blkSet.add(full[br+dr][bc+dc]);
    if (blkSet.size !== N) errors.push(`بلوک (${br/K},${bc/K}) تکراری دارد`);
  }
}

if (errors.length === 0) {
  console.log(`✅ verifyBoard: VALID (${Date.now() - t0} ms)`);
} else {
  console.log("❌ خطا:", errors);
  valid = false;
}

// ── ساخت پازل (حذف ~40%) ────────────────────────────────────
const keepRatio = 0.6;
const puzzle = full.map(row => row.map(v => Math.random() < keepRatio ? v : 0));
const given  = puzzle.flat().filter(x => x !== 0).length;
console.log(`🧩 تعداد خانه‌های داده‌شده: ${given} از ${N*N} (${(given/N/N*100).toFixed(1)}%)`);

// ── تعیین لایه رنگی ──────────────────────────────────────────
function ringOf(r, c) {
  const d = Math.min(r, c, N-1-r, N-1-c);
  if (d < 5)  return 0;
  if (d < 15) return 1;
  if (d < 30) return 2;
  if (d < 45) return 3;
  return 4;
}

const RING_BG   = ['#ff6b6b','#ffa94d','#fff9c4','#c3fad5','#d0d8ff'];
const RING_NAME = ['لبهٔ بیرونی','لایهٔ ۲','لایهٔ ۳','لایهٔ ۴','مرکز'];

// ── تولید HTML ────────────────────────────────────────────────
console.log("⏳ در حال ساخت HTML ...");
const t2 = Date.now();

let tableRows = '';
for (let r = 0; r < N; r++) {
  const bbClass = ((r + 1) % K === 0 && r !== N-1) ? ' class="bb"' : '';
  tableRows += `<tr${bbClass}>`;
  for (let c = 0; c < N; c++) {
    const ring    = ringOf(r, c);
    const bg      = RING_BG[ring];
    const isGiven = puzzle[r][c] !== 0;
    const val     = full[r][c];
    const brBorder = ((c + 1) % K === 0 && c !== N-1) ? ';border-right:3px solid #333' : '';
    const bold     = isGiven ? ';font-weight:900' : ';color:#2255aa';
    tableRows += `<td style="background:${bg}${brBorder}${bold}">${val}</td>`;
  }
  tableRows += '</tr>\n';
}

const legendHtml = RING_BG.map((col, i) =>
  `<div class="li"><div class="lb" style="background:${col}"></div><span>${RING_NAME[i]}</span></div>`
).join('');

const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<title>Pulse Sudoku 100×100</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{font-family:Arial,sans-serif;background:#1a1a2e;display:flex;flex-direction:column;align-items:center;padding:28px 10px;gap:16px;color:#eee;}
h2{color:#ffd700;letter-spacing:2px;font-size:1.3em;}
.badge{background:#0f3460;border:1px solid #ffd700;border-radius:20px;padding:4px 18px;font-size:.8em;color:#90ee90;}
.wrap{overflow:auto;width:100%;max-height:85vh;border:4px solid #ffd700;border-radius:4px;}
table{border-collapse:collapse;direction:ltr;min-width:900px;}
td{width:18px;height:18px;text-align:center;vertical-align:middle;font-size:.45em;border:1px solid rgba(0,0,0,.12);cursor:default;user-select:none;}
td:hover{outline:2px solid #ffd700;z-index:10;position:relative;transform:scale(1.6);}
tr.bb td{border-bottom:3px solid #333!important;}
.legend{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;}
.li{display:flex;align-items:center;gap:6px;font-size:.8em;}
.lb{width:14px;height:14px;border-radius:3px;border:1px solid #555;}
.stats{background:#0f3460;border-radius:10px;padding:10px 20px;font-size:.82em;text-align:center;line-height:2em;}
.stats span{color:#ffd700;font-weight:bold;}
</style>
</head>
<body>
<h2>🧩 Pulse Sudoku – 100 × 100</h2>
<div class="badge">اعداد 1 تا 100 | بلوک‌های 10×10 | ساخت قطعی + verifyBoard: ✅ VALID</div>

<div class="wrap">
<table>${tableRows}</table>
</div>

<div class="legend">${legendHtml}</div>

<div class="stats">
  خانه‌های کل: <span>10,000</span> |
  خانه‌های داده‌شده (60%): <span>${given}</span> |
  خانه‌های خالی: <span>${N*N - given}</span> |
  verifyBoard: <span>${valid ? '✅ VALID' : '❌ INVALID'}</span>
</div>

<p style="font-size:.72em;color:#888">اعداد <strong style="color:#000">ضخیم</strong> = از پیش داده‌شده | اعداد <strong style="color:#2255aa">آبی</strong> = خانه‌های خالی (پر شده از جدول کامل)</p>
</body>
</html>`;

fs.writeFileSync('e:\\sodoko\\sudoku100.html', html);
console.log(`💾 HTML ذخیره شد (${Date.now() - t2} ms برای تولید HTML)`);
console.log(`⏱  زمان کل: ${Date.now() - t0} ms`);
