# pulse-sudoku

Experiments on cell selection in backtracking Sudoku solvers, and on Sudoku variants.

## Main experiment
A geometric tie-breaker on top of MRV (minimum remaining values), compared in pairs on the same 400 minimal unique-solution puzzles
(seed 20261121, metric: search nodes). Mean nodes went from 55 to 26 and the worst case from 1,057 to 297.
The effect is uneven: 60.3% of puzzles improved and 34.8% got worse. Full write-up (Persian): `pulse_paper.html`.

```
node challenge1_clean.js --compare
```

## Other experiments
Open `index.html`: difficulty phase transition, a hard-puzzle solve, an anti-knight constraint, 16x16 and 25x25 scaling,
and 27x27 / 100x100 boards.
