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
  if (pageId === "archive-page") {
    try { localStorage.setItem("archive_seen", new Date().toISOString()); } catch (e) {}
    updateUnread();
  }
}
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    showPage(btn.dataset.page);
    btn.classList.remove("tap");
    void btn.offsetWidth;
    btn.classList.add("tap");
    buzz(10);
  });
});

/* ===== MEMORY STORAGE (Supabase) ===== */
const SUPABASE_URL = "https://cubrsmczlypcaxfttiku.supabase.co";
const SUPABASE_KEY = "sb_publishable_tJi1Uzh-ymYWVaZlxHK4Fw__6oaMoF3";
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let memCache = [];
let currentUser = null;
let datesRow = null;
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
    by: r.created_by
  };
}
async function loadMemories() {
  const { data, error } = await sb.from("memories").select("*");
  if (error) {
    showToast("خواندن خاطره‌ها ناموفق بود: " + error.message, 6000);
    return;
  }
  memCache = data.filter((r) => r.kind !== "dates").map(fromRow);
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
  if (!withActions) card.classList.add("compact");
  if (m.kind === "letter") card.append(h("span", "chip", "✉ نامه"), " ");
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
    reveal(item);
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
  renderDatesLock();
  renderLetters();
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
  document.querySelectorAll(".av").forEach((a) => { a.textContent = initial; });
  ["user-name", "profile-name", "user-name2"].forEach((id) => { document.getElementById(id).textContent = name; });
  ["account-info", "account-info2"].forEach((id) => { document.getElementById(id).textContent = currentUser.email; });
  document.getElementById("first-name").value = m.first_name || "";
  document.getElementById("last-name").value = m.last_name || "";
  document.getElementById("profile-view").hidden = !full;
  document.getElementById("profile-edit").hidden = !!full;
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
  renderProfile();
  buzz(15);
  showToast("نام ذخیره شد ♡");
});
(function scrollIndicator() {
  const bar = document.getElementById("sbar");
  const thumb = bar.firstElementChild;
  let t;
  function update() {
    const de = document.documentElement;
    const max = de.scrollHeight - window.innerHeight;
    if (max < 40) { bar.classList.remove("on"); return; }
    const H = bar.clientHeight;
    const ph = Math.max(36, H * window.innerHeight / de.scrollHeight);
    thumb.style.height = ph + "px";
    thumb.style.top = (H - ph) * (window.scrollY / max) + "px";
    bar.classList.add("on");
    clearTimeout(t);
    t = setTimeout(() => bar.classList.remove("on"), 900);
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => { update(); ticking = false; });
    }
  }, { passive: true });
})();

/* ===== LETTERS (نامه‌ها) ===== */
function makeLetter(m) {
  const mine = m.by === (currentUser && currentUser.id);
  const c = h("article", "letter" + (mine ? " mine" : ""));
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
  c.append(head, h("p", "letter-body", m.content));
  reveal(c);
  return c;
}
function renderLetters() {
  updateUnread();
  const box = document.getElementById("letters-list");
  box.textContent = "";
  const list = getMemories().filter((m) => m.kind === "letter").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!list.length) {
    box.append(h("p", "empty", "هنوز نامه‌ای نیست. اولین نامه را بنویس."));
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
    .insert({ title: title, content: content, memory_date: todayValue(), created_by: currentUser.id, kind: "letter" })
    .select()
    .single();
  if (error) {
    showToast("ارسال نشد: " + error.message, 6000);
    return;
  }
  memCache.push(fromRow(data));
  e.target.reset();
  renderAll();
  showToast("نامه فرستاده شد ✉");
  showPage("letters-page");
});
document.querySelectorAll("[data-go]").forEach((b) =>
  b.addEventListener("click", () => { setMenu(false); showPage(b.dataset.go); }));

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
document.querySelectorAll("input:not([type=file]),textarea:not(#backup-box)").forEach((el) => {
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
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
function applyTheme(t) {
  try { localStorage.setItem("theme", t); } catch (e) {}
  const dark = t === "dark" || (t === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = dark ? "#141218" : "#FBF8FF";
  document.querySelectorAll("#theme-seg button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
}
document.querySelectorAll("#theme-seg button").forEach((b) => b.addEventListener("click", () => { applyTheme(b.dataset.t); buzz(8); }));
(function () {
  let t = "dark";
  try { t = localStorage.getItem("theme") || "dark"; } catch (e) {}
  applyTheme(t);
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
function hideLoading() {
  document.getElementById("loading").classList.remove("show");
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
