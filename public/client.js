const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const distanceEl = document.getElementById('distance');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayMessage = document.getElementById('overlayMessage');
const startBtn = document.getElementById('startBtn');

const keys = new Set();
const touchState = { left: false, right: false, jump: false };

const world = {
  width: 960,
  height: 540,
  groundHeight: 120,
  gravity: 2200,
  baseSpeed: 240,
  maxSpeed: 520
};

const player = {
  x: 160,
  y: 0,
  width: 46,
  height: 64,
  vx: 0,
  vy: 0,
  speed: 260,
  jump: 820,
  onGround: false,
  invuln: 0
};

let obstacles = [];
let stars = [];
let clouds = [];
let distance = 0;
let score = 0;
let lives = 3;
let running = false;
let lastTime = 0;
let spawnTimer = 0;
let starTimer = 0;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  world.width = rect.width;
  world.height = rect.height;
  world.groundHeight = Math.max(90, rect.height * 0.22);
  if (!running) {
    player.y = world.height - world.groundHeight - player.height;
  }
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function resetGame() {
  player.x = 160;
  player.y = world.height - world.groundHeight - player.height;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.invuln = 0;

  obstacles = [];
  stars = [];
  clouds = createClouds();
  distance = 0;
  score = 0;
  lives = 3;
  spawnTimer = 0;
  starTimer = 0;
  updateHud();
}

function updateHud() {
  scoreEl.textContent = score.toString();
  distanceEl.textContent = Math.floor(distance).toString();
  livesEl.textContent = lives.toString();
}

function startGame() {
  resetGame();
  running = true;
  overlay.classList.add('hidden');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  overlayTitle.textContent = 'Game Over';
  overlayMessage.textContent = `スコア ${score} / 距離 ${Math.floor(distance)} m`;
  startBtn.textContent = 'もう一度';
  overlay.classList.remove('hidden');
}

function createClouds() {
  return Array.from({ length: 6 }, () => ({
    x: Math.random() * world.width,
    y: 40 + Math.random() * 160,
    speed: 20 + Math.random() * 30,
    size: 40 + Math.random() * 50
  }));
}

function loop(time) {
  if (!running) return;
  const dt = Math.min(0.033, (time - lastTime) / 1000);
  lastTime = time;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

function update(dt) {
  const speed = Math.min(world.baseSpeed + distance * 0.6, world.maxSpeed);
  distance += speed * dt / 6;

  const moveLeft = keys.has('ArrowLeft') || keys.has('KeyA') || touchState.left;
  const moveRight = keys.has('ArrowRight') || keys.has('KeyD') || touchState.right;
  const jumping = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || touchState.jump;

  let targetVx = 0;
  if (moveLeft) targetVx -= player.speed;
  if (moveRight) targetVx += player.speed;

  player.vx += (targetVx - player.vx) * 10 * dt;

  if (jumping && player.onGround) {
    player.vy = -player.jump;
    player.onGround = false;
  }

  player.vy += world.gravity * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const groundY = world.height - world.groundHeight - player.height;
  if (player.y >= groundY) {
    player.y = groundY;
    player.vy = 0;
    player.onGround = true;
  }

  player.x = Math.max(40, Math.min(player.x, world.width - 120));

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnObstacle(speed);
    spawnTimer = 1.2 + Math.random() * 0.9;
  }

  starTimer -= dt;
  if (starTimer <= 0) {
    spawnStar();
    starTimer = 0.9 + Math.random() * 1.2;
  }

  obstacles.forEach((obstacle) => {
    obstacle.x -= speed * dt;
  });

  stars.forEach((star) => {
    star.x -= speed * dt;
  });

  clouds.forEach((cloud) => {
    cloud.x -= cloud.speed * dt;
    if (cloud.x + cloud.size < 0) cloud.x = world.width + cloud.size;
  });

  obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -60);
  stars = stars.filter((star) => star.x + star.size > -60);

  if (player.invuln > 0) player.invuln -= dt;

  checkCollisions();
  updateHud();
}

function spawnObstacle() {
  const isTall = Math.random() > 0.5;
  const width = isTall ? 50 : 70;
  const height = isTall ? 80 : 50;
  obstacles.push({
    x: world.width + 60,
    y: world.height - world.groundHeight - height,
    width,
    height,
    type: isTall ? 'tower' : 'crate'
  });
}

function spawnStar() {
  const size = 26;
  stars.push({
    x: world.width + 100,
    y: world.height - world.groundHeight - 140 - Math.random() * 80,
    size,
    pulse: Math.random() * Math.PI * 2
  });
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function checkCollisions() {
  obstacles.forEach((obstacle) => {
    if (rectsOverlap(player, obstacle) && player.invuln <= 0) {
      lives -= 1;
      player.invuln = 1.2;
      player.vx = -120;
      player.vy = -260;
      if (lives <= 0) endGame();
    }
  });

  stars = stars.filter((star) => {
    const hit = rectsOverlap(
      player,
      {
        x: star.x,
        y: star.y,
        width: star.size,
        height: star.size
      }
    );
    if (hit) score += 120;
    return !hit;
  });
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawSky();
  drawHills();
  drawGround();
  drawClouds();
  drawStars();
  drawObstacles();
  drawPlayer();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, world.height);
  gradient.addColorStop(0, '#1a2b5a');
  gradient.addColorStop(0.6, '#141b33');
  gradient.addColorStop(1, '#0f111e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, world.width, world.height);
}

function drawClouds() {
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  clouds.forEach((cloud) => {
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, cloud.size, cloud.size * 0.6, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x + cloud.size * 0.6, cloud.y + 6, cloud.size * 0.7, cloud.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawHills() {
  ctx.fillStyle = '#18204a';
  ctx.beginPath();
  ctx.moveTo(0, world.height - world.groundHeight + 20);
  ctx.quadraticCurveTo(world.width * 0.2, world.height * 0.55, world.width * 0.45, world.height - world.groundHeight + 20);
  ctx.quadraticCurveTo(world.width * 0.65, world.height * 0.5, world.width, world.height - world.groundHeight + 20);
  ctx.lineTo(world.width, world.height);
  ctx.lineTo(0, world.height);
  ctx.closePath();
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle = '#1e2c4f';
  ctx.fillRect(0, world.height - world.groundHeight, world.width, world.groundHeight);

  ctx.fillStyle = '#253764';
  for (let i = 0; i < world.width; i += 60) {
    ctx.fillRect(i, world.height - world.groundHeight + 12, 40, 10);
  }
}

function drawPlayer() {
  const alpha = player.invuln > 0 && Math.floor(player.invuln * 10) % 2 === 0 ? 0.4 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#5ed6ff';
  ctx.fillRect(player.x, player.y, player.width, player.height);
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(player.x + 10, player.y + 16, 12, 12);
  ctx.fillRect(player.x + 24, player.y + 16, 12, 12);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(player.x + 8, player.y + 38, 30, 10);
  ctx.restore();
}

function drawObstacles() {
  obstacles.forEach((obstacle) => {
    ctx.fillStyle = obstacle.type === 'tower' ? '#ff6b6b' : '#f0b429';
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(obstacle.x, obstacle.y + obstacle.height - 10, obstacle.width, 10);
  });
}

function drawStars() {
  stars.forEach((star) => {
    star.pulse += 0.06;
    const pulse = 1 + Math.sin(star.pulse) * 0.1;
    ctx.save();
    ctx.translate(star.x + star.size / 2, star.y + star.size / 2);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const nextAngle = angle + Math.PI / 5;
      ctx.lineTo(Math.cos(angle) * 12, Math.sin(angle) * 12);
      ctx.lineTo(Math.cos(nextAngle) * 5, Math.sin(nextAngle) * 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

function bindControls() {
  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (event.code === 'KeyR') startGame();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  document.querySelectorAll('.controls button').forEach((button) => {
    const action = button.dataset.action;
    button.addEventListener('pointerdown', () => setTouch(action, true));
    button.addEventListener('pointerup', () => setTouch(action, false));
    button.addEventListener('pointerleave', () => setTouch(action, false));
  });
}

function setTouch(action, active) {
  if (action === 'left') touchState.left = active;
  if (action === 'right') touchState.right = active;
  if (action === 'jump') touchState.jump = active;
}

bindControls();
resetGame();
startBtn.addEventListener('click', startGame);
