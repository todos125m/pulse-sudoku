import random

def random_pulse_fill(N):
    domains = [[set(range(1, N + 1)) for _ in range(N)] for _ in range(N)]
    board = [[0] * N for _ in range(N)]

    for r in range(N):
        for c in range(N):
            if not domains[r][c]:
                return None, (r, c)
            
            choice = random.choice(list(domains[r][c]))
            board[r][c] = choice
            
            for i in range(N):
                domains[r][i].discard(choice)
                domains[i][c].discard(choice)

    return board, None

attempts = 0
while True:
    attempts += 1
    res, fail_pos = random_pulse_fill(9)
    if res is not None:
        print(f"موفق شد! بعد از {attempts} بار تلاش رندم، کل جدول ۹×۹ پر شد:")
        for row in res:
            print(" ".join(map(str, row)))
        break
