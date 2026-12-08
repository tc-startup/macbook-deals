// ฮูกเฝ้าดีล — มาสคอตของแอป: ทักทาย, ดีใจเมื่อเจอดีล, ตกใจเมื่อราคาผิดปกติ, หลับตอนกลางคืน
(() => {
  const owl = document.getElementById("mascot"), bubble = document.getElementById("bubble");
  if (!owl || !bubble) return;
  const night = () => { const h = new Date().getHours(); return h >= 23 || h < 7; };
  let moodTimer, bubbleTimer;

  function setMood(m, ms) {
    clearTimeout(moodTimer);
    owl.dataset.mood = m;
    if (ms) moodTimer = setTimeout(() => owl.dataset.mood = night() ? "sleep" : "normal", ms);
  }
  function say(text, ms = 3200) {
    bubble.innerHTML = text;
    bubble.classList.add("on");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove("on"), ms);
  }
  window.mascotSay = (text, mood) => { say(text, 2000); if (mood) setMood(mood === "happy" ? "happy" : mood, 1400); };

  window.mascotHello = () => {
    if (window._owlGreeted) return;
    window._owlGreeted = true;
    const m1 = typeof best === "function" ? best("M1") : null;
    setTimeout(() => {
      if (night()) { setMood("sleep"); say("ดึกแล้ว ฮูกเฝ้าเงียบๆ นะ 🌙<br>เจออะไรจะบอกตอนเช้า", 4200); return; }
      setMood("happy", 1600);
      say(m1 ? `ฮู้! วันนี้ M1 ถูกสุด <b>${baht(m1.price)}</b> บาท` : "ฮู้! ฮูกเฝ้าดีลให้อยู่นะ", 4200);
    }, 900);
  };

  window.mascotReact = d => {
    if (d.flags.includes("suspicious_low")) { setMood("shock", 2800); say("ฮู้? ราคานี้ไม่ปกตินะ<br>ระวังโดนหลอก 😰", 3600); }
    else if (d.hist.length > 1 && d.price < d.hist[0]) { setMood("happy", 1600); say(`ลดไปแล้ว <b>${baht(d.hist[0] - d.price)}</b> บาท! 🔻`); }
    else if (d.flags.includes("maybe_chip")) { say("ถามผู้ขายก่อนนะว่าเป็นชิปอะไร ❓", 2600); }
  };

  window.sparkle = (x, y) => {
    if (RM) return;
    for (let i = 0; i < 14; i++) {
      const p = document.createElement("i");
      p.className = "spark"; p.style.left = x + "px"; p.style.top = y + "px";
      p.style.background = ["oklch(0.66 0.23 15)", "oklch(0.85 0.15 80)", "#fff"][i % 3];
      document.body.append(p);
      const a = i / 14 * Math.PI * 2, v = 30 + Math.random() * 30;
      p.animate([{ transform: "translate(-50%,-50%) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * v - 3}px,${Math.sin(a) * v - 3}px) scale(0)`, opacity: 0 }],
        { duration: 600, easing: "cubic-bezier(.22,1,.36,1)" }).onfinish = () => p.remove();
    }
  };

  const LINES = [
    () => { const b = best("M1"); return b ? `M1 ตัวที่ถูกสุดต่ำกว่างบ <b>${baht(13000 - b.price)}</b> บาท 👀` : "ยังไม่เจอ M1 ในงบ เดี๋ยวฮูกเฝ้าต่อ"; },
    () => `เปิดแอปมาเจอดีลใหม่ <b>${D.filter(d => d.isNew).length}</b> ตัว`,
    () => `อีก <b>${$("mm").textContent}</b> นาทีฮูกจะบินไปส่องรอบใหม่`,
    () => "แตะ ♡ เก็บตัวที่ชอบไว้ได้นะ",
    () => "แตะปุ่มจังหวัดด้านบนเพื่อเลือกจังหวัดที่สนใจได้",
  ];
  let li = 0;
  owl.addEventListener("click", () => {
    if (owl.dataset.mood === "sleep") { setMood("normal"); say("ฮู้… ตื่นแล้วๆ 😪", 1800); return; }
    if (!RM) { const sw = document.createElement("div"); sw.className = "sweep"; document.body.append(sw); setTimeout(() => sw.remove(), 1400); }
    say("ขอส่องแป๊บ… 🔍", 1200);
    setTimeout(() => { setMood("happy", 1500); say(LINES[li++ % LINES.length]()); }, 1250);
  });

  // eyes follow the finger/pointer a little
  const pupils = owl.querySelectorAll(".m-normal");
  addEventListener("pointermove", e => {
    const r = owl.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const k = Math.min(1, Math.hypot(dx, dy) / 300), n = Math.hypot(dx, dy) || 1;
    pupils.forEach(p => p.setAttribute("transform", `translate(${(dx / n) * 2.5 * k} ${(dy / n) * 2 * k})`));
  }, { passive: true });

  if (night()) setMood("sleep");
})();
