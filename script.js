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
function showPage(pageId) {
  document.querySelectorAll(".page").forEach((p) =>
    p.classList.toggle("active", p.id === pageId));
  document.querySelectorAll(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === pageId));
  window.scrollTo(0, 0);
}
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    showPage(btn.dataset.page);
    btn.classList.remove("tap");
    void btn.offsetWidth;
    btn.classList.add("tap");
  });
});

/* ===== MEMORY STORAGE ===== */
const STORAGE_KEY = "our_memories";
function getMemories() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Memory loading error:", error);
    return [];
  }
}
function saveMemories(memories) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(memories));
}
function makeId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "m" + Date.now() + Math.random().toString(16).slice(2);
}

/* ===== MEMORY FORM ===== */
const memoryForm = document.getElementById("memory-form");
memoryForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const title = document.getElementById("memory-title").value.trim();
  const date = document.getElementById("memory-date").value;
  const content = document.getElementById("memory-content").value.trim();
  if (!title || !date || !content) {
    showToast("عنوان، تاریخ و متن را پر کن");
    return;
  }
  const memories = getMemories();
  memories.push({
    id: makeId(),
    title: title,
    date: date,
    content: content,
    createdAt: new Date().toISOString(),
    favorite: false
  });
  try {
    saveMemories(memories);
  } catch (error) {
    showToast("ذخیره نشد: " + error.message, 6000);
    return;
  }
  memoryForm.reset();
  document.getElementById("memory-date").value = todayValue();
  renderAll();
  showPage("home-page");
  showToast("خاطره‌مون ثبت شد ♡");
});
function todayValue() {
  return new Date().toISOString().slice(0, 10);
}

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
  card.append(h("span", "chip", faDate(m.date)), h("h3", "", m.title), h("p", "", m.content));
  if (withActions) {
    const row = h("div", "row");
    const fav = h("button", "icon-btn", m.favorite ? "♥" : "♡");
    fav.type = "button";
    fav.setAttribute("aria-label", m.favorite ? "حذف از علاقه‌مندی" : "افزودن به علاقه‌مندی");
    fav.addEventListener("click", () => toggleFavorite(m.id));
    const del = h("button", "icon-btn", "حذف");
    del.type = "button";
    del.addEventListener("click", () => deleteMemory(m.id));
    row.append(fav, del);
    card.append(row);
  }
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
    box.append(item);
  });
}
function byDateDesc(a, b) {
  return b.date.localeCompare(a.date);
}
function renderMemories() {
  const q = document.getElementById("memory-search").value.trim();
  const list = getMemories().filter((m) => !q || (m.title + " " + m.content).includes(q)).sort(byDateDesc);
  fillList(document.getElementById("timeline"), list, q ? "چیزی پیدا نشد." : "هنوز خاطره‌ای نداری. اولین را ثبت کن.", true);
}
function renderFavorites() {
  const favs = getMemories().filter((m) => m.favorite).sort(byDateDesc);
  fillList(document.getElementById("all-favorites"), favs, "با زدن ♡ روی هر خاطره، اینجا جمع می‌شود.", true);
  fillList(document.getElementById("favorites-grid"), favs.slice(0, 3), "هنوز علاقه‌مندی‌ای نداری.", false);
}
function toggleFavorite(id) {
  const memories = getMemories();
  const m = memories.find((x) => x.id === id);
  if (!m) return;
  m.favorite = !m.favorite;
  saveMemories(memories);
  renderAll();
}
function deleteMemory(id) {
  if (!confirm("این خاطره حذف شود؟")) return;
  saveMemories(getMemories().filter((x) => x.id !== id));
  renderAll();
}

/* ===== HOME PAGE ===== */
function updateHome(memories) {
  document.getElementById("memory-count").textContent = faNum(memories.length);
  document.getElementById("media-count").textContent = faNum(0);
  let days = 0;
  if (memories.length) {
    const first = memories.map((m) => m.date).sort()[0];
    days = Math.max(0, Math.floor((Date.now() - new Date(first).getTime()) / 86400000));
  }
  const meet = getDates().meet;
  if (meet) days = daysSince(meet);
  document.getElementById("days-count").textContent = faNum(days);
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
document.getElementById("save-dates").addEventListener("click", () => {
  datesCache = {
    meet: document.getElementById("meet-date").value,
    anniversary: document.getElementById("anniv-date").value
  };
  try {
    localStorage.setItem(DATES_KEY, JSON.stringify(datesCache));
  } catch (error) {
    showToast("ذخیرهٔ دائمی در این مرورگر ممکن نیست", 4000);
  }
  renderAll();
  showToast("تاریخ‌ها ذخیره شد ♡");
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
document.getElementById("memory-date").value = todayValue();
document.getElementById("meet-date").value = getDates().meet || "";
document.getElementById("anniv-date").value = getDates().anniversary || "";
createParticles();
renderAll();
showPage("home-page");

/* ===== PWA (نصب روی گوشی) ===== */
if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
  navigator.serviceWorker.register("sw.js").catch(function () {});
}
