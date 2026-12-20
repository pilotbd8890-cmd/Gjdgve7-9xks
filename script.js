// @ts-nocheck
/* ===== TOAST (پیام کوتاه، خطاها هم اینجا دیده می‌شوند) ===== */
let toastTimer;
function showToast(text, ms) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms || 2500);
}
window.addEventListener("error", (e) => showToast("خطا: " + e.message, 7000));

/* ===== PAGE NAVIGATION ===== */
let watchFrom = "movies-page";
let memFilter = "all";
let letFilter = "all";
function showPage(pageId) {
  const prevPage = (document.querySelector(".page.active") || {}).id;
  document.querySelectorAll(".page").forEach((p) =>
    p.classList.toggle("active", p.id === pageId));
  document.querySelectorAll(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === pageId));
  document.body.classList.toggle("sky-on", ["movies-page", "movie-page", "movie-add-page", "watch-page", "together-page", "music-page"].indexOf(pageId) >= 0);
  if (prevPage === "watch-page" && pageId !== "watch-page") stopWatch();
  if (prevPage === "music-page" && pageId !== "music-page") stopMusic();
  if (pageId === "together-page") renderTogether();
  if (pageId === "watch-page") { watchFrom = prevPage === "together-page" ? "together-page" : "movies-page"; startWatch(); }
  if (pageId === "music-page") startMusic();
  if (pageId === "movies-page" && ["movies-page", "movie-page", "movie-add-page", "watch-page"].indexOf(prevPage) < 0) playMvIntro();
  if ((pageId === "archive-page" || pageId === "letters-page") && !localStorage.getItem("lp_hint")) {
    try { localStorage.setItem("lp_hint", "1"); } catch (e) {}
    setTimeout(() => showToast("برای گزینه‌ها، خاطره یا نامه را نگه دار", 4500), 700);
  }
  window.scrollTo(0, 0);
  if (pageId === "archive-page") {
    try { localStorage.setItem("archive_seen", new Date().toISOString()); } catch (e) {}
    updateUnread();
  }
  bubbleGo();
}
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (document.body.classList.contains("menu-open")) setMenu(false);
    showPage(btn.dataset.page);
    btn.classList.remove("tap");
    void btn.offsetWidth;
    btn.classList.add("tap");
    buzz(10);
  });
});

/* ===== NAV BUBBLE (حباب لغزان) ===== */
const navEl = document.querySelector(".nav");
const bubble = navEl.querySelector(".nav-bubble");
const bub = { x: 0, w: 0, vx: 0, vw: 0, run: false, until: 0 };
function bubbleTarget() {
  const a = navEl.querySelector(".nav-item.active");
  const d = bubble.offsetHeight || 44;
  return a && a.offsetWidth ? { x: a.offsetLeft + (a.offsetWidth - d) / 2, w: d } : null;
}
function bubbleDraw() {
  const s = Math.min(Math.abs(bub.vx) * 1.3, 30);
  const w = bub.w + s;
  const sy = 1 - Math.min(Math.abs(bub.vx) / 140, 0.14);
  bubble.style.width = w + "px";
  bubble.style.transform = "translateX(" + (bub.x - s / 2) + "px) scaleY(" + sy + ")";
}
function bubbleStep() {
  const t = bubbleTarget();
  if (!t) { bub.run = false; return; }
  bub.vx = (bub.vx + (t.x - bub.x) * 0.16) * 0.72;
  bub.vw = (bub.vw + (t.w - bub.w) * 0.16) * 0.72;
  bub.x += bub.vx;
  bub.w += bub.vw;
  const calm = Math.abs(t.x - bub.x) < 0.3 && Math.abs(t.w - bub.w) < 0.3 &&
    Math.abs(bub.vx) < 0.1 && Math.abs(bub.vw) < 0.1;
  if (calm && performance.now() > bub.until) {
    bub.x = t.x; bub.w = t.w; bub.vx = 0; bub.vw = 0;
    bubbleDraw();
    bub.run = false;
    return;
  }
  bubbleDraw();
  requestAnimationFrame(bubbleStep);
}
function bubbleGo() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { bubbleSnap(); return; }
  const t = bubbleTarget();
  bubble.classList.toggle("on", !!t);
  if (!t) return;
  bub.until = performance.now() + 650;
  if (!bub.run) { bub.run = true; requestAnimationFrame(bubbleStep); }
}
function bubbleSnap() {
  const t = bubbleTarget();
  bubble.classList.toggle("on", !!t);
  if (!t) return;
  bub.x = t.x; bub.w = t.w; bub.vx = 0; bub.vw = 0;
  bubbleDraw();
}
if (window.ResizeObserver) new ResizeObserver(bubbleSnap).observe(navEl);
window.addEventListener("load", bubbleSnap);

/* ===== MEMORY STORAGE (Supabase) ===== */
const SUPABASE_URL = "https://cubrsmczlypcaxfttiku.supabase.co";
const SUPABASE_KEY = "sb_publishable_tJi1Uzh-ymYWVaZlxHK4Fw__6oaMoF3";
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let memCache = [];
let currentUser = null;
let datesRow = null;
let ideasCache = [];
let profRows = [], profRow = null, myProf = {};
let moviesCache = [];
function getMemories() {
  return memCache;
}
function fromRow(r) {
  return {
    id: r.id,
    title: r.title,
    content: r.content || "",
    date: String(r.memory_date).slice(0, 10),
    createdAt: r.created_at,
    favorite: !!r.favorite,
    kind: r.kind || "memory",
    by: r.created_by,
    color: r.color || ""
  };
}
async function loadMemories() {
  const { data, error } = await sb.from("memories").select("*");
  if (error) {
    showToast("خواندن خاطره‌ها ناموفق بود: " + error.message, 6000);
    return;
  }
  ideasCache = data.filter((r) => r.kind === "idea").map(fromRow);
  moviesCache = data.filter((r) => r.kind === "movie").map(fromRow).map(movieOf);
  memCache = data.filter((r) => ["dates", "idea", "movie", "presence", "profile", "watch", "music"].indexOf(r.kind) < 0).map(fromRow);
  profRows = data.filter((r) => r.kind === "profile");
  profRow = profRows.find((r) => r.created_by === (currentUser && currentUser.id)) || null;
  try { myProf = profRow ? JSON.parse(profRow.content) || {} : {}; } catch (e) { myProf = {}; }
  datesRow = data.find((r) => r.kind === "dates") || null;
  try { datesCache = datesRow ? JSON.parse(datesRow.content) : null; } catch (e) { datesCache = null; }
}

/* ===== MEMORY FORM ===== */
function todayValue() {
  return new Date().toISOString().slice(0, 10);
}
const memoryForm = document.getElementById("memory-form");
memoryForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const title = document.getElementById("memory-title").value.trim();
  const date = document.getElementById("memory-date").value;
  const content = document.getElementById("memory-content").value.trim();
  if (!title || !date || !content) {
    showToast("عنوان، تاریخ و متن را پر کن");
    return;
  }
  const btn = memoryForm.querySelector("button[type=submit]");
  btn.disabled = true;
  const { data, error } = await sb
    .from("memories")
    .insert({ title: title, content: content, memory_date: date, created_by: currentUser.id, color: swColor("mem-sw") || null })
    .select()
    .single();
  btn.disabled = false;
  if (error) {
    showToast("ثبت نشد: " + error.message, 6000);
    return;
  }
  memCache.push(fromRow(data));
  memoryForm.reset();
  swReset("mem-sw");
  document.getElementById("memory-date").value = todayValue();
  renderAll();
  showPage("home-page");
  showToast("خاطره‌مون ثبت شد ♡");
});

/* ===== MEMORY RENDERING ===== */
function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function faDate(d) {
  return new Date(d).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
}
function faNum(n) {
  return Number(n).toLocaleString("fa-IR");
}
function makeCard(m, withActions) {
  const card = h("article", "card");
  if (!withActions) card.classList.add("compact");
  card.dataset.id = m.id;
  if (m.color) {
    card.classList.add("has-halo");
    card.style.setProperty("--halo", m.color);
  }
  if (m.kind === "letter") card.append(h("span", "chip", "✉ نامه"), " ");
  card.append(h("span", "chip", faDate(m.date)), h("h3", "", m.title));
  const body = h("p", "", m.content);
  card.append(body);
  card.classList.add("secret");
  card.addEventListener("click", (e) => {
    if (e.target.closest(".cbar,.cmenu")) return;
    const open = card.classList.toggle("open");
    body.style.maxHeight = open ? body.scrollHeight + "px" : "";
    buzz(8);
  });
  if (withActions) cardBar(card, m, true);
  return card;
}
function fillList(box, list, emptyText, withActions) {
  box.textContent = "";
  if (!list.length) {
    box.append(h("p", "empty", emptyText));
    return;
  }
  list.forEach((m) => {
    const item = h("div", "tl-item");
    item.append(makeCard(m, withActions));
    reveal(item);
    box.append(item);
  });
}
function byDateDesc(a, b) {
  return b.date.localeCompare(a.date);
}
/* TL-START */
function memMonthLabel(d) {
  const parts = new Intl.DateTimeFormat("fa-IR", { month: "long", year: "numeric" }).formatToParts(new Date(d));
  const get = (t) => (parts.find((x) => x.type === t) || {}).value || "";
  return get("month") + " " + get("year");
}
function fillTimeline(box, list, emptyText, showAdd) {
  box.textContent = "";
  if (!list.length) {
    const e = h("div", "mem-empty");
    e.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 16h26a6 6 0 0 1 6 6v28H20a6 6 0 0 1-6-6z"/><path d="M46 28h4v22a4 4 0 0 1-4 4M24 28h12M24 36h8"/></svg>';
    e.append(h("p", "", emptyText));
    if (showAdd) {
      const b = h("button", "btn small", "ثبت اولین خاطره");
      b.type = "button";
      b.addEventListener("click", () => showPage("add-page"));
      e.append(b);
    }
    box.append(e);
    return;
  }
  const groups = [];
  list.forEach((m) => {
    const lb = memMonthLabel(m.date);
    let g = groups[groups.length - 1];
    if (!g || g.label !== lb) { g = { label: lb, items: [] }; groups.push(g); }
    g.items.push(m);
  });
  groups.forEach((g) => {
    const wrap = h("section", "mg");
    const head = h("div", "mg-head");
    head.append(h("b", "", g.label), h("small", "", faNum(g.items.length)));
    const body = h("div", "mg-list");
    g.items.forEach((m) => {
      const item = h("div", "tl-item tl2");
      if (m.color) item.style.setProperty("--halo", m.color);
      const day = h("div", "tl-day");
      const dt = new Date(m.date);
      day.append(h("b", "", dt.toLocaleDateString("fa-IR", { day: "numeric" })), h("small", "", dt.toLocaleDateString("fa-IR", { weekday: "long" }).charAt(0)));
      item.append(day, makeCard(m, true));
      reveal(item);
      body.append(item);
    });
    wrap.append(head, body);
    box.append(wrap);
  });
}
/* TL-END */
function renderMemories() {
  const q = document.getElementById("memory-search").value.trim();
  const all = getMemories().filter((m) => m.kind !== "letter");
  let list = all.filter((m) => !q || (m.title + " " + m.content).includes(q));
  if (memFilter === "fav") list = list.filter((m) => m.favorite);
  if (memFilter === "month") { const now = memMonthLabel(new Date()); list = list.filter((m) => memMonthLabel(m.date) === now); }
  list.sort(byDateDesc);
  document.getElementById("mem-sub").textContent = all.length ? faNum(all.length) + " خاطره · " + faNum(all.filter((m) => m.favorite).length) + " علاقه‌مندی" : "";
  const emptyText = q ? "چیزی پیدا نشد." : memFilter === "fav" ? "با زدن ♡ روی هر خاطره، اینجا جمع می‌شود." : memFilter === "month" ? "این ماه هنوز خاطره‌ای ثبت نکرده‌اید." : "هنوز خاطره‌ای نداری. اولین را ثبت کن.";
  fillTimeline(document.getElementById("timeline"), list, emptyText, !all.length && !q);
}
function favEmpty(box) {
  const e = h("div", "mem-empty");
  e.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 52S10 39 10 24a12 12 0 0 1 22-6 12 12 0 0 1 22 6c0 15-22 28-22 28z"/></svg>';
  e.append(h("p", "", "هنوز علاقه‌مندی‌ای نداری. ♡ روی هر خاطره را بزن تا اینجا جمع شود."));
  const b = h("button", "btn small", "دیدن خاطرات");
  b.type = "button";
  b.addEventListener("click", () => showPage("archive-page"));
  e.append(b);
  box.append(e);
}
function renderFavorites() {
  const favs = getMemories().filter((m) => m.favorite).sort(byDateDesc);
  const allBox = document.getElementById("all-favorites");
  if (favs.length) fillList(allBox, favs, "", true);
  else { allBox.textContent = ""; favEmpty(allBox); }
  document.getElementById("fav-sub").textContent = favs.length ? faNum(favs.length) + " خاطرهٔ خاص" : "";
  fillList(document.getElementById("favorites-grid"), favs.slice(0, 3), "هنوز علاقه‌مندی‌ای نداری.", false);
}
async function toggleFavorite(id) {
  const m = memCache.find((x) => x.id === id);
  if (!m) return;
  const { error } = await sb.from("memories").update({ favorite: !m.favorite }).eq("id", id);
  if (error) {
    showToast("تغییر نکرد: " + error.message, 5000);
    return;
  }
  m.favorite = !m.favorite;
  buzz(m.favorite ? [12, 40, 12] : 10);
  renderAll();
}
async function deleteMemory(id) {
  const { error } = await sb.from("memories").delete().eq("id", id);
  if (error) {
    showToast("حذف نشد: " + error.message, 5000);
    return;
  }
  memCache = memCache.filter((x) => x.id !== id);
  renderAll();
}

/* ===== HOME PAGE ===== */
function hmCountUp(el, to) {
  const from = Number(el.dataset.v || 0);
  el.dataset.v = to;
  if (from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = faNum(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3);
    el.textContent = faNum(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function updateHome(memories) {
  memories = memories.filter((m) => m.kind !== "letter");
  document.getElementById("memory-count").textContent = faNum(memories.length);
  document.getElementById("media-count").textContent = faNum(getMemories().filter((m) => m.kind === "letter").length);
  let days = 0;
  if (memories.length) {
    const first = memories.map((m) => m.date).sort()[0];
    days = Math.max(0, Math.floor((Date.now() - new Date(first).getTime()) / 86400000));
  }
  const meet = getDates().meet;
  if (meet) days = daysSince(meet);
  hmCountUp(document.getElementById("days-count"), days);
  const box = document.getElementById("latest-memory");
  box.textContent = "";
  if (!memories.length) {
    box.append(h("p", "empty", "اولین خاطره‌تان را با دکمهٔ + ثبت کنید."));
    return;
  }
  const latest = memories.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  box.append(makeCard(latest, false));
}
function renderAll() {
  renderMemories();
  renderFavorites();
  updateHome(getMemories());
  renderDates();
  renderDatesLock();
  renderProfileExtra();
  renderLetters();
  renderIdeas();
  renderMovies();
}

/* ===== OUR DATES (تاریخ آشنایی و سالگرد) ===== */
const DATES_KEY = "our_dates";
let datesCache = null;
function getDates() {
  if (datesCache) return datesCache;
  try {
    datesCache = JSON.parse(localStorage.getItem(DATES_KEY) || "{}") || {};
  } catch (error) {
    datesCache = {};
  }
  return datesCache;
}
function persianMD(date) {
  return new Intl.DateTimeFormat("en-US-u-ca-persian", { month: "numeric", day: "numeric" }).format(date);
}
function daysSince(v) {
  return Math.max(0, Math.floor((Date.now() - new Date(v + "T00:00:00").getTime()) / 86400000));
}
function daysUntilAnniversary(v) {
  const key = persianMD(new Date(v + "T12:00:00"));
  const t = new Date();
  t.setHours(12, 0, 0, 0);
  for (let i = 0; i < 400; i++) {
    if (persianMD(new Date(t.getTime() + i * 86400000)) === key) return i;
  }
  return null;
}
function dateBlock(title, date, note, cls) {
  const b = h("div", "date-block " + cls);
  b.append(h("h3", "", title), h("span", "chip", date), h("p", "", note));
  return b;
}
function renderDates() {
  const box = document.getElementById("dates-card");
  const dt = getDates();
  box.textContent = "";
  if (!dt.meet && !dt.anniversary) {
    box.append(h("p", "empty", "تاریخ آشنایی و سالگردتان را در تنظیمات ثبت کنید."));
    const b = h("button", "btn small", "ثبت تاریخ‌ها");
    b.type = "button";
    b.addEventListener("click", () => showPage("settings-page"));
    box.append(b);
    return;
  }
  const wrap = h("div", "dates");
  if (dt.meet) {
    wrap.append(dateBlock("آشنایی ما", faDate(dt.meet), faNum(daysSince(dt.meet)) + " روز از آشنایی", "d1"));
  }
  if (dt.anniversary) {
    const n = daysUntilAnniversary(dt.anniversary);
    const note = n === 0 ? "امروز سالگردمونه ♡" : n === null ? "" : faNum(n) + " روز تا سالگرد";
    wrap.append(dateBlock("سالگرد ما", faDate(dt.anniversary), note, "d2"));
  }
  box.append(wrap);
}
document.getElementById("save-dates").addEventListener("click", async () => {
  const dt = {
    meet: document.getElementById("meet-date").value,
    anniversary: document.getElementById("anniv-date").value
  };
  const content = JSON.stringify(dt);
  const res = datesRow
    ? await sb.from("memories").update({ content: content }).eq("id", datesRow.id)
    : await sb.from("memories").insert({ title: "dates", content: content, memory_date: todayValue(), created_by: currentUser.id, kind: "dates" }).select().single();
  if (res.error) {
    showToast("ذخیره نشد: " + res.error.message, 6000);
    return;
  }
  if (!datesRow) datesRow = res.data;
  datesCache = dt;
  try { localStorage.setItem(DATES_KEY, JSON.stringify(dt)); } catch (e) {}
  buzz(15);
  renderAll();
  showToast("تاریخ‌ها برای هر دو نفرتان ذخیره شد ♡");
});

/* ===== SETTINGS ===== */
document.getElementById("export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(getMemories(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "memories-backup.json";
  a.click();
});

/* ===== BACKGROUND (ذرات شناور و پارالاکس) ===== */
function createParticles() {
  const bg = document.getElementById("bg");
  const colors = ["#FF7AB8", "#FFE45C", "#B8196F", "#14091F", "#9B7BFF"];
  for (let i = 0; i < 16; i++) {
    const d = h("span", "dot");
    const size = 8 + Math.random() * (i < 3 ? 120 : 22);
    d.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + Math.random() * 100 + "%;top:" + Math.random() * 100 + "%;background:" + colors[i % colors.length] + ";opacity:" + (i < 3 ? 0.5 : 0.7) + ";--d:" + (5 + Math.random() * 6) + "s;--l:-" + Math.random() * 5 + "s;--x:" + (Math.random() * 60 - 30) + "px";
    bg.append(d);
  }
  window.addEventListener("scroll", () => {
    bg.style.transform = "translateY(" + -window.scrollY * 0.15 + "px)";
  }, { passive: true });
}

/* ===== INITIALIZATION ===== */
document.getElementById("memory-search").addEventListener("input", renderMemories);
document.querySelectorAll("#mem-seg button").forEach((b, i) => b.addEventListener("click", () => {
  memFilter = b.dataset.f;
  const seg = document.getElementById("mem-seg");
  seg.style.setProperty("--i", i);
  seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  renderMemories();
}));
document.getElementById("letter-search").addEventListener("input", renderLetters);
document.querySelectorAll("#let-seg button").forEach((b, i) => b.addEventListener("click", () => {
  letFilter = b.dataset.f;
  const seg = document.getElementById("let-seg");
  seg.style.setProperty("--i", i);
  seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  renderLetters();
}));
document.getElementById("memory-date").value = todayValue();
document.getElementById("meet-date").value = getDates().meet || "";
document.getElementById("anniv-date").value = getDates().anniversary || "";
/* ===== HELPERS (ارتعاش، نشانهٔ نامهٔ جدید، ورود نرم، حساب، اسکرول) ===== */
function buzz(p) {
  try { if (navigator.vibrate) navigator.vibrate(p || 15); } catch (e) {}
}
const io = "IntersectionObserver" in window
  ? new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { threshold: 0.12 })
  : null;
function reveal(el) {
  el.classList.add("reveal");
  if (io) io.observe(el); else el.classList.add("in");
}
function readSet() {
  try { return JSON.parse(localStorage.getItem("letters_read") || "[]"); } catch (e) { return []; }
}
function markRead(id) {
  const s = readSet();
  if (s.indexOf(id) < 0) {
    s.push(id);
    try { localStorage.setItem("letters_read", JSON.stringify(s)); } catch (e) {}
  }
  updateUnread();
}
function isUnread(m) {
  return m.by !== (currentUser && currentUser.id) && readSet().indexOf(m.id) < 0;
}
function updateUnread() {
  const all = getMemories();
  const me = currentUser && currentUser.id;
  const letters = all.filter((m) => m.kind === "letter" && isUnread(m)).length;
  let seen = 0;
  try { seen = new Date(localStorage.getItem("archive_seen") || 0); } catch (e) {}
  const fresh = all.filter((m) => m.kind !== "letter" && m.by !== me && new Date(m.createdAt) > seen).length;
  document.querySelector('[data-page="letters-page"]').classList.toggle("has-unread", letters > 0);
  document.querySelector('[data-page="archive-page"]').classList.toggle("has-unread", fresh > 0);
}
function renderProfile() {
  document.getElementById("today").textContent = new Date().toLocaleDateString("fa-IR", { weekday: "long", day: "numeric", month: "long" });
  const m = (currentUser && currentUser.user_metadata) || {};
  const full = [m.first_name, m.last_name].filter(Boolean).join(" ");
  const name = full || (currentUser.email || "").split("@")[0];
  const initial = name.charAt(0).toUpperCase() || "؟";
  document.getElementById("avatar").textContent = initial;
  document.querySelectorAll(".av:not(#partner-card .av)").forEach((a) => { a.textContent = initial; });
  ["user-name", "profile-name", "user-name2"].forEach((id) => { document.getElementById(id).textContent = name; });
  ["account-info", "account-info2"].forEach((id) => { document.getElementById(id).textContent = currentUser.email; });
  document.getElementById("first-name").value = m.first_name || "";
  document.getElementById("last-name").value = m.last_name || "";
  document.getElementById("profile-view").hidden = !full;
  document.getElementById("profile-edit").hidden = !!full;
  renderProfileExtra();
}
document.getElementById("save-profile").addEventListener("click", async () => {
  const { data, error } = await sb.auth.updateUser({ data: {
    first_name: document.getElementById("first-name").value.trim(),
    last_name: document.getElementById("last-name").value.trim()
  } });
  if (error) {
    showToast("ذخیره نشد: " + error.message, 5000);
    return;
  }
  currentUser = data.user;
  const extras = {
    bio: document.getElementById("pf-bio-in").value.trim(),
    birth: document.getElementById("pf-birth").value,
    city: document.getElementById("pf-city").value.trim(),
    fav: document.getElementById("pf-fav").value.trim(),
    color: swColor("pf-sw"),
    name: (document.getElementById("first-name").value.trim() + " " + document.getElementById("last-name").value.trim()).trim()
  };
  const res = profRow
    ? await sb.from("memories").update({ content: JSON.stringify(extras) }).eq("id", profRow.id).select().single()
    : await sb.from("memories").insert({ title: "profile", content: JSON.stringify(extras), memory_date: todayValue(), created_by: currentUser.id, kind: "profile" }).select().single();
  if (res.error) {
    showToast("اطلاعات ذخیره نشد: " + res.error.message, 6000);
    return;
  }
  profRow = res.data;
  myProf = extras;
  renderProfile();
  renderProfileExtra();
  buzz(15);
  showToast("پروفایل ذخیره شد ♡");
});

/* ===== LETTERS (نامه‌ها) ===== */
function makeLetter(m) {
  const mine = m.by === (currentUser && currentUser.id);
  const c = h("article", "letter" + (mine ? " mine" : ""));
  c.dataset.id = m.id;
  if (m.color) {
    c.classList.add("has-halo");
    c.style.setProperty("--halo", m.color);
  }
  const head = h("button", "letter-head");
  head.type = "button";
  head.append(h("span", "chip", mine ? "نامهٔ تو" : "نامه برای تو"), h("h3", "", m.title), h("small", "", faDate(m.date)));
  head.addEventListener("click", () => {
    c.classList.toggle("open");
    c.classList.remove("unread");
    buzz(c.classList.contains("open") ? [10, 30, 18] : 8);
    if (!mine) markRead(m.id);
  });
  if (!mine && isUnread(m)) {
    c.classList.add("unread");
    head.prepend(h("span", "chip", "جدید"), " ");
  }
  const lb = h("div", "letter-body");
  lb.append(h("p", "", m.content));
  c.append(h("span", "seal", "♥"), head, lb);
  cardBar(c, m, false);
  reveal(c);
  return c;
}
function renderLetters() {
  updateUnread();
  const box = document.getElementById("letters-list");
  box.textContent = "";
  const q = document.getElementById("letter-search").value.trim();
  const uid = currentUser && currentUser.id;
  const all = getMemories().filter((m) => m.kind === "letter");
  let list = all.filter((m) => !q || (m.title + " " + m.content).includes(q));
  if (letFilter === "in") list = list.filter((m) => m.by !== uid);
  if (letFilter === "out") list = list.filter((m) => m.by === uid);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = all.filter((m) => m.by !== uid && isUnread(m)).length;
  document.getElementById("let-sub").textContent = all.length ? faNum(all.length) + " نامه" + (unread ? " · " + faNum(unread) + " نخوانده" : "") : "";
  if (!list.length) {
    const e = h("div", "mem-empty");
    e.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="18" width="44" height="30" rx="6"/><path d="M12 22l20 14 20-14"/></svg>';
    e.append(h("p", "", q ? "نامه‌ای پیدا نشد." : letFilter === "in" ? "هنوز نامه‌ای برایت نیامده." : letFilter === "out" ? "هنوز نامه‌ای ننوشته‌ای." : "هنوز نامه‌ای نیست. اولین نامه را بنویس."));
    if (!all.length && !q) {
      const w = h("button", "btn small", "نوشتن نامه");
      w.type = "button";
      w.addEventListener("click", () => showPage("write-letter-page"));
      e.append(w);
    }
    box.append(e);
    return;
  }
  list.forEach((m) => box.append(makeLetter(m)));
}
document.getElementById("letter-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("letter-title").value.trim();
  const content = document.getElementById("letter-content").value.trim();
  if (!title || !content) {
    showToast("عنوان و متن نامه را بنویس");
    return;
  }
  const { data, error } = await sb
    .from("memories")
    .insert({ title: title, content: content, memory_date: todayValue(), created_by: currentUser.id, kind: "letter", color: swColor("let-sw") || null })
    .select()
    .single();
  if (error) {
    showToast("ارسال نشد: " + error.message, 6000);
    return;
  }
  memCache.push(fromRow(data));
  e.target.reset();
  swReset("let-sw");
  renderAll();
  showToast("نامه فرستاده شد ✉");
  showPage("letters-page");
});
document.querySelectorAll("[data-go]").forEach((b) =>
  b.addEventListener("click", () => { setMenu(false); showPage(b.dataset.go); }));
document.getElementById("w-back").addEventListener("click", () => showPage(watchFrom));

/* ===== با هم: نور دنبال‌کنندهٔ لمس روی کارت‌ها ===== */
document.querySelectorAll(".tt-card").forEach((card) => {
  const move = (ev) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (ev.clientX - r.left) + "px");
    card.style.setProperty("--my", (ev.clientY - r.top) + "px");
  };
  card.addEventListener("pointerdown", move);
  card.addEventListener("pointermove", move);
  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--mx", "50%");
    card.style.setProperty("--my", "0%");
  });
});

/* ===== WELCOME (فقط یک بار) ===== */
function showWelcome() {
  const w = document.getElementById("welcome");
  w.classList.add("show");
  for (let i = 0; i < 14; i++) {
    const s = h("span", "heart", "♥");
    s.style.cssText = "left:" + Math.random() * 100 + "%;--s:" + (14 + Math.random() * 26) + "px;--d:" + (6 + Math.random() * 6) + "s;--l:-" + Math.random() * 6 + "s;--r:" + (Math.random() * 80 - 40) + "deg";
    w.append(s);
  }
}
document.getElementById("w-btn").addEventListener("click", () => {
  document.getElementById("welcome").classList.remove("show");
  try { localStorage.setItem("welcome_seen_" + currentUser.id, "1"); } catch (e) {}
  if (sb) sb.auth.updateUser({ data: { welcome_seen: true } }).catch(function () {});
});

/* ===== LOOK (کادر نئونی و ظاهر کلمات) ===== */
document.querySelectorAll("input:not([type=file]):not([type=hidden]):not([type=checkbox]),textarea:not(#backup-box)").forEach((el) => {
  if (el.closest("#login-form")) return;
  const w = h("div", "neon");
  el.replaceWith(w);
  w.append(el);
});
function revealWords(el) {
  let i = 0;
  Array.from(el.childNodes).forEach((n) => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((p) => {
        if (!p.trim()) { frag.append(p); return; }
        const s = h("span", "w", p);
        s.style.setProperty("--i", i++);
        frag.append(s);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1) {
      n.classList.add("w");
      n.style.setProperty("--i", i++);
    }
  });
}
document.querySelectorAll("h1").forEach(revealWords);

/* ===== LOGIN LOOK (خط انگلیسی نازک و چشم رمز) ===== */
(function () {
  const p = document.getElementById("login-en");
  const t = p.textContent;
  p.textContent = "";
  p.setAttribute("aria-label", t);
  Array.from(t).forEach((c, i) => {
    const s = h("span", "ch", c === " " ? "\u00a0" : c);
    s.setAttribute("aria-hidden", "true");
    s.style.setProperty("--i", i);
    p.append(s);
  });
  document.getElementById("eye").addEventListener("click", () => {
    const inp = document.getElementById("login-password");
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    document.getElementById("eye").classList.toggle("on", show);
    buzz(8);
  });
})();

/* ===== PRESS FEEL (لمس محسوس) ===== */
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest(".btn,.pill,.ibtn,.link,.sheet-item,.icon-btn,.chip-user");
  if (!b) return;
  buzz(8);
  if (!b.matches(".btn,.pill,.ibtn,.icon-btn")) return;
  const r = b.getBoundingClientRect();
  const s = Math.max(r.width, r.height) * 2;
  const d = h("span", "rip");
  d.style.cssText = "width:" + s + "px;height:" + s + "px;left:" + (e.clientX - r.left - s / 2) + "px;top:" + (e.clientY - r.top - s / 2) + "px";
  b.append(d);
  d.addEventListener("animationend", () => d.remove());
});

/* ===== MENU, THEME, PROFILE, LOCKED DATES ===== */
function setMenu(open) {
  document.body.classList.toggle("menu-open", open);
  document.getElementById("menu-btn").setAttribute("aria-expanded", open ? "true" : "false");
  document.getElementById("drawer").setAttribute("aria-hidden", open ? "false" : "true");
}
document.getElementById("menu-btn").addEventListener("click", () => {
  setMenu(!document.body.classList.contains("menu-open"));
  buzz(10);
});
document.querySelector("#drawer .scrim").addEventListener("click", () => setMenu(false));
(function () {
  const sh = document.querySelector("#drawer .sheet");
  let y0 = null;
  sh.addEventListener("touchstart", (e) => { y0 = sh.scrollTop > 0 ? null : e.touches[0].clientY; }, { passive: true });
  sh.addEventListener("touchmove", (e) => {
    if (y0 === null) return;
    const d = e.touches[0].clientY - y0;
    if (d > 0) { sh.style.transition = "none"; sh.style.transform = "translateY(" + d * 0.6 + "px)"; }
  }, { passive: true });
  sh.addEventListener("touchend", (e) => {
    if (y0 === null) return;
    const d = e.changedTouches[0].clientY - y0;
    y0 = null;
    sh.style.transition = "";
    sh.style.transform = "";
    if (d > 70) setMenu(false);
  }, { passive: true });
})();
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
function applyTheme(t) {
  try { localStorage.setItem("theme", t); } catch (e) {}
  const dark = t === "dark" || (t === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = dark ? "#141218" : "#FBF8FF";
  const tb = document.getElementById("theme-btn");
  if (tb) tb.setAttribute("aria-label", dark ? "تغییر به حالت روشن" : "تغییر به حالت تیره");
  document.querySelectorAll("#theme-seg button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
}
document.querySelectorAll("#theme-seg button").forEach((b) => b.addEventListener("click", () => { applyTheme(b.dataset.t); buzz(8); }));
(function () {
  const tb = document.getElementById("theme-btn");
  if (!tb) return;
  tb.addEventListener("click", () => {
    const root = document.documentElement;
    root.classList.add("theme-fade");
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
    buzz(8);
    setTimeout(() => root.classList.remove("theme-fade"), 500);
  });
})();
(function () {
  let t = "auto";
  try { t = localStorage.getItem("theme") || "auto"; } catch (e) {}
  applyTheme(t);
})();
// وقتی حالت «مثل گوشی» فعاله و تنظیم گوشی عوض شد، همون لحظه ظاهر برنامه هم عوض می‌شه
(function () {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onSys = () => {
    let t = "auto";
    try { t = localStorage.getItem("theme") || "auto"; } catch (e) {}
    if (t === "auto") applyTheme("auto");
  };
  if (mq.addEventListener) mq.addEventListener("change", onSys);
  else if (mq.addListener) mq.addListener(onSys);
})();
document.getElementById("edit-profile").addEventListener("click", () => {
  document.getElementById("profile-view").hidden = true;
  document.getElementById("profile-edit").hidden = false;
});
document.getElementById("cancel-profile").addEventListener("click", renderProfile);
function renderDatesLock() {
  const dt = getDates();
  const locked = !!datesRow;
  document.getElementById("dates-edit").hidden = locked;
  document.getElementById("dates-locked").hidden = !locked;
  document.getElementById("kv-meet").textContent = dt.meet ? faDate(dt.meet) : "-";
  document.getElementById("kv-anniv").textContent = dt.anniversary ? faDate(dt.anniversary) : "-";
}

/* ===== JALALI DATE PICKER (تقویم شمسی) ===== */
function div(a, b) { return ~~(a / b); }
function mod(a, b) { return a - ~~(a / b) * b; }
const JBREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
function jalCal(jy) {
  const gy = jy + 621;
  let leapJ = -14, jp = JBREAKS[0], jm, jump = 0, n, i;
  for (i = 1; i < JBREAKS.length; i++) {
    jm = JBREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap: leap, gy: gy, march: march };
}
function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy: gy, gm: gm, gd: gd };
}
function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  const g = d2g(jdn);
  let jy = g.gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(g.gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy: jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
function jLen(jy, jm) {
  return jm <= 6 ? 31 : jm <= 11 ? 30 : jalCal(jy).leap === 0 ? 30 : 29;
}

const JMONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const JWD = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
function pad2(n) { return String(n).padStart(2, "0"); }
function isoToJ(iso) {
  const p = iso.split("-").map(Number);
  return d2j(g2d(p[0], p[1], p[2]));
}
function jToIso(jy, jm, jd) {
  const g = d2g(j2d(jy, jm, jd));
  return g.gy + "-" + pad2(g.gm) + "-" + pad2(g.gd);
}
let dpEl = null, dpY = 1404, dpM = 1;
function dpDraw() {
  document.getElementById("dp-title").textContent = JMONTHS[dpM - 1];
  document.getElementById("dp-year").textContent = faNum(dpY).replace(/٬/g, "");
  const grid = document.getElementById("dp-grid");
  grid.textContent = "";
  JWD.forEach((w) => grid.append(h("span", "dp-wd", w)));
  const first = j2d(dpY, dpM, 1);
  for (let i = 0; i < (first + 2) % 7; i++) grid.append(h("span"));
  const sel = dpEl && dpEl.value;
  const today = todayValue();
  for (let d = 1; d <= jLen(dpY, dpM); d++) {
    const iso = jToIso(dpY, dpM, d);
    const b = h("button", "dp-d" + (iso === sel ? " sel" : "") + (iso === today ? " today" : ""), faNum(d));
    b.type = "button";
    b.addEventListener("click", () => dpPick(iso));
    grid.append(b);
  }
}
function dpPick(iso) {
  dpEl.value = iso;
  dpEl.dispatchEvent(new Event("input", { bubbles: true }));
  buzz(10);
  document.getElementById("dp").classList.remove("show");
}
function dpMove(dm, dy) {
  dpM += dm;
  dpY += dy;
  if (dpM > 12) { dpM = 1; dpY++; }
  if (dpM < 1) { dpM = 12; dpY--; }
  buzz(6);
  dpDraw();
}
document.getElementById("dp-pm").addEventListener("click", () => dpMove(-1, 0));
document.getElementById("dp-nm").addEventListener("click", () => dpMove(1, 0));
document.getElementById("dp-py").addEventListener("click", () => dpMove(0, -1));
document.getElementById("dp-ny").addEventListener("click", () => dpMove(0, 1));
document.getElementById("dp-today").addEventListener("click", () => dpPick(todayValue()));
document.getElementById("dp-close").addEventListener("click", () => document.getElementById("dp").classList.remove("show"));
document.querySelector("#dp .dp-back").addEventListener("click", () => document.getElementById("dp").classList.remove("show"));
document.querySelectorAll(".dp").forEach((btn) => {
  const el = document.getElementById(btn.dataset.for);
  const label = btn.querySelector(".dp-t");
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  function sync() {
    label.textContent = el.value ? faDate(el.value) : "انتخاب تاریخ";
    btn.classList.toggle("empty", !el.value);
  }
  Object.defineProperty(el, "value", { get() { return desc.get.call(el); }, set(v) { desc.set.call(el, v); sync(); } });
  sync();
  btn.addEventListener("click", () => {
    dpEl = el;
    const j = isoToJ(el.value || todayValue());
    dpY = j.jy;
    dpM = j.jm;
    dpDraw();
    document.getElementById("dp").classList.add("show");
  });
});

/* ===== PASTEL HALO (هالهٔ رنگ) ===== */
const PASTELS = [["#F8C8DC", "گلبهی"], ["#F4B6CF", "صورتی"], ["#F7A8B8", "فلامینگو"], ["#F9C9A6", "هلویی"], ["#FAD0A0", "زردآلویی"], ["#E6D3BF", "شنی"], ["#F5E6A8", "کِرِم"], ["#F6F1A0", "لیمویی"], ["#B5E3CC", "نعنایی"], ["#C8DDB0", "مریم‌گلی"], ["#A8E0D4", "کف‌دریایی"], ["#B3D4F0", "آبی پودری"], ["#A9D6F5", "آبی آسمانی"], ["#B8C4F0", "آبی‌یاسی"], ["#CDB8F0", "یاسی"], ["#E0BCEB", "ارکیده"]];
function swColor(id) {
  return document.getElementById(id).dataset.value || "";
}
function swSet(id, c) {
  const box = document.getElementById(id);
  box.dataset.value = c || "";
  box.querySelectorAll("button").forEach((b) => b.classList.toggle("on", !!c && b.dataset.c === c));
  const fm = box.closest("form");
  if (fm) fm.style.setProperty("--halo", c || "transparent");
  const tr = box.previousElementSibling;
  const hit = PASTELS.find((p) => p[0] === c);
  tr.querySelector(".sw-dot").style.background = c || "transparent";
  tr.querySelector("span").textContent = hit ? hit[1] : "بدون رنگ";
}
function swReset(id) {
  swSet(id, "");
}
document.querySelectorAll(".swatches").forEach((box) => {
  const tr = h("button", "sw-trigger");
  tr.type = "button";
  tr.append(h("i", "sw-dot"), h("span", "", "بدون رنگ"), h("em", "chev", "⌄"));
  box.before(tr);
  tr.addEventListener("click", () => {
    box.classList.toggle("open");
    tr.classList.toggle("open");
    buzz(8);
  });
  PASTELS.forEach(([c, n]) => {
    const b = h("button", "sw");
    b.type = "button";
    b.style.background = c;
    b.dataset.c = c;
    b.setAttribute("aria-label", n);
    b.addEventListener("click", () => {
      swSet(box.id, box.dataset.value === c ? "" : c);
      box.classList.remove("open");
      tr.classList.remove("open");
      buzz(8);
    });
    box.append(b);
  });
});

/* ===== EDIT (ویرایش خاطره و نامه) ===== */
let editCur = null, editFrom = "archive-page";
function openEdit(m) {
  editCur = m;
  editFrom = (document.querySelector(".page.active") || {}).id || "archive-page";
  const letter = m.kind === "letter";
  document.getElementById("edit-heading").textContent = letter ? "ویرایش نامه" : "ویرایش خاطره";
  document.getElementById("edit-title").value = m.title;
  document.getElementById("edit-content").value = m.content;
  document.getElementById("edit-date").value = m.date;
  document.getElementById("edit-date-box").hidden = letter;
  swSet("edit-sw", m.color || "");
  showPage("edit-page");
}
document.getElementById("edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const m = editCur;
  if (!m) return;
  const title = document.getElementById("edit-title").value.trim();
  const content = document.getElementById("edit-content").value.trim();
  const date = document.getElementById("edit-date").value;
  if (!title || !content) {
    showToast("عنوان و متن را پر کن");
    return;
  }
  const upd = { title: title, content: content, color: swColor("edit-sw") || null };
  if (m.kind !== "letter" && date) upd.memory_date = date;
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true;
  const { error } = await sb.from("memories").update(upd).eq("id", m.id);
  btn.disabled = false;
  if (error) {
    showToast("ذخیره نشد: " + error.message, 6000);
    return;
  }
  m.title = title;
  m.content = content;
  m.color = upd.color || "";
  if (upd.memory_date) m.date = upd.memory_date;
  buzz([10, 30, 10]);
  renderAll();
  showToast("تغییرات ذخیره شد ♡");
  showPage(editFrom);
});
document.getElementById("edit-back").addEventListener("click", () => showPage(editFrom));
document.getElementById("edit-cancel").addEventListener("click", () => showPage(editFrom));

/* ===== CARD MENU & PRESENCE (منوی سه‌نقطه و آخرین بازدید) ===== */
function closeMenus() {
  document.querySelectorAll(".cmenu").forEach((x) => x.remove());
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".cmenu,.more")) closeMenus();
});
function cardBar(card, m, withFav) {
  const bar = h("div", "cbar");
  if (withFav) {
    const fav = h("button", "fav" + (m.favorite ? " on" : ""), m.favorite ? "♥" : "♡");
    fav.type = "button";
    fav.setAttribute("aria-label", m.favorite ? "حذف از علاقه‌مندی" : "افزودن به علاقه‌مندی");
    fav.addEventListener("click", () => toggleFavorite(m.id));
    bar.append(fav);
  }
  if (false) {
    const more = h("button", "more");
    more.type = "button";
    more.setAttribute("aria-label", "گزینه‌ها");
    more.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-more"/></svg>';
    more.addEventListener("click", (e) => {
      e.stopPropagation();
      const had = card.querySelector(".cmenu");
      closeMenus();
      if (had) return;
      const menu = h("div", "cmenu");
      const ed = h("button", "", "ویرایش");
      ed.type = "button";
      ed.addEventListener("click", () => { closeMenus(); openEdit(m); });
      const del = h("button", "danger", "حذف");
      del.type = "button";
      del.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!del.dataset.sure) {
          del.dataset.sure = "1";
          del.textContent = "مطمئنی؟";
          setTimeout(() => { del.dataset.sure = ""; del.textContent = "حذف"; }, 3000);
          return;
        }
        closeMenus();
        deleteMemory(m.id);
      });
      menu.append(ed, del);
      card.append(menu);
      buzz(8);
    });
    bar.append(more);
  }
  card.append(bar);
}
let presMine = null, presOther = null, presTimer = null, lastPing = 0;
function presMeta(r) {
  try { return JSON.parse(r.content) || {}; } catch (e) { return {}; }
}
async function pingPresence(force) {
  if (!currentUser) return;
  const now = Date.now();
  if (!force && now - lastPing < 55000) return;
  lastPing = now;
  const meta = { t: new Date().toISOString(), show: presMine ? presMeta(presMine).show !== false : true, name: myName() };
  if (presMine) {
    const { error } = await sb.from("memories").update({ content: JSON.stringify(meta) }).eq("id", presMine.id);
    if (!error) presMine.content = JSON.stringify(meta);
  } else {
    const { data, error } = await sb.from("memories").insert({ title: "presence", content: JSON.stringify(meta), memory_date: todayValue(), created_by: currentUser.id, kind: "presence" }).select().single();
    if (!error) presMine = data;
  }
}
async function refreshPartner() {
  if (!currentUser) return;
  const { data } = await sb.from("memories").select("*").eq("kind", "presence");
  const rows = (data || []).filter((r) => r.kind === "presence");
  const stamp = (r) => { const t = presMeta(r).t; return new Date(t || r.updated_at || r.created_at || 0).getTime(); };
  rows.sort((a, b) => stamp(b) - stamp(a));
  presOther = rows.find((r) => r.created_by !== currentUser.id) || null;
  const mine = rows.filter((r) => r.created_by === currentUser.id);
  if (mine.length) {
    presMine = mine[0];
    mine.slice(1).forEach((r) => { sb.from("memories").delete().eq("id", r.id); });
  }
  renderPartner();
}
function agoText(iso) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 2) return "آنلاین";
  if (min < 60) return faNum(min) + " دقیقه پیش";
  if (min < 1440) return faNum(Math.floor(min / 60)) + " ساعت پیش";
  return faDate(iso.slice(0, 10));
}
function partnerInfo() {
  const pm = presOther ? presMeta(presOther) : {};
  const pr = profRows.find((r) => r.created_by !== (currentUser && currentUser.id));
  let pp = {};
  try { pp = pr ? JSON.parse(pr.content) || {} : {}; } catch (e) {}
  return { name: pp.name || pm.name || "همراهم", p: pp, pm: pm, id: (presOther && presOther.created_by) || (pr && pr.created_by) || null };
}
function partnerStatus(pm) {
  if (pm && pm.show === false) return { text: "آخرین بازدید پنهان است", online: false };
  if (pm && pm.t) { const s = agoText(pm.t); return { text: s, online: s === "آنلاین" }; }
  return { text: "هنوز وارد نشده", online: false };
}
function renderTogether() {
  const pair = document.getElementById("tw-pair");
  if (!pair) return;
  const pi = partnerInfo();
  const st = partnerStatus(presOther ? pi.pm : null);
  const me = (myProf && myProf.name) || document.getElementById("user-name").textContent || "؟";
  document.getElementById("tw-me").textContent = me.charAt(0).toUpperCase();
  document.getElementById("tw-them").textContent = pi.name.charAt(0).toUpperCase();
  pair.style.setProperty("--c1", (myProf && myProf.color) || "var(--ac)");
  pair.style.setProperty("--c2", pi.p.color || "#A8BEFF");
  pair.classList.toggle("on", !!st.online);
  document.getElementById("tw-state").textContent = st.online ? pi.name + " همین الان اینجاست؛ شروع کنید ♡" : pi.name + " الان داخل برنامه نیست. برای پخش هم‌زمان، هر دو باید اینجا باشید.";
}
function renderPartner() {
  const box = document.getElementById("partner-card");
  box.textContent = "";
  const pi = partnerInfo();
  const st = partnerStatus(presOther ? pi.pm : null);
  const card = h("button", "partner" + (st.online ? " online" : ""));
  card.type = "button";
  card.style.setProperty("--pc", pi.p.color || "var(--ac)");
  const avw = h("span", "pr-av");
  avw.append(h("span", "av", pi.name.charAt(0).toUpperCase()));
  if (st.online) for (let i = 0; i < 3; i++) avw.append(h("i", "pr-h", "♥"));
  const info = h("div", "pr-info");
  info.append(h("b", "", pi.name), h("small", st.online ? "on" : "", st.online ? "همین الان اینجاست ♡" : st.text));
  const ecg = h("span", "pr-ecg");
  ecg.innerHTML = '<svg viewBox="0 0 80 24" aria-hidden="true"><path class="base" pathLength="1" d="M0 12H24L29 5L36 19L41 12H80"/><path class="run" pathLength="1" d="M0 12H24L29 5L36 19L41 12H80"/></svg>';
  card.append(avw, info, ecg);
  card.addEventListener("click", openPartner);
  box.append(card);
  renderTogether();
  document.getElementById("show-seen").checked = !presMine || presMeta(presMine).show !== false;
  if (document.getElementById("partner-page").classList.contains("active")) renderPartnerPage();
}
async function reloadProfiles() {
  const { data } = await sb.from("memories").select("*").eq("kind", "profile");
  if (data) profRows = data.filter((r) => r.kind === "profile");
}
function renderPartnerPage() {
  const pi = partnerInfo();
  const p = pi.p;
  const st = partnerStatus(presOther ? pi.pm : null);
  document.getElementById("tg-hero").style.setProperty("--pc", p.color || "var(--ac)");
  document.getElementById("tg-av").textContent = pi.name.charAt(0).toUpperCase();
  document.getElementById("tg-name").textContent = pi.name;
  const se = document.getElementById("tg-status");
  se.textContent = st.text;
  se.classList.toggle("on", st.online);
  const info = document.getElementById("tg-info");
  info.textContent = "";
  function row(v, label) {
    const r = h("div", "tgi");
    r.append(h("b", "", v), h("small", "", label));
    info.append(r);
  }
  if (p.bio) row(p.bio, "بیو");
  if (p.birth) {
    const left = daysUntilAnniversary(p.birth);
    row(faDate(p.birth) + " (" + faNum(ageOf(p.birth)) + " ساله)" + (left === 0 ? " · امروز تولدشه!" : left !== null ? " · " + faNum(left) + " روز تا تولد بعدی" : ""), "تاریخ تولد");
  }
  if (p.city) row(p.city, "شهر");
  if (p.fav) row(p.fav, "چیزی که دوستش دارد");
  if (!info.childElementCount) info.append(h("p", "muted", "هنوز اطلاعاتی ثبت نکرده."));
  const id = pi.id;
  const mem = id ? getMemories().filter((m) => m.by === id) : [];
  document.getElementById("tg-n1").textContent = faNum(mem.filter((m) => m.kind !== "letter").length);
  document.getElementById("tg-n2").textContent = faNum(mem.filter((m) => m.kind === "letter").length);
  document.getElementById("tg-n3").textContent = faNum(id ? moviesCache.filter((m) => m.by === id).length : 0);
}
async function openPartner() {
  renderPartnerPage();
  showPage("partner-page");
  buzz(8);
  await Promise.all([refreshPartner(), reloadProfiles()]);
  renderPartnerPage();
}
document.getElementById("show-seen").addEventListener("change", async (e) => {
  if (!presMine) await pingPresence(true);
  if (!presMine) return;
  const meta = presMeta(presMine);
  meta.show = e.target.checked;
  const { error } = await sb.from("memories").update({ content: JSON.stringify(meta) }).eq("id", presMine.id);
  if (error) {
    showToast("ذخیره نشد: " + error.message, 5000);
    e.target.checked = !e.target.checked;
    return;
  }
  presMine.content = JSON.stringify(meta);
  buzz(8);
});
function startPresence() {
  clearInterval(presTimer);
  refreshPartner().then(() => pingPresence(true)).then(refreshPartner);
  presTimer = setInterval(() => {
    if (!document.hidden) { pingPresence(); refreshPartner(); }
  }, 60000);
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && currentUser) { pingPresence(); refreshPartner(); }
});

/* ===== MOVIES (پلی‌لیست فیلم‌ها) ===== */
function myName() {
  const m = (currentUser && currentUser.user_metadata) || {};
  return m.first_name || "";
}
let mvTab = "todo";
let pickTimer;
function movieOf(m) {
  let x = {};
  try { x = JSON.parse(m.content) || {}; } catch (e) {}
  return { id: m.id, title: m.title, y: x.y || "", r: x.r || 0, w: x.w || "", n: x.n || "", d: x.d || "", t: x.t || "", g: Array.isArray(x.g) ? x.g : [], p: x.p || "", seen: m.favorite, by: m.by };
}
async function saveMovie(m, patch, seen) {
  const meta = { y: m.y, n: m.n, t: patch.t !== undefined ? patch.t : m.t, g: patch.g !== undefined ? patch.g : m.g, p: patch.p !== undefined ? patch.p : m.p, r: patch.r !== undefined ? patch.r : m.r, w: patch.w !== undefined ? patch.w : m.w, d: patch.d !== undefined ? patch.d : m.d };
  const upd = { content: JSON.stringify(meta) };
  if (seen !== undefined) upd.favorite = seen;
  const { error } = await sb.from("memories").update(upd).eq("id", m.id);
  if (error) {
    showToast("ذخیره نشد: " + error.message, 5000);
    return false;
  }
  Object.assign(m, meta);
  if (seen !== undefined) m.seen = seen;
  buzz(10);
  renderMovies();
  return true;
}
let mdCur = null, mdR = 0, mdEdit = false, mdSeen = false;
const MOVIE_TYPES = ["فیلم", "سریال", "انیمیشن", "مستند"];
const MOVIE_GENRES = ["درام", "عاشقانه", "کمدی", "اکشن", "علمی‌تخیلی", "فانتزی", "ترسناک", "معمایی", "جنایی", "ماجراجویی", "تاریخی", "موزیکال"];
const RATE_WORDS = ["ستاره‌ها رو لمس کن", "دوست نداشتیم", "بد نبود", "خوب بود", "خیلی خوب بود", "عاشقش شدیم ♡"];
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z"/></svg>';
function chipPicker(box, options, multi, max) {
  const st = { v: multi ? [] : "" };
  function paint() {
    box.querySelectorAll(".cp").forEach((b) => b.classList.toggle("on", multi ? st.v.indexOf(b.textContent) >= 0 : st.v === b.textContent));
  }
  options.forEach((o) => {
    const b = h("button", "cp", o);
    b.type = "button";
    b.addEventListener("click", () => {
      if (multi) {
        const i = st.v.indexOf(o);
        if (i >= 0) st.v.splice(i, 1);
        else if (st.v.length < max) st.v.push(o);
        else { buzz(20); return; }
      } else {
        st.v = st.v === o ? "" : o;
      }
      paint();
      buzz(8);
    });
    box.append(b);
  });
  st.set = (v) => { st.v = multi ? (v || []).slice() : (v || ""); paint(); };
  st.get = () => (multi ? st.v.slice() : st.v);
  return st;
}
const addType = chipPicker(document.getElementById("mf-type"), MOVIE_TYPES, false, 1);
const addGenre = chipPicker(document.getElementById("mf-genre"), MOVIE_GENRES, true, 3);
const mdType = chipPicker(document.getElementById("md-type"), MOVIE_TYPES, false, 1);
const mdGenre = chipPicker(document.getElementById("md-genre"), MOVIE_GENRES, true, 3);
function hashOf(s) {
  let x = 0;
  for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return x;
}
function ticket(m, n) {
  const t = h("button", "ticket" + (m.seen ? " seen" : ""));
  t.type = "button";
  const hv = hashOf(m.title);
  const c1 = PASTELS[hv % PASTELS.length][0];
  const c2 = PASTELS[(hv >>> 4) % PASTELS.length][0];
  t.style.setProperty("--halo", c1);
  const poster = h("div", "poster", m.title.trim().charAt(0) || "؟");
  poster.style.background = "linear-gradient(160deg," + c1 + "," + c2 + ")";
  const who = m.n || (m.by === (currentUser && currentUser.id) ? myName() : "");
  const body = h("div", "tbody");
  body.append(h("h3", "", m.title), h("p", "tmeta", [m.y, who ? "پیشنهاد " + who : ""].filter(Boolean).join(" · ")));
  const kinds = [m.t, (m.g || []).join("، ")].filter(Boolean).join(" · ");
  if (kinds) body.append(h("p", "tmeta tkind", kinds));
  if (m.seen) body.append(h("p", "tmeta", m.w ? "دیده‌شده در " + faDate(m.w) : "دیده‌شده"));
  const side = h("div", "tscore");
  if (m.seen) {
    if (m.r) side.append(h("b", "", faNum(m.r)), h("small", "", "★"));
    else side.append(h("b", "", "✓"));
  }
  t.append(poster, body, side);
  t.addEventListener("click", () => openMovie(m.id));
  reveal(t);
  return t;
}
function renderSky() {
  const svg = document.getElementById("mv-sky-svg");
  const pts = moviesCache.map((m, i) => {
    const ang = i * 2.399963 + (hashOf(m.title) % 100) / 400;
    const r = Math.min(150, 24 * Math.sqrt(i + 0.8));
    return { m: m, x: 160 + r * Math.cos(ang), y: 75 + r * Math.sin(ang) * 0.46 };
  });
  const seenPts = pts.filter((p) => p.m.seen).sort((a, b) => (a.m.w || "").localeCompare(b.m.w || ""));
  let s = "";
  if (seenPts.length > 1) s += '<polyline points="' + seenPts.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") + '" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 4"/>';
  pts.forEach((p, i) => {
    const tr = "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")";
    if (p.m.seen) {
      const z = 5 + (p.m.r || 3) * 1.6, q = z * 0.28;
      s += '<g class="sk tw" data-id="' + p.m.id + '" style="--d:' + (i % 7) * 0.4 + 's" transform="' + tr + '"><circle r="' + (z + 5) + '" fill="currentColor" opacity=".14"/><path d="M0 ' + -z + "L" + q + " " + -q + "L" + z + " 0L" + q + " " + q + "L0 " + z + "L" + -q + " " + q + "L" + -z + " 0L" + -q + " " + -q + 'Z" fill="currentColor"/></g>';
    } else {
      s += '<g class="sk" data-id="' + p.m.id + '" transform="' + tr + '"><circle r="12" fill="transparent"/><circle r="2.6" fill="none" stroke="currentColor" stroke-opacity=".6"/></g>';
    }
  });
  svg.innerHTML = s;
  svg.querySelectorAll("g[data-id]").forEach((g) => g.addEventListener("click", () => openMovie(g.dataset.id)));
  const on = moviesCache.filter((m) => m.seen).length;
  document.getElementById("mv-sky-cap").textContent = moviesCache.length ? faNum(on) + " ستارهٔ روشن · " + faNum(moviesCache.length - on) + " در انتظار" : "هر فیلمی که با هم ببینید، یه ستاره می‌شه.";
}
let introTimer;
function closeIntro() {
  clearTimeout(introTimer);
  document.getElementById("mv-intro").classList.remove("show");
}
function playMvIntro() {
  const el = document.getElementById("mv-intro");
  const box = document.getElementById("intro-stars");
  if (!box.childElementCount) {
    for (let i = 0; i < 22; i++) {
      const st = h("i");
      st.style.cssText = "left:" + Math.random() * 100 + "%;top:" + Math.random() * 100 + "%;--d:" + (Math.random() * 3).toFixed(2) + "s;--s:" + (2 + Math.random() * 3).toFixed(1) + "px";
      box.append(st);
    }
    const en = document.getElementById("mv-en");
    const t = en.textContent;
    en.textContent = "";
    Array.from(t).forEach((c, i) => {
      const sp = h("span", "ch", c === " " ? "\u00a0" : c);
      sp.style.setProperty("--i", i);
      en.append(sp);
    });
  }
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  clearTimeout(introTimer);
  introTimer = setTimeout(closeIntro, 2800);
}
document.getElementById("mv-intro").addEventListener("click", closeIntro);
function renderRate(anim) {
  const box = document.getElementById("md-rate");
  box.textContent = "";
  const row = h("div", "rate-stars");
  for (let i = 1; i <= 5; i++) {
    const s = h("button", "rs" + (i <= mdR ? " on" : "") + (anim && i <= mdR ? " pop" : ""));
    s.type = "button";
    s.innerHTML = STAR_SVG;
    s.style.setProperty("--k", i - 1);
    s.setAttribute("aria-label", "امتیاز " + faNum(i));
    s.addEventListener("click", () => {
      mdR = i;
      buzz([10, 30, 10]);
      renderRate(true);
    });
    row.append(s);
  }
  box.append(row, h("span", "rate-word", RATE_WORDS[mdR]));
}
function setSeenUI(v) {
  mdSeen = v;
  document.querySelectorAll("#md-seen button").forEach((b) => b.classList.toggle("on", (b.dataset.s === "1") === v));
  document.getElementById("md-seen").style.setProperty("--i", v ? 1 : 0);
  document.getElementById("md-seen-box").hidden = !v;
  const d = document.getElementById("md-date");
  if (v && !d.value) d.value = todayValue();
}
function showMovieView() {
  const m = mdCur;
  document.getElementById("md-view").hidden = false;
  document.getElementById("md-edit").hidden = true;
  const tg = document.getElementById("mv-tags");
  tg.textContent = "";
  if (m.t) tg.append(h("span", "mv-tag type", m.t));
  (m.g || []).forEach((g) => tg.append(h("span", "mv-tag", g)));
  if (m.p) tg.append(h("span", "mv-tag plat", m.p));
  document.getElementById("mv-status").textContent = m.seen ? "دیده‌شده" : "می‌خوایم ببینیم";
  document.getElementById("mv-date").textContent = m.seen && m.w ? faDate(m.w) : "";
  document.getElementById("mv-score").hidden = !(m.seen && m.r);
  document.getElementById("mv-score-n").textContent = faNum(m.r || 0);
  const ss = document.getElementById("mv-score-stars");
  ss.textContent = "";
  for (let i = 1; i <= 5; i++) {
    const s = h("span", "st" + (i <= (m.r || 0) ? " on" : ""));
    s.innerHTML = STAR_SVG;
    s.style.setProperty("--k", i - 1);
    ss.append(s);
  }
  document.getElementById("mv-score-word").textContent = RATE_WORDS[m.r || 0];
  const nt = document.getElementById("mv-notes");
  nt.textContent = m.d || "توضیحی ثبت نشده.";
  nt.classList.toggle("empty-note", !m.d);
}
function enterMovieEdit() {
  const m = mdCur;
  mdR = m.r || 0;
  mdEdit = false;
  document.getElementById("md-notes").value = m.d || "";
  mdType.set(m.t);
  mdGenre.set(m.g);
  document.getElementById("md-platform").value = m.p || "";
  document.getElementById("md-date").value = m.w || "";
  const del = document.getElementById("md-del");
  del.dataset.sure = "";
  del.textContent = "حذف این فیلم";
  setSeenUI(!!m.seen);
  renderRate();
  document.getElementById("md-view").hidden = true;
  document.getElementById("md-edit").hidden = false;
}
function openMovie(id) {
  const m = moviesCache.find((x) => x.id === id);
  if (!m) return;
  mdCur = m;
  const who = m.n || (m.by === (currentUser && currentUser.id) ? myName() : "");
  document.getElementById("md-title").textContent = m.title;
  document.getElementById("md-meta").textContent = [m.y, who ? "پیشنهاد " + who : ""].filter(Boolean).join(" · ");
  showMovieView();
  showPage("movie-page");
}
document.getElementById("md-edit-btn").addEventListener("click", enterMovieEdit);
document.getElementById("md-cancel").addEventListener("click", showMovieView);
document.querySelectorAll("#md-seen button").forEach((b) => b.addEventListener("click", () => { setSeenUI(b.dataset.s === "1"); buzz(8); }));
document.getElementById("md-save").addEventListener("click", async () => {
  if (!mdCur) return;
  const ok = await saveMovie(mdCur, {
    d: document.getElementById("md-notes").value.trim(),
    t: mdType.get(),
    g: mdGenre.get(),
    p: document.getElementById("md-platform").value.trim(),
    r: mdSeen ? mdR : 0,
    w: mdSeen ? document.getElementById("md-date").value : ""
  }, mdSeen);
  if (ok) {
    showToast("ذخیره شد ♡");
    showMovieView();
  }
});
document.getElementById("md-del").addEventListener("click", async () => {
  const b = document.getElementById("md-del");
  if (!b.dataset.sure) {
    b.dataset.sure = "1";
    b.textContent = "مطمئنی؟ دوباره بزن";
    setTimeout(() => { b.dataset.sure = ""; b.textContent = "حذف این فیلم"; }, 3000);
    return;
  }
  const { error } = await sb.from("memories").delete().eq("id", mdCur.id);
  if (error) {
    showToast("حذف نشد: " + error.message, 5000);
    return;
  }
  moviesCache = moviesCache.filter((x) => x.id !== mdCur.id);
  renderMovies();
  showPage("movies-page");
});
function renderMovies() {
  const total = moviesCache.length;
  const seen = moviesCache.filter((m) => m.seen).length;
  document.getElementById("mv-count").textContent = faNum(seen) + " از " + faNum(total);
  document.getElementById("mv-ring").style.strokeDashoffset = 163.4 * (1 - (total ? seen / total : 0));
  document.getElementById("mvh-text").textContent = total ? "پلی‌لیست فیلم‌ها · " + faNum(seen) + " از " + faNum(total) + " دیدیم" : "پلی‌لیست فیلم‌های ما";
  document.getElementById("mvh-fill").style.width = (total ? (seen / total) * 100 : 0) + "%";
  document.querySelectorAll("#mv-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === mvTab));
  document.getElementById("mv-tabs").style.setProperty("--i", mvTab === "seen" ? 1 : 0);
  const box = document.getElementById("mv-list");
  box.textContent = "";
  const list = moviesCache.filter((m) => m.seen === (mvTab === "seen"));
  renderSky();
  const hero = document.getElementById("mv-hero");
  hero.textContent = "";
  if (mvTab === "todo" && list.length) {
    const m0 = list[0];
    const hb = h("button", "mv-hero-card");
    hb.type = "button";
    hb.append(h("span", "mvh-en", "TONIGHT, MAYBE?"), h("b", "", m0.title), h("small", "", [m0.y, "شاید امشب نوبتِ اینه ♡"].filter(Boolean).join(" · ")));
    hb.addEventListener("click", () => openMovie(m0.id));
    hero.append(hb);
  }
  if (!list.length) {
    box.append(h("p", "empty", mvTab === "seen" ? "هنوز فیلمی ندیده‌اید." : "اولین فیلم را به لیست اضافه کن."));
    return;
  }
  list.forEach((m, i) => box.append(ticket(m, i + 1)));
}
document.querySelectorAll("#mv-tabs button").forEach((b) => b.addEventListener("click", () => { mvTab = b.dataset.tab; buzz(8); renderMovies(); }));
document.getElementById("movie-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("movie-title").value.trim();
  const y = document.getElementById("movie-year").value.trim();
  if (!title) return;
  const { data, error } = await sb
    .from("memories")
    .insert({ title: title, content: JSON.stringify({ y: y, n: myName(), t: addType.get(), g: addGenre.get(), p: document.getElementById("movie-platform").value.trim() }), memory_date: todayValue(), created_by: currentUser.id, kind: "movie" })
    .select()
    .single();
  if (error) {
    showToast("افزوده نشد: " + error.message, 6000);
    return;
  }
  moviesCache.push(movieOf(fromRow(data)));
  e.target.reset();
  addType.set("");
  addGenre.set([]);
  mvTab = "todo";
  buzz([10, 30, 10]);
  renderMovies();
  showToast("به پلی‌لیست اضافه شد ♡");
  showPage("movies-page");
});
function spin() {
  const pool = moviesCache.filter((m) => !m.seen);
  if (!pool.length) {
    showToast("اول چند فیلم به «می‌خوایم ببینیم» اضافه کن");
    return;
  }
  const el = document.getElementById("pick-name");
  document.getElementById("pick").classList.add("show");
  el.classList.remove("done");
  document.getElementById("pick").classList.remove("done");
  const final = pool[Math.floor(Math.random() * pool.length)];
  const total = pool.length > 1 ? 24 : 1;
  let i = 0;
  let delay = 60;
  clearTimeout(pickTimer);
  (function step() {
    i++;
    el.textContent = (i >= total ? final : pool[Math.floor(Math.random() * pool.length)]).title;
    buzz(6);
    if (i >= total) { el.classList.add("done"); document.getElementById("pick").classList.add("done"); buzz([15, 40, 25]); return; }
    delay *= 1.09;
    pickTimer = setTimeout(step, delay);
  })();
}
function closePick() {
  clearTimeout(pickTimer);
  document.getElementById("pick").classList.remove("show");
}
document.getElementById("mv-pick").addEventListener("click", spin);
document.getElementById("pick-again").addEventListener("click", spin);
document.getElementById("pick-ok").addEventListener("click", closePick);

/* ===== IDEAS BOX (صندوق پیشنهادات) ===== */
function renderIdeas() {
  const box = document.getElementById("ideas-in");
  box.textContent = "";
  const me = currentUser && currentUser.id;
  const list = ideasCache.filter((m) => m.by !== me).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!list.length) {
    box.append(h("p", "muted", "هنوز پیشنهادی نرسیده."));
    return;
  }
  list.forEach((m) => {
    const row = h("div", "idea" + (m.favorite ? " done" : ""));
    const b = h("button", "icon-btn", m.favorite ? "انجام شد ✓" : "انجام شد");
    b.type = "button";
    b.addEventListener("click", () => toggleIdea(m.id));
    row.append(h("p", "", m.content), h("small", "", faDate(m.date)), b);
    box.append(row);
  });
}
async function toggleIdea(id) {
  const m = ideasCache.find((x) => x.id === id);
  if (!m) return;
  const { error } = await sb.from("memories").update({ favorite: !m.favorite }).eq("id", id);
  if (error) {
    showToast("تغییر نکرد: " + error.message, 5000);
    return;
  }
  m.favorite = !m.favorite;
  buzz(10);
  renderIdeas();
}
document.getElementById("idea-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = document.getElementById("idea-text").value.trim();
  if (!text) {
    showToast("ایده‌ات را بنویس");
    return;
  }
  const { data, error } = await sb
    .from("memories")
    .insert({ title: "ایده", content: text, memory_date: todayValue(), created_by: currentUser.id, kind: "idea" })
    .select()
    .single();
  if (error) {
    showToast("ارسال نشد: " + error.message, 6000);
    return;
  }
  ideasCache.push(fromRow(data));
  e.target.reset();
  buzz([10, 30, 10]);
  showToast("پیشنهادت ثبت شد ♡");
  showPage("home-page");
});

/* ===== PROFILE EXTRA (بیو، تولد، شهر، رنگ) ===== */
const ZODIAC = ["حمل", "ثور", "جوزا", "سرطان", "اسد", "سنبله", "میزان", "عقرب", "قوس", "جدی", "دلو", "حوت"];
function ageOf(iso) {
  const b = new Date(iso + "T00:00:00"), t = new Date();
  let a = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) a--;
  return a;
}
function renderProfileExtra() {
  if (!document.getElementById("pf-bio")) return;
  const p = myProf || {};
  const me = currentUser && currentUser.id;
  const hero = document.getElementById("pf-hero");
  hero.style.setProperty("--pc", p.color || "var(--ac)");
  const bio = document.getElementById("pf-bio");
  bio.textContent = p.bio || "هنوز بیویی ننوشتی. چند کلمه دربارهٔ خودت بنویس…";
  bio.classList.toggle("empty-bio", !p.bio);
  const chips = document.getElementById("pf-chips");
  chips.textContent = "";
  if (p.birth) {
    const j = isoToJ(p.birth);
    chips.append(h("span", "pchip", "متولد " + JMONTHS[j.jm - 1]), h("span", "pchip", "برج " + ZODIAC[j.jm - 1]), h("span", "pchip", faNum(ageOf(p.birth)) + " ساله"));
  }
  if (p.city) chips.append(h("span", "pchip", p.city));
  const mine = getMemories().filter((m) => m.by === me);
  document.getElementById("pf-n1").textContent = faNum(mine.filter((m) => m.kind !== "letter").length);
  document.getElementById("pf-n2").textContent = faNum(mine.filter((m) => m.kind === "letter").length);
  const dt = getDates();
  document.getElementById("pf-n3").textContent = faNum(dt.meet ? daysSince(dt.meet) : 0);
  const info = document.getElementById("pf-info");
  info.textContent = "";
  info.append(h("h3", "ptitle", "اطلاعات"));
  function kv(k, v) {
    const row = h("div", "kv");
    row.append(h("span", "", k), h("b", "", v || "ثبت نشده"));
    info.append(row);
  }
  let bd = "";
  if (p.birth) {
    const left = daysUntilAnniversary(p.birth);
    bd = faDate(p.birth) + (left === 0 ? " · امروز تولدته!" : left !== null ? " · " + faNum(left) + " روز تا تولد بعدی" : "");
  }
  kv("تاریخ تولد", bd);
  kv("شهر", p.city);
  kv("چیزی که دوستش دارم", p.fav);
  document.getElementById("pf-bio-in").value = p.bio || "";
  document.getElementById("pf-birth").value = p.birth || "";
  document.getElementById("pf-city").value = p.city || "";
  document.getElementById("pf-fav").value = p.fav || "";
  swSet("pf-sw", p.color || "");
}

/* ===== LONG PRESS MENU (نگه داشتن کارت) ===== */
let lpT = null, lpFired = false, lpX = 0, lpY = 0, ctxM = null, lpEl = null;
function lpTarget(e) {
  return e.target.closest(".card[data-id],.letter[data-id]");
}
function lpCancel() {
  clearTimeout(lpT);
  lpT = null;
  if (lpEl) { lpEl.classList.remove("pressing"); lpEl = null; }
}
document.addEventListener("pointerdown", (e) => {
  const el = lpTarget(e);
  if (!el || e.target.closest(".cbar,.btn,input,textarea")) return;
  lpFired = false;
  lpX = e.clientX;
  lpY = e.clientY;
  lpCancel();
  lpEl = el;
  el.classList.add("pressing");
  lpT = setTimeout(() => {
    lpT = null;
    lpFired = true;
    el.classList.remove("pressing");
    lpEl = null;
    buzz([12, 30, 12]);
    openCtx(el);
  }, 420);
}, { passive: true });
document.addEventListener("pointermove", (e) => {
  if (lpT && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 10) lpCancel();
}, { passive: true });
["pointerup", "pointercancel"].forEach((ev) => document.addEventListener(ev, () => {
  lpCancel();
  if (lpFired) setTimeout(() => { lpFired = false; }, 250);
}, { passive: true }));
document.addEventListener("click", (e) => {
  if (lpFired) { e.stopPropagation(); e.preventDefault(); lpFired = false; }
}, true);
document.addEventListener("contextmenu", (e) => { if (lpTarget(e)) e.preventDefault(); });
function openCtx(el) {
  const m = memCache.find((x) => x.id === el.dataset.id);
  if (!m) return;
  ctxM = m;
  const box = document.getElementById("ctx-card");
  box.textContent = "";
  const clone = el.cloneNode(true);
  clone.classList.remove("open");
  clone.classList.add("in");
  clone.querySelectorAll(".cbar,.cmenu").forEach((n) => n.remove());
  box.append(clone);
  document.querySelector("#ctx-fav span").textContent = m.favorite ? "حذف از علاقه‌مندی" : "علاقه‌مندی";
  const d = document.getElementById("ctx-del");
  d.dataset.sure = "";
  d.querySelector("span").textContent = "حذف";
  document.getElementById("ctx").classList.add("show");
}
function closeCtx() {
  document.getElementById("ctx").classList.remove("show");
}
document.getElementById("ctx").addEventListener("click", (e) => { if (e.target.id === "ctx") closeCtx(); });
document.getElementById("ctx-edit").addEventListener("click", () => { const m = ctxM; closeCtx(); openEdit(m); });
document.getElementById("ctx-fav").addEventListener("click", () => { const id = ctxM.id; closeCtx(); toggleFavorite(id); });
document.getElementById("ctx-del").addEventListener("click", () => {
  const d = document.getElementById("ctx-del");
  if (!d.dataset.sure) {
    d.dataset.sure = "1";
    d.querySelector("span").textContent = "مطمئنی؟ دوباره بزن";
    buzz([10, 30, 10]);
    return;
  }
  const id = ctxM.id;
  closeCtx();
  deleteMemory(id);
});

/* ===== WATCH TOGETHER (تماشای همزمان) ===== */
let wTimer = null, wPlayer = null, wState = null, wRow = null, wApplying = false, wRev = 0, wSrcUrl = "", wLastT = 0, wLastAt = 0, wLT = null;
function ytId(u) {
  const m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : "";
}
function parseSource(u) {
  u = u.trim();
  const y = ytId(u);
  if (y) return { kind: "yt", id: y, url: "https://youtu.be/" + y };
  if (/^https:\/\/\S+\.(mp4|webm|ogv|m4v|mkv|mov)(\?\S*)?$/i.test(u)) return { kind: "file", url: u };
  return null;
}
function wSet(msg, ok) {
  const e = document.getElementById("w-status");
  e.textContent = msg;
  e.classList.toggle("ok", !!ok);
}
function wGuard(fn) {
  wApplying = true;
  try { fn(); } catch (e) {}
  setTimeout(() => { wApplying = false; }, 900);
}
function loadYT(cb) {
  if (window.YT && window.YT.Player) { cb(); return; }
  window.onYouTubeIframeAPIReady = cb;
  if (!document.getElementById("yt-api")) {
    const s = document.createElement("script");
    s.id = "yt-api";
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => wSet("بارگذاری یوتیوب ممکن نشد. اینترنت را چک کن.");
    document.head.append(s);
  }
}
function mountSource(src, after) {
  const box = document.getElementById("w-player");
  box.textContent = "";
  wPlayer = null;
  wSrcUrl = src.url;
  wLastAt = 0;
  document.getElementById("w-empty").hidden = true;
  document.getElementById("w-stage").classList.add("has-src");
  if (src.kind === "file") {
    const v = document.createElement("video");
    v.src = src.url;
    v.controls = true;
    v.controlsList = "nofullscreen";
    v.preload = "metadata";
    v.setAttribute("playsinline", "");
    box.append(v);
    v.addEventListener("play", () => wLocal(true));
    v.addEventListener("pause", () => wLocal(false));
    v.addEventListener("seeked", () => wLocal(null));
    v.addEventListener("error", () => wSet("این فایل روی این گوشی پخش نشد. شاید فرمتش پشتیبانی نشه (مخصوصاً mkv روی آیفون).", false));
    v.addEventListener("loadedmetadata", () => wSet("فایل بارگذاری شد.", true));
    wPlayer = {
      ready: true,
      getTime: () => v.currentTime || 0,
      isPlaying: () => !v.paused && !v.ended,
      play: () => { const r = v.play(); if (r && r.catch) r.catch(() => { document.getElementById("w-start").hidden = false; }); },
      pause: () => v.pause(),
      seek: (t) => { v.currentTime = Math.max(0, t); }
    };
    if (after) after();
  } else {
    const host = document.createElement("div");
    host.id = "yt-host";
    box.append(host);
    loadYT(() => {
      const p = new window.YT.Player("yt-host", {
        videoId: src.id,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, fs: 0 },
        events: {
          onReady: () => { wPlayer.ready = true; if (after) after(); },
          onStateChange: (e) => { if (e.data === 1) wLocal(true); else if (e.data === 2) wLocal(false); }
        }
      });
      wPlayer = {
        ready: false,
        yt: true,
        getTime: () => (p.getCurrentTime ? p.getCurrentTime() : 0) || 0,
        isPlaying: () => !!p.getPlayerState && p.getPlayerState() === 1,
        play: () => p.playVideo(),
        pause: () => p.pauseVideo(),
        seek: (t) => p.seekTo(Math.max(0, t), true)
      };
    });
  }
}
function wLocal(playing) {
  if (wApplying || !wPlayer || !wPlayer.ready) return;
  clearTimeout(wLT);
  wLT = setTimeout(() => wPush(playing === null ? wPlayer.isPlaying() : playing), 250);
}
async function wPush(playing, src, pos) {
  const base = src || wState || {};
  const st = { kind: base.kind, id: base.id, url: base.url, playing: !!playing, pos: pos !== undefined ? pos : (wPlayer ? wPlayer.getTime() : 0), at: Date.now(), by: currentUser.id, rev: ++wRev };
  wState = st;
  if (wChan) wChan.send({ type: "broadcast", event: "sync", payload: st });
  const content = JSON.stringify(st);
  if (wRow) {
    const { error } = await sb.from("memories").update({ content: content }).eq("id", wRow.id);
    if (error) showToast("همگام نشد: " + error.message, 4000);
  } else {
    const { data, error } = await sb.from("memories").insert({ title: "watch", content: content, memory_date: todayValue(), created_by: currentUser.id, kind: "watch" }).select().single();
    if (error) showToast("همگام نشد: " + error.message, 4000);
    else wRow = data;
  }
}
function wApply(st) {
  const p = wPlayer;
  if (!p || !p.ready) return;
  const exp = st.playing ? st.pos + (Date.now() - st.at) / 1000 : st.pos;
  wLastAt = 0;
  wGuard(() => {
    if (Math.abs(p.getTime() - exp) > 2) p.seek(exp);
    if (st.playing && !p.isPlaying()) p.play();
    else if (!st.playing && p.isPlaying()) p.pause();
  });
}
async function wTick() {
  if (!currentUser) return;
  const { data } = await sb.from("memories").select("*").eq("kind", "watch");
  const list = (data || []).filter((r) => r.kind === "watch").map((r) => {
    let s = null;
    try { s = JSON.parse(r.content); } catch (e) {}
    return { r: r, s: s };
  }).filter((x) => x.s && x.s.url).sort((a, b) => b.s.at - a.s.at);
  if (!list.length) { wSet("هنوز لینکی نگذاشتید. اولین نفر باش ♡"); return; }
  wRow = list[0].r;
  const st = list[0].s;
  const mine = st.by === currentUser.id;
  if (!wPlayer || wSrcUrl !== st.url) {
    wState = st;
    mountSource(st, () => { if (!mine) wApply(st); });
    if (!mine) showToast("همراهت یه فیلم گذاشت ♡");
    return;
  }
  if (!mine) { wState = st; wApply(st); }
  else if (wPlayer.yt && wPlayer.ready && !wApplying) {
    const t = wPlayer.getTime(), now = Date.now();
    if (wLastAt) {
      const exp = wLastT + (wPlayer.isPlaying() ? (now - wLastAt) / 1000 : 0);
      if (Math.abs(t - exp) > 2.5) wLocal(null);
    }
    wLastT = t;
    wLastAt = now;
  }
  wSet(mine ? "همگام ✓" : "همگام با " + partnerInfo().name + " ✓", true);
}
let wChan = null, wRt = 0;
function wOpenChan() {
  if (wChan || !sb || !sb.channel) return;
  wChan = sb.channel("archive-watch", { config: { broadcast: { self: false } } });
  wChan.on("broadcast", { event: "react" }, (m) => { if (m && m.payload) wFx(m.payload.e, false); });
  wChan.on("broadcast", { event: "chat" }, (m) => {
    const p = m && m.payload;
    if (p && typeof p.t === "string") wChatPush({ text: p.t.slice(0, 300), mine: false, at: p.at || Date.now() });
  });
  wChan.on("broadcast", { event: "here" }, () => { wHereAt = Date.now(); renderWPeople(); });
  wChan.on("broadcast", { event: "sync" }, (m) => {
    const st = m && m.payload;
    if (st && st.by !== currentUser.id && (!wState || st.at > wState.at)) {
      wState = st;
      if (wRoom === "watch" && wPlayer && wSrcUrl === st.url) wApply(st);
    }
  });
  wChan.subscribe();
}
function wCloseChan() {
  if (wChan) { sb.removeChannel(wChan); wChan = null; }
}
const W_STICKERS = ["❤️", "😍", "🥰", "😂", "😮", "😢", "😭", "👏", "🔥", "🍿", "💋", "🙈"];
function wFx(e, mine) {
  const box = document.getElementById("w-fx");
  if (box.childElementCount > 48) return;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const x = mine ? rnd(10, 38) : rnd(58, 88);
  const s = h("span", "fx v" + (1 + Math.floor(Math.random() * 3)) + (mine ? " mine" : ""), e);
  s.style.left = x + "%";
  s.style.setProperty("--dx", rnd(-50, 50).toFixed(0) + "px");
  s.style.setProperty("--rot", rnd(-25, 25).toFixed(0) + "deg");
  s.style.setProperty("--t", rnd(2.4, 3.2).toFixed(1) + "s");
  s.style.fontSize = rnd(26, 44).toFixed(0) + "px";
  box.append(s);
  s.addEventListener("animationend", () => s.remove());
  setTimeout(() => s.remove(), 3600);
  const fl = h("i", "fx-flash");
  fl.style.setProperty("--fx", x + "%");
  box.append(fl);
  setTimeout(() => fl.remove(), 700);
  const marks = ["✨", "✦", "·", "✧"];
  for (let k = 0; k < 6; k++) {
    const p = h("span", "fxs", marks[k % marks.length]);
    const ang = (Math.PI * 2 * k) / 6 + rnd(-0.3, 0.3);
    const dist = rnd(28, 56);
    p.style.left = "calc(" + x + "% + 10px)";
    p.style.bottom = "6%";
    p.style.setProperty("--sx", (Math.cos(ang) * dist).toFixed(0) + "px");
    p.style.setProperty("--sy", (Math.sin(ang) * dist - 20).toFixed(0) + "px");
    box.append(p);
    setTimeout(() => p.remove(), 1000);
  }
}
function wBuildReact(room) {
  const box = document.getElementById("w-react");
  box.textContent = "";
  W_STICKERS.map((e) => (room === "music" && e === "🍿" ? "🎶" : e)).forEach((e) => {
  const b = h("button", "", e);
  b.type = "button";
  b.setAttribute("aria-label", "واکنش " + e);
  b.addEventListener("click", () => {
    const now = Date.now();
    if (now - wRt < 120) return;
    wRt = now;
    b.classList.remove("pressed");
    void b.offsetWidth;
    b.classList.add("pressed");
    wFx(e, true);
    if (e === "❤️" || e === "😍" || e === "🥰" || e === "💋") setTimeout(() => wFx(e, true), 90);
    buzz(8);
    if (wChan) wChan.send({ type: "broadcast", event: "react", payload: { e: e } });
  });
  box.append(b);
  });
}
wBuildReact("watch");
/* ===== افراد و چت موقت ===== */
let wHereAt = 0, wHereTimer = null, wPOpen = false, wMsgAt = 0;
const wMsgs = [];
function wMyInfo() {
  return { name: myName() || "من", color: (myProf && myProf.color) || "var(--ac)" };
}
function renderWPeople() {
  const box = document.getElementById("w-people");
  if (!box) return;
  box.textContent = "";
  const me = wMyInfo();
  const pi = partnerInfo();
  const st = partnerStatus(presOther ? pi.pm : null);
  const here = Date.now() - wHereAt < 10000;
  function chip(name, color, sub, on, tap) {
    const c = h(tap ? "button" : "div", "wp" + (on ? " on" : ""));
    if (tap) { c.type = "button"; c.dataset.tap = "1"; c.addEventListener("click", tap); }
    c.style.setProperty("--pc", color);
    const t = h("div");
    t.append(h("b", "", name), h("small", on ? "on" : "", sub));
    c.append(h("span", "av", name.charAt(0).toUpperCase()), t);
    return c;
  }
  box.append(
    chip(me.name, me.color, "تو · همین‌جا", true, null),
    chip(pi.name, pi.p.color || "var(--ac)", here ? "همین‌جاست ✓" : st.text, here || st.online, () => { wPOpen = !wPOpen; buzz(8); renderWPCard(); })
  );
  renderWPCard();
}
function renderWPCard() {
  const box = document.getElementById("w-pcard");
  if (!box) return;
  box.hidden = !wPOpen;
  if (!wPOpen) return;
  box.textContent = "";
  const p = partnerInfo().p;
  function row(k, v) {
    if (!v) return;
    const r = h("div", "wpc-r");
    r.append(h("small", "", k), h("span", "", v));
    box.append(r);
  }
  row("بیو", p.bio);
  row("شهر", p.city);
  row("دوست دارد", p.fav);
  if (p.birth) {
    const left = daysUntilAnniversary(p.birth);
    row("تولد", faDate(p.birth) + (left === 0 ? " · امروز تولدشه!" : left !== null ? " · " + faNum(left) + " روز مونده" : ""));
  }
  if (!box.childElementCount) box.append(h("p", "muted", "هنوز اطلاعاتی ثبت نکرده."));
  const full = h("button", "btn ghost small", "پروفایل کامل");
  full.type = "button";
  full.addEventListener("click", openPartner);
  box.append(full);
}
function wRenderChat() {
  const list = document.getElementById("w-chat-list");
  if (!list) return;
  list.textContent = "";
  if (!wMsgs.length) {
    list.append(h("p", "w-chat-empty", "اولین پیام رو بفرست ♡"));
    return;
  }
  wMsgs.forEach((m) => {
    const row = h("div", "wc-row" + (m.mine ? " mine" : ""));
    const b = h("div", "wc-b", m.text);
    let tm = "";
    try { tm = new Date(m.at).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); } catch (e) {}
    b.append(h("small", "", tm));
    row.append(b);
    list.append(row);
  });
  list.scrollTop = list.scrollHeight;
}
function wFloat(text, mine) {
  const box = document.getElementById("w-float");
  if (!box) return;
  while (box.childElementCount >= 3) box.firstChild.remove();
  const f = h("span", "wf" + (mine ? " mine" : ""), text);
  box.append(f);
  setTimeout(() => f.remove(), 5000);
}
/* ===== حالت سینما: تمام‌صفحه و چت داخل پلیر ===== */
const wCin = { on: false, chat: false, unread: 0, native: false };
function wCinFs() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function wCinBadge() {
  const b = document.getElementById("w-chat-badge");
  b.hidden = !wCin.unread;
  b.textContent = faNum(Math.min(wCin.unread, 9)) + (wCin.unread > 9 ? "+" : "");
}
function wCinChat(open) {
  wCin.chat = open;
  document.getElementById("w-stage").classList.toggle("chat-open", open);
  const btn = document.getElementById("w-chat-btn");
  btn.setAttribute("aria-expanded", open ? "true" : "false");
  btn.setAttribute("aria-label", open ? "بستن چت" : "نمایش چت");
  if (open) {
    wCin.unread = 0;
    wCinBadge();
    wRenderChat();
  }
}
function wCinEnter() {
  if (wCin.on) return;
  const st = document.getElementById("w-stage");
  wCin.on = true;
  st.classList.add("cin");
  document.body.classList.add("w-cin");
  st.append(document.getElementById("w-chat-sec"));
  const rq = st.requestFullscreen || st.webkitRequestFullscreen;
  if (rq) {
    try {
      const p = rq.call(st);
      if (p && p.then) p.then(() => { try { screen.orientation.lock("landscape").catch(() => {}); } catch (e) {} }).catch(() => {});
    } catch (e) {}
  }
  buzz(10);
}
function wCinExit() {
  if (!wCin.on) return;
  wCin.on = false;
  wCin.native = false;
  wCinChat(false);
  document.getElementById("w-stage").classList.remove("cin");
  document.body.classList.remove("w-cin");
  if (wCinFs()) {
    try {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      const r = ex.call(document);
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
  try { screen.orientation.unlock(); } catch (e) {}
  const slot = document.querySelector('#watch-page .w-slot[data-s="chat"]');
  if (slot) slot.append(document.getElementById("w-chat-sec"));
  wRenderChat();
}
function wCinSync() {
  if (wCinFs()) { wCin.native = true; return; }
  if (wCin.on && wCin.native) wCinExit();
}
document.addEventListener("fullscreenchange", wCinSync);
document.addEventListener("webkitfullscreenchange", wCinSync);
document.getElementById("w-fs").addEventListener("click", () => { if (wCin.on) wCinExit(); else wCinEnter(); });
document.getElementById("w-chat-btn").addEventListener("click", () => { wCinChat(!wCin.chat); buzz(8); });
document.getElementById("w-chat-x").addEventListener("click", () => wCinChat(false));
function wChatPush(m) {
  wMsgs.push(m);
  if (wMsgs.length > 60) wMsgs.shift();
  wRenderChat();
  wFloat(m.text, m.mine);
  if (!m.mine) {
    buzz(10);
    if (wCin.on && !wCin.chat) { wCin.unread++; wCinBadge(); }
  }
}
document.getElementById("w-chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const inp = document.getElementById("w-chat-input");
  const text = inp.value.trim().slice(0, 300);
  if (!text) return;
  const now = Date.now();
  if (now - wMsgAt < 300) return;
  wMsgAt = now;
  if (!wChan) {
    showToast("اتصال زنده برقرار نیست، دوباره امتحان کن", 3000);
    return;
  }
  wChan.send({ type: "broadcast", event: "chat", payload: { t: text, n: wMyInfo().name, at: now } });
  wChatPush({ text: text, mine: true, at: now });
  inp.value = "";
  buzz(6);
  inp.focus();
});
function wSendHere() {
  if (wChan) wChan.send({ type: "broadcast", event: "here", payload: { n: wMyInfo().name } });
}
let wRoom = "watch";
function wMove(room) {
  const pg = document.getElementById(room === "music" ? "music-page" : "watch-page");
  const put = (s, ids) => {
    const slot = pg.querySelector('.w-slot[data-s="' + s + '"]');
    if (slot) ids.forEach((i) => slot.append(document.getElementById(i)));
  };
  put("people", ["w-people", "w-pcard"]);
  put("stage", ["w-fx", "w-float"]);
  put("react", ["w-react"]);
  put("chat", ["w-chat-sec"]);
  if (wRoom !== room) { wRoom = room; wBuildReact(room); }
}
function wSocialOn() {
  wOpenChan();
  renderWPeople();
  wRenderChat();
  Promise.all([refreshPartner(), reloadProfiles()]).then(renderWPeople).catch(() => {});
  clearInterval(wHereTimer);
  setTimeout(wSendHere, 700);
  wHereTimer = setInterval(() => { wSendHere(); renderWPeople(); }, 4000);
}
function wSocialOff() {
  clearInterval(wHereTimer);
  wHereTimer = null;
  wHereAt = 0;
  wCloseChan();
}
function startWatch() {
  wMove("watch");
  wSocialOn();
  clearInterval(wTimer);
  wTick();
  wTimer = setInterval(wTick, 1500);
}
function stopWatch() {
  wCinExit();
  wSocialOff();
  clearInterval(wTimer);
  wTimer = null;
  if (wPlayer && wPlayer.ready) wGuard(() => wPlayer.pause());
}
/* ===== باکس لینک فیلم ===== */
const wlIn = document.getElementById("w-url");
const wlBox = document.getElementById("w-linkbox");
const wlHint = document.getElementById("w-hint");
const wlSend = document.getElementById("w-send");
const wlPaste = document.getElementById("w-paste");
let wlTimer = null;
function wlHintSet(t, cls) {
  wlHint.textContent = t;
  wlHint.className = "wl-hint" + (cls ? " " + cls : "");
  if (t) { void wlHint.offsetWidth; wlHint.classList.add("pop"); }
}
function wlState() {
  const v = wlIn.value.trim();
  const src = v ? parseSource(v) : null;
  const was = wlBox.classList.contains("ok");
  wlBox.classList.toggle("ok", !!src);
  wlSend.classList.toggle("ready", !!src);
  wlPaste.textContent = v ? "پاک کردن" : "چسباندن";
  clearTimeout(wlTimer);
  wlBox.classList.remove("bad");
  if (src) {
    wlHintSet("✓ " + (src.kind === "yt" ? "لینک یوتیوب شناسایی شد" : "فایل مستقیم شناسایی شد"), "ok");
    if (!was) buzz(8);
  } else if (v) {
    wlHintSet("", "");
    wlTimer = setTimeout(() => {
      const nv = wlIn.value.trim();
      if (nv && !parseSource(nv)) {
        wlBox.classList.add("bad");
        wlHintSet("این لینک پشتیبانی نمی‌شه؛ یوتیوب یا فایل مستقیم با https بذار", "bad");
      }
    }, 700);
  } else {
    wlHintSet("", "");
  }
}
wlIn.addEventListener("input", wlState);
wlPaste.addEventListener("click", () => {
  if (wlIn.value) {
    wlIn.value = "";
    wlState();
    wlIn.focus();
    return;
  }
  const fail = () => { wlIn.focus(); showToast("روی کادر نگه دار و «Paste» رو بزن", 3000); };
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then((t) => { wlIn.value = (t || "").trim(); wlState(); buzz(8); }).catch(fail);
  } else fail();
});
function wlSent() {
  const t = wlSend.querySelector(".wl-t");
  wlBox.classList.remove("go");
  void wlBox.offsetWidth;
  wlBox.classList.add("go");
  wlSend.classList.add("sent");
  t.textContent = "✓ برای هر دو فرستاده شد";
  setTimeout(() => {
    wlBox.classList.remove("go");
    wlSend.classList.remove("sent");
    t.textContent = "بارگذاری برای هر دو نفر";
  }, 1900);
}
document.getElementById("w-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const src = parseSource(wlIn.value);
  if (!src) {
    wlBox.classList.remove("shake");
    void wlBox.offsetWidth;
    wlBox.classList.add("shake");
    buzz([20, 40, 20]);
    showToast("لینک باید یوتیوب یا مستقیمِ فایل mp4/webm (با https) باشه", 4500);
    return;
  }
  mountSource(src, () => wPush(false, src, 0));
  wlIn.value = "";
  wlState();
  wlSent();
  buzz([10, 30, 10]);
});

document.getElementById("w-start").addEventListener("click", () => {
  document.getElementById("w-start").hidden = true;
  if (wState) wApply(wState);
});

/* ===== موزیک هم‌زمان (یوتیوب یا فایل صوتی مستقیم) ===== */
let muPlayer = null, muState = null, muRow = null, muApplying = false, muRev = 0, muSrcUrl = "", muTimer = null, muUiTimer = null, muLT = null, muChan = null, muDrag = false;
function muParse(u) {
  u = u.trim();
  const y = ytId(u);
  if (y) return { kind: "yt", id: y, url: "https://youtu.be/" + y };
  if (/^https:\/\/\S+\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba)(\?\S*)?$/i.test(u)) return { kind: "file", url: u };
  return null;
}
function muSet(msg, ok) {
  const e = document.getElementById("mu-status");
  e.textContent = msg;
  e.classList.toggle("ok", !!ok);
}
function muGuard(fn) {
  muApplying = true;
  try { fn(); } catch (e) {}
  setTimeout(() => { muApplying = false; }, 900);
}
function muFmt(s) {
  s = Math.max(0, Math.floor(s || 0));
  const r = s % 60;
  return faNum(Math.floor(s / 60)) + ":" + (r < 10 ? "۰" : "") + faNum(r);
}
function muFileTitle(url) {
  try {
    const seg = decodeURIComponent(url.split("?")[0].split("/").pop() || "");
    return seg.replace(/\.[a-z0-9]+$/i, "").replace(/[_+]+/g, " ").trim();
  } catch (e) { return ""; }
}
function muLoadYT(cb) {
  if (window.YT && window.YT.Player) { cb(); return; }
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { if (prev) prev(); cb(); };
  if (!document.getElementById("yt-api")) {
    const s = document.createElement("script");
    s.id = "yt-api";
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => muSet("بارگذاری یوتیوب ممکن نشد. اینترنت را چک کن.");
    document.head.append(s);
  }
}
function muYtTitle() {
  try {
    const t = muPlayer.p.getVideoData().title;
    if (t) document.getElementById("mu-title").textContent = t;
  } catch (e) {}
}
function muMount(src, after) {
  const host = document.getElementById("mu-yt");
  if (muPlayer && muPlayer.dispose) muPlayer.dispose();
  host.textContent = "";
  muPlayer = null;
  muSrcUrl = src.url;
  document.getElementById("mu-empty").hidden = true;
  document.getElementById("mu-start").hidden = true;
  document.getElementById("mu-stage").classList.toggle("yt", src.kind === "yt");
  document.getElementById("mu-title").textContent = src.kind === "file" ? (muFileTitle(src.url) || "آهنگ") : "در حال خواندن عنوان…";
  if (src.kind === "file") {
    const a = document.createElement("audio");
    a.src = src.url;
    a.preload = "metadata";
    a.addEventListener("play", () => muLocal(true));
    a.addEventListener("pause", () => muLocal(false));
    a.addEventListener("seeked", () => muLocal(null));
    a.addEventListener("error", () => muSet("این فایل پخش نشد. لینک باید مستقیم و https باشه.", false));
    a.addEventListener("loadedmetadata", () => muSet("آهنگ آماده‌ست.", true));
    muPlayer = {
      ready: true,
      getTime: () => a.currentTime || 0,
      getDur: () => (isFinite(a.duration) ? a.duration : 0),
      isPlaying: () => !a.paused && !a.ended,
      play: () => { const r = a.play(); if (r && r.catch) r.catch(() => { document.getElementById("mu-start").hidden = false; }); },
      pause: () => a.pause(),
      seek: (t) => { a.currentTime = Math.max(0, t); },
      dispose: () => { a.pause(); a.removeAttribute("src"); a.load(); }
    };
    if (after) after();
  } else {
    const inner = document.createElement("div");
    inner.id = "mu-yt-in";
    host.append(inner);
    muLoadYT(() => {
      const p = new window.YT.Player("mu-yt-in", {
        videoId: src.id,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1 },
        events: {
          onReady: () => { muPlayer.ready = true; muYtTitle(); if (after) after(); },
          onStateChange: (e) => {
            if (e.data === 1) { muYtTitle(); muLocal(true); }
            else if (e.data === 2 || e.data === 0) muLocal(false);
          }
        }
      });
      muPlayer = {
        ready: false,
        p: p,
        getTime: () => (p.getCurrentTime ? p.getCurrentTime() : 0) || 0,
        getDur: () => (p.getDuration ? p.getDuration() : 0) || 0,
        isPlaying: () => !!p.getPlayerState && p.getPlayerState() === 1,
        play: () => p.playVideo(),
        pause: () => p.pauseVideo(),
        seek: (t) => p.seekTo(Math.max(0, t), true),
        dispose: () => { try { p.destroy(); } catch (e) {} }
      };
    });
  }
}
function muLocal(playing) {
  if (muApplying || !muPlayer || !muPlayer.ready) return;
  clearTimeout(muLT);
  muLT = setTimeout(() => muPush(playing === null ? muPlayer.isPlaying() : playing), 250);
}
async function muPush(playing, src, pos) {
  const base = src || muState || {};
  const st = { kind: base.kind, id: base.id, url: base.url, playing: !!playing, pos: pos !== undefined ? pos : (muPlayer ? muPlayer.getTime() : 0), at: Date.now(), by: currentUser.id, rev: ++muRev };
  muState = st;
  if (muChan) muChan.send({ type: "broadcast", event: "sync", payload: st });
  const content = JSON.stringify(st);
  if (muRow) {
    const { error } = await sb.from("memories").update({ content: content }).eq("id", muRow.id);
    if (error) showToast("همگام نشد: " + error.message, 4000);
  } else {
    const { data, error } = await sb.from("memories").insert({ title: "music", content: content, memory_date: todayValue(), created_by: currentUser.id, kind: "music" }).select().single();
    if (error) showToast("همگام نشد: " + error.message, 4000);
    else muRow = data;
  }
}
function muApply(st) {
  const p = muPlayer;
  if (!p || !p.ready) return;
  const exp = st.playing ? st.pos + (Date.now() - st.at) / 1000 : st.pos;
  muGuard(() => {
    if (Math.abs(p.getTime() - exp) > 2) p.seek(exp);
    if (st.playing && !p.isPlaying()) p.play();
    else if (!st.playing && p.isPlaying()) p.pause();
  });
}
async function muTick() {
  if (!currentUser) return;
  const { data } = await sb.from("memories").select("*").eq("kind", "music");
  const list = (data || []).filter((r) => r.kind === "music").map((r) => {
    let s = null;
    try { s = JSON.parse(r.content); } catch (e) {}
    return { r: r, s: s };
  }).filter((x) => x.s && x.s.url).sort((a, b) => b.s.at - a.s.at);
  if (!list.length) { muSet("هنوز آهنگی نگذاشتید. اولین نفر باش ♡"); return; }
  muRow = list[0].r;
  const st = list[0].s;
  const mine = st.by === currentUser.id;
  document.getElementById("mu-by").textContent = mine ? "تو گذاشتی" : partnerInfo().name + " گذاشت";
  if (!muPlayer || muSrcUrl !== st.url) {
    muState = st;
    muMount(st, () => { if (!mine) muApply(st); });
    if (!mine) showToast("همراهت یه آهنگ گذاشت ♡");
    return;
  }
  if (!mine) { muState = st; muApply(st); }
  muSet(mine ? "همگام ✓" : "همگام با " + partnerInfo().name + " ✓", true);
}
function muOpenChan() {
  if (muChan || !sb || !sb.channel) return;
  muChan = sb.channel("archive-music", { config: { broadcast: { self: false } } });
  muChan.on("broadcast", { event: "sync" }, (m) => {
    const st = m && m.payload;
    if (st && st.by !== currentUser.id && (!muState || st.at > muState.at)) {
      muState = st;
      if (muPlayer && muSrcUrl === st.url) muApply(st);
    }
  });
  muChan.subscribe();
}
function muUi() {
  const p = muPlayer;
  const on = !!(p && p.ready && p.isPlaying());
  document.getElementById("mu-stage").classList.toggle("on", on);
  document.getElementById("mu-play").classList.toggle("on", on);
  if (!p || !p.ready) return;
  const dur = p.getDur(), t = p.getTime();
  document.getElementById("mu-cur").textContent = muFmt(t);
  document.getElementById("mu-dur").textContent = muFmt(dur);
  if (!muDrag) {
    const sk = document.getElementById("mu-seek");
    sk.value = dur ? Math.round((t / dur) * 1000) : 0;
    sk.style.setProperty("--p", sk.value / 10 + "%");
  }
}
function startMusic() {
  wMove("music");
  wSocialOn();
  muOpenChan();
  clearInterval(muTimer);
  clearInterval(muUiTimer);
  muTick();
  muTimer = setInterval(muTick, 1500);
  muUiTimer = setInterval(muUi, 400);
}
function stopMusic() {
  wSocialOff();
  if (muChan) { sb.removeChannel(muChan); muChan = null; }
  clearInterval(muTimer);
  clearInterval(muUiTimer);
  muTimer = null;
  muUiTimer = null;
  if (muPlayer && muPlayer.ready) muGuard(() => muPlayer.pause());
  muUi();
}
function muSeekTo(t) {
  if (!muPlayer || !muPlayer.ready) return;
  muPlayer.seek(t);
  muLocal(null);
}
document.getElementById("mu-play").addEventListener("click", () => {
  if (!muPlayer || !muPlayer.ready) { showToast("اول یه لینک بذار ♡", 2500); return; }
  if (muPlayer.isPlaying()) muPlayer.pause(); else muPlayer.play();
  buzz(8);
});
document.getElementById("mu-back10").addEventListener("click", () => { if (muPlayer && muPlayer.ready) { muSeekTo(muPlayer.getTime() - 10); buzz(6); } });
document.getElementById("mu-fwd10").addEventListener("click", () => { if (muPlayer && muPlayer.ready) { muSeekTo(muPlayer.getTime() + 10); buzz(6); } });
document.getElementById("mu-seek").addEventListener("input", (e) => {
  muDrag = true;
  const d = muPlayer && muPlayer.ready ? muPlayer.getDur() : 0;
  document.getElementById("mu-cur").textContent = muFmt((e.target.value / 1000) * d);
});
document.getElementById("mu-seek").addEventListener("change", (e) => {
  muDrag = false;
  const d = muPlayer && muPlayer.ready ? muPlayer.getDur() : 0;
  if (d) muSeekTo((e.target.value / 1000) * d);
});
document.getElementById("mu-start").addEventListener("click", () => {
  document.getElementById("mu-start").hidden = true;
  if (muState) muApply(muState);
});
/* باکس لینک موزیک */
const muIn = document.getElementById("mu-url");
const muBox = document.getElementById("mu-linkbox");
const muHint = document.getElementById("mu-hint");
const muSend = document.getElementById("mu-send");
const muPaste = document.getElementById("mu-paste");
let muHintTimer = null;
function muHintSet(t, cls) {
  muHint.textContent = t;
  muHint.className = "wl-hint" + (cls ? " " + cls : "");
  if (t) { void muHint.offsetWidth; muHint.classList.add("pop"); }
}
function muLinkState() {
  const v = muIn.value.trim();
  const src = v ? muParse(v) : null;
  const was = muBox.classList.contains("ok");
  muBox.classList.toggle("ok", !!src);
  muSend.classList.toggle("ready", !!src);
  muPaste.textContent = v ? "پاک کردن" : "چسباندن";
  clearTimeout(muHintTimer);
  muBox.classList.remove("bad");
  if (src) {
    const nm = src.kind === "file" ? muFileTitle(src.url) : "";
    muHintSet("✓ " + (src.kind === "yt" ? "لینک یوتیوب شناسایی شد" : "فایل صوتی شناسایی شد" + (nm ? ": " + nm : "")), "ok");
    if (!was) buzz(8);
  } else if (v) {
    muHintSet("", "");
    muHintTimer = setTimeout(() => {
      const nv = muIn.value.trim();
      if (nv && !muParse(nv)) {
        muBox.classList.add("bad");
        muHintSet("این لینک پشتیبانی نمی‌شه؛ یوتیوب یا فایل صوتی مستقیم (mp3، m4a و...) با https بذار", "bad");
      }
    }, 700);
  } else muHintSet("", "");
}
muIn.addEventListener("input", muLinkState);
muPaste.addEventListener("click", () => {
  if (muIn.value) { muIn.value = ""; muLinkState(); muIn.focus(); return; }
  const fail = () => { muIn.focus(); showToast("روی کادر نگه دار و «Paste» رو بزن", 3000); };
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then((t) => { muIn.value = (t || "").trim(); muLinkState(); buzz(8); }).catch(fail);
  } else fail();
});
function muSent() {
  const t = muSend.querySelector(".wl-t");
  muBox.classList.remove("go");
  void muBox.offsetWidth;
  muBox.classList.add("go");
  muSend.classList.add("sent");
  t.textContent = "✓ برای هر دو فرستاده شد";
  setTimeout(() => {
    muBox.classList.remove("go");
    muSend.classList.remove("sent");
    t.textContent = "پخش برای هر دو نفر";
  }, 1900);
}
document.getElementById("mu-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const src = muParse(muIn.value);
  if (!src) {
    muBox.classList.remove("shake");
    void muBox.offsetWidth;
    muBox.classList.add("shake");
    buzz([20, 40, 20]);
    showToast("لینک باید یوتیوب یا فایل صوتی مستقیم (با https) باشه", 4500);
    return;
  }
  muMount(src, () => muPush(false, src, 0));
  muIn.value = "";
  muLinkState();
  muSent();
  buzz([10, 30, 10]);
});

/* ===== LOGIN STATES (خطا، تیک، خوش‌آمد) ===== */
const CHECK = '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>';
function setLoginError(msg) {
  const m = document.getElementById("login-msg");
  m.textContent = msg;
  m.hidden = !msg;
  document.querySelectorAll("#login-form .field").forEach((f) => f.classList.toggle("err", !!msg));
}
document.getElementById("login-form").addEventListener("input", () => setLoginError(""));
async function greet(user) {
  const m = user.user_metadata || {};
  const name = [m.first_name, m.last_name].filter(Boolean).join(" ") || (user.email || "").split("@")[0];
  const g = document.getElementById("greet");
  document.getElementById("greet-av").textContent = (name.charAt(0) || "؟").toUpperCase();
  document.getElementById("greet-name").textContent = name;
  g.classList.add("show");
  const t0 = Date.now();
  await enterApp(user);
  await new Promise((r) => setTimeout(r, Math.max(0, 1500 - (Date.now() - t0))));
  g.classList.remove("show");
}

/* ===== LOGIN ===== */
const bootT0 = performance.now();
function hideLoading() {
  const wait = Math.max(0, 250 - (performance.now() - bootT0));
  setTimeout(() => document.getElementById("loading").classList.remove("show"), wait);
}
const DOTS = '<span class="dots"><i></i><i></i><i></i></span>';
function showLogin() {
  document.body.classList.add("logged-out");
  hideLoading();
}
async function enterApp(user) {
  currentUser = user;
  renderProfile();
  await loadMemories();
  document.getElementById("meet-date").value = getDates().meet || "";
  document.getElementById("anniv-date").value = getDates().anniversary || "";
  document.body.classList.remove("logged-out");
  renderAll();
  showPage("home-page");
  let seen = user.user_metadata && user.user_metadata.welcome_seen;
  try { seen = seen || localStorage.getItem("welcome_seen_" + user.id); } catch (e) {}
  if (!seen) showWelcome();
  hideLoading();
  startPresence();
}
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!sb) {
    showToast("اتصال به سرور برقرار نشد. اینترنت را چک کن.", 6000);
    return;
  }
  const btn = e.target.querySelector("button[type=submit]");
  const btnText = btn.textContent;
  btn.disabled = true;
  btn.innerHTML = DOTS;
  btn.classList.add("busy");
  setLoginError("");
  const { data, error } = await sb.auth.signInWithPassword({
    email: document.getElementById("login-email").value.trim(),
    password: document.getElementById("login-password").value
  });
  btn.disabled = false;
  if (!error) btn.innerHTML = CHECK;
  else { btn.classList.remove("busy"); btn.textContent = btnText; }
  if (error) {
    const f = document.getElementById("login-form");
    f.classList.remove("shake");
    void f.offsetWidth;
    f.classList.add("shake");
    buzz([20, 40, 20]);
    setLoginError("ایمیل یا رمز اشتباه است. دوباره تلاش کن.");
    return;
  }
  await new Promise((r) => setTimeout(r, 450));
  await greet(data.user);
  btn.classList.remove("busy");
  btn.textContent = btnText;
});
document.getElementById("logout-btn").addEventListener("click", async () => {
  clearInterval(presTimer);
  presMine = null;
  presOther = null;
  await sb.auth.signOut();
  memCache = [];
  currentUser = null;
  document.getElementById("login-password").value = "";
  showLogin();
});
(async function boot() {
  if (!sb) {
    showLogin();
    showToast("اتصال به سرور برقرار نشد. اینترنت را چک کن.", 6000);
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data.session) await enterApp(data.session.user);
  else showLogin();
})();

/* ===== PWA (نصب روی گوشی) ===== */
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  navigator.serviceWorker.register("sw.js").catch(function () {});
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (hadController) location.reload();
  });
}
