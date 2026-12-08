// OwlFinder — หน้าเว็บอ่าน data.json ที่ตัวหาเขียนทุกชั่วโมง
const BUDGET = { M1: 13000, M2: 19000, "Mini M1": 14000, "Mini M2": 14000 };
const HR = 36e5;
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = id => document.getElementById(id);
const baht = n => Number(n).toLocaleString("th-TH");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let NOW = Date.now(), D = [], STATUS = {};

const ago = t => { const m = Math.max(1, Math.round((NOW - t) / 6e4)); return m < 60 ? `${m} นาที` : m < 1440 ? `${Math.round(m / 60)} ชม.` : `${Math.round(m / 1440)} วัน`; };
const dropped = d => d.hist.length > 1 && d.price < d.hist[0];
const clean = d => !d.out && !["suspicious_low", "near_budget", "maybe_chip", "installment"].some(f => d.flags.includes(f)) && d.price <= BUDGET[d.chip];
const WARN = {
  suspicious_low: ["bad", "⚠️ ถูกผิดปกติ — ระวังมิจฉาชีพ"],
  maybe_chip: ["", d => `❓ อาจเป็น ${d.chip} — ถามผู้ขายก่อน`],
  near_budget: ["", d => `💬 เกินงบ ${baht(d.price - BUDGET[d.chip])} — ลองต่อราคา`],
  installment: ["", "⚠️ ร้านผ่อน — ราคาอาจไม่ใช่ราคาเต็ม"],
  maybe_sold: ["", "อาจขายแล้ว"],
};

function cleanDesc(t) {
  return t.split("\n").map(s => s.trim())
    .filter((s, i, arr) => s && !/^(Details|รายละเอียด|See (more|less)|ดู(เพิ่มเติม|น้อยลง))$/i.test(s) && s !== arr[i - 1])
    .join("\n").replace(/… ?(See more|ดูเพิ่มเติม)/g, "")
    .replace(/^(Condition|สภาพ)\n(.+)$/m, (_, k, v) => "สภาพ: " + ({ "Used – like new": "มือสอง – เหมือนใหม่", "Used – good": "มือสอง – ดี", "Used – fair": "มือสอง – พอใช้", "New": "ของใหม่" }[v] || v))
    .trim();
}
function normalize(it) {
  const hist = (it.price_history || []).map(p => p.price);
  return {
    id: it.id, chip: it.chip, price: it.price, hist: hist.length ? hist : [it.price],
    title: it.title, url: it.url, desc: cleanDesc(it.description || ""), loc: it.location || "", img: it.image || "", imgs: (it.images && it.images.length ? it.images : (it.image ? [it.image] : [])),
    first: Date.parse(it.first_seen), seen: Date.parse(it.last_seen || it.first_seen),
    flags: it.flags || [], out: (it.flags || []).includes("maybe_sold"),
    isNew: NOW - Date.parse(it.first_seen) < 24 * HR,
  };
}

const st = { f: "all", tab: "deals", view: "home", sort: "cheap" };
function specs(d) {
  const t = (d.title + "\n" + (d.desc || "")).replace(/\n/g, " ");
  const out = [];
  const ram = t.match(/(?:ram|แรม)\s*[:\[]?\s*(8|16|24)\s*\]?\s*(?:gb)?|(?<![\d.])(8|16|24)\s*(?:gb)?\s*\/\s*(?:256|512|1\s?tb)|(?<![\d.])(8|16|24)\s*gb(?!\s*(?:\/|ssd))/i);
  const ssd = t.match(/(?<![\d.])(?:8|16|24)\s*(?:gb)?\s*\/\s*(256|512|1\s?tb)|(256|512)\s*\]?\s*(?:gb)?\s*ssd/i) || t.match(/(?:ssd|storage)[^\d]{0,12}(256|512)/i) || t.match(/(?<![\d.\/])(256|512)(?:\s*gb)?(?![\d%])/i);
  if (ram) out.push(["", `RAM ${ram[1] || ram[2] || ram[3]}GB`]);
  if (ssd) { const v = (ssd[1] || ssd[2]).replace(/\s/g, "").toUpperCase(); out.push(["", /TB/.test(v) ? v : v + "GB"]); }
  const bat = t.match(/(?:แบต(?:เตอรี่)?|battery(?:\s*health)?|สุขภาพแบต(?:เตอรี่)?|maximum capacity)\D{0,12}(\d{2,3})\s*%/i) || t.match(/(?<!\d)(\d{2,3})\s*%\s*แบต/i);
  if (bat && +bat[1] <= 100) { const v = +bat[1]; out.push([v >= 90 ? "good" : v >= 80 ? "" : "meh", `แบต ${v}%`]); }
  const cyc = t.match(/(?:รอบ(?:ชาร์จ|ชาร์ท)?|cycle(?:\s*count)?)\D{0,6}(\d{1,4})/i);
  if (cyc && +cyc[1] < 3000) out.push([+cyc[1] <= 300 ? "good" : "", `รอบชาร์จ ${cyc[1]}`]);
  if (/ครบกล่อง|full\s?box|ยกกล่อง/i.test(t)) out.push(["good", "ครบกล่อง"]);
  if (/ประกัน(ศูนย์)?\s*(เหลือ|ถึง)/i.test(t)) out.push(["good", "มีประกัน"]);
  const color = t.match(/space\s?gr[ae]y|silver|gold|midnight|starlight|สีเงิน|สีทอง|สีดำ|สีเทา/i); if (color) out.push(["", color[0].replace(/^สี/, "")]);
  if (/like new|เหมือนใหม่|สภาพ\s*9[5-9]/i.test(t)) out.push(["good", "สภาพเหมือนใหม่"]);
  return out;
}
const batt = d => { const s = specs(d).find(x => x[1].startsWith("แบต")); return s ? +s[1].match(/\d+/)[0] : 0; };
// ผู้ขายลงซ้ำทั้งในกลุ่มและ Marketplace → รวมเหลือใบที่มีรูปมากกว่า
function dedupe(xs) {
  const norm = d => d.title.toLowerCase().replace(/[^a-z0-9ก-๙]/g, "");
  // ชื่อยาว: ชื่อ+ราคา · ชื่อสั้น: ชื่อ+ราคา+จังหวัด (ชื่อสั้นทั่วไปที่ไม่รู้จังหวัด อาจเป็นคนละเครื่อง)
  const key = d => norm(d).length >= 20 ? d.price + "|" + norm(d).slice(0, 32) : d.loc ? `${d.price}|${norm(d)}|${d.loc}` : "id:" + d.id;
  const m = new Map();
  for (const d of xs) { const k = key(d), o = m.get(k); if (!o || d.imgs.length > o.imgs.length) m.set(k, d); }
  return [...m.values()];
}
const NOLOC = "ไม่ระบุพื้นที่";
let provs = null; // null = ทุกจังหวัด (ค่าเริ่มต้น — จอม: เอาทั่วประเทศ)
try { const v = JSON.parse(localStorage.getItem("mbd-provs2") || "null"); if (Array.isArray(v) && v.length) provs = new Set(v); } catch (e) {}
const inProv = p => !provs || provs.has(p);
const provOf = d => d.loc || NOLOC;
const base = () => D.filter(d => inProv(provOf(d)));
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem("mbd-saved") || "[]")); } catch (e) {}
const FL = [["all", "ทั้งหมด"], ["M1", "Air M1"], ["M2", "Air M2"], ["mini", "Mac mini"], ["ram16", "RAM 16GB"], ["new", "ใหม่วันนี้"], ["drop", "ลดราคา"]];
const match = (d, f) => f === "all" || d.chip === f || (f === "mini" && d.chip.startsWith("Mini")) || (f === "ram16" && d.flags.includes("ram16")) || (f === "new" && d.isNew) || (f === "drop" && dropped(d));
const items = () => st.tab === "saved" ? D.filter(d => saved.has(d.id)) : base().filter(d => match(d, st.f));
const best = c => base().filter(d => d.chip === c && clean(d)).sort((a, b) => a.price - b.price)[0];

const ICON = {
  photos: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="14" height="13" rx="2.5"/><path d="M17 4H6a3 3 0 0 0-3 3v10"/><circle cx="12" cy="11.5" r="1.4"/><path d="m21 17-3.5-3.5L11 20"/></svg>`,
  pin: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`,
  clock: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
};
const lap = `<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="3" width="46" height="30" rx="3"/><path d="M2 39h60l-3 3H5z"/></svg>`;
const hsvg = `<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`;
const media = d => `<div class="media">${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy">` : `<div class="ph">${lap}</div>`}</div>`;
const heart = d => `<button class="heart" data-heart="${esc(d.id)}" aria-pressed="${saved.has(d.id)}" aria-label="เก็บดีลนี้">${hsvg}</button>`;
const badges = d => `<div class="badges">${d.isNew ? '<span class="badge">ใหม่</span>' : ""}${dropped(d) ? `<span class="badge drop">↓ ${baht(d.hist[0] - d.price)}</span>` : ""}</div>`;
const price = d => `<span class="price">${baht(d.price)} ฿${dropped(d) ? `<s>${baht(d.hist[0])}</s>` : ""}</span>`;
const warn = d => d.flags.filter(f => WARN[f]).map(f => { const [k, t] = WARN[f]; return `<div class="warn ${k}">${typeof t === "function" ? t(d) : t}</div>`; }).join("");
function spark(v, w = 300, h = 64) {
  if (v.length < 2) v = [v[0], v[0]];
  const mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const p = v.map((x, i) => [i * w / (v.length - 1), h - 4 - ((x - mn) / r) * (h - 8)]);
  const l = "M" + p.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join("L"), e = p.at(-1);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="a" d="${l}L${w},${h}L0,${h}Z"/><path class="l" d="${l}" vector-effect="non-scaling-stroke"/><circle cx="${e[0]}" cy="${e[1]}" r="3.2"/></svg>`;
}

function viewToday(xs) {
  const b = xs.filter(clean).sort((a, c) => a.price - c.price)[0] || xs[0];
  const shelf = (title, arr, f) => arr.length ? `<div class="shelf-h"><h3>${title}</h3><button class="seeall" data-f="${f}" data-list="1">ดูทั้งหมด ›</button></div><div class="shelf">${arr.map((d, i) => `<article class="sc glass pressable enter shine ${d.out ? "out" : ""}" style="--i:${i}" data-open="${esc(d.id)}">${media(d)}${badges(d)}${heart(d)}<div class="cap">${price(d)}<div class="t">${esc(d.title)}</div></div></article>`).join("")}</div>` : "";
  const hero = b ? `<article class="story-card pressable enter shine" data-open="${esc(b.id)}">${media(b)}<div class="ttl"><small>${st.tab === "saved" ? "ที่ชอบ" : "ดีลแห่งวัน"}</small><h3>${b.chip.startsWith("Mini") ? "Mac " + b.chip.replace("Mini ", "mini ") : "Air " + b.chip} ที่ถูกที่สุด<br>${st.tab === "saved" ? "ในที่ชอบ" : (() => { const pl = provs ? [...provs].filter(x => x !== NOLOC) : []; return pl.length === 1 ? `ใน${pl[0]}ตอนนี้` : "ตอนนี้"; })()}</h3></div>
    <div class="bot glass"><div>${price(b)}<div style="font-size:12px;color:var(--ink2)">${BUDGET[b.chip] >= b.price ? `ต่ำกว่างบ ${baht(BUDGET[b.chip] - b.price)} บาท` : "เกินงบนิดหน่อย"} · ${esc(b.loc || NOLOC)}</div></div><span class="go">ดู</span></div></article>` : "";
  const many = st.f === "all" && st.tab === "deals";
  return `<div class="today-date">${new Date().toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long" })}</div>${hero}
    ${many ? shelf("RAM 16GB", xs.filter(d => d.flags.includes("ram16")), "ram16") + shelf("ใหม่วันนี้", xs.filter(d => d.isNew), "new") + shelf("ลดราคา", xs.filter(dropped), "drop") + shelf("Air M2", xs.filter(d => d.chip === "M2"), "M2") + shelf("Mac mini", xs.filter(d => d.chip.startsWith("Mini")), "mini") : ""}
    ${shelf(many ? "ทั้งหมด" : `${xs.length} รายการ`, xs, "all")}`;
}

const SORTS = [["cheap", "ถูกสุด"], ["new", "ใหม่สุด"], ["batt", "แบตดีสุด"], ["under", "คุ้มสุด"]];
const SORTF = { cheap: (a, b) => a.price - b.price, new: (a, b) => b.first - a.first, batt: (a, b) => batt(b) - batt(a), under: (a, b) => (BUDGET[b.chip] - b.price) - (BUDGET[a.chip] - a.price) };
const under = d => { const g = BUDGET[d.chip] - d.price; if (g < 0 && d.flags.includes("ram16")) return `<span class="under">RAM 16GB · ไม่จำกัดงบ</span>`; return g >= 0 ? `<span class="under">ต่ำกว่างบ ${baht(g)}</span>` : `<span class="under over">เกินงบ ${baht(-g)}</span>`; };
const specHtml = d => { const s = specs(d); return s.length ? `<div class="specs">${s.map(([k, v]) => `<span class="sp ${k}">${esc(v)}</span>`).join("")}</div>` : ""; };
function viewList(xs) {
  xs = [...xs].sort(SORTF[st.sort]);
  const label = st.tab === "saved" ? "ที่ชอบ" : (FL.find(x => x[0] === st.f) || FL[0])[1];
  const prices = xs.map(d => d.price).sort((a, b) => a - b), med = prices[Math.floor(prices.length / 2)];
  const pl = provs ? [...provs] : [];
  return `<div class="lhead"><div class="r1"><button class="back glass" data-home aria-label="กลับหน้าหลัก">‹</button><h2 class="lt">${label === "ทั้งหมด" ? "ดีลทั้งหมด" : label}<small>${!provs ? "ทุกจังหวัด" : pl.length === 1 ? pl[0] : pl.length + " จังหวัด"} · ${xs.length} รายการ</small></h2></div>
    <div class="sorts">${SORTS.map(([k, t]) => `<button class="glass" data-sort="${k}" aria-pressed="${st.sort === k}">${t}</button>`).join("")}</div>
    <div class="lstats"><span><b>${xs.length}</b> ดีล</span><span>ถูกสุด <b>${baht(prices[0])}</b></span><span>ราคากลาง <b>${baht(med)}</b></span><span>ใหม่วันนี้ <b>${xs.filter(d => d.isNew).length}</b></span></div></div>
    <div class="lgrid">${xs.map((d, i) => `<article class="lcard glass pressable enter ${d.out ? "out" : ""}" style="--i:${i}" data-open="${esc(d.id)}">${media(d)}${badges(d)}${heart(d)}${d.imgs.length > 1 ? `<span class="pcount" aria-label="${d.imgs.length} รูป">${ICON.photos}${d.imgs.length}</span>` : ""}
      <div class="lbd"><span class="price">${baht(d.price)} ฿${dropped(d) ? `<s>${baht(d.hist[0])}</s>` : ""}</span>${under(d)}<div class="t">${esc(d.title)}</div>${specHtml(d)}
      <div class="lmeta"><span>${ICON.pin}${esc(d.loc || NOLOC)}</span><span>${ICON.clock}${ago(d.first)}</span></div>${warn(d)}</div></article>`).join("")}</div>`;
}
function chips() {
  const pl = provs ? [...provs] : [], label = !provs ? "ทุกจังหวัด" : pl.length === 1 ? pl[0] : `${pl.length} จังหวัด`;
  $("chips").innerHTML = FL.map(([v, t]) => `<button class="chip glass" data-f="${v}" aria-pressed="${st.tab === "deals" && st.f === v}">${t}<small>${base().filter(d => match(d, v)).length}</small></button>`).join("");
  $("provBtn").innerHTML = `${ICON.pin}<span>${esc(label)}</span><span aria-hidden="true">▾</span>`;
}
function view() {
  const xs = items();
  const listMode = st.view === "list";
  document.body.classList.toggle("listmode", listMode);
  $("view").innerHTML = xs.length ? (listMode ? viewList(xs) : viewToday(xs)) : `<div class="empty">${st.tab === "saved" ? "ยังไม่มีดีลที่กด ♡ ไว้<br>เปิดดีลแล้วแตะ ♡ เพื่อเก็บ" : D.length ? (base().length ? "ยังไม่มีดีลในหมวดนี้" : "ยังไม่มีดีลในจังหวัดที่เลือก<br>แตะปุ่มจังหวัดด้านบนเพื่อเลือกเพิ่ม") : "ยังไม่เจอดีลที่ตรงเงื่อนไข<br>ตัวหาจะเฝ้าต่อทุกชั่วโมง"}</div>`;
}
const vt = fn => (document.startViewTransition && !RM) ? document.startViewTransition(fn) : fn();
function pills() { const on = document.querySelector('.tab[aria-selected="true"]'), p = $("ind"); if (on && p) { p.style.left = on.offsetLeft + "px"; p.style.width = on.offsetWidth + "px"; } }
function save() { $("scnt").textContent = saved.size || ""; try { localStorage.setItem("mbd-saved", JSON.stringify([...saved])); } catch (e) {} }

function gallery(d) {
  if (!d.imgs.length) return media(d);
  return `<div class="gtrack" id="gtrack">${d.imgs.map((src, i) => `<button class="gimg" data-zoom="${i}" aria-label="ดูรูปที่ ${i + 1} เต็มจอ"><img src="${esc(src)}" alt="" ${i ? 'loading="lazy"' : ""}></button>`).join("")}</div>
    ${d.imgs.length > 1 ? `<span class="gcount" id="gcount">1/${d.imgs.length}</span><div class="gdots" id="gdots">${d.imgs.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}`;
}
function bindGallery(n) {
  const t = $("gtrack"); if (!t || n < 2) return;
  t.addEventListener("scroll", () => { const i = Math.round(t.scrollLeft / t.clientWidth);
    $("gcount").textContent = `${i + 1}/${n}`; $("gdots").querySelectorAll("i").forEach((d, k) => d.classList.toggle("on", k === i)); }, { passive: true });
}
function zoom(d, start) {
  const z = document.createElement("div"); z.className = "zoom"; z.setAttribute("role", "dialog"); z.setAttribute("aria-label", "รูปเต็มจอ");
  z.innerHTML = `<div class="ztrack">${d.imgs.map(src => `<div class="zslide"><img src="${esc(src)}" alt=""></div>`).join("")}</div><button class="zclose" aria-label="ปิด">✕</button><span class="zcount">${start + 1}/${d.imgs.length}</span>`;
  document.body.append(z);
  const tr = z.querySelector(".ztrack"); tr.scrollLeft = start * tr.clientWidth;
  tr.addEventListener("scroll", () => z.querySelector(".zcount").textContent = `${Math.round(tr.scrollLeft / tr.clientWidth) + 1}/${d.imgs.length}`, { passive: true });
  requestAnimationFrame(() => z.classList.add("on"));
  z.addEventListener("click", e => { if (e.target.closest(".zclose") || e.target.classList.contains("zslide")) { z.classList.remove("on"); setTimeout(() => z.remove(), 250); } });
}
let current = null;
function open(id) {
  const d = D.find(x => x.id === id); if (!d) return;
  const s = $("sheet");
  s.innerHTML = `<div class="grab"></div><div class="gal">${gallery(d)}${heart(d)}</div><div class="body"><div>${price(d)}<div class="t">${esc(d.title)}</div>${warn(d)}</div>
    <div class="facts"><div>รุ่น<b>${d.chip}</b></div><div>จังหวัด<b>${esc(d.loc || NOLOC)}</b></div><div>เจอครั้งแรก<b>${ago(d.first)}ที่แล้ว</b></div><div>เห็นล่าสุด<b>${ago(d.seen)}ที่แล้ว</b></div></div>
    ${d.desc ? `<div class="desc"><h3>รายละเอียดจากผู้ขาย</h3><div class="dtext" id="dtext">${esc(d.desc)}</div>${d.desc.split("\n").length > 7 || d.desc.length > 320 ? `<button class="more" data-more>อ่านเพิ่ม</button>` : ""}</div>` : `<div class="desc empty-desc">ยังไม่ได้อ่านรายละเอียดโพสต์นี้ · กดเปิดประกาศเพื่อดูใน Facebook</div>`}
    ${d.hist.length > 1 ? `<div class="hist"><h3>ประวัติราคา</h3>${spark(d.hist)}<div class="pts">${d.hist.map(x => `<span>${baht(x)}</span>`).join("")}</div></div>` : ""}</div>`;
  $("ctaA").href = d.url; current = d; bindGallery(d.imgs.length);
  const sc = $("scrim"); sc.hidden = false; s.scrollTop = 0;
  requestAnimationFrame(() => { sc.classList.add("on"); s.classList.add("on"); $("cta").classList.add("on"); });
  setTimeout(() => window.mascotReact && mascotReact(d), 450);
}
function openProv() {
  const counts = {}; D.forEach(d => counts[provOf(d)] = (counts[provOf(d)] || 0) + 1);
  const list = [...new Set([...Object.keys(counts).filter(p => p !== NOLOC).sort((x, y) => (counts[y] - counts[x]) || x.localeCompare(y, "th")), NOLOC])];
  $("sheet").innerHTML = `<div class="grab"></div><div class="body"><div class="prov-h"><h3>เลือกจังหวัดที่สนใจ</h3><span><button data-pall>ทั้งหมด</button> · <button data-pnone>ล้าง</button></span></div>
    <p class="prov-sub">เว็บจะแสดงเฉพาะจังหวัดที่ติ๊ก (เริ่มต้น = ทุกจังหวัด) · Telegram เตือนทุกจังหวัด</p>
    <div class="plist">${list.map(p => `<label class="pitem"><input type="checkbox" data-p="${esc(p)}" ${inProv(p) ? "checked" : ""}><span class="box"></span><span class="pn">${esc(p)}</span><small>${counts[p] || 0} ดีล</small></label>`).join("")}</div></div>`;
  $("cta").classList.remove("on");
  const sc = $("scrim"); sc.hidden = false;
  requestAnimationFrame(() => { sc.classList.add("on"); $("sheet").classList.add("on"); });
}
function applyProv() {
  const on = [...document.querySelectorAll("[data-p]")].filter(i => i.checked).map(i => i.dataset.p);
  const all = document.querySelectorAll("[data-p]").length;
  provs = on.length === all ? null : new Set(on);
  try { provs ? localStorage.setItem("mbd-provs2", JSON.stringify(on)) : localStorage.removeItem("mbd-provs2"); } catch (e) {}
  chips(); vt(view);
}
function close() { const sc = $("scrim"); sc.classList.remove("on"); $("sheet").classList.remove("on"); $("cta").classList.remove("on"); setTimeout(() => sc.hidden = true, 350); }

document.addEventListener("click", e => {
  const h = e.target.closest("[data-heart]");
  if (h) { e.stopPropagation(); const id = h.dataset.heart; saved.has(id) ? saved.delete(id) : saved.add(id); h.setAttribute("aria-pressed", saved.has(id)); h.classList.remove("pop"); void h.offsetWidth; if (saved.has(id)) { h.classList.add("pop"); const r = h.getBoundingClientRect(); window.sparkle && sparkle(r.left + r.width / 2, r.top + r.height / 2); window.mascotSay && mascotSay("เก็บไว้ในที่ชอบแล้ว ♥", "happy"); } save(); if (st.tab === "saved") vt(view); return; }
  const zb = e.target.closest("[data-zoom]"); if (zb && current) { zoom(current, +zb.dataset.zoom); return; }
  if (e.target.closest("[data-more]")) { const t = $("dtext"); t.classList.toggle("open"); e.target.closest("[data-more]").textContent = t.classList.contains("open") ? "ย่อ" : "อ่านเพิ่ม"; return; }
  if (e.target.closest("[data-prov]")) { openProv(); return; }
  if (e.target.closest("[data-home]")) { st.view = "home"; st.f = "all"; chips(); vt(view); scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); return; }
  const so = e.target.closest("[data-sort]"); if (so) { st.sort = so.dataset.sort; vt(view); return; }
  if (e.target.closest("[data-pall]")) { document.querySelectorAll("[data-p]").forEach(i => i.checked = true); applyProv(); return; }
  if (e.target.closest("[data-pnone]")) { document.querySelectorAll("[data-p]").forEach(i => i.checked = false); applyProv(); return; }
  const f = e.target.closest("[data-f]");
  if (f) { st.f = f.dataset.f; st.view = (f.dataset.f === "all" && !f.dataset.list) ? "home" : "list"; if (st.tab !== "deals") { st.tab = "deals"; document.querySelectorAll(".tab").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === "deals")); pills(); } chips(); vt(view); document.querySelector(`.chip[data-f="${st.f}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: RM ? "auto" : "smooth" }); return; }
  const t = e.target.closest("[data-tab]");
  if (t) { st.tab = t.dataset.tab; st.view = st.tab === "saved" ? "list" : "home"; st.f = "all"; document.querySelectorAll(".tab").forEach(b => b.setAttribute("aria-selected", b === t)); pills(); chips(); vt(view); scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); return; }
  const o = e.target.closest("[data-open]");
  if (o) { open(o.dataset.open); return; }
  if (e.target.id === "scrim") close();
});
addEventListener("keydown", e => { if (e.key === "Escape") close(); });
document.addEventListener("change", e => { if (e.target.matches("[data-p]")) applyProv(); });
(() => { const s = $("sheet"); let y0 = null;
  s.addEventListener("touchstart", e => { if (s.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  s.addEventListener("touchmove", e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) { s.style.transition = "none"; s.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  s.addEventListener("touchend", e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; s.style.transition = ""; s.style.transform = ""; y0 = null; if (dy > 110) close(); }); })();
const cb = $("chipbar");
addEventListener("scroll", () => cb.classList.toggle("stuck", cb.getBoundingClientRect().top <= 2), { passive: true });
addEventListener("resize", pills);

/* ---- status + countdown to the next scan ---- */
function tickClock() {
  const next = Date.parse(STATUS.next_run || "");
  const box = $("status");
  if (!next) return;
  let left = Math.round((next - Date.now()) / 1000);
  if (left <= 0) { box.classList.add("scanning"); $("clkL").textContent = "รอบใหม่"; $("mm").textContent = "สแกน"; $("ss").textContent = "…"; $("prg").style.setProperty("--off", "0"); return; }
  box.classList.remove("scanning"); $("clkL").textContent = "สแกนรอบหน้าใน";
  const m = Math.floor(left / 60), sec = left % 60, ss = $("ss");
  $("mm").textContent = String(m).padStart(2, "0");
  ss.textContent = String(sec).padStart(2, "0"); ss.classList.remove("tick"); void ss.offsetWidth; ss.classList.add("tick");
  $("prg").style.setProperty("--off", (125.66 * Math.min(1, left / 3600)).toFixed(2));
}
function renderStatus() {
  const box = $("status"), last = Date.parse(STATUS.last_run || "");
  const nNew = D.filter(d => d.isNew).length;
  if (STATUS.fb_paused) { box.classList.add("paused"); $("stH").textContent = "Facebook ขอยืนยันตัวตน — ตัวหาหยุดพัก"; }
  else $("stH").textContent = "ตัวหาทำงานปกติ";
  $("stD").innerHTML = last ? `สแกนล่าสุด <b>${new Date(last).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</b> · ดีลใหม่ ${nNew}` : "";
  tickClock();
}
setInterval(tickClock, 1000);

async function load() {
  try {
    const r = await fetch("data.json?t=" + Date.now(), { cache: "no-store" });
    const data = await r.json();
    NOW = Date.now();
    STATUS = data.status || {};
    D = dedupe((data.items || []).map(normalize));
    chips(); save(); view(); renderStatus(); requestAnimationFrame(pills);
    window.mascotHello && mascotHello();
  } catch (e) {
    $("view").innerHTML = `<div class="empty err">โหลดข้อมูลไม่ได้ ลองดึงหน้าลงเพื่อรีเฟรช</div>`;
  }
}
// pull fresh data when the app comes back to the foreground
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
load();
