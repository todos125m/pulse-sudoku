import random

def reflect(pos, N):
    while pos < 0 or pos >= N:
        if pos < 0:
            pos = -pos
        if pos >= N:
            pos = 2 * (N - 1) - pos
    return pos

def solve_shell_pulse(N, k, max_solutions=1):
    board = [[0] * N for _ in range(N)]
    solutions = []
    d = k - 1  # شعاع پوسته پالس

    def is_valid(r, c, num):
        # ۱. شرط رخ (عدم تکرار در سطر و ستون)
        for i in range(N):
            if board[r][i] == num or board[i][c] == num:
                return False
        
        # ۲. شرط پالس پوستهای با بازتاب از دیوارها
        for dr in range(-d, d + 1):
            for dc in range(-d, d + 1):
                if max(abs(dr), abs(dc)) != d:  # فقط لبه خارجی موج بررسی میشود
                    continue
                rr = reflect(r + dr, N)
                cc = reflect(c + dc, N)
                if board[rr][cc] == num:
                    return False
        return True

    def backtrack(idx):
        if len(solutions) >= max_solutions:
            return
        if idx == N * N:
            solutions.append([row[:] for row in board])
            return
        
        r, c = divmod(idx, N)
        nums = list(range(1, N + 1))
        random.seed(42 + idx)
        random.shuffle(nums)
        for num in nums:
            if is_valid(r, c, num):
                board[r][c] = num
                backtrack(idx + 1)
                board[r][c] = 0

    backtrack(0)
    return solutions

# اجرا برای جدول ۹×۹ و ضریب k=3
result = solve_shell_pulse(N=9, k=3)
if result:
    for row in result[0]:
        print(" ".join(map(str, row)))
else:
    print("No solution found")
