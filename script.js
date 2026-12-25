"use strict";

const COUNT = 5;
const paletteEl = document.getElementById("palette");
const toastEl = document.getElementById("toast");

const state = {
  colors: Array(COUNT).fill("#888888"),
  locked: Array(COUNT).fill(false),
};

/* ---------- Цветовые функции ---------- */
const rand = (min, max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.min(100, Math.max(0, s)) / 100;
  l = Math.min(100, Math.max(0, l)) / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return "#" + [f(0), f(8), f(4)]
    .map((x) => Math.round(x * 255).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function hexToHsl(hex) {
  let { r, g, b } = hexToRgb(hex);
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0, s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: s * 100, l: l * 100 };
}

/** Читаемый цвет текста поверх фона (WCAG-яркость) */
function textColorFor(hex) {
  const { r, g, b } = hexToRgb(hex);
  const lin = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.42 ? "#14161d" : "#ffffff";
}

/* ---------- Генерация гармоничной палитры ---------- */
const SCHEMES = [
  // аналогичная
  (b) => { const st = rand(16, 28); return [0, 1, 2, 3, 4].map((i) => b + (i - 2) * st + rand(-4, 4)); },
  // комплементарная
  (b) => [0, 12, 180, 192, -12].map((o) => b + o + rand(-6, 6)),
  // триада
  (b) => [0, 120, 240, 20, 140].map((o) => b + o + rand(-8, 8)),
  // расщеплённая комплементарная
  (b) => [0, 150, 210, 15, 195].map((o) => b + o + rand(-6, 6)),
  // монохромная
  (b) => [0, 4, -4, 8, -8].map((o) => b + o + rand(-3, 3)),
];

function generate() {
  const lockedIdx = state.locked.map((l, i) => (l ? i : -1)).filter((i) => i >= 0);
  const baseHue = lockedIdx.length
    ? hexToHsl(state.colors[pick(lockedIdx)]).h
    : rand(0, 360);

  const hues = pick(SCHEMES)(baseHue);
  const baseSat = rand(48, 82);

  const lights = [rand(16, 30), rand(33, 46), rand(49, 62), rand(65, 78), rand(82, 94)];
  if (Math.random() < 0.5) lights.reverse();

  state.colors = state.colors.map((old, i) => {
    if (state.locked[i]) return old;
    let s = baseSat + rand(-14, 14);
    if (lights[i] > 80) s *= 0.85; // светлые тона чуть менее насыщенные
    return hslToHex(hues[i], s, lights[i]);
  });

  render();
  saveHash();
}

/* ---------- Отрисовка ---------- */
const lockSvg =
  '<svg class="i-unlocked" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>' +
  '<svg class="i-locked" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const copySvg =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';

const cols = [];

function build() {
  for (let i = 0; i < COUNT; i++) {
    const col = document.createElement("article");
    col.className = "col";
    col.dataset.n = String(i + 1);

    const actions = document.createElement("div");
    actions.className = "col-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "icon-btn copy";
    copyBtn.innerHTML = copySvg;
    copyBtn.addEventListener("click", () => copyText(state.colors[i]));

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.className = "icon-btn lock";
    lockBtn.innerHTML = lockSvg;
    lockBtn.addEventListener("click", () => toggleLock(i));

    actions.append(copyBtn, lockBtn);

    const hexBtn = document.createElement("button");
    hexBtn.type = "button";
    hexBtn.className = "hex";
    hexBtn.title = "Нажмите, чтобы скопировать";
    hexBtn.addEventListener("click", () => copyText(state.colors[i]));

    col.append(actions, hexBtn);
    paletteEl.appendChild(col);
    cols.push({ col, hexBtn, copyBtn, lockBtn });
  }
}

function render() {
  cols.forEach((c, i) => {
    const hex = state.colors[i];
    c.col.style.setProperty("--bg", hex);
    c.col.style.setProperty("--fg", textColorFor(hex));
    c.hexBtn.innerHTML = "";
    const hash = document.createElement("span");
    hash.textContent = "#";
    c.hexBtn.append(hash, document.createTextNode(hex.slice(1)));
    c.hexBtn.setAttribute("aria-label", `Копировать цвет ${hex}`);
    c.copyBtn.setAttribute("aria-label", `Копировать ${hex}`);

    const locked = state.locked[i];
    c.lockBtn.classList.toggle("is-locked", locked);
    c.lockBtn.setAttribute("aria-pressed", String(locked));
    c.lockBtn.setAttribute("aria-label", locked ? `Разблокировать цвет ${hex}` : `Зафиксировать цвет ${hex}`);
    c.lockBtn.title = locked ? "Разблокировать" : "Зафиксировать";
  });
}

function toggleLock(i) {
  state.locked[i] = !state.locked[i];
  render();
}

/* ---------- Копирование ---------- */
let toastTimer = 0;
function toast(text, swatch) {
  toastEl.innerHTML = "";
  if (swatch) {
    const dot = document.createElement("i");
    dot.style.setProperty("--sw", swatch);
    toastEl.appendChild(dot);
  }
  toastEl.appendChild(document.createTextNode(text));
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 1600);
}

async function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* пробуем запасной способ */ }
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
  ta.remove();
  return ok;
}

async function copyText(hex) {
  const ok = await writeClipboard(hex);
  ok ? toast(`Скопировано ${hex}`, hex) : toast("Не удалось скопировать");
}

document.getElementById("copy-all").addEventListener("click", async () => {
  const ok = await writeClipboard(state.colors.join(", "));
  ok ? toast("Вся палитра скопирована") : toast("Не удалось скопировать");
});

/* ---------- Ссылка с палитрой (#hash) ---------- */
function saveHash() {
  const hash = "#" + state.colors.map((c) => c.slice(1).toLowerCase()).join("-");
  try { history.replaceState(null, "", hash); } catch (_) { /* file:// в некоторых браузерах */ }
}

function loadHash() {
  const parts = location.hash.slice(1).split("-");
  if (parts.length !== COUNT || !parts.every((p) => /^[0-9a-fA-F]{6}$/.test(p))) return false;
  state.colors = parts.map((p) => "#" + p.toUpperCase());
  return true;
}

/* ---------- Управление ---------- */
document.getElementById("generate").addEventListener("click", generate);

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.code === "Space") {
    e.preventDefault(); // без прокрутки и без «нажатия» на сфокусированную кнопку
    if (!e.repeat) generate();
    return;
  }
  if (/^[1-5]$/.test(e.key)) toggleLock(Number(e.key) - 1);
});

// Чтобы Пробел не «кликал» сфокусированную кнопку при отпускании
document.addEventListener("keyup", (e) => {
  if (e.code === "Space") e.preventDefault();
});

/* ---------- Старт ---------- */
build();
if (loadHash()) {
  render();
} else {
  generate();
}
