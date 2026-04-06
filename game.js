// ── Canvas Setup ──────────────────────────────────────────────
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth * devicePixelRatio;
  canvas.height = window.innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
resize();
window.addEventListener('resize', resize);

const W = () => window.innerWidth;
const H = () => window.innerHeight;

// ── Game State ───────────────────────────────────────────────
let score = 0;
let lives = 5;
let running = false;
let birds = [];
let snakes = [];
let particles = [];
let dragBird = null;
let dragOffset = { x: 0, y: 0 };
let spawnTimer = 0;
let difficulty = 1;
let floatingTexts = [];

const scoreDisplay = document.getElementById('score-display');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScore = document.getElementById('final-score');

// ── Colors & Config ──────────────────────────────────────────
const BIRD_COLORS = [
  { body: '#FF6B6B', wing: '#EE5A5A', belly: '#FFB4B4' }, // Red
  { body: '#4ECDC4', wing: '#3DB8B0', belly: '#A8E6CF' }, // Teal
  { body: '#FFD93D', wing: '#F0C929', belly: '#FFF3A3' }, // Yellow
  { body: '#A78BFA', wing: '#8B6FE0', belly: '#D4C5FF' }, // Purple
  { body: '#FF8C42', wing: '#E07830', belly: '#FFBB8A' }, // Orange
];

const SNAKE_COLORS = [
  { body: '#4CAF50', belly: '#81C784', eye: '#1B5E20' },
  { body: '#8D6E63', belly: '#BCAAA4', eye: '#3E2723' },
  { body: '#7E57C2', belly: '#B39DDB', eye: '#311B92' },
];

// ── Drawing Helpers ──────────────────────────────────────────

function drawBird(x, y, size, color, flapPhase, facing) {
  const s = size;
  const dir = facing || 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // Wing (behind body)
  const wingY = Math.sin(flapPhase) * s * 0.3;
  ctx.fillStyle = color.wing;
  ctx.beginPath();
  ctx.ellipse(-s * 0.15, -s * 0.1 + wingY, s * 0.55, s * 0.2, -0.3 + Math.sin(flapPhase) * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = color.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.45, s * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly
  ctx.fillStyle = color.belly;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, s * 0.3, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = color.body;
  ctx.beginPath();
  ctx.arc(s * 0.3, -s * 0.2, s * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(s * 0.36, -s * 0.25, s * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath();
  ctx.arc(s * 0.38, -s * 0.25, s * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Beak
  ctx.fillStyle = '#FF9800';
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.2);
  ctx.lineTo(s * 0.7, -s * 0.15);
  ctx.lineTo(s * 0.5, -s * 0.1);
  ctx.closePath();
  ctx.fill();

  // Tail feathers
  ctx.fillStyle = color.wing;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(-s * 0.45, i * s * 0.08, s * 0.22, s * 0.06, -0.2 + i * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Feet
  ctx.strokeStyle = '#FF9800';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, s * 0.3);
  ctx.lineTo(-s * 0.05, s * 0.45);
  ctx.lineTo(-s * 0.15, s * 0.5);
  ctx.moveTo(-s * 0.05, s * 0.45);
  ctx.lineTo(s * 0.05, s * 0.5);
  ctx.moveTo(s * 0.12, s * 0.3);
  ctx.lineTo(s * 0.12, s * 0.45);
  ctx.lineTo(s * 0.02, s * 0.5);
  ctx.moveTo(s * 0.12, s * 0.45);
  ctx.lineTo(s * 0.22, s * 0.5);
  ctx.stroke();

  ctx.restore();
}

function drawSnake(snake) {
  const { x, y, size, color, mouthOpen, bodyWave } = snake;
  const s = size;

  ctx.save();
  ctx.translate(x, y);

  // Coiled body behind
  ctx.fillStyle = color.body;
  for (let i = 3; i >= 0; i--) {
    const bx = -s * 0.3 + Math.sin(bodyWave + i * 0.8) * s * 0.15;
    const by = s * 0.2 + i * s * 0.12;
    ctx.beginPath();
    ctx.ellipse(bx, by, s * 0.35 - i * 0.02, s * 0.12, 0.1 * Math.sin(bodyWave + i), 0, Math.PI * 2);
    ctx.fill();
  }

  // Belly pattern on coils
  ctx.fillStyle = color.belly;
  for (let i = 3; i >= 0; i--) {
    const bx = -s * 0.3 + Math.sin(bodyWave + i * 0.8) * s * 0.15;
    const by = s * 0.2 + i * s * 0.12;
    ctx.beginPath();
    ctx.ellipse(bx, by + s * 0.03, s * 0.22 - i * 0.01, s * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = color.body;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.05, s * 0.15, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const headY = -s * 0.35;
  ctx.fillStyle = color.body;
  ctx.beginPath();
  ctx.ellipse(0, headY, s * 0.28, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  const mouthAng = mouthOpen * 0.4;
  // Upper jaw
  ctx.fillStyle = color.body;
  ctx.beginPath();
  ctx.ellipse(0, headY - s * 0.02, s * 0.28, s * 0.12, -mouthAng, Math.PI, Math.PI * 2);
  ctx.fill();

  // Lower jaw / inside mouth
  if (mouthOpen > 0.1) {
    ctx.fillStyle = '#D32F2F';
    ctx.beginPath();
    ctx.ellipse(0, headY + s * 0.05, s * 0.2 * mouthOpen, s * 0.1 * mouthOpen, 0, 0, Math.PI);
    ctx.fill();

    // Tongue
    ctx.strokeStyle = '#D32F2F';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, headY + s * 0.08 * mouthOpen);
    ctx.quadraticCurveTo(s * 0.05, headY + s * 0.2 * mouthOpen, s * 0.08, headY + s * 0.25 * mouthOpen);
    ctx.moveTo(0, headY + s * 0.08 * mouthOpen);
    ctx.quadraticCurveTo(-s * 0.05, headY + s * 0.2 * mouthOpen, -s * 0.08, headY + s * 0.25 * mouthOpen);
    ctx.stroke();
  }

  // Eyes
  const eyeOffY = headY - s * 0.06;
  ctx.fillStyle = '#FFEB3B';
  ctx.beginPath();
  ctx.ellipse(-s * 0.14, eyeOffY, s * 0.08, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.14, eyeOffY, s * 0.08, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  // Slit pupils
  ctx.fillStyle = color.eye;
  ctx.beginPath();
  ctx.ellipse(-s * 0.14, eyeOffY, s * 0.03, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.14, eyeOffY, s * 0.03, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scale pattern on head
  ctx.fillStyle = color.belly;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.ellipse(0, headY - s * 0.1, s * 0.12, s * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.restore();
}

// ── Background ───────────────────────────────────────────────
function drawBackground() {
  const w = W(), h = H();

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#87CEEB');
  grad.addColorStop(0.6, '#B2E0F7');
  grad.addColorStop(1, '#90C695');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Clouds
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  drawCloud(w * 0.15, h * 0.12, 40);
  drawCloud(w * 0.55, h * 0.08, 55);
  drawCloud(w * 0.8, h * 0.18, 35);
  drawCloud(w * 0.35, h * 0.22, 30);

  // Ground
  ctx.fillStyle = '#6B8E23';
  ctx.fillRect(0, h * 0.82, w, h * 0.18);
  ctx.fillStyle = '#7BA428';
  ctx.beginPath();
  for (let i = 0; i <= w; i += 30) {
    ctx.moveTo(i, h * 0.82);
    ctx.quadraticCurveTo(i + 15, h * 0.8, i + 30, h * 0.82);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  // Grass tufts
  ctx.strokeStyle = '#5A7A1A';
  ctx.lineWidth = 2;
  for (let i = 20; i < w; i += 60) {
    ctx.beginPath();
    ctx.moveTo(i, h * 0.82);
    ctx.quadraticCurveTo(i - 5, h * 0.78, i - 3, h * 0.75);
    ctx.moveTo(i, h * 0.82);
    ctx.quadraticCurveTo(i + 5, h * 0.77, i + 6, h * 0.74);
    ctx.stroke();
  }
}

function drawCloud(cx, cy, size) {
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.4, cy - size * 0.1, size * 0.4, 0, Math.PI * 2);
  ctx.arc(cx - size * 0.35, cy + size * 0.05, size * 0.35, 0, Math.PI * 2);
  ctx.arc(cx + size * 0.15, cy + size * 0.15, size * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

// ── Bird Class ───────────────────────────────────────────────
function createBird() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const size = 30 + Math.random() * 15;
  const birdY = 80 + Math.random() * (H() * 0.5);
  return {
    x: side === -1 ? -size : W() + size,
    y: birdY,
    vx: (1.5 + Math.random() * 1.5 + difficulty * 0.2) * -side,
    vy: Math.sin(Math.random() * 6) * 0.5,
    size,
    color: BIRD_COLORS[Math.floor(Math.random() * BIRD_COLORS.length)],
    flapPhase: Math.random() * Math.PI * 2,
    facing: -side,
    alive: true,
    grabbed: false,
  };
}

// ── Snake Class ──────────────────────────────────────────────
function createSnake(x) {
  const size = 50 + Math.random() * 20;
  return {
    x,
    y: H() * 0.82 - size * 0.15,
    size,
    color: SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)],
    mouthOpen: 0,
    mouthTarget: 0.3,
    bodyWave: Math.random() * Math.PI * 2,
    eating: false,
    eatTimer: 0,
    happy: 0,
  };
}

function initSnakes() {
  snakes = [];
  const count = Math.min(2 + Math.floor(difficulty / 3), 4);
  const spacing = W() / (count + 1);
  for (let i = 0; i < count; i++) {
    snakes.push(createSnake(spacing * (i + 1)));
  }
}

// ── Particles ────────────────────────────────────────────────
function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      life: 1,
      color,
      size: 3 + Math.random() * 4,
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  floatingTexts.push({ x, y, text, color, life: 1 });
}

// ── Touch / Pointer Handling ─────────────────────────────────
function getPointerPos(e) {
  const t = e.touches ? e.touches[0] : e;
  return { x: t.clientX, y: t.clientY };
}

function onPointerDown(e) {
  if (!running) return;
  e.preventDefault();
  const pos = getPointerPos(e);

  // Find closest bird to touch
  let closest = null;
  let closestDist = Infinity;
  for (const bird of birds) {
    if (!bird.alive || bird.grabbed) continue;
    const dx = bird.x - pos.x;
    const dy = bird.y - pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bird.size * 1.2 && dist < closestDist) {
      closest = bird;
      closestDist = dist;
    }
  }

  if (closest) {
    dragBird = closest;
    dragBird.grabbed = true;
    dragOffset.x = closest.x - pos.x;
    dragOffset.y = closest.y - pos.y;
  }
}

function onPointerMove(e) {
  if (!dragBird) return;
  e.preventDefault();
  const pos = getPointerPos(e);
  dragBird.x = pos.x + dragOffset.x;
  dragBird.y = pos.y + dragOffset.y;
}

function onPointerUp(e) {
  if (!dragBird) return;
  e.preventDefault();

  // Check if dropped on a snake
  let fed = false;
  for (const snake of snakes) {
    const dx = dragBird.x - snake.x;
    const dy = dragBird.y - (snake.y - snake.size * 0.35);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < snake.size * 0.6) {
      // Fed!
      fed = true;
      snake.eating = true;
      snake.eatTimer = 0.5;
      snake.mouthTarget = 1;
      snake.happy = 1;
      dragBird.alive = false;
      score += 10;
      scoreDisplay.textContent = `Score: ${score} | ${'❤️'.repeat(lives)}`;
      spawnParticles(dragBird.x, dragBird.y, dragBird.color.body, 12);
      spawnFloatingText(snake.x, snake.y - snake.size * 0.7, '+10', '#FFD93D');
      break;
    }
  }

  if (!fed) {
    dragBird.grabbed = false;
    // Give it a little velocity from the drop
    dragBird.vx = dragBird.facing * (1 + Math.random());
    dragBird.vy = -1;
  }

  dragBird = null;
}

canvas.addEventListener('touchstart', onPointerDown, { passive: false });
canvas.addEventListener('touchmove', onPointerMove, { passive: false });
canvas.addEventListener('touchend', onPointerUp, { passive: false });
canvas.addEventListener('mousedown', onPointerDown);
canvas.addEventListener('mousemove', onPointerMove);
canvas.addEventListener('mouseup', onPointerUp);

// ── Game Loop ────────────────────────────────────────────────
let lastTime = 0;

function update(dt) {
  // Spawn birds
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    birds.push(createBird());
    spawnTimer = Math.max(0.8, 2.5 - difficulty * 0.15);
  }

  // Update birds
  for (const bird of birds) {
    if (!bird.alive) continue;
    if (bird.grabbed) {
      bird.flapPhase += dt * 14;
      continue;
    }
    bird.x += bird.vx * 60 * dt;
    bird.y += bird.vy * 60 * dt;
    bird.vy += Math.sin(bird.flapPhase * 2) * 0.02;
    bird.flapPhase += dt * 8;

    // Check if bird flew off screen
    if ((bird.vx > 0 && bird.x > W() + bird.size * 2) ||
        (bird.vx < 0 && bird.x < -bird.size * 2)) {
      bird.alive = false;
      lives--;
      scoreDisplay.textContent = `Score: ${score} | ${'❤️'.repeat(Math.max(0, lives))}`;
      if (lives <= 0) {
        gameOver();
        return;
      }
    }
  }

  // Remove dead birds
  birds = birds.filter(b => b.alive);

  // Update snakes
  for (const snake of snakes) {
    snake.bodyWave += dt * 2;

    if (snake.eating) {
      snake.eatTimer -= dt;
      if (snake.eatTimer <= 0) {
        snake.eating = false;
        snake.mouthTarget = 0.3;
      }
    }

    // Smoothly animate mouth
    snake.mouthOpen += (snake.mouthTarget - snake.mouthOpen) * dt * 8;

    // Happy bounce
    if (snake.happy > 0) {
      snake.happy -= dt * 2;
    }

    // Open mouth wider when bird is nearby
    if (!snake.eating) {
      let nearBird = false;
      for (const bird of birds) {
        if (!bird.alive) continue;
        const dx = bird.x - snake.x;
        const dy = bird.y - snake.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < snake.size * 2) {
          nearBird = true;
          break;
        }
      }
      if (nearBird) {
        snake.mouthTarget = 0.7;
      } else {
        snake.mouthTarget = 0.3;
      }
    }
  }

  // Update particles
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life -= dt * 2;
  }
  particles = particles.filter(p => p.life > 0);

  // Update floating texts
  for (const ft of floatingTexts) {
    ft.y -= 40 * dt;
    ft.life -= dt * 1.5;
  }
  floatingTexts = floatingTexts.filter(ft => ft.life > 0);

  // Increase difficulty over time
  difficulty = 1 + score / 50;
}

function draw() {
  drawBackground();

  // Draw snakes
  for (const snake of snakes) {
    ctx.save();
    if (snake.happy > 0) {
      ctx.translate(0, -Math.sin(snake.happy * Math.PI * 4) * 5);
    }
    drawSnake(snake);
    ctx.restore();
  }

  // Draw birds
  for (const bird of birds) {
    if (!bird.alive) continue;
    ctx.save();
    if (bird.grabbed) {
      ctx.globalAlpha = 0.85;
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
    }
    drawBird(bird.x, bird.y, bird.size, bird.color, bird.flapPhase, bird.facing);
    ctx.restore();
  }

  // Draw particles
  for (const p of particles) {
    ctx.globalAlpha = p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Draw floating texts
  for (const ft of floatingTexts) {
    ctx.globalAlpha = ft.life;
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

function gameLoop(timestamp) {
  if (!running) return;
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

// ── Start / Game Over ────────────────────────────────────────
function startGame() {
  score = 0;
  lives = 5;
  birds = [];
  particles = [];
  floatingTexts = [];
  difficulty = 1;
  spawnTimer = 1;
  running = true;
  dragBird = null;
  scoreDisplay.textContent = `Score: ${score} | ${'❤️'.repeat(lives)}`;
  startScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  initSnakes();
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  running = false;
  finalScore.textContent = `Score: ${score}`;
  gameOverScreen.style.display = 'flex';
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

// Draw initial background
drawBackground();
