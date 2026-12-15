/* ==========================================================================
   비단뿌리 SILK ROOT — 금산 인삼 사천성 Game Controller
   ========================================================================== */

(function () {
  const data = window.SILK_ROOT_DATA;
  const engine = window.ShisenEngine;
  const sound = window.SilkSound;
  if (!data || !engine) return;

  const DIFFICULTIES = {
    easy: { label: '입문 4×6', rows: 4, cols: 6, className: 'size-easy' },
    normal: { label: '표준 6×8', rows: 6, cols: 8, className: 'size-normal' },
    hard: { label: '명인 8×12', rows: 8, cols: 12, className: 'size-hard' }
  };

  const DECKS = {
    all: { label: '전체 19종', filter: () => true },
    ginseng: { label: '인삼 12종', filter: (t) => t.group === 'ginseng' },
    herb: { label: '금산 약초 7종', filter: (t) => t.group === 'herb' }
  };

  const TILE_MAP = new Map(data.tiles.map((t) => [t.id, t]));
  const BEST_KEY_PREFIX = 'silk_root_best_';

  // Read optional URL params (?level=easy|normal|hard&deck=all|ginseng|herb)
  const params = new URLSearchParams(window.location.search);
  const initialDiff = DIFFICULTIES[params.get('level')] ? params.get('level') : 'normal';
  const initialDeck = DECKS[params.get('deck')] ? params.get('deck') : 'all';

  const state = {
    difficulty: initialDiff,
    deck: initialDeck,
    encyclopediaFilter: 'all',
    grid: [],
    selected: null,
    hintPair: null,
    isBusy: false,
    isPaused: false,
    isVictory: false,
    showLabels: true,
    elapsedSeconds: 0,
    timerId: null,
    score: 0,
    combo: 0,
    maxCombo: 0,
    lastMatchAt: 0,
    hintsUsed: 0,
    shufflesUsed: 0,
    totalPairs: 0,
    remainingPairs: 0,
    discoveredIds: new Set()
  };

  // DOM References
  const gridEl = document.getElementById('game-grid');
  const svgOverlay = document.getElementById('path-overlay');
  const pairsEl = document.getElementById('stat-pairs');
  const timerEl = document.getElementById('stat-timer');
  const scoreEl = document.getElementById('stat-score');
  const comboEl = document.getElementById('stat-combo');
  const bestEl = document.getElementById('stat-best');

  const pauseCurtain = document.getElementById('pause-curtain');
  const victoryCurtain = document.getElementById('victory-curtain');
  const victoryStatsEl = document.getElementById('victory-stats');
  const victoryBadgeEl = document.getElementById('victory-badge');

  const loreThumb = document.getElementById('lore-thumb');
  const loreTitle = document.getElementById('lore-title');
  const loreDesc = document.getElementById('lore-desc');
  const loreBadge = document.getElementById('lore-badge');

  const encyclopediaGrid = document.getElementById('encyclopedia-grid');
  const discoveredCountEl = document.getElementById('discovered-count');
  const toastEl = document.getElementById('board-toast');

  const btnHint = document.getElementById('btn-hint');
  const btnShuffle = document.getElementById('btn-shuffle');
  const btnPause = document.getElementById('btn-pause');
  const btnRestart = document.getElementById('btn-restart');
  const btnLabels = document.getElementById('btn-labels');
  const btnSound = document.getElementById('btn-sound');
  const btnResume = document.getElementById('btn-resume');
  const btnPlayAgain = document.getElementById('btn-play-again');

  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  let toastTimeout = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2400);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function loadBest(diff) {
    try {
      const raw = localStorage.getItem(BEST_KEY_PREFIX + diff);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveBest(diff, record) {
    try {
      localStorage.setItem(BEST_KEY_PREFIX + diff, JSON.stringify(record));
    } catch (_) {}
  }

  function updateHud() {
    if (pairsEl) pairsEl.textContent = `${state.remainingPairs} / ${state.totalPairs}`;
    if (timerEl) timerEl.textContent = formatTime(state.elapsedSeconds);
    if (scoreEl) scoreEl.textContent = state.score.toLocaleString('ko-KR');
    if (comboEl) {
      comboEl.textContent = state.combo > 1 ? `×${state.combo}` : '×1';
      comboEl.classList.toggle('is-combo', state.combo > 1);
    }
    if (bestEl) {
      const best = loadBest(state.difficulty);
      bestEl.textContent = best ? `${formatTime(best.time)}` : '--:--';
    }
  }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      if (!state.isPaused && !state.isVictory) {
        state.elapsedSeconds += 1;
        if (timerEl) timerEl.textContent = formatTime(state.elapsedSeconds);
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function renderEncyclopedia() {
    if (!encyclopediaGrid) return;
    const filteredTiles = data.tiles.filter((tile) =>
      state.encyclopediaFilter === 'all' || tile.group === state.encyclopediaFilter
    );
    encyclopediaGrid.innerHTML = filteredTiles.map((tile) => {
      const unlocked = state.discoveredIds.has(tile.id);
      return `
        <article class="tile-lore-card ${unlocked ? 'is-discovered' : ''}">
          <div class="tile-lore-top">
            <div class="tile-lore-img">
              <img src="${tile.image}" alt="${tile.name}" loading="lazy">
            </div>
            <div class="tile-lore-meta">
              <h3>${tile.name}</h3>
              <span>${tile.hanja} · ${tile.tag}</span>
            </div>
          </div>
          <p>${tile.story}</p>
          <div class="tile-lore-foot">
            <span>관련 상품: ${tile.linkedProduct}</span>
            <span class="discovered-pill">${unlocked ? '짝 맞춤 완료' : '미발견'}</span>
          </div>
        </article>
      `;
    }).join('');
    if (discoveredCountEl) {
      discoveredCountEl.textContent = `${state.discoveredIds.size} / ${data.tiles.length} 발견`;
    }
  }

  function updateLoreRibbon(tileId) {
    const tile = TILE_MAP.get(tileId);
    if (!tile) return;
    if (loreThumb) {
      loreThumb.innerHTML = `<img src="${tile.image}" alt="${tile.name}">`;
    }
    if (loreTitle) {
      loreTitle.textContent = `${tile.name} (${tile.hanja}) — ${tile.tag}`;
    }
    if (loreDesc) {
      loreDesc.textContent = tile.story;
    }
    if (loreBadge) {
      loreBadge.textContent = `연관 상품: ${tile.linkedProduct}`;
    }
  }

  function renderBoard() {
    if (!gridEl) return;
    const cfg = DIFFICULTIES[state.difficulty];
    gridEl.style.setProperty('--cols', cfg.cols);
    gridEl.style.setProperty('--rows', cfg.rows);
    gridEl.className = `game-grid ${cfg.className}${state.showLabels ? ' show-labels' : ''}`;

    const totalRows = state.grid.length;
    const totalCols = state.grid[0].length;
    const fragments = [];

    for (let r = 0; r < totalRows; r += 1) {
      for (let c = 0; c < totalCols; c += 1) {
        const isPerim = r === 0 || r === totalRows - 1 || c === 0 || c === totalCols - 1;
        const val = state.grid[r][c];
        const tile = val ? TILE_MAP.get(val) : null;

        let inner = '';
        if (tile) {
          const isSelected = state.selected && state.selected.r === r && state.selected.c === c;
          const isHint = state.hintPair && (
            (state.hintPair.a.r === r && state.hintPair.a.c === c) ||
            (state.hintPair.b.r === r && state.hintPair.b.c === c)
          );
          inner = `
            <button
              class="tile-btn${isSelected ? ' is-selected' : ''}${isHint ? ' is-hint' : ''}"
              type="button"
              data-r="${r}"
              data-c="${c}"
              aria-label="${tile.name} 패 (${r}행 ${c}열)"
            >
              <img src="${tile.image}" alt="${tile.name}" draggable="false">
              <span class="tile-caption">${tile.name}</span>
            </button>
          `;
        }

        fragments.push(
          `<div class="grid-cell${isPerim ? ' is-perimeter' : ''}" data-cell-r="${r}" data-cell-c="${c}">${inner}</div>`
        );
      }
    }

    gridEl.innerHTML = fragments.join('');
    clearSilkPath();
  }

  function getTileButton(r, c) {
    return gridEl?.querySelector(`.tile-btn[data-r="${r}"][data-c="${c}"]`);
  }

  function getCellCenter(r, c, refRect) {
    const cell = gridEl?.querySelector(`[data-cell-r="${r}"][data-cell-c="${c}"]`);
    if (!cell || !refRect) return { x: 0, y: 0 };
    const cellRect = cell.getBoundingClientRect();
    return {
      x: cellRect.left - refRect.left + cellRect.width / 2,
      y: cellRect.top - refRect.top + cellRect.height / 2
    };
  }

  function clearSilkPath() {
    if (svgOverlay) svgOverlay.innerHTML = '';
  }

  function drawSilkPath(waypoints) {
    if (!svgOverlay || !gridEl || !waypoints || waypoints.length < 2) return;
    const svgRect = svgOverlay.getBoundingClientRect();
    svgOverlay.setAttribute('viewBox', `0 0 ${svgRect.width} ${svgRect.height}`);

    const pts = waypoints.map((wp) => getCellCenter(wp.r, wp.c, svgRect));
    const pointsAttr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const start = pts[0];
    const end = pts[pts.length - 1];

    svgOverlay.innerHTML = `
      <polyline class="silk-path-glow" points="${pointsAttr}" />
      <polyline class="silk-path-core" points="${pointsAttr}" stroke-dasharray="1000" stroke-dashoffset="1000" />
      <circle cx="${start.x.toFixed(1)}" cy="${start.y.toFixed(1)}" r="5" fill="#A8262B" />
      <circle cx="${end.x.toFixed(1)}" cy="${end.y.toFixed(1)}" r="5" fill="#A8262B" />
    `;
  }

  function startNewGame(diff = state.difficulty, deck = state.deck) {
    state.difficulty = DIFFICULTIES[diff] ? diff : 'normal';
    state.deck = DECKS[deck] ? deck : 'all';
    const cfg = DIFFICULTIES[state.difficulty];
    const deckCfg = DECKS[state.deck];
    const tileIds = data.tiles.filter(deckCfg.filter).map((t) => t.id);

    state.grid = engine.generateBoard(cfg.rows, cfg.cols, tileIds);
    state.selected = null;
    state.hintPair = null;
    state.isBusy = false;
    state.isPaused = false;
    state.isVictory = false;
    state.elapsedSeconds = 0;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.lastMatchAt = 0;
    state.hintsUsed = 0;
    state.shufflesUsed = 0;
    state.totalPairs = (cfg.rows * cfg.cols) / 2;
    state.remainingPairs = state.totalPairs;

    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.diff === state.difficulty);
    });
    document.querySelectorAll('.deck-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.deck === state.deck);
    });

    if (pauseCurtain) pauseCurtain.classList.remove('is-visible');
    if (victoryCurtain) victoryCurtain.classList.remove('is-visible');

    renderBoard();
    updateHud();
    startTimer();
  }

  function handleVictory() {
    state.isVictory = true;
    stopTimer();
    sound.clear();

    const prevBest = loadBest(state.difficulty);
    const isNewRecord = !prevBest || state.elapsedSeconds < prevBest.time ||
      (state.elapsedSeconds === prevBest.time && state.score > prevBest.score);

    if (isNewRecord) {
      saveBest(state.difficulty, {
        time: state.elapsedSeconds,
        score: state.score
      });
    }
    updateHud();

    if (victoryBadgeEl) {
      victoryBadgeEl.textContent = isNewRecord ? '신기록 달성 · 비단뿌리 장인' : '금산 인삼 사천성 클리어';
    }
    if (victoryStatsEl) {
      victoryStatsEl.innerHTML = `
        <div><strong>${formatTime(state.elapsedSeconds)}</strong><span>소요 시간</span></div>
        <div><strong>${state.score.toLocaleString('ko-KR')}</strong><span>최종 점수</span></div>
        <div><strong>×${Math.max(1, state.maxCombo)}</strong><span>최고 콤보</span></div>
      `;
    }
    if (victoryCurtain) victoryCurtain.classList.add('is-visible');
  }

  function ensurePlayableBoard() {
    const remaining = engine.countRemainingTiles(state.grid);
    if (remaining === 0) return;
    const valid = engine.findAllValidPairs(state.grid);
    if (valid.length === 0) {
      engine.shuffleRemainingTiles(state.grid);
      sound.shuffle();
      renderBoard();
      showToast('연결 가능한 패가 없어 자동으로 패를 섞었습니다.');
    }
  }

  function handleTileClick(r, c) {
    if (state.isBusy || state.isPaused || state.isVictory) return;
    const clickedVal = state.grid[r]?.[c];
    if (!clickedVal) return;

    // Clear active hint highlight on interaction
    if (state.hintPair) {
      state.hintPair = null;
      gridEl.querySelectorAll('.tile-btn.is-hint').forEach((el) => el.classList.remove('is-hint'));
    }

    // No tile currently selected -> select this tile
    if (!state.selected) {
      state.selected = { r, c };
      getTileButton(r, c)?.classList.add('is-selected');
      sound.select();
      return;
    }

    // Clicked the exact same tile -> deselect
    if (state.selected.r === r && state.selected.c === c) {
      getTileButton(r, c)?.classList.remove('is-selected');
      state.selected = null;
      sound.deselect();
      return;
    }

    const prev = state.selected;
    const prevVal = state.grid[prev.r][prev.c];

    // Clicked a different tile type -> switch selection smoothly
    if (prevVal !== clickedVal) {
      getTileButton(prev.r, prev.c)?.classList.remove('is-selected');
      state.selected = { r, c };
      getTileButton(r, c)?.classList.add('is-selected');
      sound.select();
      return;
    }

    // Same tile type -> check 2-turn connection path
    const path = engine.findConnectionPath(state.grid, prev, { r, c });
    if (!path) {
      sound.mismatch();
      const btnA = getTileButton(prev.r, prev.c);
      const btnB = getTileButton(r, c);
      btnA?.classList.remove('is-selected');
      btnA?.classList.add('is-mismatch');
      btnB?.classList.add('is-mismatch');
      state.selected = null;
      setTimeout(() => {
        btnA?.classList.remove('is-mismatch');
        btnB?.classList.remove('is-mismatch');
      }, 360);
      showToast('두 번 이하로 꺾이는 빈 길로 이어져야 짝을 맞출 수 있습니다.');
      return;
    }

    // Valid match!
    state.isBusy = true;
    const now = Date.now();
    if (state.lastMatchAt && now - state.lastMatchAt <= 4200) {
      state.combo += 1;
    } else {
      state.combo = 1;
    }
    state.lastMatchAt = now;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;

    const gained = 100 + (state.combo - 1) * 30;
    state.score += gained;
    state.remainingPairs -= 1;

    sound.match(state.combo);
    state.discoveredIds.add(clickedVal);
    updateLoreRibbon(clickedVal);
    renderEncyclopedia();
    updateHud();

    const btnA = getTileButton(prev.r, prev.c);
    const btnB = getTileButton(r, c);
    btnB?.classList.add('is-selected');
    drawSilkPath(path);

    setTimeout(() => {
      btnA?.classList.add('is-clearing');
      btnB?.classList.add('is-clearing');
    }, 110);

    setTimeout(() => {
      state.grid[prev.r][prev.c] = null;
      state.grid[r][c] = null;
      state.selected = null;
      state.isBusy = false;
      renderBoard();

      if (state.remainingPairs === 0) {
        handleVictory();
      } else {
        ensurePlayableBoard();
      }
    }, 290);
  }

  function triggerHint() {
    if (state.isBusy || state.isPaused || state.isVictory) return;
    const pairs = engine.findAllValidPairs(state.grid);
    if (pairs.length === 0) {
      ensurePlayableBoard();
      return;
    }
    const pick = pairs[0];
    state.hintPair = { a: pick.a, b: pick.b };
    state.hintsUsed += 1;
    state.score = Math.max(0, state.score - 40);
    sound.hint();
    renderBoard();
    updateHud();
    showToast('초록색으로 빛나는 두 패를 연결해 보세요.');
  }

  function triggerShuffle() {
    if (state.isBusy || state.isPaused || state.isVictory) return;
    state.selected = null;
    state.hintPair = null;
    state.shufflesUsed += 1;
    state.combo = 0;
    engine.shuffleRemainingTiles(state.grid);
    sound.shuffle();
    renderBoard();
    updateHud();
    showToast('남은 인삼 패를 새롭게 섞었습니다.');
  }

  function togglePause(force) {
    if (state.isVictory) return;
    state.isPaused = typeof force === 'boolean' ? force : !state.isPaused;
    if (pauseCurtain) {
      pauseCurtain.classList.toggle('is-visible', state.isPaused);
    }
    if (btnPause) {
      btnPause.textContent = state.isPaused ? '계속하기' : '일시정지';
    }
  }

  // Event Listeners
  if (gridEl) {
    gridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.tile-btn');
      if (!btn) return;
      const r = Number(btn.dataset.r);
      const c = Number(btn.dataset.c);
      handleTileClick(r, c);
    });
  }

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      startNewGame(btn.dataset.diff, state.deck);
    });
  });

  document.querySelectorAll('.deck-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      startNewGame(state.difficulty, btn.dataset.deck);
    });
  });

  document.querySelectorAll('.lore-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.encyclopediaFilter = btn.dataset.loreGroup || 'all';
      document.querySelectorAll('.lore-filter-btn').forEach((el) => {
        el.classList.toggle('is-active', el === btn);
      });
      renderEncyclopedia();
    });
  });

  if (btnHint) btnHint.addEventListener('click', triggerHint);
  if (btnShuffle) btnShuffle.addEventListener('click', triggerShuffle);
  if (btnPause) btnPause.addEventListener('click', () => togglePause());
  if (btnResume) btnResume.addEventListener('click', () => togglePause(false));
  if (btnRestart) btnRestart.addEventListener('click', () => startNewGame(state.difficulty));
  if (btnPlayAgain) btnPlayAgain.addEventListener('click', () => startNewGame(state.difficulty));

  if (btnLabels) {
    btnLabels.classList.toggle('is-active', state.showLabels);
    btnLabels.addEventListener('click', () => {
      state.showLabels = !state.showLabels;
      btnLabels.classList.toggle('is-active', state.showLabels);
      gridEl?.classList.toggle('show-labels', state.showLabels);
    });
  }

  function syncSoundButton() {
    if (!btnSound) return;
    const muted = sound.isMuted();
    btnSound.textContent = muted ? '소리 꺼짐' : '효과음 켜짐';
    btnSound.classList.toggle('is-active', !muted);
  }

  if (btnSound) {
    syncSoundButton();
    btnSound.addEventListener('click', () => {
      sound.toggleMute();
      syncSoundButton();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const key = e.key.toLowerCase();
    if (key === 'h') triggerHint();
    else if (key === 's') triggerShuffle();
    else if (key === 'p') togglePause();
  });

  // Initial Boot
  renderEncyclopedia();
  startNewGame(state.difficulty);
})();
