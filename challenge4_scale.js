// Challenge 4 – N×N Sudoku Scalability (16×16 and 25×25) with verifyBoard
'use strict';

// ─── Utility ────────────────────────────────────────────────────────────────

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─── allNeighbors ────────────────────────────────────────────────────────────

function allNeighbors(r, c, N) {
  const B = Math.round(Math.sqrt(N));
  const seen = new Set();
  const neighbors = [];
  const br = Math.floor(r / B) * B;
  const bc = Math.floor(c / B) * B;
  for (let i = 0; i < N; i++) {
    // row
    if (i !== c) { const k = r * N + i; if (!seen.has(k)) { seen.add(k); neighbors.push([r, i]); } }
    // col
    if (i !== r) { const k = i * N + c; if (!seen.has(k)) { seen.add(k); neighbors.push([i, c]); } }
  }
  for (let dr = 0; dr < B; dr++) {
    for (let dc = 0; dc < B; dc++) {
      const nr = br + dr, nc = bc + dc;
      if (nr === r && nc === c) continue;
      const k = nr * N + nc;
      if (!seen.has(k)) { seen.add(k); neighbors.push([nr, nc]); }
    }
  }
  return neighbors;
}

// ─── firePulse ───────────────────────────────────────────────────────────────

function firePulse(board, domains, r, c, val, N) {
  board[r][c] = val;
  domains[r][c] = new Set();
  const neighbors = allNeighbors(r, c, N);
  for (const [nr, nc] of neighbors) {
    domains[nr][nc].delete(val);
  }
}

// ─── Build complete board via backtracking + MRV ─────────────────────────────

function buildComplete(N) {
  const B = Math.round(Math.sqrt(N));
  const board = Array.from({ length: N }, () => Array(N).fill(0));
  const domains = Array.from({ length: N }, (_, r) =>
    Array.from({ length: N }, (__, c) => new Set(Array.from({ length: N }, (_, i) => i + 1)))
  );

  // Seed first block with shuffled 1..N for variety
  const firstVals = shuffleArray(Array.from({ length: N }, (_, i) => i + 1));
  let idx = 0;
  for (let dr = 0; dr < B; dr++) {
    for (let dc = 0; dc < B; dc++) {
      firePulse(board, domains, dr, dc, firstVals[idx++], N);
    }
  }

  let attempts = 0;
  function bt() {
    // find unassigned cell with MRV
    let minSize = Infinity, mr = -1, mc = -1;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (board[r][c] === 0) {
          const s = domains[r][c].size;
          if (s < minSize) { minSize = s; mr = r; mc = c; }
        }
      }
    }
    if (mr === -1) return true; // all filled
    if (minSize === 0) return false;

    const vals = shuffleArray([...domains[mr][mc]]);
    for (const v of vals) {
      attempts++;
      // snapshot
      const boardSnap = board.map(row => row.slice());
      const domSnap = domains.map(row => row.map(d => new Set(d)));
      firePulse(board, domains, mr, mc, v, N);
      if (bt()) return true;
      // restore
      for (let r = 0; r < N; r++) board[r] = boardSnap[r];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) domains[r][c] = domSnap[r][c];
    }
    return false;
  }

  const ok = bt();
  return { board, attempts, ok };
}

// ─── Remove 40% of cells ─────────────────────────────────────────────────────

function removeForty(board, N) {
  const puzzle = board.map(row => row.slice());
  const total = N * N;
  const toRemove = Math.floor(total * 0.4);
  const positions = shuffleArray(Array.from({ length: total }, (_, i) => i));
  for (let i = 0; i < toRemove; i++) {
    const pos = positions[i];
    puzzle[Math.floor(pos / N)][pos % N] = 0;
  }
  return puzzle;
}

// ─── Solver with MRV ─────────────────────────────────────────────────────────

function solve(puzzle, N) {
  const board = puzzle.map(row => row.slice());
  const domains = Array.from({ length: N }, (_, r) =>
    Array.from({ length: N }, (__, c) => {
      if (board[r][c] !== 0) return new Set();
      return new Set(Array.from({ length: N }, (_, i) => i + 1));
    })
  );

  // Apply givens
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c] !== 0) {
        const v = board[r][c];
        const neighbors = allNeighbors(r, c, N);
        for (const [nr, nc] of neighbors) {
          domains[nr][nc].delete(v);
        }
      }
    }
  }

  let attempts = 0;
  function bt() {
    let minSize = Infinity, mr = -1, mc = -1;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (board[r][c] === 0) {
          const s = domains[r][c].size;
          if (s < minSize) { minSize = s; mr = r; mc = c; }
        }
      }
    }
    if (mr === -1) return true;
    if (minSize === 0) return false;

    const vals = [...domains[mr][mc]];
    for (const v of vals) {
      attempts++;
      const boardSnap = board.map(row => row.slice());
      const domSnap = domains.map(row => row.map(d => new Set(d)));
      firePulse(board, domains, mr, mc, v, N);
      if (bt()) return true;
      for (let r = 0; r < N; r++) board[r] = boardSnap[r];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) domains[r][c] = domSnap[r][c];
    }
    return false;
  }

  const ok = bt();
  return { board, attempts, ok };
}

// ─── verifyBoard ─────────────────────────────────────────────────────────────

function verifyBoard(board, N) {
  const B = Math.round(Math.sqrt(N));
  const conflicts = [];
  const expected = new Set(Array.from({ length: N }, (_, i) => i + 1));

  // Rows
  for (let r = 0; r < N; r++) {
    const vals = board[r];
    const seen = new Set();
    const dups = [];
    for (let c = 0; c < N; c++) {
      const v = vals[c];
      if (!expected.has(v)) { conflicts.push(`Row ${r + 1}: invalid value ${v} at col ${c + 1}`); }
      else if (seen.has(v)) { dups.push(v); }
      else { seen.add(v); }
    }
    if (dups.length > 0) conflicts.push(`Row ${r + 1}: duplicate(s) ${dups.join(',')}`);
    for (const v of expected) if (!seen.has(v)) conflicts.push(`Row ${r + 1}: missing ${v}`);
  }

  // Cols
  for (let c = 0; c < N; c++) {
    const seen = new Set();
    const dups = [];
    for (let r = 0; r < N; r++) {
      const v = board[r][c];
      if (seen.has(v)) dups.push(v);
      else seen.add(v);
    }
    if (dups.length > 0) conflicts.push(`Col ${c + 1}: duplicate(s) ${dups.join(',')}`);
    for (const v of expected) if (!seen.has(v)) conflicts.push(`Col ${c + 1}: missing ${v}`);
  }

  // Blocks
  for (let br = 0; br < B; br++) {
    for (let bc = 0; bc < B; bc++) {
      const seen = new Set();
      const dups = [];
      for (let dr = 0; dr < B; dr++) {
        for (let dc = 0; dc < B; dc++) {
          const v = board[br * B + dr][bc * B + dc];
          if (seen.has(v)) dups.push(v);
          else seen.add(v);
        }
      }
      if (dups.length > 0) conflicts.push(`Block (${br + 1},${bc + 1}): duplicate(s) ${dups.join(',')}`);
      for (const v of expected) if (!seen.has(v)) conflicts.push(`Block (${br + 1},${bc + 1}): missing ${v}`);
    }
  }

  if (conflicts.length === 0) return { result: 'VALID', conflicts: [] };
  return { result: 'INVALID', conflicts };
}

// ─── Run for a given N ───────────────────────────────────────────────────────

async function runForN(N) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`  ${N}×${N} Sudoku (block ${Math.round(Math.sqrt(N))}×${Math.round(Math.sqrt(N))})`);
  console.log('='.repeat(60));

  // Build complete board
  const t0 = Date.now();
  const { board: complete, attempts: buildAttempts } = buildComplete(N);
  const buildTime = Date.now() - t0;
  console.log(`  Build:  ${buildTime} ms, ${buildAttempts} attempts`);

  // Remove 40%
  const puzzle = removeForty(complete, N);
  const removed = puzzle.flat().filter(v => v === 0).length;
  console.log(`  Removed ${removed}/${N * N} cells (${((removed / (N * N)) * 100).toFixed(1)}%)`);

  // Solve
  const t1 = Date.now();
  const { board: solved, attempts: solveAttempts, ok } = solve(puzzle, N);
  const solveTime = Date.now() - t1;
  console.log(`  Solve:  ${solveTime} ms, ${solveAttempts} attempts, success=${ok}`);

  // Verify
  const v = verifyBoard(solved, N);
  console.log(`  Verify: ${v.result}`);
  if (v.conflicts.length > 0) {
    v.conflicts.slice(0, 10).forEach(c => console.log(`    ✗ ${c}`));
    if (v.conflicts.length > 10) console.log(`    ... and ${v.conflicts.length - 10} more`);
  }

  return {
    N,
    buildTime, buildAttempts,
    solveTime, solveAttempts,
    ok,
    verify: v,
    complete,
    puzzle,
    solved
  };
}

// ─── Generate HTML ────────────────────────────────────────────────────────────

function generateHTML(results) {
  // Assign pulse-layer colors based on value bands
  function cellClass(val, N) {
    if (val === 0) return 'empty';
    const band = Math.ceil(val / (N / 4));
    return `pulse-${band}`;
  }

  function tableHTML(data, N, label, type) {
    const B = Math.round(Math.sqrt(N));
    const isGiven = data.puzzle;
    let html = `<div class="board-wrap"><h2>${label} (${N}×${N})</h2>`;
    html += `<div class="stats">Build: ${data.buildTime}ms (${data.buildAttempts} attempts) | Solve: ${data.solveTime}ms (${data.solveAttempts} attempts) | Verify: <span class="${data.verify.result === 'VALID' ? 'valid' : 'invalid'}">${data.verify.result}</span></div>`;
    html += `<table class="sudoku n${N}">`;
    for (let r = 0; r < N; r++) {
      html += '<tr>';
      for (let c = 0; c < N; c++) {
        const val = data.solved[r][c];
        const given = data.puzzle[r][c] !== 0;
        const cls = cellClass(val, N) + (given ? ' given' : '');
        const br = Math.floor(r / B);
        const bc = Math.floor(c / B);
        const blockEdgeR = (br % 2 === 0) ? 'block-dark-r' : 'block-light-r';
        const blockEdgeC = (bc % 2 === 0) ? 'block-dark-c' : 'block-light-c';
        const isBlockBottom = ((r + 1) % B === 0 && r !== N - 1);
        const isBlockRight = ((c + 1) % B === 0 && c !== N - 1);
        let style = '';
        if (isBlockBottom) style += 'border-bottom: 2px solid #444;';
        if (isBlockRight) style += 'border-right: 2px solid #444;';
        const display = val === 0 ? '' : val;
        html += `<td class="${cls}" style="${style}"${given ? ' data-given="1"' : ''}>${display}</td>`;
      }
      html += '</tr>';
    }
    html += '</table></div>';
    return html;
  }

  const r16 = results.find(r => r.N === 16);
  const r25 = results.find(r => r.N === 25);

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Challenge 4 – Scale 16×16 & 25×25</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #0a0a1a;
    color: #e0e0ff;
    font-family: 'Segoe UI', sans-serif;
    min-height: 100vh;
    padding: 20px;
  }
  h1 {
    text-align: center;
    font-size: 2rem;
    margin-bottom: 24px;
    background: linear-gradient(135deg, #7f7fff, #ff7fff);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    text-shadow: none;
  }
  .container {
    display: flex;
    flex-wrap: wrap;
    gap: 32px;
    justify-content: center;
    align-items: flex-start;
  }
  .board-wrap {
    text-align: center;
  }
  h2 {
    font-size: 1.3rem;
    margin-bottom: 10px;
    color: #aaaaff;
  }
  .stats {
    font-size: 0.75rem;
    color: #888;
    margin-bottom: 8px;
  }
  .valid { color: #44ff88; font-weight: bold; }
  .invalid { color: #ff4444; font-weight: bold; }

  table.sudoku {
    border-collapse: collapse;
    border: 3px solid #666;
  }
  table.sudoku td {
    border: 1px solid #333;
    text-align: center;
    font-weight: bold;
    transition: background 0.15s;
    cursor: default;
    color: #fff;
  }
  table.sudoku.n16 td { width: 28px; height: 28px; font-size: 11px; }
  table.sudoku.n25 td { width: 22px; height: 22px; font-size: 9px; }

  /* Pulse layer colors */
  .pulse-1  { background: #1a1a4a; }
  .pulse-2  { background: #1a2a3a; }
  .pulse-3  { background: #2a1a3a; }
  .pulse-4  { background: #1a3a2a; }

  .given { opacity: 0.95; }
  td[data-given="1"].pulse-1 { background: #2a2a7a; }
  td[data-given="1"].pulse-2 { background: #2a4a6a; }
  td[data-given="1"].pulse-3 { background: #4a2a6a; }
  td[data-given="1"].pulse-4 { background: #2a6a4a; }

  .empty { background: #111; color: #333; }

  td:hover { filter: brightness(1.8); }

  @keyframes pulse {
    0%   { box-shadow: 0 0 0 0 rgba(127,127,255,0.4); }
    70%  { box-shadow: 0 0 0 6px rgba(127,127,255,0); }
    100% { box-shadow: 0 0 0 0 rgba(127,127,255,0); }
  }
  td[data-given="1"]:hover { animation: pulse 0.6s ease-out; }
</style>
</head>
<body>
<h1>🔢 Challenge 4 – Scale 16×16 &amp; 25×25</h1>
<div class="container">
${tableHTML(r16, 16, '16×16 Sudoku', '16')}
${tableHTML(r25, 25, '25×25 Sudoku', '25')}
</div>
</body>
</html>`;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const fs = require('fs');

(async () => {
  const results = [];

  for (const N of [16, 25]) {
    const data = await runForN(N);
    results.push(data);
  }

  // Write HTML
  const html = generateHTML(results);
  fs.writeFileSync('e:\\sodoko\\challenge4_result.html', html, 'utf8');
  console.log('\n✅ HTML written to e:\\sodoko\\challenge4_result.html');

  // Summary JSON
  const summary = results.map(r => ({
    N: r.N,
    buildTime: r.buildTime,
    buildAttempts: r.buildAttempts,
    solveTime: r.solveTime,
    solveAttempts: r.solveAttempts,
    solveSucess: r.ok,
    verifyResult: r.verify.result,
    conflictCount: r.verify.conflicts.length
  }));
  fs.writeFileSync('e:\\sodoko\\challenge4_result.json', JSON.stringify(summary, null, 2), 'utf8');
  console.log('✅ JSON written to e:\\sodoko\\challenge4_result.json');

  console.log('\n📊 Summary:');
  for (const r of summary) {
    console.log(`  ${r.N}×${r.N}: build=${r.buildTime}ms/${r.buildAttempts}att, solve=${r.solveTime}ms/${r.solveAttempts}att, verify=${r.verifyResult}`);
  }
})();
