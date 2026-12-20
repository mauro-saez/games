if (window.CGBridge) CGBridge.init();
"use strict";

const EMOJIS = ["🚀","🌈","🦄","🍕","⚽","🎈","🌸","🚗","🐸","⚡","🎵","🌙","🍦","🐼","🦖","⭐","🍓","🐙","🎉","🔥","🧸","🍩"];
const levelConfigs = [
  { pairs: 6, cols: 4 },
  { pairs: 10, cols: 4 },
  { pairs: 15, cols: 5 },
  { pairs: 18, cols: 6 }
];

const board = document.getElementById("board");
const elLevel = document.getElementById("level");
const elScore = document.getElementById("score");
const elPairs = document.getElementById("pairs-left");
const elTimer = document.getElementById("timer");
const elBestStart = document.getElementById("best-start");
const elBestOver = document.getElementById("best-over");
const elFinalScore = document.getElementById("final-score");
const screenStart = document.getElementById("screen-start");
const screenLevel = document.getElementById("screen-level");
const screenOver = document.getElementById("screen-over");
const fxCanvas = document.getElementById("fx-canvas");
const fxCtx = fxCanvas.getContext("2d");

const Sound = {
  ctx: null,
  muted: (function() {
    try { return localStorage.getItem("mm-muted") === "1"; } catch (e) { return false; }
  })(),
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  tone(freq, dur, type, vol, delay) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur);
  },
  flip() { this.tone(440, 0.08, "triangle", 0.1); },
  match() {
    this.tone(523, 0.1, "square", 0.12);
    this.tone(784, 0.12, "square", 0.12, 0.08);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.2, i * 0.1));
  },
  wrong() { this.tone(180, 0.2, "sawtooth", 0.12); },
  tick() { this.tone(880, 0.04, "square", 0.05); },
  levelUp() {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.15, "triangle", 0.2, i * 0.09));
  },
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem("mm-muted", this.muted ? "1" : "0"); } catch (e) {}
    return this.muted;
  }
};

let state = "start";
let levelIdx = 0;
let score = 0;
let cards = [];
let flipped = [];
let locked = false;
let mismatches = 0;
let timerCount = 0;
let timerInterval = null;
let particles = [];
let lastTime = performance.now();
const MAX_TIME = 300;

function resizeFx() {
  const rect = fxCanvas.getBoundingClientRect();
  fxCanvas.width = rect.width;
  fxCanvas.height = rect.height;
}
window.addEventListener("resize", resizeFx);
resizeFx();

function spawnParticles(x, y, color) {
  for (let i = 0; i < 15; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 100;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.4,
      size: 4 + Math.random() * 6,
      color: color || "#fff"
    });
  }
}

function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 200 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawFx() {
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  for (const p of particles) {
    fxCtx.globalAlpha = p.life;
    fxCtx.fillStyle = p.color;
    fxCtx.beginPath();
    fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    fxCtx.fill();
  }
  fxCtx.globalAlpha = 1;
}

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  updateFx(dt);
  drawFx();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

let best = (function() {
  try { return parseInt(localStorage.getItem("mm-best") || "0", 10) || 0; } catch (e) { return 0; }
})();
function saveBest() {
  try { localStorage.setItem("mm-best", String(best)); } catch (e) {}
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck() {
  const cfg = levelConfigs[levelIdx];
  const chosen = shuffle([...EMOJIS]).slice(0, cfg.pairs);
  const deck = shuffle([...chosen, ...chosen].map((emoji, idx) => ({ id: idx, emoji, flipped: false, matched: false })));
  cards = deck;
  board.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`;
  board.innerHTML = "";
  cards.forEach((c, i) => {
    const cardEl = document.createElement("button");
    cardEl.className = "card";
    cardEl.dataset.index = i;
    cardEl.innerHTML = `<div class="face front">${c.emoji}</div><div class="face back"></div>`;
    cardEl.addEventListener("click", () => flipCard(i));
    board.appendChild(cardEl);
  });
  updatePairsHUD();
  mismatches = 0;
}

function updatePairsHUD() {
  const matched = cards.filter(c => c.matched).length / 2;
  const cfg = levelConfigs[levelIdx];
  elPairs.textContent = `${matched}/${cfg.pairs}`;
  return matched;
}

function flipCard(i) {
  if (state !== "playing" || locked) return;
  const c = cards[i];
  if (c.matched || c.flipped) return;
  Sound.ensure();
  Sound.flip();
  c.flipped = true;
  board.children[i].classList.add("flipped");
  flipped.push(i);
  if (flipped.length === 2) {
    locked = true;
    const [a, b] = flipped;
    if (cards[a].emoji === cards[b].emoji) {
      matchPair(a, b);
    } else {
      wrongPair(a, b);
    }
  }
}

function matchPair(a, b) {
  const cfg = levelConfigs[levelIdx];
  cards[a].matched = cards[b].matched = true;
  board.children[a].classList.add("matched");
  board.children[b].classList.add("matched");
  
  const rectA = board.children[a].getBoundingClientRect();
  const rectB = board.children[b].getBoundingClientRect();
  const canvasRect = fxCanvas.getBoundingClientRect();
  
  spawnParticles(rectA.left + rectA.width / 2 - canvasRect.left, rectA.top + rectA.height / 2 - canvasRect.top, "#7ce0a0");
  spawnParticles(rectB.left + rectB.width / 2 - canvasRect.left, rectB.top + rectB.height / 2 - canvasRect.top, "#7ce0a0");

  const bonus = (mismatches === 0 && levelIdx === 0) ? 100 : 0;
  const gained = (mismatches === 0 ? 150 : 80) + bonus;
  score += gained;
  elScore.textContent = score;
  Sound.match();
  
  flipped = [];
  locked = false;
  if (updatePairsHUD() === cfg.pairs) {
    completeLevel();
  }
}

function wrongPair(a, b) {
  mismatches++;
  board.children[a].classList.add("wrong");
  board.children[b].classList.add("wrong");
  Sound.wrong();
  setTimeout(() => {
    cards[a].flipped = cards[b].flipped = false;
    board.children[a].classList.remove("flipped", "wrong");
    board.children[b].classList.remove("flipped", "wrong");
    flipped = [];
    locked = false;
  }, 650);
}

function completeLevel() {
  if (window.CGBridge) CGBridge.showMidgameAd();
  clearInterval(timerInterval);
  if (levelIdx < levelConfigs.length - 1) {
    state = "level";
    setTimeout(() => {
      Sound.levelUp();
      document.getElementById("level-title").textContent = `⭐ Level ${levelIdx + 2}! ⭐`;
      document.getElementById("level-desc").textContent = `Now with ${levelConfigs[levelIdx + 1].pairs} pairs!`;
      screenLevel.classList.remove("hidden");
    }, 600);
  } else {
    finishGame();
  }
}

function finishGame() {
  if (window.CGBridge) CGBridge.gameplayStop();
  state = "gameover";
  if (score > best) { best = score; saveBest(); }
  elFinalScore.textContent = `Final Score: ${score}`;
  elBestOver.textContent = (score >= best && score > 0) ? `🏆 New Record! ${best}` : `Record: ${best}`;
  document.getElementById("end-tagline").textContent = mismatches === 0 ? "🎯 No misses! Incredible!" : "You are a memory master!";
  screenOver.classList.remove("hidden");
  Sound.win();
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m < 10 ? "0" : ""}${m}:${sec < 10 ? "0" : ""}${sec}`;
}

function startTimer() {
  timerCount = 0;
  elTimer.textContent = formatTime(0);
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timerCount++;
    elTimer.textContent = formatTime(timerCount);
    if (timerCount % 10 === 0) Sound.tick();
    if (timerCount >= MAX_TIME) finishGame();
  }, 1000);
}

function startGame() {
  Sound.ensure();
  if (window.CGBridge) CGBridge.gameplayStart();
  levelIdx = 0;
  score = 0;
  elScore.textContent = "0";
  elLevel.textContent = "1";
  screenStart.classList.add("hidden");
  screenOver.classList.add("hidden");
  screenLevel.classList.add("hidden");
  buildDeck();
  state = "playing";
  startTimer();
}

function nextLevel() {
  Sound.ensure();
  if (window.CGBridge) CGBridge.gameplayStart();
  levelIdx++;
  elLevel.textContent = levelIdx + 1;
  screenLevel.classList.add("hidden");
  buildDeck();
  state = "playing";
  startTimer();
}

function toMenu() {
  if (window.CGBridge) CGBridge.gameplayStop();
  clearInterval(timerInterval);
  state = "start";
  screenStart.classList.remove("hidden");
  screenOver.classList.add("hidden");
  screenLevel.classList.add("hidden");
  elBestStart.textContent = best > 0 ? `🏆 Record: ${best}` : "";
}

document.getElementById("btn-start").addEventListener("click", startGame);
document.getElementById("btn-restart").addEventListener("click", () => {
  if (window.CGBridge) CGBridge.showMidgameAd();
  startGame();
});
document.getElementById("btn-next").addEventListener("click", nextLevel);
document.getElementById("btn-over-home").addEventListener("click", toMenu);

const btnSound = document.getElementById("btn-sound");
function paintSoundBtn() { btnSound.textContent = Sound.muted ? "🔇" : "🔊"; }
btnSound.addEventListener("click", () => { Sound.ensure(); Sound.toggle(); paintSoundBtn(); });
paintSoundBtn();

document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "playing") {
    clearInterval(timerInterval);
  } else if (!document.hidden && state === "playing") {
    startTimer();
  }
});

elBestStart.textContent = best > 0 ? `🏆 Record: ${best}` : "";
