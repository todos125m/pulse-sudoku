// Challenge 1 – Phase Transition / Break Point Analysis
// Sudoku solver with Block-Seed + MRV backtracking
// Counts backtrack attempts as difficulty measure

'use strict';
const fs = require('fs');

// ─── RNG ──────────────────────────────────────────────────────────────────
function makeLCG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─── Sudoku Core ───────────────────────────────────────────────────────────
function emptyGrid() {
  return Array.from({ length: 9 }, () => new Array(9).fill(0));
}
function cloneGrid(g) { return g.map(r => r.slice()); }

function getCandidates(g, r, c) {
  const used = new Set([0]);
  for (let i = 0; i < 9; i++) {
    used.add(g[r][i]);
    used.add(g[i][c]);
  }
  const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++)
    for (let dc = 0; dc < 3; dc++)
      used.add(g[br + dr][bc + dc]);
  const res = [];
  for (let n = 1; n <= 9; n++) if (!used.has(n)) res.push(n);
  return res;
}

// MRV: pick unfilled cell with fewest legal values
function mrvCell(g) {
  let best = null, bestLen = 10;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (g[r][c] !== 0) continue;
      const cands = getCandidates(g, r, c);
      if (cands.length < bestLen) {
        bestLen = cands.length;
        best = { r, c, cands };
        if (bestLen === 0) return best;   // dead-end fast exit
      }
    }
  }
  return best;
}

const MAX_ATTEMPTS = 200000; // cap per puzzle to avoid infinite loops

function solve(g, counter) {
  if (counter.attempts >= MAX_ATTEMPTS) return false; // bail out
  const cell = mrvCell(g);
  if (!cell) return true;  // all cells filled → solved
  const { r, c, cands } = cell;
  if (cands.length === 0) return false; // dead end

  for (const num of cands) {
    counter.attempts++;
    if (counter.attempts >= MAX_ATTEMPTS) return false;
    g[r][c] = num;
    if (solve(g, counter)) return true;
    g[r][c] = 0;
  }
  return false;
}

// ─── Full Grid Generation (Block-Seed) ────────────────────────────────────
function generateFullGrid(seed) {
  const rng = makeLCG(seed);
  const g = emptyGrid();
  // Fill the 3 diagonal blocks (mutually independent)
  for (let block = 0; block < 3; block++) {
    const nums = shuffle([1,2,3,4,5,6,7,8,9], rng);
    const br = block * 3, bc = block * 3;
    let idx = 0;
    for (let dr = 0; dr < 3; dr++)
      for (let dc = 0; dc < 3; dc++)
        g[br + dr][bc + dc] = nums[idx++];
  }
  const counter = { attempts: 0 };
  if (!solve(g, counter)) return null;
  return g;
}

// ─── Single Experiment ─────────────────────────────────────────────────────
function runExperiment(fullGrid, numGiven, rng) {
  const positions = [];
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      positions.push([r, c]);
  shuffle(positions, rng);

  const given = new Set(positions.slice(0, numGiven).map(([r,c]) => r * 9 + c));
  const puzzle = emptyGrid();
  for (let r = 0; r < 9; r++)
    for (let c = 0; c < 9; c++)
      if (given.has(r * 9 + c))
        puzzle[r][c] = fullGrid[r][c];

  const counter = { attempts: 0 };
  solve(puzzle, counter);
  return counter.attempts; // may be MAX_ATTEMPTS if capped
}

// ─── Main ──────────────────────────────────────────────────────────────────
const GIVEN_LEVELS = [10, 15, 17, 18, 20, 22, 24, 25, 27, 30, 35, 40, 45, 50];
const TRIALS = 20;

console.log('Generating full 9×9 Sudoku grid with Block-Seed + MRV...');
const fullGrid = generateFullGrid(42);
if (!fullGrid) { console.error('Failed to generate full grid!'); process.exit(1); }
console.log('Full grid generated successfully.\n');

const rng = makeLCG(1337);
const results = [];

for (const numGiven of GIVEN_LEVELS) {
  const attempts = [];
  for (let t = 0; t < TRIALS; t++) {
    const a = runExperiment(fullGrid, numGiven, rng);
    attempts.push(a);
  }
  const avg = attempts.reduce((s, x) => s + x, 0) / TRIALS;
  const maxA = Math.max(...attempts);
  const capped = attempts.filter(x => x >= MAX_ATTEMPTS).length;
  console.log(
    `Given: ${String(numGiven).padStart(2)} | Avg: ${avg.toFixed(1).padStart(10)} | Max: ${String(maxA).padStart(8)}` +
    (capped ? ` | ⚠ ${capped} capped` : '')
  );
  results.push({
    numGiven,
    avgAttempts: parseFloat(avg.toFixed(2)),
    maxAttempts: maxA,
    trials: attempts,
    cappedCount: capped
  });
}

// ─── Save JSON ─────────────────────────────────────────────────────────────
const jsonPath = 'e:\\sodoko\\challenge1_result.json';
fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2), 'utf8');
console.log(`\nResults saved to ${jsonPath}`);

// ─── Build HTML chart ──────────────────────────────────────────────────────
const labels    = JSON.stringify(results.map(r => r.numGiven));
const dataAvg   = JSON.stringify(results.map(r => r.avgAttempts));
const peakIdx   = results.indexOf(results.reduce((a, b) => a.avgAttempts > b.avgAttempts ? a : b));
const peakGiven = results[peakIdx].numGiven;
const peakAvg   = results[peakIdx].avgAttempts;
const minAvg    = Math.min(...results.map(r => r.avgAttempts));
const minGiven  = results.find(r => r.avgAttempts === minAvg).numGiven;

const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<title>نقطه شکست پالس – Phase Transition</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"><\/script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{
    font-family:'Segoe UI',Tahoma,sans-serif;
    background:linear-gradient(135deg,#0f0c29,#302b63,#24243e);
    min-height:100vh;display:flex;flex-direction:column;
    align-items:center;justify-content:center;color:#fff;padding:2rem;
  }
  h1{font-size:1.8rem;margin-bottom:.4rem;color:#a78bfa;text-shadow:0 0 20px #7c3aed66}
  .subtitle{font-size:.9rem;color:#94a3b8;margin-bottom:1.8rem}
  .wrap{
    background:rgba(255,255,255,.05);border:1px solid rgba(167,139,250,.3);
    border-radius:16px;padding:2rem;width:100%;max-width:900px;
    backdrop-filter:blur(10px);box-shadow:0 8px 32px rgba(0,0,0,.4)
  }
  .cards{display:flex;gap:1rem;flex-wrap:wrap;justify-content:center;margin-top:1.4rem}
  .card{
    background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.4);
    border-radius:10px;padding:.7rem 1.2rem;text-align:center;min-width:120px
  }
  .card .v{font-size:1.4rem;font-weight:700;color:#a78bfa}
  .card .l{font-size:.72rem;color:#94a3b8;margin-top:3px}
  .note{font-size:.75rem;color:#64748b;margin-top:.8rem;text-align:center}
</style>
</head>
<body>
<h1>📊 نقطه شکست پالس (Phase Transition)</h1>
<p class="subtitle">میانگین تلاش‌های backtracking solver — ${TRIALS} آزمایش در هر سطح</p>
<div class="wrap">
  <canvas id="chart"></canvas>
  <div class="cards" id="cards"></div>
  <p class="note">⚠ حداکثر تعداد تلاش هر پازل: ${MAX_ATTEMPTS.toLocaleString()} — پازل‌های خیلی کم‌سرنخ ممکن است به سقف برخورد کنند</p>
</div>
<script>
const labels=${labels};
const data=${dataAvg};
const peakIdx=${peakIdx};

const bg=data.map((_,i)=>i===peakIdx?'rgba(239,68,68,.85)':'rgba(167,139,250,.75)');
const bc=data.map((_,i)=>i===peakIdx?'#ef4444':'#a78bfa');

new Chart(document.getElementById('chart').getContext('2d'),{
  type:'bar',
  data:{
    labels:labels.map(l=>l+' عدد'),
    datasets:[{label:'میانگین تلاش‌ها',data,backgroundColor:bg,borderColor:bc,borderWidth:2,borderRadius:6}]
  },
  options:{
    responsive:true,
    plugins:{
      legend:{labels:{color:'#e2e8f0',font:{size:13}}},
      tooltip:{callbacks:{label:c=>' میانگین: '+c.parsed.y.toLocaleString()}}
    },
    scales:{
      x:{ticks:{color:'#cbd5e1'},grid:{color:'rgba(255,255,255,.05)'},
         title:{display:true,text:'تعداد اعداد داده‌شده',color:'#94a3b8'}},
      y:{ticks:{color:'#cbd5e1'},grid:{color:'rgba(255,255,255,.08)'},
         title:{display:true,text:'میانگین تلاش‌های backtracking',color:'#94a3b8'},
         beginAtZero:true}
    }
  }
});

document.getElementById('cards').innerHTML=\`
  <div class="card"><div class="v">${peakGiven}</div><div class="l">🔴 نقطه شکست</div></div>
  <div class="card"><div class="v">${peakAvg.toLocaleString()}</div><div class="l">بیشترین میانگین</div></div>
  <div class="card"><div class="v">${minGiven}</div><div class="l">🟢 آسان‌ترین سطح</div></div>
  <div class="card"><div class="v">${minAvg.toLocaleString()}</div><div class="l">کمترین میانگین</div></div>
  <div class="card"><div class="v">${TRIALS}</div><div class="l">آزمایش در هر سطح</div></div>
  <div class="card"><div class="v">${GIVEN_LEVELS.length}</div><div class="l">سطح مختلف</div></div>
\`;
<\/script>
</body>
</html>`;

const htmlPath = 'e:\\sodoko\\challenge1_chart.html';
fs.writeFileSync(htmlPath, html, 'utf8');
console.log(`Chart saved to ${htmlPath}`);
console.log('\n✅ Done!');
