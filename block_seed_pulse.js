function generateBlockSeedPulseSudoku() {
  let attempts = 0;

  while (true) {
    attempts++;
    const board = Array.from({ length: 9 }, () => Array(9).fill(0));
    const domains = Array.from({ length: 9 }, () =>
      Array.from({ length: 9 }, () => new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]))
    );

    function firePulse(r, c, val) {
      board[r][c] = val;
      domains[r][c].clear();

      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;

      for (let i = 0; i < 9; i++) {
        if (board[r][i] === 0) domains[r][i].delete(val);
        if (board[i][c] === 0) domains[i][c].delete(val);
      }
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const rr = br + dr, cc = bc + dc;
          if (board[rr][cc] === 0) domains[rr][cc].delete(val);
        }
      }
    }

    let failed = false;

    for (let block = 0; block < 9; block++) {
      const br = Math.floor(block / 3) * 3;
      const bc = (block % 3) * 3;
      const r = br + Math.floor(Math.random() * 3);
      const c = bc + Math.floor(Math.random() * 3);

      const choices = Array.from(domains[r][c]);
      if (choices.length === 0) { failed = true; break; }

      const pick = choices[Math.floor(Math.random() * choices.length)];
      firePulse(r, c, pick);
    }

    if (failed) continue;

    for (let step = 0; step < 72; step++) {
      let bestR = -1, bestC = -1, minLen = 10;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board[r][c] === 0) {
            const len = domains[r][c].size;
            if (len === 0) { failed = true; break; }
            if (len < minLen) {
              minLen = len;
              bestR = r;
              bestC = c;
            }
          }
        }
        if (failed) break;
      }
      if (failed) break;

      const choices = Array.from(domains[bestR][bestC]);
      const pick = choices[Math.floor(Math.random() * choices.length)];
      firePulse(bestR, bestC, pick);
    }

    if (!failed) {
      return { board, attempts };
    }
  }
}

const result = generateBlockSeedPulseSudoku();
console.log(`موفق شد! تعداد تلاش‌ها: ${result.attempts}`);
result.board.forEach((row, i) => console.log(`ردیف ${i}: ` + row.join(' ')));
