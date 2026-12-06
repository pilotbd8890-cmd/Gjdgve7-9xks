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

/* ===== MEMORY STORAGE (Supabase) ===== */
const SUPABASE_URL = "https://cubrsmczlypcaxfttiku.supabase.co";
const SUPABASE_KEY = "sb_publishable_tJi1Uzh-ymYWVaZlxHK4Fw__6oaMoF3";
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let memCache = [];
let currentUser = null;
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
    favorite: !!r.favorite
  };
}
async function loadMemories() {
  const { data, error } = await sb.from("memories").select("*");
  if (error) {
    showToast("خواندن خاطره‌ها ناموفق بود: " + error.message, 6000);
    return;
  }
  memCache = data.map(fromRow);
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
    .insert({ title: title, content: content, memory_date: date, created_by: currentUser.id })
    .select()
    .single();
  btn.disabled = false;
  if (error) {
    showToast("ثبت نشد: " + error.message, 6000);
    return;
  }
  memCache.push(fromRow(data));
  memoryForm.reset();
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
  card.append(h("span", "chip", faDate(m.date)), h("h3", "", m.title), h("p", "", m.content));
  if (withActions) {
    const row = h("div", "row");
    const fav = h("button", "icon-btn", m.favorite ? "♥" : "♡");
    fav.type = "button";
    fav.setAttribute("aria-label", m.favorite ? "حذف از علاقه‌مندی" : "افزودن به علاقه‌مندی");
    fav.addEventListener("click", () => toggleFavorite(m.id));
    const del = h("button", "icon-btn", "حذف");
    del.type = "button";
    del.addEventListener("click", () => {
      if (del.dataset.sure) { deleteMemory(m.id); return; }
      del.dataset.sure = "1";
      del.textContent = "مطمئنی؟";
      setTimeout(() => { del.dataset.sure = ""; del.textContent = "حذف"; }, 3000);
    });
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
async function toggleFavorite(id) {
  const m = memCache.find((x) => x.id === id);
  if (!m) return;
  const { error } = await sb.from("memories").update({ favorite: !m.favorite }).eq("id", id);
  if (error) {
    showToast("تغییر نکرد: " + error.message, 5000);
    return;
  }
  m.favorite = !m.favorite;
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
/* ===== LOGIN ===== */
function showLogin() {
  document.body.classList.add("logged-out");
}
async function enterApp(user) {
  currentUser = user;
  document.getElementById("account-info").textContent = user.email;
  await loadMemories();
  document.body.classList.remove("logged-out");
  renderAll();
  showPage("home-page");
}
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!sb) {
    showToast("اتصال به سرور برقرار نشد. اینترنت را چک کن.", 6000);
    return;
  }
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true;
  const { data, error } = await sb.auth.signInWithPassword({
    email: document.getElementById("login-email").value.trim(),
    password: document.getElementById("login-password").value
  });
  btn.disabled = false;
  if (error) {
    showToast("ورود ناموفق: ایمیل یا رمز اشتباه است", 5000);
    return;
  }
  await enterApp(data.user);
});
document.getElementById("logout-btn").addEventListener("click", async () => {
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
}
