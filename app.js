// Движок квеста. Весь текст — в story.js, здесь только логика.
// Секреты для проверки: ?dev — все слова видны и есть кнопка сброса; ?reset — начать заново.

const KEY = "wonderland-v1";
const S = STORY;
const params = new URLSearchParams(location.search);
const DEV = params.has("dev");
const app = document.getElementById("app");

if (params.has("reset")) { try { localStorage.removeItem(KEY); } catch (e) {} }

let state = load();
const START = new Date(S.startAt); // без часового пояса = время телефона
const locked = () => !DEV && !state.started && Date.now() < START.getTime();
let view = state.started ? { name: "map" } : locked() ? { name: "countdown" } : { name: "intro" };
let cdTimer = null;

function load() {
  try { return Object.assign({ started: false, unlocked: 0, done: 0, fines: 0 }, JSON.parse(localStorage.getItem(KEY))); }
  catch (e) { return { started: false, unlocked: 0, done: 0, fines: 0 }; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9:]/g, "");
const fmt = (n) => n.toLocaleString("ru-RU");
const coins = () => state.done * S.coinsPerChapter;
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const paras = (list) => list.map((p) => `<p>${esc(p)}</p>`).join("");

const QUEEN = [
  "«Отрубить ей голову!» — Королева выписала штраф",
  "«Неправильно! В темницу!» — ну ладно, просто штраф",
  "«Кто это сказал?!» — Королева записала штраф",
  "Королева нахмурилась и достала блокнот штрафов",
];

function toast(text, kind) {
  const t = document.createElement("div");
  t.className = "toast " + (kind || "");
  t.innerHTML = text;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("out"), 2600);
  setTimeout(() => t.remove(), 3100);
}
function fine(hint) {
  state.fines += S.fine; save();
  toast(`👑 ${QUEEN[Math.floor(Math.random() * QUEEN.length)]}: −${fmt(S.fine)} 🪙` + (hint ? `<small>Подсказка: ${esc(hint)}</small>` : ""), "bad");
  const p = document.querySelector(".puzzle"); if (p) { p.classList.remove("shake"); void p.offsetWidth; p.classList.add("shake"); }
}

// ---------- Экраны ----------

function render() {
  window.scrollTo(0, 0);
  clearInterval(cdTimer);
  if (view.name === "countdown") return countdownView();
  if (view.name === "intro") return introView();
  if (view.name === "map") return mapView();
  if (view.name === "chapter") return chapterView();
  if (view.name === "finale") return finaleView();
}

function header() {
  return `<header class="bar"><span class="brand">🐇 Страна Чудес</span><span class="purse">🪙 ${fmt(coins())}</span></header>`;
}

function countdownView() {
  const C = S.countdown;
  const cell = (id, label) => `<div class="cd-cell"><b id="${id}">00</b><small>${label}</small></div>`;
  app.innerHTML = `
    <section class="page intro countdown">
      <div class="suits">♥ ♠ ♦ ♣</div>
      <h1>${esc(S.heroine)}<br><span>в Стране Чудес</span></h1>
      <div class="rabbit">🐇⏱</div>
      <p class="center cd-title">${esc(C.title)}</p>
      <div class="cd">${cell("cd-d", "дней")}${cell("cd-h", "часов")}${cell("cd-m", "минут")}${cell("cd-s", "секунд")}</div>
      <p class="center">${esc(C.text)}</p>
      <p class="center muted">${esc(C.hint)}</p>
      <div class="door">🚪<small>${START.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })} в ${START.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</small></div>
    </section>`;
  const pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    const left = START.getTime() - Date.now();
    if (left <= 0) { clearInterval(cdTimer); view = { name: "intro" }; render(); confetti(120); return; }
    const s = Math.floor(left / 1000);
    document.getElementById("cd-d").textContent = Math.floor(s / 86400);
    document.getElementById("cd-h").textContent = pad(Math.floor(s / 3600) % 24);
    document.getElementById("cd-m").textContent = pad(Math.floor(s / 60) % 60);
    document.getElementById("cd-s").textContent = pad(s % 60);
  };
  tick();
  cdTimer = setInterval(tick, 1000);
}

function introView() {
  app.innerHTML = `
    <section class="page intro">
      <div class="suits">♥ ♠ ♦ ♣</div>
      <h1>${esc(S.heroine)}<br><span>в Стране Чудес</span></h1>
      <div class="rabbit">🐇⏱</div>
      ${paras(S.prologue)}
      <div class="scroll">${S.rules.map((r) => `<p>✦ ${esc(r)}</p>`).join("")}</div>
      <button class="btn big" id="go">Прыгнуть в нору</button>
    </section>`;
  document.getElementById("go").onclick = () => { state.started = true; save(); view = { name: "map" }; render(); };
}

function mapView() {
  const items = S.chapters.map((c, i) => {
    const done = i < state.done, open = i < state.unlocked, next = i === state.done;
    const cls = done ? "done" : open ? "open" : next ? "next" : "locked";
    const label = done ? `+${fmt(S.coinsPerChapter)} 🪙` : open ? "Открыта — продолжить" : next ? `Нужна карта: ${esc(c.card)}` : "Пока заперто";
    return `<button class="chap ${cls}" data-i="${i}" ${cls === "locked" ? "disabled" : ""}>
      <span class="num">${done ? "✓" : i + 1}</span>
      <span class="info"><b>${done || open ? esc(c.title) : next ? "???" : "· · ·"}</b><small>${esc(c.when)}</small><em>${label}</em>
      ${DEV ? `<code>слово: ${esc(c.word[0])}</code>` : ""}</span>
      <span class="who">${done || open ? c.who : next ? "🗝" : "🔒"}</span>
    </button>`;
  }).join("");
  const allDone = state.done >= S.chapters.length;
  app.innerHTML = `${header()}
    <section class="page">
      <h2 class="center">Карта Страны Чудес</h2>
      <div class="progress"><i style="width:${(state.done / S.chapters.length) * 100}%"></i></div>
      <p class="center muted">Глав пройдено: ${state.done} из ${S.chapters.length}</p>
      <div class="chaps">${items}</div>
      ${allDone ? `<button class="btn big" id="fin">🎉 К финалу</button>` : ""}
      ${DEV ? `<button class="btn ghost" id="reset">Сбросить прогресс (dev)</button>` : ""}
    </section>`;
  app.querySelectorAll(".chap").forEach((b) => b.onclick = () => {
    const i = +b.dataset.i;
    if (i < state.unlocked || i < state.done) { view = { name: "chapter", i, phase: i < state.done ? "reward" : "story" }; render(); }
    else unlockSheet(i);
  });
  const f = document.getElementById("fin"); if (f) f.onclick = () => { view = { name: "finale" }; render(); };
  const r = document.getElementById("reset"); if (r) r.onclick = () => { if (confirm("Сбросить весь прогресс?")) { localStorage.removeItem(KEY); state = load(); view = { name: "intro" }; render(); } };
}

function unlockSheet(i) {
  const c = S.chapters[i];
  const wrap = document.createElement("div");
  wrap.className = "sheet-bg";
  wrap.innerHTML = `<div class="sheet">
      <div class="playing-card"><span>${esc(c.card)}</span></div>
      <h3>Глава ${i + 1} заперта</h3>
      <p class="muted">Найди карту <b>${esc(c.card)}</b> и введи слово с её обратной стороны.</p>
      <input id="w" autocomplete="off" autocapitalize="off" placeholder="Секретное слово">
      <button class="btn" id="ok">Открыть</button>
      <button class="btn ghost" id="cancel">Позже</button>
    </div>`;
  document.body.appendChild(wrap);
  const inp = wrap.querySelector("#w");
  setTimeout(() => inp.focus(), 50);
  const close = () => wrap.remove();
  wrap.querySelector("#cancel").onclick = close;
  wrap.onclick = (e) => { if (e.target === wrap) close(); };
  const tryIt = () => {
    if (c.word.some((w) => norm(w) === norm(inp.value))) {
      state.unlocked = i + 1; save(); close();
      toast(`🗝 Глава ${i + 1} открыта!`, "good");
      view = { name: "chapter", i, phase: "story" }; render();
    } else {
      inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake");
      toast("🐇 Кролик качает головой: не то слово", "bad");
    }
  };
  wrap.querySelector("#ok").onclick = tryIt;
  inp.onkeydown = (e) => { if (e.key === "Enter") tryIt(); };
}

function chapterView() {
  const c = S.chapters[view.i];
  const top = `${header()}<section class="page chapter">
    <button class="back" id="back">← Карта</button>
    <p class="eyebrow">Глава ${view.i + 1} · ${esc(c.when)}</p>
    <h2>${esc(c.title)}</h2>`;

  if (view.phase === "story") {
    app.innerHTML = `${top}
      <div class="char"><span>${c.who}</span><b>${esc(c.whoName)}</b></div>
      <div class="story">${paras(c.intro)}</div>
      <button class="btn big" id="next">Принять испытание</button></section>`;
    document.getElementById("next").onclick = () => { view.phase = "puzzle"; render(); };
  } else if (view.phase === "puzzle") {
    app.innerHTML = `${top}<div class="puzzle" id="pz"></div></section>`;
    PUZZLES[c.puzzle.type](c.puzzle, document.getElementById("pz"), () => complete(view.i));
  } else {
    app.innerHTML = `${top}
      ${c.birthday ? `<div class="bday">🎂 С днём рождения! 🎂</div>` : ""}
      <div class="reward-coins">+${fmt(S.coinsPerChapter)} 🪙</div>
      ${photo(c.reward.photo, c.who)}
      <div class="letter"><p>${esc(c.reward.text)}</p><p class="sign">— твой ${esc(S.hisNick)}</p></div>
      ${c.last ? `<button class="btn big" id="fin">🎉 К финалу</button>` : `<button class="btn big" id="map">Дальше по карте</button>`}
      </section>`;
    const m = document.getElementById("map"); if (m) m.onclick = () => { view = { name: "map" }; render(); };
    const f = document.getElementById("fin"); if (f) f.onclick = () => { view = { name: "finale" }; render(); };
  }
  document.getElementById("back").onclick = () => { view = { name: "map" }; render(); };
}

function complete(i) {
  if (state.done <= i) { state.done = i + 1; state.unlocked = Math.max(state.unlocked, i + 1); save(); }
  view = { name: "chapter", i, phase: "reward" };
  render();
  confetti(S.chapters[i].birthday ? 220 : 90);
}

function photo(src, emoji) {
  return `<figure class="photo"><img src="${esc(src)}" alt="" onerror="this.parentNode.classList.add('empty')"><span class="ph">${emoji}<small>здесь будет фото</small></span></figure>`;
}

function finaleView() {
  const F = S.finale;
  app.innerHTML = `${header()}<section class="page finale">
    <div class="cards-fly">🂡 🂱 🃁 🃑</div>
    <h1>${esc(F.title)}</h1>
    <div class="story">${paras(F.text)}</div>
    <div class="ledger">
      <p><span>Монеты за 10 глав</span><b>${fmt(S.chapters.length * S.coinsPerChapter)} 🪙</b></p>
      <p class="struck"><span>Штрафы Королевы</span><b>−${fmt(state.fines)} 🪙</b></p>
      <p class="pardon">👑 «Ладно, прощаю! Сегодня же её день рождения!»</p>
      <p class="total"><span>Итого</span><b>${fmt(S.chapters.length * S.coinsPerChapter)} 🪙</b></p>
    </div>
    <div class="letter big">${F.letter.map((l, i) => `<p class="${i === F.letter.length - 1 ? "sign" : ""}">${esc(l)}</p>`).join("")}</div>
    <div id="prize"><button class="btn big gold" id="swap">Обменять ${fmt(S.chapters.length * S.coinsPerChapter)} 🪙</button></div>
    <button class="btn ghost" id="map">Вернуться на карту</button>
  </section>`;
  confetti(120);
  document.getElementById("swap").onclick = () => {
    document.getElementById("prize").innerHTML = `<div class="prize"><div class="prize-icon">🎁</div><h2>${esc(F.prize)}</h2><p>${esc(F.prizeText)}</p></div>`;
    confetti(300);
  };
  document.getElementById("map").onclick = () => { view = { name: "map" }; render(); };
}

// ---------- Загадки ----------
// Каждая получает (данные, контейнер, done) и вызывает done(), когда пройдена.

const PUZZLES = {
  quiz: (p, root, done) => questions(p.questions, root, done, p.timer),
  mixed: (p, root, done) => questions(p.questions, root, done, 0),

  order(p, root, done) {
    let pos = 0;
    root.innerHTML = `<p class="task">${esc(p.q)}</p><p class="muted center">Нажимай по порядку — от первого к последнему</p>
      <ol class="built" id="built"></ol><div class="pool" id="pool"></div>`;
    const pool = root.querySelector("#pool"), built = root.querySelector("#built");
    shuffle(p.items.map((t, i) => ({ t, i }))).forEach(({ t, i }) => {
      const b = document.createElement("button");
      b.className = "chip"; b.textContent = t.replace(/^✏️\s*/, "");
      b.onclick = () => {
        if (i === pos) {
          pos++; b.remove();
          built.insertAdjacentHTML("beforeend", `<li>${esc(b.textContent)}</li>`);
          if (pos === p.items.length) setTimeout(done, 600);
        } else fine("какое событие случилось раньше всех из оставшихся?");
      };
      pool.appendChild(b);
    });
  },

  pairs(p, root, done) {
    const deck = shuffle([...p.items, ...p.items]);
    let first = null, lock = false, found = 0, moves = 0;
    root.innerHTML = `<p class="task">Найди все пары</p><p class="muted center" id="mv">Ходов: 0</p><div class="pairs">${deck.map((v, i) =>
      `<button class="pcard" data-i="${i}"><span class="back">♥</span><span class="face">${v.includes(".") ? `<img src="${esc(v)}" alt="">` : v}</span></button>`).join("")}</div>`;
    root.querySelectorAll(".pcard").forEach((b) => b.onclick = () => {
      if (lock || b.classList.contains("up")) return;
      b.classList.add("up");
      if (!first) { first = b; return; }
      moves++; root.querySelector("#mv").textContent = "Ходов: " + moves;
      if (deck[first.dataset.i] === deck[b.dataset.i]) {
        first.classList.add("ok"); b.classList.add("ok"); first = null; found++;
        if (found === p.items.length) setTimeout(done, 700);
      } else {
        lock = true; const a = first; first = null;
        setTimeout(() => { a.classList.remove("up"); b.classList.remove("up"); lock = false; }, 800);
      }
    });
  },

  tiles(p, root, done) {
    const N = 3;
    let order;
    do { order = shuffle([...Array(N * N).keys()]); } while (order.every((v, i) => v === i));
    let sel = null;
    const img = new Image();
    const draw = (src, fallback) => {
      root.innerHTML = `<p class="task">Собери картину</p><p class="muted center">Нажми на два кусочка, чтобы поменять их местами</p>
        <div class="tiles">${order.map((v, i) => `<button class="tile" data-i="${i}" style="background-image:url('${src}');background-position:${(v % N) * 50}% ${Math.floor(v / N) * 50}%">${fallback ? `<small>${v + 1}</small>` : ""}</button>`).join("")}</div>`;
      root.querySelectorAll(".tile").forEach((t) => t.onclick = () => {
        const i = +t.dataset.i;
        if (sel === null) { sel = i; t.classList.add("sel"); return; }
        [order[sel], order[i]] = [order[i], order[sel]]; sel = null;
        if (order.every((v, k) => v === k)) { draw(src, false); root.querySelector(".tiles").classList.add("solved"); setTimeout(done, 1200); }
        else draw(src, fallback);
      });
    };
    img.onload = () => {
      // Обрезаем фото до квадрата по центру, чтобы кусочки не растягивались
      const side = Math.min(img.naturalWidth, img.naturalHeight), cv = document.createElement("canvas");
      cv.width = cv.height = Math.min(side, 900);
      cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, cv.width, cv.height);
      draw(cv.toDataURL("image/jpeg", 0.9), false);
    };
    img.onerror = () => draw(fallbackArt(), true);
    img.src = p.photo;
  },

  clock(p, root, done) {
    let [h, m] = p.start.split(":").map(Number);
    const pad = (n) => String(n).padStart(2, "0");
    root.innerHTML = `<p class="task">${esc(p.q)}</p>
      <div class="clock">
        <div class="dial"><button data-d="h+">▲</button><b id="h"></b><button data-d="h-">▼</button></div>
        <span class="colon">:</span>
        <div class="dial"><button data-d="m+">▲</button><b id="m"></b><button data-d="m-">▼</button></div>
      </div>
      <button class="btn big" id="check">Остановить часы</button>`;
    const show = () => { root.querySelector("#h").textContent = pad(h); root.querySelector("#m").textContent = pad(m); };
    root.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => {
      const d = b.dataset.d;
      if (d === "h+") h = (h + 1) % 24; if (d === "h-") h = (h + 23) % 24;
      if (d === "m+") m = (m + 5) % 60; if (d === "m-") m = (m + 55) % 60;
      show();
    });
    root.querySelector("#check").onclick = () => (`${pad(h)}:${pad(m)}` === p.answer ? done() : fine(p.hint));
    show();
  },
};

function questions(list, root, done, timer) {
  let n = 0, tick = null;
  const ask = () => {
    clearInterval(tick);
    const q = list[n];
    root.innerHTML = `<p class="muted center">Вопрос ${n + 1} из ${list.length}</p>
      ${timer ? `<div class="timer"><i id="tb"></i></div>` : ""}
      <p class="task">${esc(q.q)}</p>
      ${q.input
        ? `<input id="ans" autocomplete="off" autocapitalize="off" placeholder="Твой ответ"><button class="btn" id="send">Ответить</button>`
        : `<div class="opts">${shuffle(q.opts.map((t, i) => ({ t, i }))).map(({ t, i }) => `<button class="opt" data-i="${i}">${esc(t)}</button>`).join("")}</div>`}`;
    const right = () => { clearInterval(tick); n++; toast("✨ Верно!", "good"); n < list.length ? setTimeout(ask, 500) : setTimeout(done, 500); };
    if (q.input) {
      const inp = root.querySelector("#ans");
      const send = () => (q.answers.some((a) => norm(a) === norm(inp.value)) ? right() : fine(q.hint));
      root.querySelector("#send").onclick = send;
      inp.onkeydown = (e) => { if (e.key === "Enter") send(); };
    } else {
      root.querySelectorAll(".opt").forEach((b) => b.onclick = () => {
        if (+b.dataset.i === q.a) { b.classList.add("right"); right(); }
        else { b.classList.add("wrong"); b.disabled = true; fine(q.hint); }
      });
    }
    if (timer) {
      const start = Date.now(), bar = root.querySelector("#tb");
      tick = setInterval(() => {
        if (!document.body.contains(bar)) return clearInterval(tick);
        const left = 1 - (Date.now() - start) / (timer * 1000);
        bar.style.width = Math.max(0, left * 100) + "%";
        if (left <= 0) { clearInterval(tick); fine("Королева не любит ждать! Попробуй ещё раз"); setTimeout(ask, 900); }
      }, 100);
    }
  };
  ask();
}

function fallbackArt() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><radialGradient id="g"><stop offset="0" stop-color="#f6e7d0"/><stop offset="1" stop-color="#b9845a"/></radialGradient></defs><rect width="300" height="300" fill="url(#g)"/><text x="150" y="185" font-size="150" text-anchor="middle">🌹</text><text x="40" y="60" font-size="40" fill="#7a1f2b">♥</text><text x="245" y="270" font-size="40" fill="#2b1d14">♠</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

// ---------- Конфетти ----------
function confetti(count) {
  const cv = document.createElement("canvas");
  cv.className = "confetti"; document.body.appendChild(cv);
  const ctx = cv.getContext("2d");
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const sym = ["♥", "♦", "♠", "♣", "✦"], col = ["#a4343a", "#c9973f", "#6b4226", "#2b1d14", "#e7b8a8"];
  const ps = Array.from({ length: count }, () => ({
    x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vy: 2 + Math.random() * 3, vx: -1 + Math.random() * 2,
    r: Math.random() * 6, s: sym[Math.floor(Math.random() * sym.length)], c: col[Math.floor(Math.random() * col.length)], z: 14 + Math.random() * 14,
  }));
  const t0 = Date.now();
  (function frame() {
    ctx.clearRect(0, 0, W, H);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.r += 0.05; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.font = p.z + "px serif"; ctx.fillText(p.s, 0, 0); ctx.restore(); });
    if (Date.now() - t0 < 4500) requestAnimationFrame(frame); else cv.remove();
  })();
}

render();
