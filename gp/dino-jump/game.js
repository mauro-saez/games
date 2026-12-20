if (window.CGBridge) CGBridge.init();
"use strict";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const elScore = document.getElementById("score");
const elDist = document.getElementById("dist");
const elHudBest = document.getElementById("hud-best");
const elBestStart = document.getElementById("best-start");
const elBestOver = document.getElementById("best-over");
const elFinalScore = document.getElementById("final-score");
const screenStart = document.getElementById("screen-start");
const screenOver = document.getElementById("screen-over");

const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const GROUND_Y = 0.85; // 85% of height
const INITIAL_SPEED = 5;
const SPEED_INC = 0.0005;

let state = "start";
let score = 0;
let distance = 0;
let speed = INITIAL_SPEED;
let best = (function() {
  try { return parseInt(localStorage.getItem("dj-best") || "0", 10) || 0; } catch (e) { return 0; }
})();

const Sound = {
  ctx: null,
  muted: (function() { try { return localStorage.getItem("dj-muted") === "1"; } catch (e) { return false; } })(),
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
  jump() { this.play(400, 0.1, "triangle", 0.15); },
  land() { this.play(150, 0.05, "sine", 0.1); },
  hit() { this.play(100, 0.3, "sawtooth", 0.2); },
  score() { this.play(880, 0.1, "square", 0.05); },
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem("dj-muted", this.muted ? "1" : "0"); } catch (e) {}
    return this.muted;
  }
};

class Dino {
  constructor() {
    this.w = 44;
    this.h = 44;
    this.x = 50;
    this.y = 0;
    this.vy = 0;
    this.jumps = 0;
    this.rotation = 0;
    this.frame = 0;
  }
  update() {
    this.vy += GRAVITY;
    this.y += this.vy;
    const ground = canvas.height * GROUND_Y - this.h;
    if (this.y > ground) {
      if (this.y < ground + this.vy) Sound.land();
      this.y = ground;
      this.vy = 0;
      this.jumps = 0;
      this.rotation = 0;
    }
    if (this.y < ground) {
      this.rotation += 0.1 * (this.vy < 0 ? -1 : 1);
    }
    this.frame += speed * 0.02;
  }
  jump() {
    if (this.jumps < 2) {
      this.vy = JUMP_FORCE;
      this.jumps++;
      Sound.jump();
      spawnParticles(this.x + this.w/2, this.y + this.h, "#999", 5);
    }
  }
  draw() {
    ctx.save();
    ctx.translate(this.x + this.w/2, this.y + this.h/2);
    ctx.rotate(this.rotation);
    // Draw simple Dino
    ctx.fillStyle = "#2ecc71";
    ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);
    // Eye
    ctx.fillStyle = "#000";
    ctx.fillRect(this.w/4, -this.h/4, 4, 4);
    // Legs (animated)
    if (this.y >= canvas.height * GROUND_Y - this.h) {
      ctx.fillStyle = "#27ae60";
      const legOffset = Math.sin(this.frame) * 10;
      ctx.fillRect(-this.w/2 + 5, this.h/2 - 5, 8, 5 + legOffset);
      ctx.fillRect(this.w/2 - 13, this.h/2 - 5, 8, 5 - legOffset);
    }
    ctx.restore();
  }
}

class Obstacle {
  constructor(x) {
    this.x = x;
    this.w = 20 + Math.random() * 30;
    this.h = 30 + Math.random() * 40;
    this.y = canvas.height * GROUND_Y - this.h;
    this.passed = false;
    this.color = ["#e67e22", "#d35400", "#c0392b"][Math.floor(Math.random() * 3)];
  }
  update() {
    this.x -= speed;
  }
  draw() {
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.w, this.h);
    // Spikes
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x + this.w/2, this.y - 10);
    ctx.lineTo(this.x + this.w, this.y);
    ctx.fill();
  }
}

let dino = new Dino();
let obstacles = [];
let particles = [];
let clouds = [];
let stars = [];

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < (count || 10); i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      life: 1,
      size: 2 + Math.random() * 4,
      color: color || "#f00"
    });
  }
}

function initClouds() {
  clouds = [];
  for(let i=0; i<5; i++) clouds.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height * 0.4,
    s: 0.2 + Math.random() * 0.5,
    w: 60 + Math.random() * 60
  });
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * devicePixelRatio;
  canvas.height = rect.height * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  canvas.style.width = rect.width + "px";
  canvas.style.height = rect.height + "px";
  initClouds();
}

function reset() {
  dino = new Dino();
  obstacles = [new Obstacle(canvas.width + 200)];
  particles = [];
  score = 0;
  distance = 0;
  speed = INITIAL_SPEED;
  updateHUD();
}

function updateHUD() {
  elScore.textContent = Math.floor(score);
  elDist.textContent = Math.floor(distance) + "m";
  elHudBest.textContent = best;
}

function gameLoop() {
  if (state === "playing") {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Background
    ctx.fillStyle = "#87ceeb";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Clouds
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    clouds.forEach(c => {
      c.x -= speed * c.s;
      if (c.x + c.w < 0) c.x = canvas.width + 50;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w, c.w * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ground
    ctx.fillStyle = "#bdc3c7";
    ctx.fillRect(0, canvas.height * GROUND_Y, canvas.width, canvas.height);
    ctx.fillStyle = "#95a5a6";
    for(let i=0; i<canvas.width; i+=50) {
      ctx.fillRect((i - (distance * 2) % 50), canvas.height * GROUND_Y, 2, 10);
    }

    dino.update();
    dino.draw();

    if (obstacles.length === 0 || obstacles[obstacles.length-1].x < canvas.width - (300 + Math.random() * 300)) {
      obstacles.push(new Obstacle(canvas.width + 50));
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.update();
      o.draw();

      if (!o.passed && o.x + o.w < dino.x) {
        o.passed = true;
        score += 10;
        Sound.score();
      }

      // Collision
      if (dino.x < o.x + o.w && dino.x + dino.w > o.x && dino.y < o.y + o.h && dino.y + dino.h > o.y) {
        gameOver();
      }

      if (o.x + o.w < 0) obstacles.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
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

    distance += speed / 10;
    speed += SPEED_INC;
    updateHUD();
  }
  requestAnimationFrame(gameLoop);
}

function gameOver() {
  if (window.CGBridge) CGBridge.gameplayStop();
  state = "over";
  Sound.hit();
  spawnParticles(dino.x + dino.w/2, dino.y + dino.h/2, "#f00", 30);
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem("dj-best", best);
  }
  elFinalScore.textContent = `Score: ${Math.floor(score)}`;
  elBestOver.textContent = `Record: ${best}`;
  screenOver.classList.remove("hidden");
}

function start() {
  if (window.CGBridge) CGBridge.gameplayStart();
  Sound.ensure();
  state = "playing";
  screenStart.classList.add("hidden");
  screenOver.classList.add("hidden");
  reset();
}

window.addEventListener("resize", resize);
resize();

const handleInput = (e) => {
  if (e.type === "keydown" && e.code !== "Space") return;
  if (state === "playing") dino.jump();
  else if (state === "start" || state === "over") start();
};

window.addEventListener("touchstart", handleInput);
window.addEventListener("mousedown", handleInput);
window.addEventListener("keydown", handleInput);

document.getElementById("btn-start").addEventListener("click", start);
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
