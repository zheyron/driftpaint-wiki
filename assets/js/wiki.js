/* Driftpaint · Wiki técnica: navegación, búsqueda, tema, glosario, código y diagramas. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }
  };
  const slug = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- Tema ---------- */
  const root = document.documentElement;
  const saved = store.get("dp-theme");
  if (saved) root.dataset.theme = saved;
  function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  $("#themeToggle")?.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    store.set("dp-theme", next);
    document.dispatchEvent(new CustomEvent("themechange"));
  });

  /* ---------- Índice lateral ---------- */
  const chapters = $$("section.chapter");
  const toc = $("#toc");
  let n = 0;
  chapters.forEach(sec => {
    const h2 = $("h2", sec);
    if (!h2) return;
    if (!sec.id) sec.id = slug(h2.textContent);
    n++;
    sec.dataset.n = String(n).padStart(2, "0");
    const li = document.createElement("li");
    li.innerHTML = `<a href="#${sec.id}"><span class="n">${sec.dataset.n}</span><span>${esc(h2.dataset.short || h2.textContent)}</span></a>`;
    const subs = $$("h3", sec);
    if (subs.length) {
      const ul = document.createElement("ul");
      ul.className = "sub";
      subs.forEach(h3 => {
        if (!h3.id) h3.id = sec.id + "--" + slug(h3.textContent);
        ul.insertAdjacentHTML("beforeend", `<li><a href="#${h3.id}">${esc(h3.dataset.short || h3.textContent)}</a></li>`);
      });
      li.appendChild(ul);
    }
    toc.appendChild(li);
    [h2, ...subs].forEach(h => h.insertAdjacentHTML("beforeend", `<a class="anchor" href="#${h === h2 ? sec.id : h.id}" aria-label="Enlace a esta sección">#</a>`));
  });

  /* Paginador al final de cada capítulo */
  chapters.forEach((sec, i) => {
    const prev = chapters[i - 1], next = chapters[i + 1];
    const t = s => esc($("h2", s).dataset.short || $("h2", s).textContent.replace("#", ""));
    const div = document.createElement("nav");
    div.className = "pager";
    div.setAttribute("aria-label", "Capítulos");
    div.innerHTML = (prev ? `<a href="#${prev.id}"><small>← Anterior</small>${t(prev)}</a>` : "<span></span>") +
      (next ? `<a class="next" href="#${next.id}"><small>Siguiente →</small>${t(next)}</a>` : "<span></span>");
    sec.appendChild(div);
  });

  /* Resaltar la sección visible y la barra de progreso */
  const links = new Map($$("#toc a").map(a => [a.getAttribute("href").slice(1), a]));
  const targets = $$("section.chapter, section.chapter h3");
  const progress = $(".progress");
  const totop = $(".totop");
  function onScroll() {
    const y = window.scrollY + 110;
    let current = null;
    for (const t of targets) { if (t.offsetTop <= y) current = t; else break; }
    $$("#toc a.active").forEach(a => a.classList.remove("active"));
    $$("#toc li.open").forEach(li => li.classList.remove("open"));
    if (current) {
      const chapter = current.closest("section.chapter");
      const top = links.get(chapter.id);
      if (top) { top.classList.add("active"); top.parentElement.classList.add("open"); }
      if (current.tagName === "H3") links.get(current.id)?.classList.add("active");
    }
    const h = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + "%";
    totop?.classList.toggle("show", window.scrollY > 900);
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  onScroll();
  totop?.addEventListener("click", () => scrollTo({ top: 0 }));

  /* Menú en pantallas chicas */
  $("#menuToggle")?.addEventListener("click", () => document.body.classList.toggle("menu-open"));
  toc.addEventListener("click", e => { if (e.target.closest("a")) document.body.classList.remove("menu-open"); });

  /* ---------- Resaltado de C# ---------- */
  const KW = "abstract|as|base|bool|break|byte|case|catch|class|const|continue|default|do|double|else|enum|event|false|float|for|foreach|get|if|in|int|interface|internal|is|long|new|null|out|override|private|protected|public|readonly|ref|return|sealed|set|static|string|struct|switch|this|true|try|uint|ushort|using|var|void|when|while|yield|namespace|half|half3|half4|float2|float3|float4";
  const kwRe = new RegExp("\\b(" + KW + ")\\b");
  function highlight(src) {
    const out = [];
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])')|(\[[A-Z][A-Za-z]*(?:\([^\]]*\))?\])|(\b\d+(?:\.\d+)?f?\b)|([A-Za-z_][A-Za-z0-9_]*)|([\s\S])/g;
    let m;
    while ((m = re.exec(src))) {
      if (m[1]) out.push(`<span class="tk-c">${esc(m[1])}</span>`);
      else if (m[2]) out.push(`<span class="tk-s">${esc(m[2])}</span>`);
      else if (m[3]) out.push(`<span class="tk-a">${esc(m[3])}</span>`);
      else if (m[4]) out.push(`<span class="tk-n">${esc(m[4])}</span>`);
      else if (m[5]) {
        if (kwRe.test(m[5]) && m[5].match(kwRe)[0] === m[5]) out.push(`<span class="tk-k">${m[5]}</span>`);
        else if (/^[A-Z]/.test(m[5])) out.push(`<span class="tk-t">${m[5]}</span>`);
        else out.push(m[5]);
      } else out.push(esc(m[6]));
    }
    return out.join("");
  }
  $$("pre[data-file]").forEach(pre => {
    const raw = pre.textContent.replace(/^\n/, "").replace(/\s+$/, "");
    const start = parseInt(pre.dataset.start || "1", 10);
    const marks = (pre.dataset.hl || "").split(",").filter(Boolean).map(Number);
    const lines = highlight(raw).split("\n");
    const numbered = !("nolines" in pre.dataset);
    pre.innerHTML = lines.map((l, i) => {
      const num = start + i;
      const ln = numbered ? `<span class="ln">${num}</span>` : "";
      return marks.includes(num) ? `<span class="hl">${ln}${l}</span>` : ln + l;
    }).join("\n");
    const wrap = document.createElement("div");
    wrap.className = "code";
    const file = pre.dataset.file;
    const parts = file.split("/");
    const name = parts.pop();
    wrap.innerHTML = `<div class="bar"><span class="file" title="${esc(file)}">${esc(parts.join("/"))}${parts.length ? "/" : ""}<b>${esc(name)}</b>${pre.dataset.fn ? " · " + esc(pre.dataset.fn) : ""}${pre.dataset.start ? " · desde la línea " + start : ""}</span><button type="button">Copiar</button></div>`;
    pre.replaceWith(wrap);
    wrap.appendChild(pre);
    const btn = $("button", wrap);
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(raw); btn.textContent = "Copiado"; }
      catch (e) { btn.textContent = "Seleccioná y copiá"; }
      setTimeout(() => (btn.textContent = "Copiar"), 1600);
    });
  });

  /* ---------- Diagramas de secuencia ---------- */
  // data-seq: {"p":["A","B"],"m":[[0,1,"texto"],[1,0,"respuesta","r"],[1,1,"propio"],["n",0,1,"nota"],["loop","Cada 100 ms"],["end"]]}
  function renderSeq(el) {
    let spec;
    try { spec = JSON.parse(el.dataset.seq); } catch (e) { el.textContent = "Diagrama inválido"; return; }
    const P = spec.p, colW = spec.w || 190, pad = 24, rowH = 40, headH = 46;
    const W = pad * 2 + colW * (P.length - 1) + 160;
    const x = i => pad + 80 + i * colW;
    let y = headH + 26;
    const parts = [];
    const loops = [];
    spec.m.forEach(m => {
      if (m[0] === "loop") { loops.push({ y: y - 14, label: m[1] }); y += 18; return; }
      if (m[0] === "end") { const l = loops.pop(); if (l) parts.push(`<rect class="sq-loop" x="${pad}" y="${l.y}" width="${W - pad * 2}" height="${y - l.y - 4}" rx="8"/><text class="sq-looplabel" x="${pad + 8}" y="${l.y + 13}">${esc(l.label)}</text>`); y += 6; return; }
      if (m[0] === "n") {
        const a = Math.min(m[1], m[2]), b = Math.max(m[1], m[2]);
        const x1 = x(a) - 70, x2 = x(b) + 70;
        parts.push(`<rect class="sq-note" x="${x1}" y="${y - 16}" width="${x2 - x1}" height="26" rx="6"/><text class="sq-notet" x="${(x1 + x2) / 2}" y="${y + 1}" text-anchor="middle">${esc(m[3])}</text>`);
        y += rowH; return;
      }
      const [a, b, label, kind] = m;
      const cls = kind === "r" ? "sq-msg r" : kind === "u" ? "sq-msg u" : "sq-msg";
      if (a === b) {
        parts.push(`<path class="${cls}" d="M${x(a)} ${y - 8} h36 v16 h-34" marker-end="url(#ah)"/><text class="sq-label" x="${x(a) + 42}" y="${y + 4}">${esc(label)}</text>`);
      } else {
        const dir = b > a ? 1 : -1;
        parts.push(`<line class="${cls}" x1="${x(a)}" y1="${y}" x2="${x(b) - dir * 4}" y2="${y}" marker-end="url(#ah)"/><text class="sq-label" x="${(x(a) + x(b)) / 2}" y="${y - 7}" text-anchor="middle">${esc(label)}</text>`);
      }
      y += rowH;
    });
    const H = y + 6;
    const heads = P.map((p, i) => `<line class="sq-life" x1="${x(i)}" y1="${headH}" x2="${x(i)}" y2="${H - 4}"/><rect class="sq-head ${spec.c && spec.c[i] ? spec.c[i] : ""}" x="${x(i) - 78}" y="6" width="156" height="${headH - 12}" rx="10"/><text class="sq-headt" x="${x(i)}" y="${headH / 2 + 5}" text-anchor="middle">${esc(p)}</text>`).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="${esc(el.dataset.title || "Diagrama de secuencia")}"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="sq-arrow"/></marker></defs>${heads}${parts.join("")}</svg>`;
  }
  $$("[data-seq]").forEach(renderSeq);

  /* ---------- Glosario ---------- */
  const G = window.DP_GLOSSARY || {};
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  document.body.appendChild(tip);
  function showTip(e) {
    const t = e.target.closest("abbr[data-g]");
    if (!t) return;
    const text = G[t.dataset.g] || t.title;
    if (!text) return;
    tip.textContent = text;
    tip.hidden = false;
    const r = t.getBoundingClientRect();
    const left = Math.min(Math.max(8, r.left), innerWidth - 330);
    tip.style.left = left + "px";
    tip.style.top = (r.bottom + 8 + 120 > innerHeight ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + "px";
  }
  document.addEventListener("mouseover", showTip);
  document.addEventListener("focusin", showTip);
  document.addEventListener("mouseout", e => { if (e.target.closest("abbr[data-g]")) tip.hidden = true; });
  document.addEventListener("focusout", () => (tip.hidden = true));
  $$("abbr[data-g]").forEach(a => { a.tabIndex = 0; if (G[a.dataset.g]) a.setAttribute("aria-label", a.textContent + ": " + G[a.dataset.g]); });

  /* ---------- Lightbox ---------- */
  const lb = document.createElement("div");
  lb.className = "lightbox";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-label", "Imagen ampliada");
  lb.innerHTML = "<img alt=''>";
  document.body.appendChild(lb);
  document.addEventListener("click", e => {
    const img = e.target.closest("figure img");
    if (img) { $("img", lb).src = img.src; $("img", lb).alt = img.alt; lb.classList.add("open"); }
  });
  lb.addEventListener("click", () => lb.classList.remove("open"));

  /* ---------- Buscador ---------- */
  const modal = $("#search");
  const input = $("#searchInput");
  const results = $("#searchResults");
  const index = [];
  chapters.forEach(sec => {
    const ch = $("h2", sec).dataset.short || $("h2", sec).textContent.replace("#", "");
    let anchor = sec.id, title = ch;
    $$("h3, p, li, td, figcaption, .box", sec).forEach(el => {
      if (el.tagName === "H3") { anchor = el.id; title = el.textContent.replace("#", ""); index.push({ anchor, title, ch, text: title, head: true }); return; }
      if (el.closest(".lab .controls")) return;
      const text = el.textContent.replace(/\s+/g, " ").trim();
      if (text.length > 24) index.push({ anchor, title, ch, text });
    });
  });
  (window.DP_DATA?.sistemas || []).forEach(s => index.push({ anchor: "mapa", title: s.ID + " · " + s["Sistema / mecánica"], ch: "Mapa de sistemas", text: s.ID + " " + s["Sistema / mecánica"] + " " + s["Qué hace en el juego"], sys: s.ID }));
  let sel = 0, found = [];
  function search(q) {
    q = q.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (q.length < 2) { results.innerHTML = `<li class="empty">Escribí al menos dos letras. Probá con <b>PaintDelta</b>, <b>interpolación</b> o <b>PIN-03</b>.</li>`; found = []; return; }
    const words = q.split(/\s+/);
    const seen = new Set();
    found = [];
    for (const it of index) {
      const t = it.text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (!words.every(w => t.includes(w))) continue;
      const key = it.anchor + "|" + (it.head ? "h" : it.text.slice(0, 40));
      if (seen.has(key)) continue;
      seen.add(key);
      const i = t.indexOf(words[0]);
      const snip = it.text.slice(Math.max(0, i - 40), i + 90);
      found.push({ ...it, snip, score: (it.head ? 3 : 0) + (it.title.toLowerCase().includes(words[0]) ? 2 : 0) });
      if (found.length > 60) break;
    }
    found.sort((a, b) => b.score - a.score);
    found = found.slice(0, 24);
    sel = 0;
    if (!found.length) { results.innerHTML = `<li class="empty">No encontramos “${esc(q)}”. Probá con otra palabra o buscá el ID de un sistema (por ejemplo AUT-02).</li>`; return; }
    const mark = s => esc(s).replace(new RegExp("(" + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi"), "<mark>$1</mark>");
    results.innerHTML = found.map((f, i) => `<li><a href="#${f.anchor}" data-i="${i}" ${f.sys ? `data-sys="${f.sys}"` : ""} class="${i === 0 ? "sel" : ""}">${esc(f.title)}<small>${esc(f.ch)} · …${mark(f.snip)}…</small></a></li>`).join("");
  }
  function openSearch() { modal.classList.add("open"); input.value = ""; search(""); setTimeout(() => input.focus(), 10); }
  function closeSearch() { modal.classList.remove("open"); }
  $("#searchBtn")?.addEventListener("click", openSearch);
  input?.addEventListener("input", () => search(input.value));
  input?.addEventListener("keydown", e => {
    const items = $$("a", results);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!items.length) return;
      items[sel]?.classList.remove("sel");
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[sel].classList.add("sel");
      items[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && items[sel]) { items[sel].click(); }
  });
  results?.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a) return;
    closeSearch();
    if (a.dataset.sys) window.DP_openSystem?.(a.dataset.sys);
  });
  modal?.addEventListener("click", e => { if (e.target === modal) closeSearch(); });
  document.addEventListener("keydown", e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) { e.preventDefault(); openSearch(); }
    if (e.key === "Escape") { closeSearch(); lb.classList.remove("open"); document.body.classList.remove("menu-open"); }
  });

  /* Si se abrió con un enlace a un capítulo (#pintura), ir ahí cuando todo terminó de armarse */
  // No se espera al evento load: sin internet, las fuentes de Google pueden demorarlo mucho.
  const jumpToHash = () => {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView({ behavior: "instant" });
  };
  requestAnimationFrame(jumpToHash);
  addEventListener("load", jumpToHash);

  /* Chips de sistema: abren la ficha en el mapa */
  document.addEventListener("click", e => {
    const c = e.target.closest("a.chip[data-sys]");
    if (!c) return;
    e.preventDefault();
    window.DP_openSystem?.(c.dataset.sys);
  });
})();
