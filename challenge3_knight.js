// ============================================================
//  Challenge 3 – Anti-Knight Sudoku (پالس حرکت اسب شطرنج)
//  9×9 Sudoku + Knight-move constraint
// ============================================================

const fs = require('fs');
const N  = 9;
const BR = 3, BC = 3;

// Knight move offsets
const KNIGHT_MOVES = [
  [-2,-1],[-2,+1],[-1,-2],[-1,+2],
  [+1,-2],[+1,+2],[+2,-1],[+2,+1]
];

// ─── reflect helper (wrap/reflect at boundary) ──────────────
function reflect(v, max) {
  if (v < 0)    return -v - 1;
  if (v >= max) return 2 * max - v - 1;
  return v;
}

// ─── allNeighbors + Knight (no reflection) ──────────────────
function allNeighborsKnight(r, c) {
  const seen = new Set();
  const add  = (rr, cc) => {
    if (rr < 0 || rr >= N || cc < 0 || cc >= N) return;
    if (rr === r && cc === c) return;
    seen.add(rr * N + cc);
  };
  for (let i = 0; i < N; i++) { add(r, i); add(i, c); }
  const br = Math.floor(r / BR) * BR, bc = Math.floor(c / BC) * BC;
  for (let dr = 0; dr < BR; dr++)
    for (let dc = 0; dc < BC; dc++)
      add(br + dr, bc + dc);
  for (const [dr, dc] of KNIGHT_MOVES) {
    add(r + dr, c + dc);
  }
  return [...seen].map(k => [Math.floor(k / N), k % N]);
}

// ─── allNeighbors + Knight WITH reflection ──────────────────
function allNeighborsKnightReflect(r, c) {
  const seen = new Set();
  const add  = (rr, cc) => {
    if (rr < 0 || rr >= N || cc < 0 || cc >= N) return;
    if (rr === r && cc === c) return;
    seen.add(rr * N + cc);
  };
  for (let i = 0; i < N; i++) { add(r, i); add(i, c); }
  const br = Math.floor(r / BR) * BR, bc = Math.floor(c / BC) * BC;
  for (let dr = 0; dr < BR; dr++)
    for (let dc = 0; dc < BC; dc++)
      add(br + dr, bc + dc);
  for (const [dr, dc] of KNIGHT_MOVES) {
    add(reflect(r + dr, N), reflect(c + dc, N));
  }
  return [...seen].map(k => [Math.floor(k / N), k % N]);
}

// ─── Validate a complete board ───────────────────────────────
function validate(board, neighborFn) {
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const v = board[r][c];
      if (v < 1 || v > 9) return false;
      for (const [nr, nc] of neighborFn(r, c)) {
        if (board[nr][nc] === v) return false;
      }
    }
  }
  return true;
}

// ─── Generic full-board generator ───────────────────────────
function makeGenerator(neighborFn, label) {
  let totalAttempts = 0;

  while (totalAttempts < 5000) {
    totalAttempts++;
    const board   = Array.from({length: N}, () => Array(N).fill(0));
    const domains = Array.from({length: N}, () =>
      Array.from({length: N}, () => new Set([1,2,3,4,5,6,7,8,9]))
    );
    let contradiction = false;

    function fire(r, c, val) {
      if (board[r][c] !== 0) return;  // already set
      board[r][c] = val;
      domains[r][c].clear();
      for (const [nr, nc] of neighborFn(r, c)) {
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
    for (let b = 0; b < 9 && !contradiction; b++) {
      const br = Math.floor(b / 3) * BR;
      const bc = (b % 3) * BC;
      const r  = br + Math.floor(Math.random() * BR);
      const c  = bc + Math.floor(Math.random() * BC);
      if (board[r][c] !== 0) continue; // already fired by pulse chain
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

    if (!failed) {
      // Double-check validity
      if (!validate(board, neighborFn)) {
        failed = true;
      }
    }

    if (!failed) {
      console.log(`✅ [${label}] جدول کامل ساخته شد! تلاش‌ها: ${totalAttempts}`);
      return { board, attempts: totalAttempts, success: true };
    }
  }

  console.log(`❌ [${label}] در 5000 تلاش حل نشد!`);
  return { board: null, attempts: totalAttempts, success: false };
}

// ─── Run ─────────────────────────────────────────────────────
console.log('⏳ حل سودوکو ضد-اسب (بدون بازتاب) ...');
let t = Date.now();
const noReflect = makeGenerator(allNeighborsKnight, 'Anti-Knight (no reflect)');
console.log(`   زمان: ${Date.now() - t} ms`);

console.log('\n⏳ حل سودوکو ضد-اسب (با بازتاب) ...');
t = Date.now();
const withReflect = makeGenerator(allNeighborsKnightReflect, 'Anti-Knight (reflect)');
console.log(`   زمان: ${Date.now() - t} ms`);

// ─── Save JSON ───────────────────────────────────────────────
const result = {
  noReflect: {
    success:  noReflect.success,
    attempts: noReflect.attempts,
    board:    noReflect.board,
    note:     noReflect.success
                ? `جدول کامل ۹×۹ ضد-اسب (بدون بازتاب) در ${noReflect.attempts} تلاش پیدا شد`
                : 'در ۵۰۰۰ تلاش حل نشد'
  },
  withReflect: {
    success:  withReflect.success,
    attempts: withReflect.attempts,
    board:    withReflect.board,
    note:     withReflect.success
                ? `جدول کامل ۹×۹ ضد-اسب (با بازتاب) در ${withReflect.attempts} تلاش پیدا شد`
                : 'بن‌بست: با بازتاب از دیوار، محدودیت‌ها بیش از حد زیاد شدند و راه‌حلی پیدا نشد'
  }
};

fs.writeFileSync('e:\\sodoko\\challenge3_result.json', JSON.stringify(result, null, 2));
console.log('\n💾 نتیجه در challenge3_result.json ذخیره شد.');
console.log('\n--- خلاصه ---');
console.log(`بدون بازتاب: ${result.noReflect.note}`);
console.log(`با بازتاب:   ${result.withReflect.note}`);
