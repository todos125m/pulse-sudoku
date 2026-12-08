'use strict';

// ── Sudoku solver with Naked Singles, Hidden Singles, and MRV backtracking ──

const N = 9;
const BOX = 3;
const fs = require('fs');

const aiEscargot = [
  [1,0,0, 0,0,7, 0,9,0],
  [0,3,0, 0,2,0, 0,0,8],
  [0,0,9, 6,0,0, 5,0,0],
  [0,0,5, 3,0,0, 9,0,0],
  [0,1,0, 0,8,0, 0,0,2],
  [6,0,0, 0,0,4, 0,0,0],
  [3,0,0, 0,0,0, 0,1,0],
  [0,4,0, 0,0,0, 0,0,7],
  [0,0,7, 0,0,0, 3,0,0]
];

// ── Domain management ──────────────────────────────────────────────────────

function initDomains(board) {
  return board.map(row => row.map(v => v !== 0 ? new Set([v]) : new Set([1,2,3,4,5,6,7,8,9])));
}

function cloneBoard(board) { return board.map(r => [...r]); }
function cloneDomains(d) { return d.map(r => r.map(cell => new Set(cell))); }

// ── firePulse: propagate a fixed value at (row,col) ───────────────────────

function firePulse(board, domains, row, col, val) {
  board[row][col] = val;
  domains[row][col] = new Set([val]);
  for (let i = 0; i < N; i++) {
    if (i !== col) domains[row][i].delete(val);
    if (i !== row) domains[i][col].delete(val);
  }
  const br = Math.floor(row / BOX) * BOX;
  const bc = Math.floor(col / BOX) * BOX;
  for (let dr = 0; dr < BOX; dr++)
    for (let dc = 0; dc < BOX; dc++) {
      const r = br+dr, c = bc+dc;
      if (r !== row || c !== col) domains[r][c].delete(val);
    }
}

// ── Naked Single pass ──────────────────────────────────────────────────────

function nakedSinglePass(board, domains, stats) {
  let changed = false;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === 0 && domains[r][c].size === 1) {
        const val = [...domains[r][c]][0];
        firePulse(board, domains, r, c, val);
        if (stats) stats.naked++;
        changed = true;
      }
  return changed;
}

// ── reverseFirePulse: Hidden Singles ──────────────────────────────────────

function reverseFirePulse(board, domains, stats) {
  let changed = false;

  function checkGroup(cells) {
    for (let v = 1; v <= 9; v++) {
      const cands = cells.filter(([r,c]) => board[r][c] === 0 && domains[r][c].has(v));
      if (cands.length === 1) {
        const [r, c] = cands[0];
        if (domains[r][c].size > 1) {
          firePulse(board, domains, r, c, v);
          if (stats) stats.hidden++;
          changed = true;
        }
      }
    }
  }

  for (let r = 0; r < N; r++)
    checkGroup(Array.from({length:N}, (_,c) => [r,c]));
  for (let c = 0; c < N; c++)
    checkGroup(Array.from({length:N}, (_,r) => [r,c]));
  for (let br = 0; br < N; br += BOX)
    for (let bc = 0; bc < N; bc += BOX) {
      const cells = [];
      for (let dr = 0; dr < BOX; dr++)
        for (let dc = 0; dc < BOX; dc++)
          cells.push([br+dr, bc+dc]);
      checkGroup(cells);
    }
  return changed;
}

// ── Propagation loop ──────────────────────────────────────────────────────

function propagate(board, domains, stats) {
  let changed = true;
  while (changed) {
    changed = false;
    if (nakedSinglePass(board, domains, stats)) changed = true;
    if (reverseFirePulse(board, domains, stats)) changed = true;
  }
}

function isValid(board, domains) {
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === 0 && domains[r][c].size === 0) return false;
  return true;
}

function isSolved(board) {
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === 0) return false;
  return true;
}

function mrvCell(board, domains) {
  let best = null, bestSize = Infinity;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === 0 && domains[r][c].size < bestSize) {
        bestSize = domains[r][c].size;
        best = [r, c];
      }
  return best;
}

// ── Instrumented solve (tracks method per cell properly) ──────────────────

function solveInstrumented(initBoard) {
  const stats = { attempts: 0, naked: 0, hidden: 0, mrv: 0 };
  const given = initBoard.map(r => [...r]);

  // method grid
  const method = Array.from({length:N}, (_,r) =>
    Array.from({length:N}, (_,c) => given[r][c] !== 0 ? 'given' : null)
  );

  // Instrumented fire that tags method on *this branch's* method grid
  function fire(b, d, m, r, c, val, tag) {
    if (m[r][c] === null) m[r][c] = tag;
    firePulse(b, d, r, c, val);
  }

  // اگر عددی قبلاً در همین گروه نشسته باشد، «تک‌نامزد پنهان» نیست
  function valuePlacedInGroup(b, cells, v) {
    return cells.some(([r, c]) => b[r][c] === v);
  }

  function nakedPassI(b, d, m) {
    let changed = false;
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        if (b[r][c] === 0 && d[r][c].size === 1) {
          const val = [...d[r][c]][0];
          fire(b, d, m, r, c, val, 'naked');
          changed = true;
        }
    return changed;
  }

  function hiddenPassI(b, d, m) {
    let changed = false;
    function checkGroup(cells) {
      for (let v = 1; v <= 9; v++) {
        if (valuePlacedInGroup(b, cells, v)) continue;
        const cands = cells.filter(([r,c]) => b[r][c] === 0 && d[r][c].has(v));
        if (cands.length === 1) {
          const [r, c] = cands[0];
          if (d[r][c].size > 1) {
            fire(b, d, m, r, c, v, 'hidden');
            changed = true;
          }
        }
      }
    }
    for (let r = 0; r < N; r++)
      checkGroup(Array.from({length:N}, (_,c) => [r,c]));
    for (let c = 0; c < N; c++)
      checkGroup(Array.from({length:N}, (_,r) => [r,c]));
    for (let br = 0; br < N; br += BOX)
      for (let bc = 0; bc < N; bc += BOX) {
        const cells = [];
        for (let dr = 0; dr < BOX; dr++)
          for (let dc = 0; dc < BOX; dc++)
            cells.push([br+dr, bc+dc]);
        checkGroup(cells);
      }
    return changed;
  }

  function propagateI(b, d, m) {
    let ch = true;
    while (ch) { ch = false; if (nakedPassI(b,d,m)) ch=true; if (hiddenPassI(b,d,m)) ch=true; }
  }

  // Deep recursive solver with proper backtracking of method grid
  function rec(b, d, m) {
    propagateI(b, d, m);
    if (!isValid(b, d)) return false;
    if (isSolved(b)) return true;

    const cell = mrvCell(b, d);
    if (!cell) return false;
    const [r, c] = cell;

    for (const val of [...d[r][c]]) {
      stats.attempts++;

      const bC = cloneBoard(b);
      const dC = cloneDomains(d);
      const mC = m.map(row => [...row]);

      fire(bC, dC, mC, r, c, val, 'mrv');

      if (rec(bC, dC, mC)) {
        for (let i = 0; i < N; i++) { b[i] = bC[i]; m[i] = mC[i]; }
        return true;
      }
    }
    return false;
  }

  const board = cloneBoard(initBoard);
  const domains = initDomains(initBoard);

  // گزينه‌های داده‌شده‌ها بايد همان اول به کل جدول پالس داده شوند،
  // وگرنه کاندیدهای خانه‌های خالی هنوز اعدادِ همان سطر/ستون/بلوک را دارند.
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] !== 0) firePulse(board, domains, r, c, board[r][c]);

  const success = rec(board, domains, method);

  // آمار را از گرید نهايی بشمار (شمارنده‌های داخلی با backtracking قابل اتکا نيستند)
  if (success) {
    const flat = method.flat();
    stats.naked  = flat.filter(x => x === 'naked').length;
    stats.hidden = flat.filter(x => x === 'hidden').length;
    stats.mrv    = flat.filter(x => x === 'mrv').length;
  }

  return { success, board, method, stats };
}

// ── Main ──────────────────────────────────────────────────────────────────

function main() {
  console.log('=== AI Escargot Solver ===\n');
  const { success, board, method, stats } = solveInstrumented(aiEscargot);

  console.log(`Solved: ${success}`);
  console.log(`MRV attempts (backtracks): ${stats.attempts}`);
  console.log(`Cells solved by Naked Single: ${stats.naked}`);
  console.log(`Cells solved by Hidden Single: ${stats.hidden}`);
  console.log(`Cells solved/tried by MRV: ${stats.mrv}`);
  console.log('');
  console.log('Solution:');
  board.forEach(row => console.log(row.join(' ')));

  // Verify solution correctness
  let valid = true;
  for (let r = 0; r < N && valid; r++) {
    const rowSet = new Set(board[r]);
    if (rowSet.size !== 9 || rowSet.has(0)) valid = false;
  }
  for (let c = 0; c < N && valid; c++) {
    const col = new Set(board.map(r => r[c]));
    if (col.size !== 9 || col.has(0)) valid = false;
  }
  for (let br = 0; br < N && valid; br += BOX)
    for (let bc = 0; bc < N && valid; bc += BOX) {
      const box = new Set();
      for (let dr = 0; dr < BOX; dr++)
        for (let dc = 0; dc < BOX; dc++)
          box.add(board[br+dr][bc+dc]);
      if (box.size !== 9 || box.has(0)) valid = false;
    }
  console.log(`\nSolution valid: ${valid}`);

  // ── HTML output ────────────────────────────────────────────────────────
  const colorMap   = { given: '#d0d0d0', naked: '#a8d8a8', hidden: '#7eb8f7', mrv: '#f5b87a' };
  const labelMap   = { given: 'داده‌شده', naked: 'Naked Single', hidden: 'Hidden Single', mrv: 'MRV Backtracking' };
  const emojiMap   = { given: '🔒', naked: '🟢', hidden: '🔵', mrv: '🟠' };

  let tableRows = '';
  for (let r = 0; r < N; r++) {
    tableRows += '<tr>';
    for (let c = 0; c < N; c++) {
      const m = method[r][c] || 'mrv';
      const bg = colorMap[m];
      let border = 'border:1px solid #aaa;';
      if (c === 2 || c === 5) border += 'border-right:3px solid #333;';
      if (r === 2 || r === 5) border += 'border-bottom:3px solid #333;';
      tableRows += `<td style="background:${bg};${border}" title="${labelMap[m]}">${board[r][c]}</td>`;
    }
    tableRows += '</tr>';
  }

  const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<title>Challenge 2 – AI Escargot</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',Tahoma,sans-serif;background:#0f0f1a;color:#eee;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:40px 20px}
  h1{font-size:2rem;color:#c77dff;margin-bottom:6px;text-align:center}
  .subtitle{color:#888;font-size:0.95rem;margin-bottom:30px;text-align:center}
  table{border-collapse:collapse;border:3px solid #555;border-radius:4px;overflow:hidden;box-shadow:0 8px 32px #0009}
  td{width:56px;height:56px;text-align:center;vertical-align:middle;font-size:1.6rem;font-weight:700;color:#111;cursor:default;transition:filter .15s}
  td:hover{filter:brightness(1.15)}
  .legend{display:flex;gap:20px;margin-top:28px;flex-wrap:wrap;justify-content:center}
  .li{display:flex;align-items:center;gap:8px;font-size:0.9rem;padding:6px 14px;background:#1a1a2e;border-radius:20px;border:1px solid #333}
  .sw{width:20px;height:20px;border-radius:3px;border:1px solid #555;flex-shrink:0}
  .stats{margin-top:24px;background:#16213e;border-radius:12px;padding:20px 32px;font-size:0.95rem;line-height:2;border:1px solid #2a2a4e;text-align:right}
  .stats b{color:#c77dff}
  .valid{margin-top:12px;font-size:1rem;color:${valid?'#5dde6a':'#f55'};font-weight:bold;text-align:center}
</style>
</head>
<body>
<h1>🐌 AI Escargot</h1>
<div class="subtitle">سخت‌ترین سودوکوی دنیا — نوشته کانو ایناباکی • حل‌شده با ۳ تکنیک</div>
<table>${tableRows}</table>
<div class="legend">
  <div class="li"><div class="sw" style="background:#d0d0d0"></div>🔒 داده‌شده (Given)</div>
  <div class="li"><div class="sw" style="background:#a8d8a8"></div>🟢 Naked Single</div>
  <div class="li"><div class="sw" style="background:#7eb8f7"></div>🔵 Hidden Single</div>
  <div class="li"><div class="sw" style="background:#f5b87a"></div>🟠 MRV Backtracking</div>
</div>
<div class="stats">
  <div>🔢 تعداد تلاش‌های backtrack (MRV): <b>${stats.attempts}</b></div>
  <div>🟢 خانه‌های حل‌شده با Naked Single: <b>${stats.naked}</b></div>
  <div>🔵 خانه‌های حل‌شده با Hidden Single: <b>${stats.hidden}</b></div>
  <div>🟠 خانه‌های حل‌شده با MRV: <b>${stats.mrv}</b></div>
</div>
<div class="valid">${valid ? '✅ جواب صحیح تأیید شد' : '❌ جواب نادرست است!'}</div>
</body>
</html>`;

  fs.writeFileSync('e:\\sodoko\\challenge2_result.html', html, 'utf8');
  console.log('\nHTML saved → e:\\sodoko\\challenge2_result.html');

  return { success, valid, stats };
}

main();
