function solveHalfFilledWithPulse(initialBoard) {
  let attempts = 0;

  while (attempts < 500) {
    attempts++;
    const board = initialBoard.map(row => [...row]);
    const domains = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set([1,2,3,4,5,6,7,8,9]))
    );

    let purePulseSolved = 0;
    let contradiction = false;

    function firePulse(r, c, val, isInitial = false) {
      board[r][c] = val;
      domains[r][c].clear();
      if (!isInitial) purePulseSolved++;

      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;
      const neighbors = new Set();

      for (let i = 0; i < 9; i++) {
        if (i !== c) neighbors.add(`${r},${i}`);
        if (i !== r) neighbors.add(`${i},${c}`);
      }
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const rr = br + dr, cc = bc + dc;
          if (rr !== r || cc !== c) neighbors.add(`${rr},${cc}`);
        }
      }

      for (const key of neighbors) {
        const [nr, nc] = key.split(',').map(Number);
        if (board[nr][nc] === 0 && domains[nr][nc].has(val)) {
          domains[nr][nc].delete(val);
          if (domains[nr][nc].size === 0) {
            contradiction = true;
            return;
          }
          if (domains[nr][nc].size === 1) {
            const forcedVal = Array.from(domains[nr][nc])[0];
            firePulse(nr, nc, forcedVal, false);
            if (contradiction) return;
          }
        }
      }
    }

    // پالس اعداد اولیه
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (initialBoard[r][c] !== 0) {
          firePulse(r, c, initialBoard[r][c], true);
          if (contradiction) break;
        }
      }
      if (contradiction) break;
    }

    if (contradiction) return { status: "معمای غیرممکن (تناقض اولیه)", attempts };

    let failed = false;
    while (true) {
      let bestR = -1, bestC = -1, minLen = 10;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board[r][c] === 0) {
            const len = domains[r][c].size;
            if (len < minLen) { minLen = len; bestR = r; bestC = c; }
          }
        }
      }
      if (bestR === -1) break;

      const choices = Array.from(domains[bestR][bestC]);
      const pick = choices[Math.floor(Math.random() * choices.length)];
      firePulse(bestR, bestC, pick, false);
      if (contradiction) { failed = true; break; }
    }

    if (!failed) {
      return { board, attempts, purePulseSolved };
    }
  }
  return { status: "در 500 تلاش حل نشد", attempts };
}

// پازل نیمه‌پر استاندارد (30 عدد از پیش پر شده)
const mediumPuzzle = [
  [5, 3, 0,  0, 7, 0,  0, 0, 0],
  [6, 0, 0,  1, 9, 5,  0, 0, 0],
  [0, 9, 8,  0, 0, 0,  0, 6, 0],

  [8, 0, 0,  0, 6, 0,  0, 0, 3],
  [4, 0, 0,  8, 0, 3,  0, 0, 1],
  [7, 0, 0,  0, 2, 0,  0, 0, 6],

  [0, 6, 0,  0, 0, 0,  2, 8, 0],
  [0, 0, 0,  4, 1, 9,  0, 0, 5],
  [0, 0, 0,  0, 8, 0,  0, 7, 9]
];

const result = solveHalfFilledWithPulse(mediumPuzzle);
if (result.board) {
  console.log(`✅ حل شد! تلاش‌ها: ${result.attempts} | خانه‌های حل‌شده با پالس: ${result.purePulseSolved}`);
  result.board.forEach((row, i) => console.log(`ردیف ${i}: ` + row.join(' ')));
} else {
  console.log(result.status);
}
