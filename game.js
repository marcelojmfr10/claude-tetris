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

// ---- Skins ----
const NEON_COLORS = [
  null,
  '#00f7ff',
  '#fff700',
  '#e100ff',
  '#39ff14',
  '#ff2b2b',
  '#2979ff',
  '#ff9100',
  '#ffffff',
];

const PASTEL_COLORS = [
  null,
  '#a8dadc',
  '#ffe8a3',
  '#d8bfd8',
  '#b5e8b0',
  '#f7b6b6',
  '#a9c9f5',
  '#ffd6a5',
  '#dcdde1',
];

function drawBlockRetro(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = colors[colorIndex];
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawBlockNeon(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  context.save();
  context.globalAlpha = alpha ?? 1;
  context.shadowBlur = 12;
  context.shadowColor = color;
  context.fillStyle = color;
  context.fillRect(x * size + 3, y * size + 3, size - 6, size - 6);
  context.shadowBlur = 0;
  context.strokeStyle = 'rgba(255,255,255,0.6)';
  context.lineWidth = 1;
  context.strokeRect(x * size + 3.5, y * size + 3.5, size - 7, size - 7);
  context.restore();
}

function drawBlockPastel(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  const px = x * size + 2, py = y * size + 2, w = size - 4, h = size - 4, r = 6;
  context.save();
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.beginPath();
  if (context.roundRect) {
    context.roundRect(px, py, w, h, r);
  } else {
    context.moveTo(px + r, py);
    context.arcTo(px + w, py, px + w, py + h, r);
    context.arcTo(px + w, py + h, px, py + h, r);
    context.arcTo(px, py + h, px, py, r);
    context.arcTo(px, py, px + w, py, r);
    context.closePath();
  }
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.3)';
  context.beginPath();
  context.arc(px + w * 0.3, py + h * 0.3, w * 0.16, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawBlockPixel(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  const bx = x * size + 1, by = y * size + 1, bs = size - 2;
  context.save();
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(bx, by, bs, bs);
  const cells = 4;
  const cellSize = bs / cells;
  for (let pr = 0; pr < cells; pr++) {
    for (let pc = 0; pc < cells; pc++) {
      if ((pr + pc) % 2 === 0) continue;
      context.fillStyle = 'rgba(0,0,0,0.15)';
      context.fillRect(bx + pc * cellSize, by + pr * cellSize, cellSize, cellSize);
    }
  }
  context.strokeStyle = 'rgba(0,0,0,0.35)';
  context.lineWidth = 1;
  context.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
  context.restore();
}

const SKINS = {
  retro: { label: 'Retro', colors: COLORS, draw: drawBlockRetro },
  neon: { label: 'Neon', colors: NEON_COLORS, draw: drawBlockNeon, background: '#050508' },
  pastel: { label: 'Pastel', colors: PASTEL_COLORS, draw: drawBlockPastel },
  pixel: { label: 'Pixel art', colors: COLORS, draw: drawBlockPixel },
};

const SKIN_KEY = 'tetris-skin';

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
const highscoresListEl = document.getElementById('highscores-list');
const resetScoresBtn = document.getElementById('reset-scores-btn');
const overlayStatsEl = document.getElementById('overlay-stats');
const overlayHighscoresListEl = document.getElementById('overlay-highscores-list');
const newHighscoreFormEl = document.getElementById('new-highscore-form');
const playerNameInput = document.getElementById('player-name-input');
const saveScoreBtn = document.getElementById('save-score-btn');
const pauseMenu = document.getElementById('pause-menu');
const pauseMainView = document.getElementById('pause-main-view');
const pauseControlsView = document.getElementById('pause-controls-view');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const pauseControlsBtn = document.getElementById('pause-controls-btn');
const pauseBackBtn = document.getElementById('pause-back-btn');
const startLevelSelect = document.getElementById('start-level-select');

const THEME_KEY = 'tetris-theme';
const HIGHSCORES_KEY = 'tetris-highscores';
const MAX_HIGHSCORES = 5;
const START_LEVEL_KEY = 'tetris-start-level';

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let gridColor = '#22222e';
let currentSkin = 'retro';
let combo = 0;
let maxCombo = 0;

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

  // Combo: piezas consecutivas que limpian líneas sin fallar en medio
  if (cleared > 0) {
    combo++;
    if (combo > maxCombo) maxCombo = combo;
  } else {
    combo = 0;
  }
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
  clearLines();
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
  const skin = SKINS[currentSkin];
  skin.draw(context, x, y, colorIndex, size, alpha, skin.colors);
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
  ctx.strokeStyle = gridColor;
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
  const skinBg = SKINS[currentSkin].background;
  if (skinBg) {
    ctx.fillStyle = skinBg;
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
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++) {
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
      if (isNutHole(shape, r, c)) drawNutHole(nextCtx, offX + c, offY + r, NB);
    }
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');

  showGameOverHighscores();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    pauseMenu.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showPauseMain();
    pauseMenu.classList.remove('hidden');
  }
}

function showPauseMain() {
  pauseControlsView.classList.add('hidden');
  pauseMainView.classList.remove('hidden');
}

function showPauseControls() {
  pauseMainView.classList.add('hidden');
  pauseControlsView.classList.remove('hidden');
}

function getStartLevel() {
  const saved = parseInt(localStorage.getItem(START_LEVEL_KEY), 10);
  return Number.isInteger(saved) && saved >= 1 && saved <= 10 ? saved : 1;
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
  level = getStartLevel();
  paused = false;
  gameOver = false;
  dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);

  combo = 0;
  maxCombo = 0;
  newHighscoreFormEl.classList.add('hidden');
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

function applySkin(skin) {
  currentSkin = SKINS[skin] ? skin : 'retro';
  if (skinSelect) skinSelect.value = currentSkin;
}

function initSkin() {
  const saved = localStorage.getItem(SKIN_KEY) || 'retro';
  applySkin(saved);
}

if (skinSelect) {
  skinSelect.addEventListener('change', () => {
    const skin = skinSelect.value;
    localStorage.setItem(SKIN_KEY, skin);
    applySkin(skin);
  });
}

initSkin();

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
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

resumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', init);
pauseControlsBtn.addEventListener('click', showPauseControls);
pauseBackBtn.addEventListener('click', showPauseMain);

startLevelSelect.value = String(getStartLevel());
startLevelSelect.addEventListener('change', () => {
  localStorage.setItem(START_LEVEL_KEY, startLevelSelect.value);
});

// ---- Tabla de récords (localStorage) ----

function loadHighscores() {
  try {
    const saved = JSON.parse(localStorage.getItem(HIGHSCORES_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveHighscores(list) {
  localStorage.setItem(HIGHSCORES_KEY, JSON.stringify(list));
}

function qualifiesForHighscore(list, currentScore) {
  return list.length < MAX_HIGHSCORES || currentScore > list[list.length - 1].score;
}

function addHighscore(name, currentScore) {
  const list = loadHighscores();
  const entry = {
    nombre: name || 'Jugador',
    score: currentScore,
    lines,
    combo: maxCombo,
    fecha: new Date().toLocaleDateString('es-ES'),
  };
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, MAX_HIGHSCORES);
  saveHighscores(trimmed);
  return { list: trimmed, entry: trimmed.includes(entry) ? entry : null };
}

function renderHighscores(listEl, list, highlightEntry) {
  listEl.innerHTML = '';
  if (!list.length) {
    const li = document.createElement('li');
    li.textContent = 'Sin récords todavía';
    li.classList.add('empty');
    listEl.appendChild(li);
    return;
  }
  list.forEach((entry, i) => {
    const li = document.createElement('li');
    li.textContent = `${i + 1}. ${entry.nombre} — ${entry.score.toLocaleString()} (L${entry.lines} · C${entry.combo})`;
    if (entry === highlightEntry) li.classList.add('highlight');
    listEl.appendChild(li);
  });
}

function renderStartHighscores() {
  renderHighscores(highscoresListEl, loadHighscores());
}

function showGameOverHighscores() {
  overlayStatsEl.textContent = `Líneas: ${lines} · Mejor combo: ${maxCombo}`;

  const list = loadHighscores();
  if (qualifiesForHighscore(list, score)) {
    newHighscoreFormEl.classList.remove('hidden');
    playerNameInput.value = '';
    renderHighscores(overlayHighscoresListEl, list);
    playerNameInput.focus();
  } else {
    newHighscoreFormEl.classList.add('hidden');
    renderHighscores(overlayHighscoresListEl, list);
  }
}

function confirmHighscore() {
  const name = playerNameInput.value.trim() || 'Jugador';
  const { list, entry } = addHighscore(name, score);
  renderHighscores(overlayHighscoresListEl, list, entry);
  renderStartHighscores();
  newHighscoreFormEl.classList.add('hidden');
}

function resetHighscores() {
  if (!confirm('¿Seguro que quieres borrar todos los récords?')) return;
  localStorage.removeItem(HIGHSCORES_KEY);
  renderStartHighscores();
  renderHighscores(overlayHighscoresListEl, loadHighscores());
}

saveScoreBtn.addEventListener('click', confirmHighscore);
playerNameInput.addEventListener('keydown', e => {
  if (e.code === 'Enter') confirmHighscore();
});
resetScoresBtn.addEventListener('click', resetHighscores);

renderStartHighscores();

init();
