'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#64b5f6', // J - pale blue
  '#ffb74d', // L - orange
  '#b0bec5', // N - tuerca, gris metálico
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // N - tuerca (hueco central)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const SKIN_PALETTES = {
  retro:  [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#64b5f6', '#ffb74d', '#b0bec5'],
  neon:   [null, '#00fff2', '#fff700', '#e100ff', '#00ff66', '#ff003c', '#00aaff', '#ff9100', '#e0e0e0'],
  pastel: [null, '#a8e6ff', '#fff3b0', '#e0bbff', '#c1f0c1', '#ffc1c1', '#b0d4ff', '#ffd6a5', '#dcdce6'],
  pixel:  [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#64b5f6', '#ffb74d', '#b0bec5'],
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const skinSelect = document.getElementById('skin-select');

const gameoverBox = document.getElementById('gameover-box');
const pauseBox = document.getElementById('pause-box');
const pauseMenu = document.getElementById('pause-menu');
const pauseControls = document.getElementById('pause-controls');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const controlsToggleBtn = document.getElementById('controls-toggle-btn');
const controlsBackBtn = document.getElementById('controls-back-btn');
const startLevelSelect = document.getElementById('start-level-select');

const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const startLeaderboardEl = document.getElementById('start-leaderboard');
const startStatsEl = document.getElementById('start-stats');
const resetScoresStartBtn = document.getElementById('reset-scores-start-btn');

const scoreEntry = document.getElementById('score-entry');
const nameInput = document.getElementById('name-input');
const saveScoreBtn = document.getElementById('save-score-btn');
const overlayLeaderboardBlock = document.getElementById('overlay-leaderboard-block');
const overlayLeaderboardEl = document.getElementById('overlay-leaderboard');
const overlayStatsEl = document.getElementById('overlay-stats');
const resetScoresOverlayBtn = document.getElementById('reset-scores-overlay-btn');

const THEME_KEY = 'tetris-theme';
const MAX_START_LEVEL = 10;
const SKIN_KEY = 'tetris-skin';
const HS_KEY = 'tetris-highscores';
const STATS_KEY = 'tetris-stats';
const MAX_ENTRIES = 5;

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, maxCombo;
let gridColor = '#22222e';
let startLevel = 1;
let skin = 'retro';

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
    updateHUD();
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  const cleared = clearLines();
  if (cleared > 0) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
  } else {
    combo = 0;
  }
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = SKIN_PALETTES[skin][colorIndex];
  context.globalAlpha = alpha ?? 1;

  switch (skin) {
    case 'neon':
      drawNeonBlock(context, x, y, size, color);
      break;
    case 'pastel':
      drawPastelBlock(context, x, y, size, color);
      break;
    case 'pixel':
      drawPixelBlock(context, x, y, size, color);
      break;
    default:
      drawRetroBlock(context, x, y, size, color);
  }

  context.globalAlpha = 1;
}

function drawRetroBlock(context, x, y, size, color) {
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
}

function drawNeonBlock(context, x, y, size, color) {
  const px = x * size + 2, py = y * size + 2, w = size - 4;
  context.save();
  context.shadowColor = color;
  context.shadowBlur = size * 0.6;
  context.fillStyle = color;
  context.globalAlpha = (context.globalAlpha ?? 1) * 0.85;
  context.fillRect(px, py, w, w);
  context.shadowBlur = 0;
  context.globalAlpha = 1;
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.strokeRect(px + 0.5, py + 0.5, w - 1, w - 1);
  context.restore();
}

function roundedRectPath(context, px, py, w, h, r) {
  context.beginPath();
  if (context.roundRect) {
    context.roundRect(px, py, w, h, r);
    return;
  }
  context.moveTo(px + r, py);
  context.arcTo(px + w, py, px + w, py + h, r);
  context.arcTo(px + w, py + h, px, py + h, r);
  context.arcTo(px, py + h, px, py, r);
  context.arcTo(px, py, px + w, py, r);
  context.closePath();
}

function drawPastelBlock(context, x, y, size, color) {
  const px = x * size + 1, py = y * size + 1, w = size - 2, r = size * 0.22;
  context.fillStyle = color;
  roundedRectPath(context, px, py, w, w, r);
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.35)';
  context.beginPath();
  context.arc(px + w * 0.32, py + w * 0.3, size * 0.12, 0, Math.PI * 2);
  context.fill();
}

function drawPixelBlock(context, x, y, size, color) {
  const px = x * size + 1, py = y * size + 1, w = size - 2;
  context.fillStyle = color;
  context.fillRect(px, py, w, w);
  const cell = Math.max(2, Math.floor(w / 6));
  context.fillStyle = 'rgba(0,0,0,0.18)';
  for (let r = 0; r * cell < w; r++) {
    for (let c = 0; c * cell < w; c++) {
      if ((r + c) % 2 === 0) {
        context.fillRect(px + c * cell, py + r * cell, cell, cell);
      }
    }
  }
  context.strokeStyle = 'rgba(0,0,0,0.3)';
  context.lineWidth = 1;
  context.strokeRect(px + 0.5, py + 0.5, w - 1, w - 1);
}

function isNutHole(grid, r, c) {
  if (grid[r]?.[c]) return false;
  return grid[r - 1]?.[c] === 8 && grid[r + 1]?.[c] === 8
      && grid[r]?.[c - 1] === 8 && grid[r]?.[c + 1] === 8;
}

function drawNutHole(context, x, y, size) {
  context.fillStyle = 'rgba(0,0,0,0.55)';
  context.beginPath();
  context.arc(x * size + size / 2, y * size + size / 2, size * 0.34, 0, Math.PI * 2);
  context.fill();
}

function drawGrid() {
  ctx.strokeStyle = skin === 'neon' ? 'rgba(0,255,255,0.12)' : gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (skin === 'neon') {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      drawBlock(ctx, c, r, board[r][c], BLOCK);
      if (isNutHole(board, r, c)) drawNutHole(ctx, c, r, BLOCK);
    }

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
      else if (isNutHole(current.shape, r, c))
        drawNutHole(ctx, current.x + c, gy + r, BLOCK);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++) {
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
      if (isNutHole(current.shape, r, c)) drawNutHole(ctx, current.x + c, current.y + r, BLOCK);
    }
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (skin === 'neon') {
    nextCtx.fillStyle = '#000';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  }
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++) {
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
      if (isNutHole(shape, r, c)) drawNutHole(nextCtx, offX + c, offY + r, NB);
    }
}

function loadHighScores() {
  try {
    const raw = localStorage.getItem(HS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHighScores(list) {
  localStorage.setItem(HS_KEY, JSON.stringify(list));
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? JSON.parse(raw) : { bestCombo: 0, bestLines: 0 };
  } catch {
    return { bestCombo: 0, bestLines: 0 };
  }
}

function saveStats(stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

function qualifiesForTop(candidateScore) {
  if (candidateScore <= 0) return false;
  const list = loadHighScores();
  return list.length < MAX_ENTRIES || candidateScore > list[list.length - 1].score;
}

function addHighScore(name, entryScore, entryLines, entryCombo) {
  const list = loadHighScores();
  const id = `${Date.now()}-${Math.random()}`;
  list.push({ id, name: name || 'Jugador', score: entryScore, lines: entryLines, combo: entryCombo });
  list.sort((a, b) => b.score - a.score);
  saveHighScores(list.slice(0, MAX_ENTRIES));
  return id;
}

function resetHighScores() {
  localStorage.removeItem(HS_KEY);
  localStorage.removeItem(STATS_KEY);
  renderLeaderboard(startLeaderboardEl, startStatsEl);
  renderLeaderboard(overlayLeaderboardEl, overlayStatsEl);
}

function renderLeaderboard(listEl, statsEl, highlightId) {
  const list = loadHighScores();
  const stats = loadStats();
  listEl.innerHTML = '';
  if (list.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Sin puntuaciones aún';
    listEl.appendChild(li);
  } else {
    list.forEach((entry, i) => {
      const li = document.createElement('li');
      if (highlightId && entry.id === highlightId) li.classList.add('highlight');
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = i + 1;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = entry.name;
      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'score';
      scoreSpan.textContent = entry.score.toLocaleString();
      li.append(rank, name, scoreSpan);
      listEl.appendChild(li);
    });
  }
  statsEl.textContent = `Mejor combo: ${stats.bestCombo}   ·   Máx. líneas: ${stats.bestLines}`;
}

function submitScore() {
  const name = nameInput.value.trim().slice(0, 12);
  const id = addHighScore(name, score, lines, maxCombo);
  scoreEntry.classList.add('hidden');
  renderLeaderboard(overlayLeaderboardEl, overlayStatsEl, id);
  renderLeaderboard(startLeaderboardEl, startStatsEl);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  gameoverBox.classList.remove('hidden');
  pauseBox.classList.add('hidden');
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlayLeaderboardBlock.classList.remove('hidden');

  const stats = loadStats();
  let statsChanged = false;
  if (maxCombo > stats.bestCombo) { stats.bestCombo = maxCombo; statsChanged = true; }
  if (lines > stats.bestLines) { stats.bestLines = lines; statsChanged = true; }
  if (statsChanged) saveStats(stats);

  if (qualifiesForTop(score)) {
    scoreEntry.classList.remove('hidden');
    nameInput.value = '';
    renderLeaderboard(overlayLeaderboardEl, overlayStatsEl);
    setTimeout(() => nameInput.focus(), 50);
  } else {
    scoreEntry.classList.add('hidden');
    renderLeaderboard(overlayLeaderboardEl, overlayStatsEl);
  }
  overlay.classList.remove('hidden');
}

function showPauseMenuRoot() {
  pauseControls.classList.add('hidden');
  pauseMenu.classList.remove('hidden');
}

function openPauseMenu() {
  paused = true;
  cancelAnimationFrame(animId);
  gameoverBox.classList.add('hidden');
  pauseBox.classList.remove('hidden');
  showPauseMenuRoot();
  overlay.classList.remove('hidden');
}

function closePauseMenu() {
  paused = false;
  overlay.classList.add('hidden');
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

function togglePause() {
  if (gameOver) return;
  if (paused) {
    closePauseMenu();
  } else {
    openPauseMenu();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  if (!gameOver) animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  combo = 0;
  maxCombo = 0;
  paused = false;
  gameOver = false;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

function initStartLevelSelect() {
  for (let i = 1; i <= MAX_START_LEVEL; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = i;
    startLevelSelect.appendChild(opt);
  }
  startLevelSelect.value = startLevel;
}

function applyTheme(theme) {
  document.body.classList.toggle('light-theme', theme === 'light');
  themeToggleBtn.textContent = theme === 'light' ? '☀️' : '🌙';
  gridColor = getComputedStyle(document.body).getPropertyValue('--grid-color').trim();
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(saved);
}

themeToggleBtn.addEventListener('click', () => {
  const next = document.body.classList.contains('light-theme') ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

initTheme();

function applySkin(newSkin) {
  skin = newSkin;
  skinSelect.value = skin;
}

function initSkin() {
  const saved = localStorage.getItem(SKIN_KEY) || 'retro';
  applySkin(saved);
}

skinSelect.addEventListener('change', e => {
  const val = e.target.value;
  localStorage.setItem(SKIN_KEY, val);
  applySkin(val);
});

initSkin();

document.addEventListener('keydown', e => {
  if (!current) return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (paused && !pauseControls.classList.contains('hidden')) {
      showPauseMenuRoot();
    } else {
      togglePause();
    }
    return;
  }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

resumeBtn.addEventListener('click', closePauseMenu);
pauseRestartBtn.addEventListener('click', init);
controlsToggleBtn.addEventListener('click', () => {
  pauseMenu.classList.add('hidden');
  pauseControls.classList.remove('hidden');
});
controlsBackBtn.addEventListener('click', showPauseMenuRoot);
startLevelSelect.addEventListener('change', () => {
  startLevel = parseInt(startLevelSelect.value, 10);
});

initStartLevelSelect();

startBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  init();
});

saveScoreBtn.addEventListener('click', submitScore);
nameInput.addEventListener('keydown', e => {
  if (e.code === 'Enter') submitScore();
});

resetScoresStartBtn.addEventListener('click', () => {
  if (confirm('¿Borrar todos los récords guardados?')) resetHighScores();
});
resetScoresOverlayBtn.addEventListener('click', () => {
  if (confirm('¿Borrar todos los récords guardados?')) resetHighScores();
});

renderLeaderboard(startLeaderboardEl, startStatsEl);
renderLeaderboard(overlayLeaderboardEl, overlayStatsEl);
