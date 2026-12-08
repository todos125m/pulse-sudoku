'use strict';

// ============================================================
//  Challenge 1 – phase transition of the pulse solver
//  Bitmask rows/cols/boxes + Naked Single propagation + MRV
//
//  دو حالت چالش:
//    baseline : حذف تصادفی سرنخ‌ها (پازل‌ها می‌توانند چندجوابی باشند)
//    unique   : حفر حریصانهٔ امن تا پازل *کمینهٔ یکتاجواب*
//  و یک حالت مقایسه:
//    --compare : همان پازل‌ها با موتور MRV و با موتور «فیل‌وار ← رُخ‌وار»
//
//  متریک: nodes = تعداد گره‌های جست‌وجو که واقعاً وارد شده‌اند
//  (نام قبلی «backtracks» گمراه‌کننده بود).
// ============================================================

const fs = require('fs');
const path = require('path');

// ─── ۱. ثابت‌های متمرکز ──────────────────────────────────────────────
const N = 9;
const CELLS = N * N;
const FULL_MASK = (1 << N) - 1; // 0x1FF

const GIVENS_LEVELS = [50, 45, 40, 35, 30, 28, 26, 24, 22, 20, 18, 17, 15, 12, 10];
const MIN_GIVENS = 17;      // کف جست‌وجو در حالت unique، نه هدف تضمین‌شده
const SEED = 20261120;
const CAP = 50_000;         // سقف گره در هر حل ⇒ فراتر از آن «نامعلوم» (aborted)
const TRIALS = 100;         // نمونه در هر سطح baseline
// تعداد پازل کمینه در حالت unique؛ قابل بازنویسی با متغیر محیطی، مثلاً UNIQUE_TRIALS=400
const UNIQUE_TRIALS = Number(process.env.UNIQUE_TRIALS) || 60;

const OUT_PLAIN = path.join(__dirname, 'challenge1_clean_metrics.json');
const OUT_UNIQUE = path.join(__dirname, 'challenge1_unique_metrics.json');

const BOX_OF = new Uint8Array(CELLS);
for (let i = 0; i < CELLS; i++) {
  BOX_OF[i] = Math.floor(i / (N * 3)) * 3 + Math.floor((i % N) / 3);
}

/** PEERS[i] = بیست همتا (سطر + ستون + مربع) با اندیس تخت. */
const PEERS = (() => {
  const peers = new Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    const r = Math.floor(i / N), c = i % N, x = BOX_OF[i];
    const set = new Set();
    for (let k = 0; k < CELLS; k++) {
      if (k === i) continue;
      if (Math.floor(k / N) === r || k % N === c || BOX_OF[k] === x) set.add(k);
    }
    peers[i] = Int16Array.from(set);
  }
  return peers;
})();

/**
 * «پوشش قطری» هر خانه – وزن ثابت، بدون محاسبه در هر گره.
 * روی قطرهای اصلی/فرعی و هم‌ترازی قطر مربع‌ها وزن می‌گیرد تا حدس زدن در آن
 * خانه هم‌زمان چند بلوک و سطر/ستون دست‌نخورده را درگیر کند.
 */
const BISHOP_WEIGHT = (() => {
  const w = new Uint8Array(CELLS);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let score = 0;
      if (r === c || r + c === N - 1) score += 3;
      if (r % 3 === c % 3 || (r % 3) + (c % 3) === 2) score += 2;
      if (Math.floor(r / 3) === Math.floor(c / 3) || Math.floor(r / 3) + Math.floor(c / 3) === 2) score += 1;
      w[r * N + c] = score;
    }
  }
  return w;
})();

const ENGINE_MRV = 'mrv';        // موتور قبلی: فقط کمترین کاندید
const ENGINE_GUIDED = 'guided';  // موتور جدید: MRV ← فیل‌وار ← رُخ‌وار

// ─── ۲. هلپرهای بیت و PRNG با seed ───────────────────────────────────
function popcount(m) {
  let n = 0;
  while (m) { m &= m - 1; n++; }
  return n;
}

function bitsOf(m) {
  const out = [];
  for (let v = 1; v <= N; v++) if (m & (1 << (v - 1))) out.push(v);
  return out;
}

/** mulberry32 – قابل تکرار، مستقل از Math.random. */
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─── ۳. وضعیت و جست‌وجو ──────────────────────────────────────────────
/** givens متضاد ⇒ null (این همان جایی بود که نسخهٔ قدیمی از دستش می‌داد). */
function makeState(board) {
  const rows = new Int16Array(N), cols = new Int16Array(N), boxes = new Int16Array(N);
  const cells = Int8Array.from(board);

  for (let i = 0; i < CELLS; i++) {
    const v = cells[i];
    if (v === 0) continue;
    const bit = 1 << (v - 1);
    const r = Math.floor(i / N), c = i % N, x = BOX_OF[i];
    if ((rows[r] & bit) || (cols[c] & bit) || (boxes[x] & bit)) return null;
    rows[r] |= bit; cols[c] |= bit; boxes[x] |= bit;
  }

  const cand = new Int16Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    if (cells[i] !== 0) continue;
    cand[i] = FULL_MASK & ~(rows[Math.floor(i / N)] | cols[i % N] | boxes[BOX_OF[i]]);
  }
  return { board: cells, rows, cols, boxes, cand };
}

function cloneState(s) {
  return {
    board: Int8Array.from(s.board),
    rows: Int16Array.from(s.rows),
    cols: Int16Array.from(s.cols),
    boxes: Int16Array.from(s.boxes),
    cand: Int16Array.from(s.cand),
  };
}

function place(s, idx, v) {
  const bit = 1 << (v - 1);
  s.board[idx] = v;
  s.cand[idx] = 0;
  s.rows[Math.floor(idx / N)] |= bit;
  s.cols[idx % N] |= bit;
  s.boxes[BOX_OF[idx]] |= bit;
}

/** آبشار Naked Single تا نقطهٔ ثابت؛ false یعنی تضاد. */
function propagate(s) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < CELLS; i++) {
      if (s.board[i] !== 0) continue;
      const m = FULL_MASK & ~(s.rows[Math.floor(i / N)] | s.cols[i % N] | s.boxes[BOX_OF[i]]);
      s.cand[i] = m;
      if (m === 0) return false;
      if ((m & (m - 1)) === 0) {          // تنها یک کاندید ⇒ قطعی
        place(s, i, bitsOf(m)[0]);
        changed = true;
      }
    }
  }
  return true;
}

function emptyInRow(s, r) { let k = 0; for (let c = 0; c < N; c++) if (s.board[r * N + c] === 0) k++; return k; }
function emptyInCol(s, c) { let k = 0; for (let r = 0; r < N; r++) if (s.board[r * N + c] === 0) k++; return k; }
function emptyPeersOf(s, i) { const p = PEERS[i]; let k = 0; for (let j = 0; j < p.length; j++) if (s.board[p[j]] === 0) k++; return k; }

/**
 * اندیس خانهٔ حدس؛ -1 یعنی جدول کامل، cand===0 یعنی بن‌بست.
 * طبیعی‌شدن آبشار در هر دو موتور یکسان است؛ تفاوت فقط در ترتیب انتخاب خانه.
 */
function selectCell(s, engine) {
  let best = -1, bestCount = N + 1, bestBishop = 0, bestRook = 0;

  for (let i = 0; i < CELLS; i++) {
    if (s.board[i] !== 0) continue;
    const n = popcount(s.cand[i]);
    if (n === 0) return i;

    if (engine !== ENGINE_GUIDED) {
      if (n < bestCount) { bestCount = n; best = i; }
      continue;
    }

    if (n > bestCount) continue;
    const r = Math.floor(i / N), c = i % N;
    const bishop = BISHOP_WEIGHT[i] * 2 + Math.min(emptyInRow(s, r), emptyInCol(s, c));
    const rook = emptyPeersOf(s, i);
    // کلید: (کمترین کاندید، بیشترین فیل‌وار، بیشترین رُخ‌وار، اندیس)
    if (n < bestCount || bishop > bestBishop || (bishop === bestBishop && rook > bestRook)) {
      best = i; bestCount = n; bestBishop = bishop; bestRook = rook;
    }
  }
  return best;
}

/**
 * حل/شمارش جواب‌ها.
 * countLimit=1 → اولین جواب؛ countLimit=2 → تشخیص چندجوابی.
 * aborted=true یعنی سقف گره خورد ⇒ «نامعلوم»، نه «چندجوابی».
 */
function solveBitmask(board, { maxNodes = CAP, countLimit = 1, rng = null, engine = ENGINE_MRV } = {}) {
  const out = { solved: false, nodes: 0, aborted: false, solutionsCount: 0, solution: null };

  const st0 = makeState(board);
  if (!st0 || !propagate(st0)) return out;

  let nodes = 0, solutions = 0, aborted = false;

  function search(s) {
    if (nodes >= maxNodes) { aborted = true; return; }
    nodes++;

    const cell = selectCell(s, engine);
    if (cell === -1) {                              // جدول کامل
      if (solutions === 0) out.solution = Int8Array.from(s.board);
      solutions++;
      return;
    }
    if (s.cand[cell] === 0) return;                 // بن‌بست

    const vals = bitsOf(s.cand[cell]);
    if (rng) shuffle(vals, rng);

    for (const v of vals) {
      const next = cloneState(s);
      place(next, cell, v);
      if (!propagate(next)) continue;
      search(next);
      if (aborted || solutions >= countLimit) return;
    }
  }

  search(st0);

  out.nodes = nodes;
  out.aborted = aborted;
  out.solutionsCount = solutions;
  out.solved = solutions > 0;
  return out;
}

// ─── ۴. اعتبارسنجی مستقل ─────────────────────────────────────────────
function verifyBoard(b) {
  if (!b || b.length !== CELLS) return false;
  for (let i = 0; i < N; i++) {
    const br = Math.floor(i / 3) * 3;
    const bc = (i % 3) * 3;
    let rMask = 0, cMask = 0, bMask = 0;
    for (let j = 0; j < N; j++) {
      const rv = b[i * N + j];
      const cv = b[j * N + i];
      const bv = b[(br + Math.floor(j / 3)) * N + (bc + (j % 3))];
      if (rv < 1 || rv > N || cv < 1 || cv > N || bv < 1 || bv > N) return false;
      rMask |= 1 << (rv - 1);
      cMask |= 1 << (cv - 1);
      bMask |= 1 << (bv - 1);
    }
    if (rMask !== FULL_MASK || cMask !== FULL_MASK || bMask !== FULL_MASK) return false;
  }
  return true;
}

// ─── ۵. تجمیع آمار ───────────────────────────────────────────────────
/** درون‌یابی خطی (type-7): برای n=100 و p=0.9 بین نودمین و نود‌ویکمین مقدار. */
function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo));
}

function summarizeLevel(givens, records) {
  const nodesArr = records.map((r) => r.nodes).sort((a, b) => a - b);
  const sum = nodesArr.reduce((acc, v) => acc + v, 0);
  return {
    givens,
    trials: records.length,
    median: percentile(nodesArr, 0.5),
    p90: percentile(nodesArr, 0.9),
    max: nodesArr.length ? nodesArr[nodesArr.length - 1] : 0,
    mean: Math.round(sum / Math.max(1, records.length)),
    capped: records.filter((r) => r.aborted).length,
    unsolved: records.filter((r) => !r.solved && !r.aborted).length,
    invalid: records.filter((r) => r.solved && !r.valid).length,
  };
}

function measure(puzzle, engine = ENGINE_MRV) {
  const res = solveBitmask(puzzle, { maxNodes: CAP, countLimit: 1, engine });
  return {
    nodes: res.nodes,
    solved: res.solved,
    aborted: res.aborted,
    valid: res.solved ? verifyBoard(res.solution) : false,
  };
}

// ─── ۶. حفر حریصانهٔ امن تا پازل کمینهٔ یکتاجواب ─────────────────────
/**
 * ناوردا: در هر لحظه پازل دقیقاً یک جواب دارد.
 * سرنخ فقط وقتی حذف می‌شود که حل مجدد بگوید «بدون abort و دقیقاً ۱ جواب»؛
 * aborted یعنی نامعلوم ⇒ سرنخ برمی‌گردد (نه اینکه حذف شود).
 * نتیجه کمینه است، ولی تعداد سرنخش از پیش معلوم نیست.
 */
function carveUniquePuzzle(baseBoard, rng) {
  const puzzle = Int8Array.from(baseBoard);
  const order = shuffle(Array.from({ length: CELLS }, (_, i) => i), rng);
  let currentGivens = CELLS;

  for (const idx of order) {
    if (currentGivens <= MIN_GIVENS) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;

    const check = solveBitmask(puzzle, { maxNodes: CAP, countLimit: 2 });
    if (!check.aborted && check.solutionsCount === 1) {
      currentGivens--;
    } else {
      puzzle[idx] = backup;
    }
  }
  return { puzzle, actualGivens: currentGivens };
}

// ─── ۷. دو حالت اجرا ─────────────────────────────────────────────────
function runBaseline() {
  const rng = createRng(SEED);
  const results = [];

  console.log('\n▶ حالت پایه: حذف تصادفی سرنخ‌ها (پازل‌ها می‌توانند چندجوابی باشند)');
  for (const givens of GIVENS_LEVELS) {
    const t0 = Date.now();
    const records = [];
    for (let t = 0; t < TRIALS; t++) {
      const base = solveBitmask(new Int8Array(CELLS), { rng }).solution;
      const keep = new Set(shuffle(Array.from({ length: CELLS }, (_, i) => i), rng).slice(0, givens));
      const puzzle = Int8Array.from(base, (v, idx) => (keep.has(idx) ? v : 0));
      records.push(measure(puzzle));
    }
    const row = summarizeLevel(givens, records);
    results.push(row);
    console.log(
      `  givens ${String(givens).padStart(2)} | median ${String(row.median).padStart(6)}` +
      ` | p90 ${String(row.p90).padStart(7)} | max ${String(row.max).padStart(7)}` +
      ` | capped ${row.capped} | unsolved ${row.unsolved} | invalid ${row.invalid} | ${Date.now() - t0}ms`
    );
  }

  console.table(results);
  fs.writeFileSync(OUT_PLAIN, JSON.stringify(results, null, 2));
  console.log(`→ ${OUT_PLAIN}`);
}

function runUnique() {
  const rng = createRng(SEED + 1);
  const buckets = new Map();

  console.log(`\n▶ حالت یکتاجواب: ${UNIQUE_TRIALS} پازل کمینه، سبدبندی بر اساس سرنخ واقعی`);
  for (let t = 0; t < UNIQUE_TRIALS; t++) {
    const base = solveBitmask(new Int8Array(CELLS), { rng }).solution;
    const { puzzle, actualGivens } = carveUniquePuzzle(base, rng);

    if (!buckets.has(actualGivens)) buckets.set(actualGivens, []);
    buckets.get(actualGivens).push(measure(puzzle));

    if ((t + 1) % 5 === 0) process.stdout.write(`  ${t + 1}/${UNIQUE_TRIALS} …\r`);
  }
  process.stdout.write('\n');

  const results = [...buckets.keys()]
    .sort((a, b) => a - b)
    .map((g) => summarizeLevel(g, buckets.get(g)));

  console.table(results);
  fs.writeFileSync(OUT_UNIQUE, JSON.stringify(results, null, 2));
  console.log(`→ ${OUT_UNIQUE}`);
}

// ─── ۸. مقایسهٔ دو موتور روی پازل‌های یکسان ─────────────────────────
/**
 * هر دو موتور روی *همان* ۴۰۰ پازل اجرا می‌شوند و فقط ترتیب انتخاب خانه فرق می‌کند؛
 * بنابراین اختلاف nodes به هیوریستیک نسبت داده می‌شود، نه به نمونهٔ متفاوت.
 * حفر پازل همیشه با موتور قدیم انجام می‌شود تا مجموعه‌داده یکسان بماند.
 */
const OUT_COMPARE = path.join(__dirname, 'challenge1_engine_compare.json');
const COMPARE_TRIALS = Number(process.env.COMPARE_TRIALS) || 400;

function reductionPct(before, after) {
  if (!before) return 0;
  return Math.round((1 - after / before) * 1000) / 10;
}

function pairSummary(records) {
  const mrv = summarizeLevel(0, records.map((p) => p.mrv));
  const guided = summarizeLevel(0, records.map((p) => p.guided));
  return {
    trials: records.length,
    mrv: { mean: mrv.mean, median: mrv.median, p90: mrv.p90, max: mrv.max },
    guided: { mean: guided.mean, median: guided.median, p90: guided.p90, max: guided.max },
    reductionPct: {
      mean: reductionPct(mrv.mean, guided.mean),
      median: reductionPct(mrv.median, guided.median),
      p90: reductionPct(mrv.p90, guided.p90),
      max: reductionPct(mrv.max, guided.max),
    },
    capped: records.filter((p) => p.mrv.aborted || p.guided.aborted).length,
    // اگر انتخاب خانه فقط هزینه را کم کند، نتیجهٔ منطقی نباید تغییر کند
    mismatchedOutcome: records.filter(
      (p) => p.mrv.solved !== p.guided.solved || p.mrv.valid !== p.guided.valid
    ).length,
  };
}

function runEngineCompare() {
  const rng = createRng(SEED + 1);
  const pairs = [];

  console.log(`\n▶ مقایسهٔ موتور: ${COMPARE_TRIALS} پازل کمینهٔ یکتاجواب، هر دو موتور روی همان جدول`);
  for (let t = 0; t < COMPARE_TRIALS; t++) {
    const base = solveBitmask(new Int8Array(CELLS), { rng }).solution;
    const { puzzle, actualGivens } = carveUniquePuzzle(base, rng);
    pairs.push({
      givens: actualGivens,
      mrv: measure(puzzle, ENGINE_MRV),
      guided: measure(puzzle, ENGINE_GUIDED),
    });
    if ((t + 1) % 10 === 0) process.stdout.write(`  ${t + 1}/${COMPARE_TRIALS} …\r`);
  }
  process.stdout.write('\n');

  const buckets = [...new Set(pairs.map((p) => p.givens))]
    .sort((a, b) => a - b)
    .map((g) => ({ givens: g, ...pairSummary(pairs.filter((p) => p.givens === g)) }));

  const window23to25 = pairs.filter((p) => p.givens >= 23 && p.givens <= 25);
  const out = {
    engine: { legacy: ENGINE_MRV, candidate: ENGINE_GUIDED },
    metric: 'nodes (پازل‌های وارد‌شده)',
    seed: SEED + 1,
    trials: COMPARE_TRIALS,
    cap: CAP,
    buckets,
    overall: pairSummary(pairs),
    window23to25: pairSummary(window23to25),
    pairs: pairs.map((p) => ({
      givens: p.givens,
      mrv: p.mrv.nodes,
      guided: p.guided.nodes,
      capped: p.mrv.aborted || p.guided.aborted,
    })),
  };

  console.table(buckets.map((b) => ({
    givens: b.givens,
    trials: b.trials,
    'mrv median': b.mrv.median,
    'guided median': b.guided.median,
    'mrv p90': b.mrv.p90,
    'guided p90': b.guided.p90,
    'mrv max': b.mrv.max,
    'guided max': b.guided.max,
    'کاهش میانگین': `${b.reductionPct.mean}%`,
    'کاهش بیشینه': `${b.reductionPct.max}%`,
  })));

  const w = out.window23to25;
  console.log(`\n▶ پنجرهٔ ۲۳–۲۵ سرنخ (n=${window23to25.length})`);
  console.log(`  میانگین : ${w.mrv.mean} → ${w.guided.mean}  (${w.reductionPct.mean}% کاهش)`);
  console.log(`  میانه   : ${w.mrv.median} → ${w.guided.median}  (${w.reductionPct.median}% کاهش)`);
  console.log(`  صدک ۹۰ : ${w.mrv.p90} → ${w.guided.p90}  (${w.reductionPct.p90}% کاهش)`);
  console.log(`  بیشینه : ${w.mrv.max} → ${w.guided.max}  (${w.reductionPct.max}% کاهش)`);
  console.log(`  ناسازگاری نتیجه: ${pairSummary(pairs).mismatchedOutcome}`);

  fs.writeFileSync(OUT_COMPARE, JSON.stringify(out, null, 2));
  console.log(`→ ${OUT_COMPARE}`);
}

// ─── ۹. نقطهٔ ورود ───────────────────────────────────────────────────
function main() {
  const args = process.argv.slice(2);
  const onlyBaseline = args.includes('--baseline');
  const onlyUnique = args.includes('--unique');

  if (args.includes('--compare')) { runEngineCompare(); return; }
  if (!onlyUnique) runBaseline();
  if (!onlyBaseline) runUnique();
}

if (require.main === module) main();

module.exports = {
  buildPeers: PEERS,
  bishopWeight: BISHOP_WEIGHT,
  verifyBoard,
  makeState,
  solveBitmask,
  selectCell,
  carveUniquePuzzle,
  createRng,
  shuffle,
  percentile,
};
