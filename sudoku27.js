// ============================================================
//  Pulse Sudoku – 27 × 27  |  بلوک‌های 3 × 9
//  اعداد: 1 تا 27
// ============================================================

const N   = 27;
const BR  = 3;   // ارتفاع هر بلوک (ردیف)
const BC  = 9;   // عرض هر بلوک (ستون)

function blockOf(r, c) {
  return [Math.floor(r / BR) * BR, Math.floor(c / BC) * BC];
}

function allNeighbors(r, c) {
  const seen = new Set();
  const add = (rr, cc) => {
    if (rr === r && cc === c) return;
    const k = rr * N + cc;
    if (!seen.has(k)) { seen.add(k); }
  };
  for (let i = 0; i < N; i++) { add(r, i); add(i, c); }
  const [br, bc] = blockOf(r, c);
  for (let dr = 0; dr < BR; dr++)
    for (let dc = 0; dc < BC; dc++)
      add(br + dr, bc + dc);
  return [...seen].map(k => [Math.floor(k / N), k % N]);
}

// ─── تولید جدول کامل با Block-Seed + MRV ───────────────────
function generateFull() {
  while (true) {
    const board   = Array.from({length: N}, () => Array(N).fill(0));
    const domains = Array.from({length: N}, () =>
      Array.from({length: N}, () => new Set(Array.from({length: N}, (_, i) => i + 1)))
    );
    let contradiction = false;

    function fire(r, c, val) {
      board[r][c] = val;
      domains[r][c].clear();
      for (const [nr, nc] of allNeighbors(r, c)) {
        if (board[nr][nc] === 0 && domains[nr][nc].has(val)) {
          domains[nr][nc].delete(val);
          if (domains[nr][nc].size === 0) { contradiction = true; return; }
          if (domains[nr][nc].size === 1) {
            fire(nr, nc, [...domains[nr][nc]][0]);
            if (contradiction) return;
          }
        }
      }
    }

    // Block-Seed: یه عدد رندم به هر بلوک
    const numBlocks = (N / BR) * (N / BC);
    for (let b = 0; b < numBlocks && !contradiction; b++) {
      const br = Math.floor(b / (N / BC)) * BR;
      const bc = (b % (N / BC)) * BC;
      const r = br + Math.floor(Math.random() * BR);
      const c = bc + Math.floor(Math.random() * BC);
      const choices = [...domains[r][c]];
      if (!choices.length) { contradiction = true; break; }
      fire(r, c, choices[Math.floor(Math.random() * choices.length)]);
    }
    if (contradiction) continue;

    // MRV loop
    let failed = false;
    while (!failed) {
      let bestR = -1, bestC = -1, minLen = N + 1;
      outer: for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++)
          if (board[r][c] === 0) {
            const len = domains[r][c].size;
            if (len === 0) { failed = true; break outer; }
            if (len < minLen) { minLen = len; bestR = r; bestC = c; }
          }
      if (failed) break;
      if (bestR === -1) break; // done

      const choices = [...domains[bestR][bestC]];
      fire(bestR, bestC, choices[Math.floor(Math.random() * choices.length)]);
      if (contradiction) { failed = true; }
    }

    if (!failed) return board;
  }
}

// ─── حل نیمه‌پر با Pulse + MRV ─────────────────────────────
function solvePartial(initialBoard) {
  let attempts = 0;
  while (attempts < 300) {
    attempts++;
    const board   = initialBoard.map(r => [...r]);
    const domains = Array.from({length: N}, () =>
      Array.from({length: N}, () => new Set(Array.from({length: N}, (_, i) => i + 1)))
    );
    let purePulse = 0, contradiction = false;

    function fire(r, c, val, isInit = false) {
      board[r][c] = val;
      domains[r][c].clear();
      if (!isInit) purePulse++;
      for (const [nr, nc] of allNeighbors(r, c)) {
        if (board[nr][nc] === 0 && domains[nr][nc].has(val)) {
          domains[nr][nc].delete(val);
          if (domains[nr][nc].size === 0) { contradiction = true; return; }
          if (domains[nr][nc].size === 1) {
            fire(nr, nc, [...domains[nr][nc]][0], false);
            if (contradiction) return;
          }
        }
      }
    }

    for (let r = 0; r < N && !contradiction; r++)
      for (let c = 0; c < N && !contradiction; c++)
        if (initialBoard[r][c] !== 0) fire(r, c, initialBoard[r][c], true);

    if (contradiction) continue;

    let failed = false;
    while (!failed) {
      let bestR = -1, bestC = -1, minLen = N + 1;
      outer: for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++)
          if (board[r][c] === 0) {
            const len = domains[r][c].size;
            if (len === 0) { failed = true; break outer; }
            if (len < minLen) { minLen = len; bestR = r; bestC = c; }
          }
      if (failed) break;
      if (bestR === -1) break;

      const choices = [...domains[bestR][bestC]];
      fire(bestR, bestC, choices[Math.floor(Math.random() * choices.length)], false);
      if (contradiction) failed = true;
    }

    if (!failed) return { board, attempts, purePulse };
  }
  return { status: "حل نشد در 300 تلاش" };
}

// ─── ساخت پازل نیمه‌پر (~40% حذف شده) ───────────────────────
function makePuzzle(full, keepRatio = 0.6) {
  const puzzle = full.map(r => [...r]);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (Math.random() > keepRatio) puzzle[r][c] = 0;
  return puzzle;
}

// ─── اجرا ───────────────────────────────────────────────────
console.log("⏳ در حال ساخت جدول کامل 27×27 ...");
const t0 = Date.now();
const full = generateFull();
console.log(`✅ جدول کامل ساخته شد (${Date.now() - t0} ms)`);

const puzzle = makePuzzle(full, 0.6);
const preFilledCount = puzzle.flat().filter(x => x !== 0).length;
console.log(`🧩 تعداد خانه‌های از پیش پر: ${preFilledCount} از ${N*N}`);

console.log("⏳ در حال حل پازل نیمه‌پر ...");
const t1 = Date.now();
const result = solvePartial(puzzle);
console.log(`✅ حل شد! تلاش‌ها: ${result.attempts} | خانه‌های حل‌شده با پالس: ${result.purePulse} (${Date.now() - t1} ms)`);

// ذخیرهٔ خروجی JSON برای HTML
const fs = require('fs');
fs.writeFileSync('e:\\sodoko\\sudoku27_result.json', JSON.stringify({
  full,
  puzzle,
  solved: result.board,
  attempts: result.attempts,
  purePulse: result.purePulse,
  N, BR, BC
}));
console.log("💾 نتیجه در sudoku27_result.json ذخیره شد.");
