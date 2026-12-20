if (window.CGBridge) CGBridge.init();
"use strict";

const GAME_W = 420;
const GAME_H = 680;
const DPR = Math.min(window.devicePixelRatio || 1, 2);

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = GAME_W * DPR;
canvas.height = GAME_H * DPR;
ctx.scale(DPR, DPR);

const elScore = document.getElementById("score");
const elTimer = document.getElementById("timer");
const elBestStart = document.getElementById("best-start");
const elBestOver = document.getElementById("best-over");
const elFinalScore = document.getElementById("final-score");
const screenStart = document.getElementById("screen-start");
const screenOver = document.getElementById("screen-over");

const GAME_TIME = 60;
const FISH_TYPES = [
  { emoji: "🐟", size: 34, points: 10, speed: 90, color: "#ff6b6b", bodyColor: "#ff8a80" },
  { emoji: "🐠", size: 30, points: 20, speed: 110, color: "#feca57", bodyColor: "#ffeaa7" },
  { emoji: "🐡", size: 28, points: 30, speed: 130, color: "#fff", bodyColor: "#ffffff", border: "#2d3436" },
  { emoji: "🦑", size: 36, points: 50, speed: 150, color: "#a29bfe", bodyColor: "#dfe6e9" },
  { emoji: "🦈", size: 40, points: 100, speed: 180, color: "#2d3436", bodyColor: "#636e72" },
  { emoji: "✨", size: 38, points: 200, speed: 210, color: "#ffe66d", bodyColor: "#fff" }
];

let state = "start";
let score = 0;
let timeLeft = GAME_TIME;
let timerInterval = null;
let best = (function() {
  try { return parseInt(localStorage.getItem("hf-best") || "0", 10) || 0; } catch (e) { return 0; }
})();

const Sound = {
  ctx: null,
  muted: (function() { try { return localStorage.getItem("hf-muted") === "1"; } catch (e) { return false; } })(),
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  play(f, d, t, v, del) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + (del || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = t || "sine";
    o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(v || 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + d);
  },
  launch() { this.play(600, 0.1, "sine", 0.1); },
  catch() { this.play(800, 0.15, "triangle", 0.2); this.play(1200, 0.1, "sine", 0.1, 0.05); },
  miss() { this.play(150, 0.2, "sawtooth", 0.1); },
  tick() { this.play(1000, 0.05, "square", 0.03); },
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem("hf-muted", this.muted ? "1" : "0"); } catch (e) {}
    return this.muted;
  }
};

class Hook {
  constructor() {
    this.reset();
  }
  reset() {
    this.x = canvas.width / 2;
    this.y = 80;
    this.angle = 0;
    this.speed = 0;
    this.state = "swinging"; // swinging, launching, retracting
    this.swingSpeed = 0.03;
    this.swingRange = Math.PI / 3;
    this.caught = null;
  }
  update() {
    if (this.state === "swinging") {
      this.angle = Math.sin(Date.now() * this.swingSpeed) * this.swingRange;
    } else if (this.state === "launching") {
      this.x += Math.sin(this.angle) * 10;
      this.y += Math.cos(this.angle) * 10;
      if (this.x < 0 || this.x > canvas.width || this.y > canvas.height) {
        this.state = "retracting";
        Sound.miss();
      }
    } else if (this.state === "retracting") {
      const dx = (canvas.width / 2) - this.x;
      const dy = 80 - this.y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const moveSpeed = this.caught ? 5 : 12;
      if (dist < moveSpeed) {
        if (this.caught) {
          score += this.caught.type.points;
          Sound.catch();
          spawnParticles(canvas.width / 2, 80, this.caught.type.color, 15);
          this.caught = null;
          updateHUD();
        }
        this.reset();
      } else {
        this.x += (dx / dist) * moveSpeed;
        this.y += (dy / dist) * moveSpeed;
        if (this.caught) {
          this.caught.x = this.x;
          this.caught.y = this.y;
        }
      }
    }
  }
  draw() {
    ctx.strokeStyle = "#d32f2f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 80);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(-this.angle);
    ctx.font = "30px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚓", 0, 0);
    ctx.restore();
  }
  launch() {
    if (this.state === "swinging") {
      this.state = "launching";
      Sound.launch();
    }
  }
}

class Fish {
  constructor() {
    this.type = FISH_TYPES[Math.floor(Math.random() * FISH_TYPES.length)];
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.x = this.side === -1 ? -50 : canvas.width + 50;
    this.y = 150 + Math.random() * (canvas.height - 250);
    this.speed = this.type.speed * (this.side === -1 ? 1 : -1);
    this.caught = false;
    this.wobble = Math.random() * Math.PI * 2;
    this.wobbleSpeed = 2 + Math.random() * 2;
  }
  update() {
    if (!this.caught) {
      this.x += this.speed * 0.016;
    }
    this.wobble += 0.05;
  }
  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.side === 1) ctx.scale(-1, 1);

    const wob = Math.sin(this.wobble) * 3;
    const s = 1 + Math.sin(this.wobble * 0.5) * 0.05;

    if (this.type.border) {
      ctx.strokeStyle = this.type.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.type.size * s / 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    const g = ctx.createRadialGradient(-this.type.size * 0.2, -this.type.size * 0.2, 2, 0, 0, this.type.size * s / 2);
    g.addColorStop(0, this.type.color);
    g.addColorStop(1, this.type.bodyColor);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, this.type.size * s / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `${this.type.size}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.type.emoji, 0, 0);

    ctx.restore();
  }
}

let hook = new Hook();
let fishes = [];
let particles = [];
let bubbles = [];
let waveOffset = 0;

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8 - 40,
      life: 0.5 + Math.random() * 0.4,
      size: 3 + Math.random() * 5,
      color
    });
  }
}

function spawnBubbles() {
  if (Math.random() < 0.02) {
    bubbles.push({
      x: Math.random() * canvas.width,
      y: canvas.height + 10,
      r: 3 + Math.random() * 5,
      speed: 20 + Math.random() * 20,
      life: 1
    });
  }
}

function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.speed * dt;
    b.x += Math.sin(b.y * 0.02) * 0.5;
    b.life -= dt * 0.3;
    if (b.y < -20 || b.life <= 0) bubbles.splice(i, 1);
  }
}

function drawBubbles() {
  for (const b of bubbles) {
    ctx.globalAlpha = b.life * 0.6;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#a2d9ff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  hook.x = canvas.width / 2;
}

function reset() {
  hook = new Hook();
  fishes = [];
  particles = [];
  bubbles = [];
  score = 0;
  timeLeft = GAME_TIME;
  updateHUD();
}

function updateHUD() {
  elScore.textContent = score;
  elTimer.textContent = formatTime(timeLeft);
  elBestStart.textContent = best > 0 ? `🏆 Record: ${best}` : "";
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m < 10 ? "0" : ""}${m}:${sec < 10 ? "0" : ""}${sec}`;
}

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const sea = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sea.addColorStop(0, "#8fd3f4");
  sea.addColorStop(0.35, "#3f8fc4");
  sea.addColorStop(1, "#0d2f4d");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  waveOffset += 0.02;
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  for (let x = 0; x < canvas.width; x += 34) {
    const yy = 66 + Math.sin(x * 0.045 + waveOffset * 6) * 5;
    ctx.fillRect(x, yy, 20, 3);
  }

  ctx.save();
  if (state === "playing") {
    hook.update();
    hook.draw();
    if (hook.caught) hook.caught.draw(); // pez capturado ya no está en fishes[]: se dibuja desde el hook

    if (Math.random() < 0.015 && fishes.length < 8) {
      fishes.push(new Fish());
    }

    for (let i = fishes.length - 1; i >= 0; i--) {
      const f = fishes[i];
      f.update();
      f.draw();

      if (hook.state === "launching" && !hook.caught) {
        const dx = hook.x - f.x;
        const dy = hook.y - f.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 30) {
          hook.caught = f;
          f.caught = true;
          hook.state = "retracting";
          spawnParticles(f.x, f.y, "#fff", 10);
          fishes.splice(i, 1); // el pez capturado sale del array: si no, queda congelado
        }
      }

      if (f.x < -100 || f.x > canvas.width + 100) {
        fishes.splice(i, 1);
      }
    }

    spawnBubbles();
    updateBubbles(0.033);
    drawBubbles();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 300;
    p.life -= 0.033;
    if (p.life <= 0) particles.splice(i, 1);
    else {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  requestAnimationFrame(gameLoop);
}

function start() {
  if (window.CGBridge) CGBridge.gameplayStart();
  Sound.ensure();
  state = "playing";
  screenStart.classList.add("hidden");
  screenOver.classList.add("hidden");
  reset();
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    if (timeLeft <= 10) Sound.tick();
    updateHUD();
    if (timeLeft <= 0) gameOver();
  }, 1000);
}

function gameOver() {
  if (window.CGBridge) CGBridge.gameplayStop();
  state = "over";
  clearInterval(timerInterval);
  if (score > best) {
    best = score;
    localStorage.setItem("hf-best", best);
  }
  elFinalScore.textContent = `Fish Caught: ${score}`;
  elBestOver.textContent = `Record: ${best}`;
  screenOver.classList.remove("hidden");
}

window.addEventListener("resize", resize);
resize();

const handleInput = (e) => {
  if (e.type === "keydown" && e.code !== "Space") return;
  if (state === "playing") hook.launch();
  else if (state === "start" || state === "over") {
    if (state === "over" && window.CGBridge) CGBridge.showMidgameAd();
    start();
  }
};

window.addEventListener("touchstart", handleInput);
window.addEventListener("mousedown", handleInput);
window.addEventListener("keydown", handleInput);

document.getElementById("btn-start").addEventListener("click", () => {
  start();
});
document.getElementById("btn-restart").addEventListener("click", () => {
  if (window.CGBridge) CGBridge.showMidgameAd();
  start();
});

const btnSound = document.getElementById("btn-sound");
function paintSoundBtn() { btnSound.textContent = Sound.muted ? "🔇" : "🔊"; }
btnSound.addEventListener("click", (e) => {
  e.stopPropagation();
  Sound.ensure();
  Sound.toggle();
  paintSoundBtn();
});
paintSoundBtn();

elBestStart.textContent = best > 0 ? `🏆 Record: ${best}` : "";
requestAnimationFrame(gameLoop);
