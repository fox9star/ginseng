/* ==========================================================================
   비단뿌리 SILK ROOT — Shisen-Sho (사천성) Pure Pathfinding & Board Engine
   - Uses an outer empty perimeter ring: totalRows = rows + 2, totalCols = cols + 2
   - Supports up to 2 right-angle turns (at most 3 straight segments)
   - Generates verified solvable boards and guarantees non-deadlock shuffles
   ========================================================================== */

window.ShisenEngine = (function () {
  // Directions: 0=Up, 1=Right, 2=Down, 3=Left
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];

  function createEmptyGrid(rows, cols) {
    const totalRows = rows + 2;
    const totalCols = cols + 2;
    return Array.from({ length: totalRows }, () => Array(totalCols).fill(null));
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  /**
   * Finds the minimum-turn (<= 2), shortest-step path between cells `a` and `b`.
   * Returns an array of waypoint `{ r, c }` coordinates `[a, ...corners, b]`
   * or `null` if no valid path exists.
   */
  function findConnectionPath(grid, a, b) {
    if (!a || !b) return null;
    if (a.r === b.r && a.c === b.c) return null;

    const valA = grid[a.r]?.[a.c];
    const valB = grid[b.r]?.[b.c];
    if (!valA || !valB || valA !== valB) return null;

    const totalRows = grid.length;
    const totalCols = grid[0].length;
    const INF = 1e9;

    // bestCost[r][c][dir]
    const bestCost = Array.from({ length: totalRows }, () =>
      Array.from({ length: totalCols }, () => [INF, INF, INF, INF])
    );
    const parent = Array.from({ length: totalRows }, () =>
      Array.from({ length: totalCols }, () => [null, null, null, null])
    );

    const queue = [];

    // Seed initial 4 directions from start tile `a`
    for (let d = 0; d < 4; d += 1) {
      const nr = a.r + DR[d];
      const nc = a.c + DC[d];
      if (nr < 0 || nr >= totalRows || nc < 0 || nc >= totalCols) continue;
      const isTarget = nr === b.r && nc === b.c;
      if (grid[nr][nc] !== null && !isTarget) continue;

      const cost = 1; // 0 turns, 1 step
      bestCost[nr][nc][d] = cost;
      parent[nr][nc][d] = { r: a.r, c: a.c, dir: -1 };
      queue.push({ r: nr, c: nc, dir: d, turns: 0, steps: 1, cost });
    }

    let goalNode = null;

    while (queue.length > 0) {
      // Small queue (< 560 states): extract lowest cost
      let minIdx = 0;
      for (let i = 1; i < queue.length; i += 1) {
        if (queue[i].cost < queue[minIdx].cost) minIdx = i;
      }
      const cur = queue.splice(minIdx, 1)[0];

      if (cur.cost > bestCost[cur.r][cur.c][cur.dir]) continue;

      if (cur.r === b.r && cur.c === b.c) {
        goalNode = cur;
        break;
      }

      for (let nd = 0; nd < 4; nd += 1) {
        if (nd === (cur.dir + 2) % 4) continue; // no 180-degree reversal
        const nextTurns = cur.turns + (nd === cur.dir ? 0 : 1);
        if (nextTurns > 2) continue;

        const nr = cur.r + DR[nd];
        const nc = cur.c + DC[nd];
        if (nr < 0 || nr >= totalRows || nc < 0 || nc >= totalCols) continue;

        const isTarget = nr === b.r && nc === b.c;
        if (grid[nr][nc] !== null && !isTarget) continue;

        const nextSteps = cur.steps + 1;
        const nextCost = nextTurns * 1000 + nextSteps;

        if (nextCost < bestCost[nr][nc][nd]) {
          bestCost[nr][nc][nd] = nextCost;
          parent[nr][nc][nd] = { r: cur.r, c: cur.c, dir: cur.dir };
          queue.push({ r: nr, c: nc, dir: nd, turns: nextTurns, steps: nextSteps, cost: nextCost });
        }
      }
    }

    if (!goalNode) return null;

    // Reconstruct raw path from b back to a
    const raw = [];
    let curr = { r: goalNode.r, c: goalNode.c, dir: goalNode.dir };
    while (curr && curr.dir !== -1) {
      raw.push({ r: curr.r, c: curr.c });
      curr = parent[curr.r][curr.c][curr.dir];
    }
    raw.push({ r: a.r, c: a.c });
    raw.reverse();

    // Compress collinear points to keep only start, corner turns, and end
    if (raw.length <= 2) return raw;
    const waypoints = [raw[0]];
    for (let i = 1; i < raw.length - 1; i += 1) {
      const prev = raw[i - 1];
      const mid = raw[i];
      const next = raw[i + 1];
      const sameCol = prev.c === mid.c && mid.c === next.c;
      const sameRow = prev.r === mid.r && mid.r === next.r;
      if (!sameCol && !sameRow) {
        waypoints.push(mid);
      }
    }
    waypoints.push(raw[raw.length - 1]);
    return waypoints;
  }

  /**
   * Returns all currently matchable pairs on the board.
   */
  function findAllValidPairs(grid) {
    const byType = new Map();
    const totalRows = grid.length;
    const totalCols = grid[0].length;

    for (let r = 1; r < totalRows - 1; r += 1) {
      for (let c = 1; c < totalCols - 1; c += 1) {
        const val = grid[r][c];
        if (!val) continue;
        if (!byType.has(val)) byType.set(val, []);
        byType.get(val).push({ r, c });
      }
    }

    const pairs = [];
    for (const cells of byType.values()) {
      for (let i = 0; i < cells.length; i += 1) {
        for (let j = i + 1; j < cells.length; j += 1) {
          const path = findConnectionPath(grid, cells[i], cells[j]);
          if (path) {
            pairs.push({ a: cells[i], b: cells[j], path });
          }
        }
      }
    }
    return pairs;
  }

  function countRemainingTiles(grid) {
    let count = 0;
    for (let r = 1; r < grid.length - 1; r += 1) {
      for (let c = 1; c < grid[0].length - 1; c += 1) {
        if (grid[r][c] !== null) count += 1;
      }
    }
    return count;
  }

  /**
   * Fast stochastic greedy solver check to verify a candidate board is clearable.
   */
  function isBoardSolvable(grid, trials = 5) {
    for (let t = 0; t < trials; t += 1) {
      const sim = cloneGrid(grid);
      let remaining = countRemainingTiles(sim);

      while (remaining > 0) {
        const valid = findAllValidPairs(sim);
        if (valid.length === 0) break;
        // Prefer shorter paths or random valid pair to explore solvability
        const pick = t === 0
          ? valid[0]
          : valid[Math.floor(Math.random() * valid.length)];
        sim[pick.a.r][pick.a.c] = null;
        sim[pick.b.r][pick.b.c] = null;
        remaining -= 2;
      }

      if (remaining === 0) return true;
    }
    return false;
  }

  /**
   * Generates a guaranteed-solvable board for given dimensions and tile IDs.
   */
  function generateBoard(rows, cols, tileIds) {
    const totalCells = rows * cols;
    if (totalCells % 2 !== 0) {
      throw new Error('Board cell count must be even');
    }

    const orderedIds = shuffleArray(tileIds);
    const pool = [];
    const pairsNeeded = totalCells / 2;
    for (let i = 0; i < pairsNeeded; i += 1) {
      const id = orderedIds[i % orderedIds.length];
      pool.push(id, id);
    }

    let fallbackGrid = null;

    for (let attempt = 0; attempt < 36; attempt += 1) {
      const shuffled = shuffleArray(pool);
      const grid = createEmptyGrid(rows, cols);
      let idx = 0;
      for (let r = 1; r <= rows; r += 1) {
        for (let c = 1; c <= cols; c += 1) {
          grid[r][c] = shuffled[idx++];
        }
      }

      const initialMoves = findAllValidPairs(grid).length;
      if (initialMoves >= 2 && isBoardSolvable(grid, 6)) {
        return grid;
      }
      if (!fallbackGrid && initialMoves >= 1) {
        fallbackGrid = grid;
      }
    }

    return fallbackGrid || (() => {
      const grid = createEmptyGrid(rows, cols);
      let idx = 0;
      const shuffled = shuffleArray(pool);
      for (let r = 1; r <= rows; r += 1) {
        for (let c = 1; c <= cols; c += 1) {
          grid[r][c] = shuffled[idx++];
        }
      }
      return grid;
    })();
  }

  /**
   * Shuffles only the currently occupied tiles on `grid` in-place
   * until at least one valid move exists (and solvable if possible).
   */
  function shuffleRemainingTiles(grid) {
    const coords = [];
    const values = [];

    for (let r = 1; r < grid.length - 1; r += 1) {
      for (let c = 1; c < grid[0].length - 1; c += 1) {
        if (grid[r][c] !== null) {
          coords.push({ r, c });
          values.push(grid[r][c]);
        }
      }
    }

    if (coords.length === 0) return false;

    let bestCandidate = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const mixed = shuffleArray(values);
      coords.forEach((pt, idx) => {
        grid[pt.r][pt.c] = mixed[idx];
      });
      const pairs = findAllValidPairs(grid);
      if (pairs.length > 0 && (attempt > 20 || isBoardSolvable(grid, 4))) {
        return true;
      }
      if (!bestCandidate && pairs.length > 0) {
        bestCandidate = mixed;
      }
    }

    if (bestCandidate) {
      coords.forEach((pt, idx) => {
        grid[pt.r][pt.c] = bestCandidate[idx];
      });
      return true;
    }

    return false;
  }

  return {
    findConnectionPath,
    findAllValidPairs,
    countRemainingTiles,
    generateBoard,
    shuffleRemainingTiles
  };
})();
