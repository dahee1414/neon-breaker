(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const overlay = document.getElementById('overlay');
  const overlayKicker = document.getElementById('overlayKicker');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const startButton = document.getElementById('startButton');
  const pauseButton = document.getElementById('pauseButton');
  const soundButton = document.getElementById('soundButton');

  const W = canvas.width;
  const H = canvas.height;
  const colors = ['#f706cf', '#9d4edd', '#2de2e6', '#00f5d4', '#f9f871'];
  let paddle, ball, bricks, particles;
  let score = 0;
  let level = 1;
  let lives = 3;
  let state = 'intro';
  let leftPressed = false;
  let rightPressed = false;
  let soundOn = false;
  let audioContext;
  let lastTime = 0;
  let animationId;

  function resetPaddleAndBall() {
    paddle = { x: W / 2 - 75, y: H - 45, w: 150, h: 13, speed: 620 };
    const speed = 330 + (level - 1) * 28;
    ball = { x: W / 2, y: H - 68, r: 9, vx: speed * (Math.random() > 0.5 ? 0.62 : -0.62), vy: -speed };
  }

  function makeBricks() {
    const rows = Math.min(5 + Math.floor((level - 1) / 2), 8);
    const cols = 10;
    const gap = 8;
    const margin = 45;
    const width = (W - margin * 2 - gap * (cols - 1)) / cols;
    bricks = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        bricks.push({
          x: margin + col * (width + gap),
          y: 58 + row * 35,
          w: width,
          h: 22,
          color: colors[row % colors.length],
          alive: true
        });
      }
    }
  }

  function updateHud() {
    scoreEl.textContent = String(score).padStart(6, '0');
    levelEl.textContent = String(level).padStart(2, '0');
    livesEl.textContent = lives > 0 ? Array(lives).fill('●').join(' ') : '—';
  }

  function beep(frequency, duration = 0.05) {
    if (!soundOn) return;
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = 'square';
    gain.gain.setValueAtTime(0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  }

  function burst(x, y, color) {
    for (let i = 0; i < 9; i++) {
      particles.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, life: 0.45, color });
    }
  }

  function circleRectHit(b, rect) {
    const nearestX = Math.max(rect.x, Math.min(b.x, rect.x + rect.w));
    const nearestY = Math.max(rect.y, Math.min(b.y, rect.y + rect.h));
    const dx = b.x - nearestX;
    const dy = b.y - nearestY;
    return dx * dx + dy * dy <= b.r * b.r;
  }

  function showOverlay(kicker, title, text, button) {
    overlayKicker.textContent = kicker;
    overlayTitle.innerHTML = title;
    overlayText.textContent = text;
    startButton.textContent = button;
    overlay.classList.remove('hidden');
  }

  function startGame() {
    if (state === 'intro' || state === 'gameover') {
      score = 0;
      level = 1;
      lives = 3;
      particles = [];
      makeBricks();
      resetPaddleAndBall();
    }
    state = 'playing';
    updateHud();
    overlay.classList.add('hidden');
    pauseButton.disabled = false;
    pauseButton.textContent = 'PAUSE';
    lastTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(loop);
    beep(440, 0.08);
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      pauseButton.textContent = 'RESUME';
      showOverlay('SYSTEM PAUSED', 'TAKE A<br>BREATH', '준비되면 다시 시작하세요.', 'RESUME');
    } else if (state === 'paused') {
      startGame();
    }
  }

  function loseLife() {
    lives--;
    updateHud();
    beep(95, 0.18);
    if (lives <= 0) {
      state = 'gameover';
      pauseButton.disabled = true;
      showOverlay('FINAL SCORE ' + score, 'GAME<br>OVER', '그리드는 다시 세울 수 있어요.', 'TRY AGAIN');
      return;
    }
    resetPaddleAndBall();
  }

  function nextLevel() {
    level++;
    score += 500;
    makeBricks();
    resetPaddleAndBall();
    updateHud();
    beep(760, 0.13);
  }

  function update(dt) {
    if (leftPressed) paddle.x -= paddle.speed * dt;
    if (rightPressed) paddle.x += paddle.speed * dt;
    paddle.x = Math.max(0, Math.min(W - paddle.w, paddle.x));

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x - ball.r < 0 && ball.vx < 0 || ball.x + ball.r > W && ball.vx > 0) { ball.vx *= -1; beep(180); }
    if (ball.y - ball.r < 0 && ball.vy < 0) { ball.vy *= -1; beep(180); }

    if (ball.vy > 0 && circleRectHit(ball, paddle)) {
      const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const speed = Math.hypot(ball.vx, ball.vy) * 1.012;
      ball.vx = speed * hit * 0.82;
      ball.vy = -Math.sqrt(Math.max(speed * speed - ball.vx * ball.vx, speed * speed * 0.3));
      ball.y = paddle.y - ball.r;
      beep(320);
    }

    for (const brick of bricks) {
      if (!brick.alive || !circleRectHit(ball, brick)) continue;
      brick.alive = false;
      score += 100 * level;
      ball.vy *= -1;
      burst(ball.x, ball.y, brick.color);
      updateHud();
      beep(480 + Math.random() * 180);
      break;
    }

    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    particles = particles.filter(p => p.life > 0);

    if (ball.y - ball.r > H) loseLife();
    if (bricks.every(brick => !brick.alive)) nextLevel();
  }

  function draw() {
    ctx.fillStyle = '#080b18';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(45,226,230,.055)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 45) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 45) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    for (const brick of bricks || []) {
      if (!brick.alive) continue;
      ctx.shadowBlur = 13;
      ctx.shadowColor = brick.color;
      ctx.fillStyle = brick.color;
      ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
      ctx.fillStyle = 'rgba(255,255,255,.36)';
      ctx.fillRect(brick.x + 4, brick.y + 3, brick.w - 8, 2);
    }

    if (paddle && ball) {
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#2de2e6';
      ctx.fillStyle = '#f3f4ff';
      ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
      ctx.fillStyle = '#2de2e6';
      ctx.fillRect(paddle.x + 10, paddle.y + 4, paddle.w - 20, 4);

      ctx.shadowBlur = 20;
      ctx.shadowColor = '#f9f871';
      ctx.fillStyle = '#f9f871';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    for (const p of particles || []) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (state !== 'playing') { draw(); return; }
    const dt = Math.min((now - lastTime) / 1000, 0.025);
    lastTime = now;
    update(dt);
    draw();
    if (state === 'playing') animationId = requestAnimationFrame(loop);
  }

  function movePaddle(clientX) {
    if (!paddle) return;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (W / rect.width);
    paddle.x = Math.max(0, Math.min(W - paddle.w, x - paddle.w / 2));
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { leftPressed = true; event.preventDefault(); }
    if (event.key === 'ArrowRight') { rightPressed = true; event.preventDefault(); }
    if (event.code === 'Space') { togglePause(); event.preventDefault(); }
  });
  document.addEventListener('keyup', event => {
    if (event.key === 'ArrowLeft') leftPressed = false;
    if (event.key === 'ArrowRight') rightPressed = false;
  });
  canvas.addEventListener('pointermove', event => movePaddle(event.clientX));
  canvas.addEventListener('pointerdown', event => { movePaddle(event.clientX); canvas.setPointerCapture(event.pointerId); });
  startButton.addEventListener('click', () => state === 'paused' ? togglePause() : startGame());
  pauseButton.addEventListener('click', togglePause);
  soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    soundButton.textContent = soundOn ? 'SOUND ON' : 'SOUND OFF';
    soundButton.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
    beep(520, 0.07);
  });

  particles = [];
  makeBricks();
  resetPaddleAndBall();
  updateHud();
  draw();
})();
