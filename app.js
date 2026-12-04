/* Beyond the Experience · Sürpriz Çekiliş çarkı
 * Katılımcı listesi yalnızca tarayıcıda (localStorage) tutulur. */
(() => {
  "use strict";

  const STORE_KEY = "bte-cekilis-v1";
  const COLORS = ["#FF7A1A", "#4FE0C0", "#B9A2FF", "#F4F1EA"];
  const NAVY = "#0E1726";
  const LABEL_LIMIT = 80;        // bundan fazla kişide dilimlere isim yazılmaz
  const SPIN_MS = 9000;

  const $ = (id) => document.getElementById(id);
  const els = {
    wheel: $("wheel"), spinBtn: $("spinBtn"), count: $("count"), count2: $("count2"),
    ticker: $("ticker"), pointer: $("pointer"), emptyMsg: $("emptyMsg"), hint: $("hint"),
    winner: $("winner"), winnerName: $("winnerName"), closeWinner: $("closeWinner"), redraw: $("redraw"),
    confetti: $("confetti"), panel: $("panel"), panelBtn: $("panelBtn"), panelClose: $("panelClose"),
    drop: $("drop"), fileInput: $("fileInput"), csvMap: $("csvMap"), csvInfo: $("csvInfo"),
    colSelect: $("colSelect"), csvPreview: $("csvPreview"), csvAdd: $("csvAdd"), csvCancel: $("csvCancel"),
    manualForm: $("manualForm"), manualInput: $("manualInput"), status: $("status"),
    list: $("list"), clearBtn: $("clearBtn"), lastWinner: $("lastWinner"),
    soundBtn: $("soundBtn"), fsBtn: $("fsBtn"), skyline: $("skyline"),
  };

  /* ---------------- Durum ---------------- */
  const CFG = Object.assign({ formUrl: "", syncUrl: "", syncEveryMs: 12000 }, window.BTE_CONFIG || {});
  // excluded: elle çıkarılan ya da "salonda yok" denen kişiler; canlı senkron bunları geri eklemez
  let state = { names: [], lastWinner: null, sound: true, excluded: [], formUrl: null, syncUrl: null, showQr: true };
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE_KEY)) || {}); } catch (_) {}
  if (!Array.isArray(state.excluded)) state.excluded = [];
  const formUrl = () => (state.formUrl ?? CFG.formUrl ?? "").trim();
  const syncUrl = () => (state.syncUrl ?? CFG.syncUrl ?? "").trim();
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  let rotation = 0;              // radyan, saat yönünde artar
  let spinning = false;
  let lastTickIndex = -1;

  /* ---------------- İsim yardımcıları ---------------- */
  const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
  const key = (s) => clean(s).toLocaleUpperCase("tr");
  const titleCase = (s) => clean(s).split(" ").map((w) =>
    w.split("-").map((p) => p ? p.charAt(0).toLocaleUpperCase("tr") + p.slice(1).toLocaleLowerCase("tr") : p).join("-")
  ).join(" ");

  function addNames(list, opts = {}) {
    const res = { added: 0, dup: 0, empty: 0, skipped: 0, addedNames: [], blocked: false };
    if (spinning) { res.blocked = true; return res; }   // dönerken liste değişirse kazanan kayar
    const seen = new Set(state.names.map(key));
    const excluded = new Set(state.excluded);
    for (const raw of list) {
      const n = titleCase(raw);
      if (!n) { res.empty++; continue; }
      const k = key(n);
      if (opts.fromSync && excluded.has(k)) { res.skipped++; continue; }
      if (!opts.fromSync && excluded.has(k)) { excluded.delete(k); }   // elle geri eklendi
      if (seen.has(k)) { res.dup++; continue; }
      seen.add(k); state.names.push(n); res.added++; res.addedNames.push(n);
    }
    state.excluded = [...excluded];
    if (res.added || !opts.fromSync) { save(); render(); }
    return res;
  }

  function exclude(name) {
    const k = key(name);
    if (!state.excluded.includes(k)) state.excluded.push(k);
  }

  function removeName(i) {
    if (spinning) { setStatus("Çark dönerken liste değiştirilemez.", true); return; }
    const [n] = state.names.splice(i, 1);
    if (n) exclude(n);
    save(); render();
  }

  function setStatus(msg, err = false) {
    els.status.textContent = msg;
    els.status.classList.toggle("err", err);
  }

  /* ---------------- CSV ---------------- */
  function detectDelimiter(text) {
    const line = text.split(/\r?\n/)[0] || "";
    let inQ = false; const c = { ",": 0, ";": 0, "\t": 0 };
    for (const ch of line) { if (ch === '"') inQ = !inQ; else if (!inQ && ch in c) c[ch]++; }
    return Object.entries(c).sort((a, b) => b[1] - a[1])[0][1] > 0
      ? Object.entries(c).sort((a, b) => b[1] - a[1])[0][0] : ",";
  }

  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    const d = detectDelimiter(text);
    const rows = []; let row = []; let f = ""; let q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += ch;
      } else if (ch === '"') q = true;
      else if (ch === d) { row.push(f); f = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(f); f = ""; rows.push(row); row = [];
      } else f += ch;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    return rows.filter((r) => r.some((c) => clean(c) !== ""));
  }

  const norm = (h) => clean(h).toLocaleLowerCase("tr").replace(/[?:*]/g, "").trim();
  const EXCLUDE = /(e-?posta|mail|zaman|tarih|timestamp|telefon|tel\b|numara|no\b|bölüm|fakülte|sınıf|okul|üniversite|kullanıcı adı|username)/;

  function guessColumns(header) {
    const h = header.map(norm);
    const full = h.findIndex((x) => !EXCLUDE.test(x) &&
      (/(ad|isim)\s*[-/,]?\s*(ve\s+)?(soyad|soyisim)/.test(x) || /full\s*name|name\s*surname|ad\s*soyad/.test(x)));
    const last = h.findIndex((x) => !EXCLUDE.test(x) && /(soyad|soyisim|surname|last\s*name)/.test(x));
    const first = h.findIndex((x, i) => i !== last && !EXCLUDE.test(x) &&
      /^(ad|adı|adınız|isim|isminiz|ismin|adın|first\s*name|name|ad\s*\(.*\))$/.test(x));
    const loose = h.findIndex((x) => !EXCLUDE.test(x) && /(isim|ad\b|adı|adınız|name)/.test(x));
    return { full, first, last, loose };
  }

  let csv = null; // { header, body }

  /* ---------------- XLSX (Excel) ---------------- */
  async function unzip(buf, want) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("zip okunamadı");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const out = {};
    const dec = new TextDecoder();
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (!want(name)) continue;
      const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      const data = u8.subarray(start, start + csize);
      let bytes;
      if (method === 0) bytes = data;
      else if (method === 8) {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      } else continue;
      out[name] = dec.decode(bytes);
    }
    return out;
  }

  const colIndex = (ref) => {
    const m = /^([A-Z]+)/.exec(ref || ""); if (!m) return -1;
    let n = 0; for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  };

  async function parseXLSX(buf) {
    const files = await unzip(buf, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
    const sheets = Object.keys(files).filter((n) => n.startsWith("xl/worksheets/"))
      .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    if (!sheets.length) throw new Error("çalışma sayfası yok");
    const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
    const textOf = (el) => Array.from(el.getElementsByTagNameNS("*", "t")).map((t) => t.textContent).join("");
    const shared = files["xl/sharedStrings.xml"]
      ? Array.from(xml(files["xl/sharedStrings.xml"]).getElementsByTagNameNS("*", "si")).map(textOf) : [];
    const doc = xml(files[sheets[0]]);
    const rows = [];
    for (const r of doc.getElementsByTagNameNS("*", "row")) {
      const row = [];
      let next = 0;
      for (const c of r.getElementsByTagNameNS("*", "c")) {
        let ci = colIndex(c.getAttribute("r")); if (ci < 0) ci = next;
        next = ci + 1;
        const t = c.getAttribute("t");
        const v = c.getElementsByTagNameNS("*", "v")[0];
        let val = "";
        if (t === "s") val = v ? (shared[parseInt(v.textContent, 10)] ?? "") : "";
        else if (t === "inlineStr") val = textOf(c);
        else val = v ? v.textContent : "";
        row[ci] = val;
      }
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = "";
      rows.push(row);
    }
    return rows.filter((r) => r.some((x) => clean(x) !== ""));
  }

  async function readFile(file) {
    const buf = await file.arrayBuffer();
    const head = new Uint8Array(buf.slice(0, 4));
    let rows;
    if (head[0] === 0x50 && head[1] === 0x4B) {           // "PK": xlsx (zip)
      try { rows = await parseXLSX(buf); }
      catch (e) { setStatus("Excel dosyası okunamadı (" + e.message + "). Formdan CSV olarak indirmeyi deneyin.", true); return; }
    } else if (head[0] === 0xD0 && head[1] === 0xCF) {
      setStatus("Eski .xls biçimi desteklenmiyor. Dosyayı .xlsx ya da .csv olarak kaydedin.", true); return;
    } else {
      let text;
      if ((head[0] === 0xFF && head[1] === 0xFE) || (head[0] === 0xFE && head[1] === 0xFF)) {
        text = new TextDecoder(head[0] === 0xFF ? "utf-16le" : "utf-16be").decode(buf);
      } else {
        text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("�")) {
          try { text = new TextDecoder("windows-1254").decode(buf); } catch (_) {}
        }
      }
      rows = parseCSV(text);
    }
    if (rows.length < 1) { setStatus("Dosya boş görünüyor.", true); return; }
    const header = rows[0], body = rows.slice(1);
    csv = { header, body };

    const g = guessColumns(header);
    els.colSelect.innerHTML = "";
    const opt = (value, label) => { const o = document.createElement("option"); o.value = value; o.textContent = label; els.colSelect.appendChild(o); };
    if (g.first >= 0 && g.last >= 0 && g.full < 0) opt(`${g.first}+${g.last}`, `${clean(header[g.first])} + ${clean(header[g.last])} (birleştir)`);
    header.forEach((h, i) => opt(String(i), `${i + 1}. sütun · ${clean(h) || "(başlıksız)"}`));
    opt("nohdr", "İlk satır başlık değil (1. sütun)");

    let pick = g.full >= 0 ? String(g.full)
      : (g.first >= 0 && g.last >= 0) ? `${g.first}+${g.last}`
      : g.loose >= 0 ? String(g.loose) : (header.length === 1 ? "0" : "");
    if (pick) els.colSelect.value = pick;
    else els.colSelect.selectedIndex = 0;

    els.csvInfo.textContent = `${file.name} · ${body.length} yanıt, ${header.length} sütun` +
      (pick ? " · isim sütunu otomatik seçildi, kontrol edin." : " · isim sütununu seçin.");
    els.csvMap.hidden = false;
    updatePreview();
  }

  function csvNames() {
    if (!csv) return [];
    const v = els.colSelect.value;
    if (v === "nohdr") return [csv.header, ...csv.body].map((r) => r[0]);
    if (v.includes("+")) {
      const [a, b] = v.split("+").map(Number);
      return csv.body.map((r) => `${r[a] ?? ""} ${r[b] ?? ""}`);
    }
    const i = Number(v);
    return csv.body.map((r) => r[i]);
  }

  function updatePreview() {
    const n = csvNames().map(clean).filter(Boolean);
    els.csvPreview.textContent = n.length ? `Önizleme: ${n.slice(0, 4).map(titleCase).join(" · ")}${n.length > 4 ? " …" : ""}` : "Bu sütunda isim yok.";
  }

  /* ---------------- Liste görünümü ---------------- */
  function renderList() {
    els.list.innerHTML = "";
    const frag = document.createDocumentFragment();
    state.names.forEach((n, i) => {
      const li = document.createElement("li");
      const div = document.createElement("div");
      const sp = document.createElement("span"); sp.textContent = n; sp.title = n;
      const b = document.createElement("button"); b.type = "button"; b.textContent = "✕"; b.title = "Çıkar";
      b.addEventListener("click", () => removeName(i));
      div.append(sp, b); li.append(div); frag.append(li);
    });
    els.list.append(frag);
  }

  function render() {
    const n = state.names.length;
    els.count.textContent = n;
    els.count2.textContent = n;
    els.spinBtn.disabled = n === 0 || spinning;
    els.emptyMsg.hidden = n > 0;
    document.querySelector(".hub").hidden = n === 0;
    els.lastWinner.textContent = state.lastWinner ? `Son kazanan: ${state.lastWinner}` : "";
    els.soundBtn.textContent = state.sound ? "♪ Ses: açık" : "♪ Ses: kapalı";
    renderList();
    drawWheel();
    if (!spinning) els.ticker.innerHTML = "&nbsp;";
  }

  /* ---------------- Çark ---------------- */
  const ctx = els.wheel.getContext("2d");
  let W = 0;

  function sizeCanvas() {
    const r = els.wheel.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = Math.round(r.width * dpr);
    els.wheel.width = W; els.wheel.height = W;
    drawWheel();
  }

  function sliceColors(n) {
    const c = [];
    for (let i = 0; i < n; i++) {
      let col = COLORS[i % 4];
      if (i === n - 1 && n > 1 && col === c[0]) col = COLORS.find((x) => x !== c[0] && x !== c[i - 1]);
      c.push(col);
    }
    return c;
  }

  function fitText(text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return t.trimEnd() + "…";
  }

  function drawWheel() {
    if (!W) return;
    const names = state.names;
    const n = names.length;
    const c = W / 2, R = W / 2 - W * 0.02;
    ctx.clearRect(0, 0, W, W);

    // dış halka
    ctx.beginPath(); ctx.arc(c, c, R + W * 0.016, 0, Math.PI * 2);
    ctx.fillStyle = "#1E2C47"; ctx.fill();

    if (n === 0) {
      ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.fillStyle = "#15223A"; ctx.fill();
      ctx.setLineDash([W * 0.012, W * 0.012]);
      ctx.strokeStyle = "#33415C"; ctx.lineWidth = W * 0.004; ctx.stroke(); ctx.setLineDash([]);
      return;
    }

    const seg = (Math.PI * 2) / n;
    const colors = sliceColors(n);
    for (let i = 0; i < n; i++) {
      const a0 = rotation + i * seg - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(c, c);
      ctx.arc(c, c, R, a0, a0 + seg);
      ctx.closePath();
      ctx.fillStyle = colors[i]; ctx.fill();
      if (n > 1 && n <= 240) { ctx.strokeStyle = NAVY; ctx.lineWidth = Math.max(1, W * (n > 80 ? 0.0012 : 0.003)); ctx.stroke(); }
    }

    if (n <= LABEL_LIMIT) {
      const fs = Math.max(W * 0.014, Math.min(W * 0.042, R * seg * 0.5));
      ctx.font = `${n > 40 ? 600 : 700} ${fs}px Manrope, sans-serif`;
      ctx.fillStyle = NAVY; ctx.textBaseline = "middle"; ctx.textAlign = "right";
      const maxW = R * 0.7;
      for (let i = 0; i < n; i++) {
        const mid = rotation + (i + 0.5) * seg - Math.PI / 2;
        ctx.save();
        ctx.translate(c, c);
        const label = fitText(names[i], maxW);
        if (Math.cos(mid) < -0.001) {        // sol yarı: ters görünmesin
          ctx.rotate(mid + Math.PI); ctx.textAlign = "left";
          ctx.fillText(label, -(R - W * 0.03), 0);
          ctx.textAlign = "right";
        } else {
          ctx.rotate(mid);
          ctx.fillText(label, R - W * 0.03, 0);
        }
        ctx.restore();
      }
    }

    // dış nokta süsleri
    ctx.fillStyle = "#F4F1EA";
    const dots = 24;
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c + Math.cos(a) * (R + W * 0.008), c + Math.sin(a) * (R + W * 0.008), W * 0.0045, 0, Math.PI * 2);
      ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  const TAU = Math.PI * 2;
  const mod = (a, m) => ((a % m) + m) % m;
  const indexAtPointer = () => {
    const n = state.names.length;
    if (!n) return -1;
    return Math.floor(mod(-rotation, TAU) / (TAU / n)) % n;
  };

  function randInt(max) { // tarafsız
    const a = new Uint32Array(1), lim = Math.floor(0x100000000 / max) * max;
    do crypto.getRandomValues(a); while (a[0] >= lim);
    return a[0] % max;
  }
  const rand01 = () => randInt(1e6) / 1e6;

  /* ---------------- Ses ---------------- */
  let audio = null;
  function tickSound() {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
      o.type = "triangle"; o.frequency.value = 1500;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.05);
    } catch (_) {}
  }
  function fanfare() {
    if (!state.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = t0 + i * 0.12;
        o.type = "square"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 3 ? 0.7 : 0.2));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.8);
      });
    } catch (_) {}
  }

  /* ---------------- Çevirme ---------------- */
  function spin() {
    const n = state.names.length;
    if (spinning || n === 0) return;
    if (audio && audio.state === "suspended") audio.resume();
    spinning = true; render();
    els.hint.textContent = "Çark dönüyor…";

    const w = randInt(n);
    const seg = TAU / n;
    const f = 0.15 + rand01() * 0.7;                 // dilim içinde rastgele nokta, kenarlardan uzak
    const target = mod(TAU - (w + f) * seg, TAU);    // bu açıda imleç w dilimini gösterir
    const turns = 6 + randInt(3);
    const start = rotation;
    const delta = mod(target - mod(start, TAU), TAU) + turns * TAU;
    const t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    lastTickIndex = indexAtPointer();

    function frame(now) {
      const t = Math.min(1, (now - t0) / SPIN_MS);
      rotation = start + delta * ease(t);
      drawWheel();
      const idx = indexAtPointer();
      if (idx !== lastTickIndex) {
        lastTickIndex = idx;
        els.ticker.textContent = state.names[idx];
        if (n > 1) {
          tickSound();
          els.pointer.classList.remove("tick"); void els.pointer.offsetWidth; els.pointer.classList.add("tick");
        }
      }
      if (t < 1) requestAnimationFrame(frame);
      else finish(w);
    }
    requestAnimationFrame(frame);
  }

  function finish(w) {
    rotation = mod(rotation, TAU);
    const idx = indexAtPointer();
    if (idx !== w) console.warn("İmleç ile kazanan uyuşmuyor", idx, w);
    const name = state.names[idx];
    els.ticker.textContent = name;
    state.lastWinner = name; save();
    setTimeout(() => showWinner(name), 450);
  }

  function showWinner(name) {
    els.winnerName.textContent = name;
    els.winnerName.classList.toggle("long", name.length > 22);
    els.winner.hidden = false;
    fanfare();
    startConfetti();
    els.closeWinner.focus();
  }

  function closeWinner() {
    els.winner.hidden = true;
    stopConfetti();
    spinning = false;
    els.hint.textContent = "Boşluk tuşu ile de çevirebilirsiniz";
    render();
  }

  function redraw() {
    const name = els.winnerName.textContent;
    const i = state.names.findIndex((x) => key(x) === key(name));
    if (i >= 0) state.names.splice(i, 1);
    exclude(name);
    state.lastWinner = null; save();
    closeWinner();
    if (state.names.length) setTimeout(spin, 350);
  }

  /* ---------------- Konfeti ---------------- */
  let confettiRAF = 0;
  function startConfetti() {
    const cv = els.confetti, cx = cv.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const cols = ["#FF7A1A", "#4FE0C0", "#B9A2FF", "#F4F1EA"];
    const P = Array.from({ length: 260 }, () => ({
      x: Math.random() * cv.width, y: -Math.random() * cv.height * 0.8,
      w: (6 + Math.random() * 8) * dpr, h: (10 + Math.random() * 10) * dpr,
      vy: (2 + Math.random() * 4) * dpr, vx: (Math.random() - 0.5) * 2 * dpr,
      r: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.25, c: cols[Math.floor(Math.random() * 4)],
    }));
    const t0 = performance.now();
    (function loop(now) {
      cx.clearRect(0, 0, cv.width, cv.height);
      const recycle = now - t0 < 6000;
      for (const p of P) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if (p.y > cv.height + 20 && recycle) { p.y = -20; p.x = Math.random() * cv.width; }
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r);
        cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.3)) + 2);
        cx.restore();
      }
      confettiRAF = requestAnimationFrame(loop);
    })(t0);
  }
  function stopConfetti() { cancelAnimationFrame(confettiRAF); const cv = els.confetti; cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); }

  /* ---------------- Şehir silüeti ---------------- */
  function buildSkyline() {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const NS = "http://www.w3.org/2000/svg";
    let x = -20, out = "";
    while (x < 1940) {
      const w = 60 + rnd() * 110, h = 60 + rnd() * 170;
      const fill = rnd() > 0.5 ? "#16233A" : "#1A2944";
      out += `<rect x="${x.toFixed(1)}" y="${(260 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" stroke="#0E1726" stroke-width="3"/>`;
      for (let wy = 260 - h + 14; wy < 250; wy += 22) {
        for (let wx = x + 12; wx < x + w - 14; wx += 20) {
          if (rnd() > 0.86) out += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="9" height="11" fill="#FF7A1A" opacity="${(0.18 + rnd() * 0.25).toFixed(2)}"/>`;
        }
      }
      x += w + rnd() * 8;
    }
    els.skyline.innerHTML = out;
    void NS;
  }

  /* ---------------- QR ---------------- */
  const qrEls = { card: $("qrCard"), box: $("qr"), toggle: $("qrToggle") };
  let qrFor = null;
  function renderQR() {
    const url = formUrl();
    const show = !!url && state.showQr && typeof window.qrcode === "function";
    qrEls.card.hidden = !show;
    qrEls.toggle.checked = !!state.showQr;
    if (!show || qrFor === url) return;
    const qr = window.qrcode(0, "M");
    qr.addData(url); qr.make();
    const m = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    qrEls.box.innerHTML = `<svg viewBox="-2 -2 ${m + 4} ${m + 4}" shape-rendering="crispEdges" role="img" aria-label="Çekiliş formu QR kodu"><rect x="-2" y="-2" width="${m + 4}" height="${m + 4}" fill="#fff"/><path d="${d}" fill="#0E1726"/></svg>`;
    qrFor = url;
  }

  /* ---------------- Canlı senkron (Apps Script) ---------------- */
  const live = { el: $("live"), text: $("liveText"), info: $("syncInfo"), toast: $("toast") };
  let sync = { ok: null, at: 0, total: 0, err: "" };
  let syncBusy = false, syncTimer = 0, toastTimer = 0;

  const hhmm = (t) => new Date(t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  function renderSync() {
    const on = !!syncUrl();
    live.el.hidden = !on;
    if (!on) { live.info.textContent = "Canlı senkron kapalı. Adres girilirse form yanıtları otomatik eklenir."; return; }
    live.el.classList.toggle("bad", sync.ok === false);
    live.text.textContent = sync.ok === false ? "BAĞLANTI YOK" : "CANLI";
    live.info.textContent = sync.ok === null ? "İlk senkron bekleniyor…"
      : sync.ok ? `Son senkron ${hhmm(sync.at)} · formda ${sync.total} yanıt · ${state.excluded.length} kişi çıkarılmış (geri eklenmez)`
      : `Son deneme ${hhmm(sync.at)} başarısız: ${sync.err}. Mevcut liste korunuyor.`;
  }

  function showToast(names) {
    if (!names.length) return;
    live.toast.textContent = names.length === 1 ? `+1 · ${names[0]} katıldı` : `+${names.length} yeni katılımcı`;
    live.toast.hidden = false;
    live.toast.classList.remove("show"); void live.toast.offsetWidth; live.toast.classList.add("show");
    els.count.parentElement.classList.remove("bump"); void els.count.offsetWidth; els.count.parentElement.classList.add("bump");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { live.toast.hidden = true; }, 4500);
  }

  async function syncNow(manual = false) {
    const url = syncUrl();
    if (!url || syncBusy) return;
    if (spinning) { if (manual) setStatus("Çark dönerken senkron yapılmaz.", true); return; }
    syncBusy = true;
    try {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 10000);
      const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store", signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const data = JSON.parse(await r.text());
      if (data && data.error) throw new Error(data.error);
      const list = Array.isArray(data) ? data : data && data.names;
      if (!Array.isArray(list)) throw new Error("beklenmeyen yanıt");
      if (spinning) return;                         // istek sürerken çark döndüyse bu turu atla
      const res = addNames(list, { fromSync: true });
      sync = { ok: true, at: Date.now(), total: list.length, err: "" };
      if (!els.panel.hidden || !manual) showToast(res.addedNames);
      if (manual) setStatus(res.added ? `${res.added} yeni kişi eklendi.` : "Yeni yanıt yok.");
    } catch (e) {
      sync = { ok: false, at: Date.now(), total: sync.total, err: e.name === "AbortError" ? "zaman aşımı" : (e.message || "hata") };
      if (manual) setStatus("Senkron başarısız: " + sync.err, true);
    } finally {
      syncBusy = false;
      renderSync();
    }
  }

  function restartSync() {
    clearInterval(syncTimer);
    renderSync();
    if (syncUrl()) { syncNow(); syncTimer = setInterval(() => syncNow(false), Math.max(5000, CFG.syncEveryMs || 12000)); }
  }

  $("formUrlInput").value = formUrl();
  $("syncUrlInput").value = syncUrl();
  $("liveSave").addEventListener("click", () => {
    const f = clean($("formUrlInput").value), s = clean($("syncUrlInput").value);
    if (s && !/^https:\/\/script\.google(usercontent)?\.com\//.test(s)) { setStatus("Senkron adresi https://script.google.com/macros/s/…/exec biçiminde olmalı.", true); return; }
    if (f && !/^https?:\/\//.test(f)) { setStatus("Form linki http(s):// ile başlamalı.", true); return; }
    state.formUrl = f === CFG.formUrl ? null : f;
    state.syncUrl = s === CFG.syncUrl ? null : s;
    save(); renderQR(); restartSync();
    setStatus("Ayarlar kaydedildi.");
  });
  $("syncNowBtn").addEventListener("click", () => syncNow(true));
  const toggleQr = () => { state.showQr = !state.showQr; save(); renderQR(); };
  qrEls.toggle.addEventListener("change", () => { state.showQr = qrEls.toggle.checked; save(); renderQR(); });

  /* ---------------- Panel, tuşlar ---------------- */
  const openPanel = (open) => {
    els.panel.hidden = !open;
    if (open) setTimeout(() => els.manualInput.focus(), 30);
  };

  els.panelBtn.addEventListener("click", () => openPanel(els.panel.hidden));
  els.panelClose.addEventListener("click", () => openPanel(false));
  $("editBtn").addEventListener("click", () => openPanel(true));
  els.spinBtn.addEventListener("click", spin);
  els.closeWinner.addEventListener("click", closeWinner);
  els.redraw.addEventListener("click", redraw);

  els.manualForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = els.manualInput.value;
    if (!clean(v)) return;
    const r = addNames([v]);
    if (r.blocked) { setStatus("Çark dönerken ekleme yapılamaz.", true); return; }
    setStatus(r.added ? `Eklendi: ${titleCase(v)}` : `Zaten listede: ${titleCase(v)}`, !r.added);
    els.manualInput.value = "";
    els.list.lastElementChild?.scrollIntoView({ block: "nearest" });
  });

  els.fileInput.addEventListener("change", () => { const f = els.fileInput.files[0]; if (f) readFile(f); els.fileInput.value = ""; });
  ["dragenter", "dragover"].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((t) => els.drop.addEventListener(t, (e) => { e.preventDefault(); els.drop.classList.remove("over"); }));
  els.drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) readFile(f); });
  // panel dışına bırakılan dosyalar sayfayı terk etmesin
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f && !els.drop.contains(e.target)) { openPanel(true); readFile(f); } });

  els.colSelect.addEventListener("change", updatePreview);
  els.csvCancel.addEventListener("click", () => { csv = null; els.csvMap.hidden = true; });
  els.csvAdd.addEventListener("click", () => {
    const r = addNames(csvNames());
    if (r.blocked) { setStatus("Çark dönerken ekleme yapılamaz.", true); return; }
    setStatus(`${r.added} kişi eklendi` + (r.dup ? ` · ${r.dup} tekrar atlandı` : "") + (r.empty ? ` · ${r.empty} boş satır atlandı` : "") + ".");
    csv = null; els.csvMap.hidden = true;
  });

  let clearTimer = 0;
  els.clearBtn.addEventListener("click", () => {
    if (!els.clearBtn.classList.contains("armed")) {
      els.clearBtn.classList.add("armed"); els.clearBtn.textContent = "Emin misiniz? Tekrar tıklayın";
      clearTimeout(clearTimer);
      clearTimer = setTimeout(() => { els.clearBtn.classList.remove("armed"); els.clearBtn.textContent = "Listeyi temizle"; }, 3000);
      return;
    }
    clearTimeout(clearTimer);
    els.clearBtn.classList.remove("armed"); els.clearBtn.textContent = "Listeyi temizle";
    if (spinning) { setStatus("Çark dönerken liste değiştirilemez.", true); return; }
    state.names = []; state.excluded = []; state.lastWinner = null; save(); render();
    setStatus(syncUrl() ? "Liste temizlendi. Canlı senkron açık: form yanıtları birazdan yeniden yüklenecek." : "Liste temizlendi.");
    if (syncUrl()) syncNow(true);
  });

  els.soundBtn.addEventListener("click", () => { state.sound = !state.sound; save(); render(); });
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  els.fsBtn.addEventListener("click", toggleFs);

  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
    if (e.key === "Escape") {
      if (!els.winner.hidden) closeWinner(); else if (!els.panel.hidden) openPanel(false);
      return;
    }
    if (typing) return;
    if (e.code === "Space" || e.key === "Enter") {
      if (!els.winner.hidden) { if (e.code === "Space") { e.preventDefault(); closeWinner(); } return; }
      if (document.activeElement && document.activeElement.tagName === "BUTTON" && e.key === "Enter") return;
      e.preventDefault(); spin();
    } else if (e.key === "f" || e.key === "F") toggleFs();
    else if (e.key === "p" || e.key === "P") openPanel(els.panel.hidden);
    else if (e.key === "q" || e.key === "Q") toggleQr();
  });

  /* ---------------- Başlat ---------------- */
  const bandStr = "BEYOND THE EXPERIENCE • IEEE ATILIM CS • SÜRPRİZ ÇEKİLİŞ • ".repeat(6);
  $("bandText").textContent = bandStr; $("bandText2").textContent = bandStr;
  buildSkyline();
  window.addEventListener("resize", sizeCanvas);
  new ResizeObserver(sizeCanvas).observe(els.wheel);
  render();
  renderQR();
  restartSync();
  sizeCanvas();
  document.fonts?.ready.then(drawWheel);
  if (!state.names.length && !syncUrl()) openPanel(true);

  // test/hata ayıklama için
  window.__cekilis = { state, indexAtPointer, addNames, syncNow, get sync() { return sync; } };
})();
