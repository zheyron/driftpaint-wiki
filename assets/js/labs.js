/* Driftpaint · Mini-laboratorios. Cada <div class="lab" data-lab="..."> se arma acá.
   Las fórmulas copian las del código del juego (se cita el script en cada lab). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const C = () => ({
    bg: css("--bg-sunk"), elev: css("--bg-elev"), ink: css("--ink"), soft: css("--ink-soft"), mute: css("--ink-mute"),
    line: css("--line"), strong: css("--line-strong"), a: css("--cyan"), b: css("--orange"), v: css("--violet"),
    g: css("--green"), r: css("--red"), aSoft: css("--cyan-soft"), bSoft: css("--orange-soft"), vSoft: css("--violet-soft")
  });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

  /* Arma controles a partir de una descripción simple. */
  function controls(host, defs, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "controls";
    const vals = {};
    defs.forEach(d => {
      const box = document.createElement("div");
      box.className = "ctrl";
      if (d.type === "range") {
        const id = "c" + Math.random().toString(36).slice(2, 8);
        box.innerHTML = `<label for="${id}">${d.label}<output>${d.fmt ? d.fmt(d.value) : d.value}</output></label><input id="${id}" type="range" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${d.value}">`;
        const inp = $("input", box), out = $("output", box);
        vals[d.key] = +d.value;
        inp.addEventListener("input", () => { vals[d.key] = +inp.value; out.textContent = d.fmt ? d.fmt(+inp.value) : inp.value; onChange(vals, d.key); });
      } else if (d.type === "check") {
        box.innerHTML = `<label class="check"><input type="checkbox" ${d.value ? "checked" : ""}> ${d.label}</label>`;
        const inp = $("input", box);
        vals[d.key] = !!d.value;
        inp.addEventListener("change", () => { vals[d.key] = inp.checked; onChange(vals, d.key); });
      } else if (d.type === "seg") {
        box.innerHTML = `<span style="font-size:13.5px;color:var(--ink-soft)">${d.label}</span><div class="seg" role="group" aria-label="${d.label}">${d.options.map(o => `<button type="button" data-v="${o[0]}" aria-pressed="${o[0] === d.value}">${o[1]}</button>`).join("")}</div>`;
        vals[d.key] = d.value;
        box.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
          box.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
          vals[d.key] = b.dataset.v; onChange(vals, d.key);
        }));
      } else if (d.type === "button") {
        box.innerHTML = `<button type="button" class="btn ${d.primary ? "primary" : ""}">${d.label}</button>`;
        $("button", box).addEventListener("click", () => d.onClick(vals));
        box.style.justifyContent = "flex-end";
      }
      wrap.appendChild(box);
    });
    host.appendChild(wrap);
    return vals;
  }
  function readout(host, items) {
    const box = document.createElement("div");
    box.className = "readout";
    box.innerHTML = items.map(([k, label]) => `<div><div class="k">${label}</div><div class="v" data-k="${k}">-</div></div>`).join("");
    host.appendChild(box);
    return (k, v) => { const el = box.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
  }
  function canvas(host, w, h, label) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", label);
    host.appendChild(c);
    return c;
  }
  function pointer(c, e) {
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height };
  }
  /* Solo anima mientras el lab está en pantalla. */
  function animate(el, step) {
    let visible = false, last = 0, raf = 0;
    const loop = t => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      step(dt, t / 1000);
      if (visible) raf = requestAnimationFrame(loop);
    };
    new IntersectionObserver(es => es.forEach(en => {
      visible = en.isIntersecting;
      if (visible) { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
    })).observe(el);
  }

  const LABS = {};

  /* ---------- 1. De posición a celda (PaintGrid.TryGetIndex) ---------- */
  LABS.grid = function (body) {
    const c = canvas(body, 640, 640, "Arena de 128 por 128 celdas");
    const ro = readout(body, [["world", "Posición del mundo (X, Z)"], ["cell", "Celda (x, z)"], ["index", "Índice = z · 128 + x"], ["team", "Byte guardado"]]);
    const teams = new Uint8Array(128 * 128);
    let hover = null, team = 1;
    controls(body, [{ type: "seg", key: "t", label: "Pintar con", value: "1", options: [["1", "Equipo A (1)"], ["2", "Equipo B (2)"], ["0", "Borrar (0)"]] }], v => (team = +v.t));
    const S = c.width / 128;
    function draw() {
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.bg; g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < teams.length; i++) if (teams[i]) {
        g.fillStyle = teams[i] === 1 ? k.a : k.b;
        g.fillRect((i % 128) * S, (127 - Math.floor(i / 128)) * S, S, S);
      }
      g.strokeStyle = k.line; g.lineWidth = 1;
      for (let i = 0; i <= 128; i += 8) {
        g.beginPath(); g.moveTo(i * S, 0); g.lineTo(i * S, c.height); g.stroke();
        g.beginPath(); g.moveTo(0, i * S); g.lineTo(c.width, i * S); g.stroke();
      }
      g.strokeStyle = k.v; g.lineWidth = 2;
      g.beginPath(); g.moveTo(c.width / 2, 0); g.lineTo(c.width / 2, c.height); g.moveTo(0, c.height / 2); g.lineTo(c.width, c.height / 2); g.stroke();
      g.fillStyle = k.mute; g.font = "12px Inter, sans-serif";
      g.fillText("(-64, -64)", 6, c.height - 8); g.fillText("(64, 64)", c.width - 62, 16); g.fillText("origen (0, 0)", c.width / 2 + 6, c.height / 2 - 6);
      if (hover) {
        g.strokeStyle = k.ink; g.lineWidth = 2;
        g.strokeRect(hover.x * S, (127 - hover.z) * S, S, S);
      }
    }
    function at(e) {
      const p = pointer(c, e);
      const wx = p.x / S - 64, wz = (c.height - p.y) / S - 64;
      const x = Math.floor(wx + 64), z = Math.floor(wz + 64);
      if (x < 0 || z < 0 || x > 127 || z > 127) return null;
      return { wx, wz, x, z, i: z * 128 + x };
    }
    function show(h) {
      if (!h) return;
      ro("world", `${h.wx.toFixed(2)}, ${h.wz.toFixed(2)}`);
      ro("cell", `floor(${h.wx.toFixed(1)}+64), floor(${h.wz.toFixed(1)}+64) = ${h.x}, ${h.z}`);
      ro("index", `${h.z}·128 + ${h.x} = ${h.i}`);
      ro("team", teams[h.i] === 0 ? "0 (vacía)" : teams[h.i] === 1 ? "1 (Equipo A)" : "2 (Equipo B)");
    }
    let down = false;
    c.addEventListener("pointerdown", e => { down = true; c.setPointerCapture(e.pointerId); paint(e); });
    c.addEventListener("pointerup", () => (down = false));
    c.addEventListener("pointermove", e => { hover = at(e); if (down) paint(e); show(hover); draw(); });
    function paint(e) { const h = at(e); if (h) { teams[h.i] = team; show(h); draw(); } }
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 2. Rasterizado del tramo (PaintRasterizer.Rasterize + PaintRules.WidthFor) ---------- */
  function widthFor(kmh, drifting, stunned) {
    if (stunned || kmh < 0.5) return 0;
    if (drifting || kmh > 90) return 3;
    if (kmh > 40) return 2;
    return 1;
  }
  function rasterize(a, b, width, cells) {
    if (width <= 0) return;
    const r = width / 2, r2 = r * r;
    const minX = Math.floor(Math.min(a.x, b.x) - r), maxX = Math.floor(Math.max(a.x, b.x) + r);
    const minZ = Math.floor(Math.min(a.z, b.z) - r), maxZ = Math.floor(Math.max(a.z, b.z) + r);
    const abx = b.x - a.x, abz = b.z - a.z, L = abx * abx + abz * abz;
    for (let z = minZ; z <= maxZ; z++) for (let x = minX; x <= maxX; x++) {
      const cx = x + 0.5, cz = z + 0.5;
      const t = L > 0 ? clamp(((cx - a.x) * abx + (cz - a.z) * abz) / L, 0, 1) : 0;
      const dx = cx - (a.x + abx * t), dz = cz - (a.z + abz * t);
      if (dx * dx + dz * dz <= r2) cells.push([x, z]);
    }
  }
  LABS.raster = function (body) {
    const W = 24, H = 14, S = 32;
    const c = canvas(body, W * S, H * S, "Zoom de la grilla con un tramo de pintura");
    let pts = [{ x: 6.3, z: 4.2 }, { x: 15.7, z: 9.1 }], drag = -1;
    const v = controls(body, [
      { type: "range", key: "kmh", label: "Velocidad", min: 0, max: 120, value: 60, fmt: x => x + " km/h" },
      { type: "check", key: "drift", label: "Derrapando (drift)", value: false },
      { type: "check", key: "stun", label: "Aturdido (stun)", value: false },
      { type: "check", key: "frame", label: "Validar como tramo de un frame (60 fps)", value: false }
    ], draw);
    const ro = readout(body, [["w", "Ancho (PaintRules.WidthFor)"], ["n", "Celdas pintadas"], ["len", "Largo del tramo"], ["bytes", "Peso en PaintDelta"]]);
    function draw() {
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.bg; g.fillRect(0, 0, c.width, c.height);
      const width = widthFor(v.kmh, v.drift, v.stun);
      const cells = [];
      const len = Math.hypot(pts[1].x - pts[0].x, pts[1].z - pts[0].z);
      const maxStep = clamp(33.3 * 2 / 60 + 0.5, 1.5, 8);
      const rejected = v.frame && len > maxStep;
      if (!rejected) rasterize(pts[0], pts[1], width, cells);
      cells.forEach(([x, z]) => { if (x >= 0 && z >= 0 && x < W && z < H) { g.fillStyle = k.a; g.globalAlpha = .85; g.fillRect(x * S, (H - 1 - z) * S, S, S); } });
      g.globalAlpha = 1;
      g.strokeStyle = k.line; g.lineWidth = 1;
      for (let x = 0; x <= W; x++) { g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, c.height); g.stroke(); }
      for (let z = 0; z <= H; z++) { g.beginPath(); g.moveTo(0, z * S); g.lineTo(c.width, z * S); g.stroke(); }
      // centros de celda
      g.fillStyle = k.mute;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { g.beginPath(); g.arc(x * S + S / 2, (H - 1 - z) * S + S / 2, 1.6, 0, 7); g.fill(); }
      const P = p => [p.x * S, (H - p.z) * S];
      // cápsula
      if (width > 0) {
        g.strokeStyle = rejected ? k.r : k.v; g.lineWidth = width * S; g.lineCap = "round"; g.globalAlpha = .18;
        g.beginPath(); g.moveTo(...P(pts[0])); g.lineTo(...P(pts[1])); g.stroke(); g.globalAlpha = 1;
      }
      g.setLineDash(rejected ? [6, 6] : []);
      g.strokeStyle = rejected ? k.r : k.ink; g.lineWidth = 2; g.lineCap = "butt";
      g.beginPath(); g.moveTo(...P(pts[0])); g.lineTo(...P(pts[1])); g.stroke();
      g.setLineDash([]);
      pts.forEach((p, i) => {
        g.fillStyle = i === 0 ? k.mute : k.v; g.beginPath(); g.arc(...P(p), 9, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.font = "bold 11px Inter"; g.textAlign = "center"; g.fillText(i === 0 ? "A" : "B", P(p)[0], P(p)[1] + 4);
      });
      g.textAlign = "left";
      if (rejected) { g.fillStyle = k.r; g.font = "bold 14px Inter"; g.fillText(`Tramo descartado: ${len.toFixed(1)} m en un frame supera ${maxStep.toFixed(2)} m (MaxSegmentLength)`, 10, 20); }
      ro("w", width === 0 ? "0 m (no pinta)" : width + " m");
      ro("n", rejected ? "0" : cells.length);
      ro("len", len.toFixed(2) + " m");
      ro("bytes", rejected || !cells.length ? "0 B" : `${cells.length} × 2 B = ${cells.length * 2} B`);
    }
    c.addEventListener("pointerdown", e => {
      const p = pointer(c, e);
      const w = { x: p.x / S, z: H - p.y / S };
      drag = Math.hypot(w.x - pts[0].x, w.z - pts[0].z) < Math.hypot(w.x - pts[1].x, w.z - pts[1].z) ? 0 : 1;
      pts[drag] = w; c.setPointerCapture(e.pointerId); draw();
    });
    c.addEventListener("pointermove", e => { if (drag < 0) return; const p = pointer(c, e); pts[drag] = { x: clamp(p.x / S, 0, W), z: clamp(H - p.y / S, 0, H) }; draw(); });
    c.addEventListener("pointerup", () => (drag = -1));
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 3. Predicción y reconciliación (PaintSystem.Predict / OnPaintDelta / ExpirePredictions) ---------- */
  LABS.predict = function (body) {
    const N = 48, c = canvas(body, 960, 230, "Línea de tiempo de predicción y confirmación de celdas");
    const v = controls(body, [
      { type: "range", key: "ping", label: "Ping (ida y vuelta)", min: 0, max: 500, step: 10, value: 180, fmt: x => x + " ms" },
      { type: "range", key: "reject", label: "Celdas que el Master ve distinto", min: 0, max: 60, step: 5, value: 15, fmt: x => x + " %" },
      { type: "check", key: "pred", label: "Predicción local activada", value: true },
      { type: "button", label: "Reiniciar", primary: true, onClick: () => reset() }
    ], () => reset());
    const ro = readout(body, [["lag", "Demora hasta ver la propia pintura"], ["conf", "Celdas confirmadas"], ["rev", "Predicciones revertidas"]]);
    let cells, t, car;
    function reset() {
      cells = Array.from({ length: N }, () => ({ s: 0, tp: 0, tc: 0, flash: 0, rej: Math.random() * 100 < v.reject }));
      t = 0; car = 0;
    }
    reset();
    const speed = 9; // celdas por segundo
    animate(body, dt => {
      t += dt;
      const prevCar = car;
      car = (t * speed) % (N + 18);
      if (car < prevCar) reset();
      const ci = Math.floor(car);
      const half = v.ping / 2000;
      cells.forEach((cell, i) => {
        if (i <= ci && cell.s === 0 && i < N) {
          cell.born = t;
          if (v.pred) { cell.s = 1; cell.tp = t; }
          // El Master la pinta cuando le llega la posición (half) y la manda en el próximo lote (cada 100 ms) que tarda half en volver.
          const atMaster = t + half;
          const batch = Math.ceil(atMaster / 0.1) * 0.1;
          cell.tc = batch + half;
          if (!v.pred) cell.s = 3;
        }
        if ((cell.s === 1 || cell.s === 3) && t >= cell.tc && !cell.rej) { cell.s = 2; }
        if (cell.s === 1 && cell.rej && t - cell.tp > 1.5) { cell.s = 4; cell.flash = t; }
        if (cell.s === 3 && cell.rej && t >= cell.tc) cell.s = 5;
      });
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.elev; g.fillRect(0, 0, c.width, c.height);
      const S = 18, ox = 30, oy = 70;
      g.fillStyle = k.soft; g.font = "13px Inter";
      g.fillText("Grilla que se ve en el cliente que maneja", ox, 30);
      cells.forEach((cell, i) => {
        const x = ox + i * S;
        g.fillStyle = k.bg; g.fillRect(x, oy, S - 2, 46);
        if (cell.s === 1) { g.fillStyle = k.a; g.globalAlpha = .45; g.fillRect(x, oy, S - 2, 46); g.globalAlpha = 1; g.strokeStyle = k.a; g.setLineDash([3, 3]); g.strokeRect(x + .5, oy + .5, S - 3, 45); g.setLineDash([]); }
        if (cell.s === 2) { g.fillStyle = k.a; g.fillRect(x, oy, S - 2, 46); }
        if (cell.s === 4 && t - cell.flash < .6) { g.fillStyle = k.r; g.globalAlpha = 1 - (t - cell.flash) / .6; g.fillRect(x, oy, S - 2, 46); g.globalAlpha = 1; }
      });
      // auto
      const cx = ox + car * S;
      if (car < N) { g.fillStyle = k.ink; g.beginPath(); g.roundRect ? g.roundRect(cx - 14, oy + 54, 28, 16, 4) : g.rect(cx - 14, oy + 54, 28, 16); g.fill(); g.fillStyle = k.elev; g.font = "bold 10px Inter"; g.fillText("TÚ", cx - 7, oy + 66); }
      // leyenda
      const L = [[k.a, .45, "predicha (todavía no confirmada)"], [k.a, 1, "confirmada por el Master (PaintDelta)"], [k.r, 1, "revertida: el Master no la confirmó en 1,5 s"]];
      L.forEach(([col, al, txt], i) => { g.globalAlpha = al; g.fillStyle = col; g.fillRect(ox + i * 300, 175, 14, 14); g.globalAlpha = 1; g.fillStyle = k.soft; g.font = "13px Inter"; g.fillText(txt, ox + i * 300 + 20, 187); });
      const conf = cells.filter(x => x.s === 2).length, rev = cells.filter(x => x.s === 4).length;
      ro("lag", v.pred ? "0 ms (al instante)" : `≈ ${Math.round(v.ping + 50)} ms`);
      ro("conf", conf);
      ro("rev", rev);
    });
  };

  /* ---------- 4. Tamaño de los paquetes de pintura (PaintCodec) ---------- */
  LABS.bytes = function (body) {
    const v = controls(body, [
      { type: "range", key: "players", label: "Jugadores pintando", min: 1, max: 8, value: 4 },
      { type: "range", key: "kmh", label: "Velocidad media", min: 10, max: 120, step: 5, value: 70, fmt: x => x + " km/h" },
      { type: "range", key: "cover", label: "Arena pintada (para el snapshot)", min: 0, max: 100, step: 5, value: 40, fmt: x => x + " %" },
      { type: "range", key: "frag", label: "Qué tan mezclada está la pintura", min: 0, max: 100, step: 5, value: 30, fmt: x => x + " %" }
    ], calc);
    const ro = readout(body, [["cells", "Celdas nuevas por jugador cada 100 ms"], ["delta", "PaintDelta (cada 100 ms)"], ["bps", "Pintura por segundo"], ["naive", "Si mandáramos Vector3 por celda"], ["snapRaw", "Equipos empaquetados (2 bits)"], ["snapRle", "Equipos con RLE"]]);
    const note = document.createElement("p");
    note.className = "note";
    body.appendChild(note);
    function calc() {
      const w = widthFor(v.kmh, false, false) * 2; // dos caños de escape
      const perPlayer = Math.max(1, Math.round((v.kmh / 3.6) * 0.1 * w * 0.8));
      const delta = 2 + 1 + v.players * (4 + 1 + 2 + perPlayer * 2);
      ro("cells", perPlayer + " celdas");
      ro("delta", delta + " B");
      ro("bps", (delta * 10 / 1024).toFixed(2) + " KB/s");
      ro("naive", (v.players * perPlayer * (12 + 1) * 10 / 1024).toFixed(2) + " KB/s");
      // snapshot real: grilla de prueba, empaquetado 2 bits y RLE (cantidad, valor) como PaintCodec
      const teams = new Uint8Array(16384);
      const blob = 2 + Math.round((100 - v.frag) / 100 * 22);
      for (let z = 0; z < 128; z += blob) for (let x = 0; x < 128; x += blob) {
        if (Math.random() * 100 >= v.cover) continue;
        const team = Math.random() < .5 ? 1 : 2;
        for (let dz = 0; dz < blob && z + dz < 128; dz++) for (let dx = 0; dx < blob && x + dx < 128; dx++) teams[(z + dz) * 128 + x + dx] = team;
      }
      const packed = new Uint8Array(4096);
      for (let i = 0; i < 16384; i++) packed[i >> 2] |= (teams[i] & 3) << ((i & 3) * 2);
      let rle = 0;
      for (let i = 0; i < packed.length;) { let run = 1; while (i + run < packed.length && packed[i + run] === packed[i] && run < 255) run++; rle += 2; i += run; }
      ro("snapRaw", "4096 B (4 KB)");
      ro("snapRle", rle < 4096 ? `${rle} B (${Math.round(rle / 40.96)} %)` : "no achica: se manda sin comprimir");
      note.textContent = `Cuentas del lab: ancho del tramo según WidthFor × 2 caños, 2 B por celda (ushort), 4 B de ActorNumber + 1 B de equipo + 2 B de cantidad por jugador y 3 B de cabecera. No incluye los encabezados propios de Photon y UDP.`;
    }
    calc();
  };

  /* ---------- 5. Del pixel al charco (WetPaint.shader) ---------- */
  LABS.shader = function (body) {
    const CW = 12, CH = 7, PX = 40;
    const c = canvas(body, CW * PX, CH * PX, "Celdas de la grilla dibujadas por el shader");
    const grid = new Uint8Array(CW * CH);
    [[2, 2], [3, 2], [4, 2], [4, 3], [5, 3], [6, 3], [7, 4], [8, 4], [3, 4], [2, 4], [8, 3]].forEach(([x, y]) => (grid[y * CW + x] = 1));
    [[9, 1], [10, 1], [10, 2], [9, 2], [6, 5], [7, 5]].forEach(([x, y]) => (grid[y * CW + x] = 2));
    const v = controls(body, [
      { type: "seg", key: "mode", label: "Cómo se dibuja", value: "wet", options: [["raw", "Textura cruda (Point)"], ["wet", "Shader Pintura húmeda"]] },
      { type: "check", key: "waves", label: "Ondas del borde", value: true },
      { type: "check", key: "grid", label: "Mostrar la grilla", value: true }
    ], draw);
    const p = document.createElement("p");
    p.className = "note";
    p.textContent = "Hacé clic en una celda para cambiarla (vacía → A → B).";
    body.appendChild(p);
    const hex = h => { const n = parseInt(h.replace("#", ""), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    function draw() {
      const k = C(), g = c.getContext("2d");
      const img = g.createImageData(c.width, c.height);
      const A = hex(k.a), B = hex(k.b), BG = hex(k.bg.startsWith("#") ? k.bg : "#ece8f5");
      const tex = (x, y) => (x < 0 || y < 0 || x >= CW || y >= CH) ? null : grid[y * CW + x];
      const col = t => t === 1 ? A : t === 2 ? B : null;
      for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
        let px2 = px / PX, py2 = py / PX, out = BG;
        if (v.mode === "raw") {
          const t = tex(Math.floor(px2), Math.floor(py2));
          if (t) out = col(t);
        } else {
          let qx = px2, qy = py2;
          if (v.waves) {
            const w = Math.sin(px2 * 4.8 + py2 * 2.1) + .46 * Math.sin(py2 * 10.4 - px2 * 5.9) + .16 * Math.sin(px2 * 32 + py2 * 14);
            qx += w * .16; qy += .65 * Math.sin(py2 * 6.2 + px2 * 3.8) * .16;
          }
          const bx = Math.floor(qx - .5), by = Math.floor(qy - .5);
          const fx = smooth(.16, .84, qx - .5 - bx), fy = smooth(.16, .84, qy - .5 - by);
          const s = [tex(bx, by), tex(bx + 1, by), tex(bx, by + 1), tex(bx + 1, by + 1)];
          const al = s.map(t => t ? 1 : 0);
          const alpha = (al[0] * (1 - fx) + al[1] * fx) * (1 - fy) + (al[2] * (1 - fx) + al[3] * fx) * fy;
          if (alpha >= .47) {
            const own = fy < .5 ? (fx < .5 ? s[0] : s[1]) : (fx < .5 ? s[2] : s[3]);
            let cc;
            if (own) cc = col(own);
            else { const any = s.find(t => t); cc = col(any); }
            const rim = 1 - smooth(.49, .87, alpha);
            out = cc.map(ch => clamp(ch * (1 + .15 * rim), 0, 255));
          }
        }
        const o = (py * c.width + px) * 4;
        img.data[o] = out[0]; img.data[o + 1] = out[1]; img.data[o + 2] = out[2]; img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      if (v.grid) {
        g.strokeStyle = "rgba(120,110,150,.45)"; g.lineWidth = 1;
        for (let x = 0; x <= CW; x++) { g.beginPath(); g.moveTo(x * PX + .5, 0); g.lineTo(x * PX + .5, c.height); g.stroke(); }
        for (let y = 0; y <= CH; y++) { g.beginPath(); g.moveTo(0, y * PX + .5); g.lineTo(c.width, y * PX + .5); g.stroke(); }
      }
    }
    c.addEventListener("click", e => { const p2 = pointer(c, e); const i = Math.floor(p2.y / PX) * CW + Math.floor(p2.x / PX); grid[i] = (grid[i] + 1) % 3; draw(); });
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 6. Interpolación, extrapolación y saltos (CarNetworkSync) ---------- */
  LABS.interp = function (body) {
    const c = canvas(body, 960, 460, "Simulación de un auto remoto con distintas técnicas");
    const v = controls(body, [
      { type: "seg", key: "mode", label: "Cómo dibuja el auto remoto", value: "dp", options: [["snap", "Último paquete"], ["lerp", "Lerp hacia el último (clase)"], ["dp", "Buffer 100 ms + Hermite (Driftpaint)"]] },
      { type: "range", key: "lat", label: "Latencia (ida)", min: 0, max: 300, step: 10, value: 90, fmt: x => x + " ms" },
      { type: "range", key: "jit", label: "Jitter", min: 0, max: 80, step: 5, value: 30, fmt: x => "± " + x + " ms" },
      { type: "range", key: "loss", label: "Pérdida de paquetes", min: 0, max: 40, value: 5, fmt: x => x + " %" },
      { type: "check", key: "extra", label: "Extrapolar si faltan datos (hasta 250 ms)", value: true },
      { type: "check", key: "snapDet", label: "Detectar saltos (contador y 12 m)", value: true },
      { type: "button", label: "Cortar la red 600 ms", onClick: () => (cutUntil = now + .6) },
      { type: "button", label: "Teletransportar al dueño", primary: true, onClick: () => { teleport = true; } }
    ], () => {});
    const ro = readout(body, [["err", "Distancia al auto real (promedio)"], ["state", "Qué está haciendo el remoto"], ["buf", "Estados en el buffer"], ["recv", "Paquetes recibidos / perdidos"]]);
    const WW = 96, WH = 46, S = c.width / WW;
    let now = 0, sendAcc = 0, cutUntil = -1, teleport = false, tpCount = 0, offset = { x: 0, z: 0 };
    const inflight = [], buffer = [], trailReal = [], trailRemote = [];
    let shown = { x: 0, z: 0 }, lastRecv = null, lastTp = 0, recv = 0, lost = 0, errSum = 0, errN = 0, state = "-";
    function path(t) {
      // circuito en forma de ocho con cambios de ritmo, como un auto derrapando
      const s = t * 0.42 + 0.25 * Math.sin(t * 0.9);
      return { x: WW / 2 + 34 * Math.sin(s) + offset.x, z: WH / 2 + 15 * Math.sin(2 * s) + offset.z };
    }
    function vel(t) { const a = path(t - .01), b = path(t + .01); return { x: (b.x - a.x) / .02, z: (b.z - a.z) / .02 }; }
    function hermite(p0, m0, p1, m1, t) {
      const t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      return { x: h00 * p0.x + h10 * m0.x + h01 * p1.x + h11 * m1.x, z: h00 * p0.z + h10 * m0.z + h01 * p1.z + h11 * m1.z };
    }
    function step(dt) {
      now += dt;
      if (teleport) { teleport = false; offset = { x: offset.x === 0 ? -20 : 0, z: offset.z === 0 ? 8 : 0 }; tpCount = (tpCount + 1) % 256; }
      const real = path(now);
      // el dueño serializa 20 veces por segundo (SerializationRate = 20)
      sendAcc += dt;
      while (sendAcc >= .05) {
        sendAcc -= .05;
        const sentAt = now - sendAcc;
        const pkt = { t: sentAt, p: path(sentAt), v: vel(sentAt), tp: tpCount };
        if (Math.random() * 100 < v.loss || sentAt < cutUntil) { lost++; continue; }
        const delay = (v.lat + (Math.random() * 2 - 1) * v.jit) / 1000;
        inflight.push({ at: sentAt + Math.max(0, delay), pkt });
      }
      // llegan los que cumplieron su demora (pueden llegar desordenados por el jitter)
      for (let i = inflight.length - 1; i >= 0; i--) if (inflight[i].at <= now) { receive(inflight[i].pkt); inflight.splice(i, 1); }
      // dibujar el remoto
      if (v.mode === "snap") { if (lastRecv) shown = { ...lastRecv.p }; state = "salta al último dato recibido"; }
      else if (v.mode === "lerp") { if (lastRecv) { const k = Math.min(1, dt * 10); shown = { x: shown.x + (lastRecv.p.x - shown.x) * k, z: shown.z + (lastRecv.p.z - shown.z) * k }; } state = "persigue al último dato"; }
      else if (buffer.length) {
        const render = now - 0.1;
        const oldest = buffer[0], newest = buffer[buffer.length - 1];
        if (render <= oldest.t) { shown = { ...oldest.p }; state = "espera: muestra el más viejo"; }
        else if (render >= newest.t) {
          const ahead = v.extra ? Math.min(render - newest.t, .25) : 0;
          shown = { x: newest.p.x + newest.v.x * ahead, z: newest.p.z + newest.v.z * ahead };
          state = v.extra ? (render - newest.t > .25 ? "extrapoló 250 ms y se quedó quieto" : "extrapola con la velocidad") : "se congela (sin datos nuevos)";
        } else {
          let nx = 1;
          while (nx < buffer.length - 1 && buffer[nx].t < render) nx++;
          const a = buffer[nx - 1], b = buffer[nx], span = b.t - a.t, t = span > 0 ? clamp((render - a.t) / span, 0, 1) : 1;
          shown = hermite(a.p, { x: a.v.x * span, z: a.v.z * span }, b.p, { x: b.v.x * span, z: b.v.z * span }, t);
          if (nx - 1 > 0) buffer.splice(0, nx - 1);
          state = "interpola entre dos estados reales";
        }
      }
      trailReal.push({ ...real }); if (trailReal.length > 160) trailReal.shift();
      trailRemote.push({ ...shown }); if (trailRemote.length > 160) trailRemote.shift();
      const err = Math.hypot(real.x - shown.x, real.z - shown.z);
      if (lastRecv) { errSum += err; errN++; if (errN > 240) { errSum *= .5; errN *= .5; } }
      draw(real);
      ro("err", errN ? (errSum / errN).toFixed(2) + " m" : "-");
      ro("state", state);
      ro("buf", v.mode === "dp" ? buffer.length : "no usa buffer");
      ro("recv", `${recv} / ${lost}`);
    }
    function receive(pkt) {
      recv++;
      if (v.mode === "dp") {
        let teleported = lastRecv && pkt.tp !== lastTp;
        if (buffer.length) {
          const newest = buffer[buffer.length - 1];
          if (pkt.t <= newest.t) return; // llegó desordenado
          if (Math.hypot(newest.p.x - pkt.p.x, newest.p.z - pkt.p.z) > 12) teleported = true;
        }
        if (!v.snapDet) teleported = false;
        if (teleported || !buffer.length) { buffer.length = 0; shown = { ...pkt.p }; trailRemote.length = 0; }
        buffer.push(pkt);
        if (buffer.length > 32) buffer.shift();
      } else if (lastRecv && pkt.t < lastRecv.t) return;
      lastTp = pkt.tp;
      lastRecv = pkt;
    }
    function draw(real) {
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.bg; g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = k.strong; g.globalAlpha = .5; g.lineWidth = 1;
      for (let x = 0; x <= WW; x += 4) { g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, c.height); g.stroke(); }
      for (let z = 0; z <= WH; z += 4) { g.beginPath(); g.moveTo(0, z * S); g.lineTo(c.width, z * S); g.stroke(); }
      g.globalAlpha = 1;
      const line = (pts, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x * S, p.z * S) : g.moveTo(p.x * S, p.z * S)); g.stroke(); g.setLineDash([]); };
      line(trailReal, k.mute, 2, [4, 5]);
      line(trailRemote, k.b, 3);
      buffer.forEach(p => { g.fillStyle = k.v; g.globalAlpha = .55; g.beginPath(); g.arc(p.p.x * S, p.p.z * S, 3.5, 0, 7); g.fill(); g.globalAlpha = 1; });
      const car = (p, col, label) => { g.fillStyle = col; g.beginPath(); g.arc(p.x * S, p.z * S, 11, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 10px Inter"; g.textAlign = "center"; g.fillText(label, p.x * S, p.z * S + 3.5); g.textAlign = "left"; };
      car(real, k.a, "real");
      car(shown, k.b, "visto");
      if (now < cutUntil) { g.fillStyle = k.r; g.font = "bold 15px Inter"; g.fillText("Red cortada: no llegan paquetes", 14, 24); }
      g.fillStyle = k.soft; g.font = "12.5px Inter";
      g.fillText("cian: dónde está el auto en la máquina del dueño · naranja: cómo lo ve otro jugador · violeta: estados en el buffer", 14, c.height - 12);
    }
    animate(body, step);
  };

  /* ---------- 7. Proyectil adelantado por timestamp (WeaponSystem.SimulateShots) ---------- */
  LABS.shot = function (body) {
    const c = canvas(body, 960, 300, "Vuelo del proyectil visto por el tirador y por otro jugador");
    const v = controls(body, [
      { type: "range", key: "lat", label: "Latencia del evento FireRequest", min: 0, max: 400, step: 10, value: 150, fmt: x => x + " ms" },
      { type: "check", key: "adv", label: "Adelantar con t = ServerTime − fireTime", value: true }
    ], () => {});
    const ro = readout(body, [["d", "Distancia entre las dos pantallas"], ["t", "Tiempo de vuelo del proyectil"]]);
    const g0 = 22, vx = 32, vy = 7; // CombatRules: forward*32 + up*7, gravedad 22
    const flight = 2 * vy / g0 + .6;
    let t = 0;
    const pos = tt => ({ x: 2.4 + vx * tt, y: Math.max(0, 1.2 + vy * tt - .5 * g0 * tt * tt) });
    animate(body, dt => {
      t += dt;
      const cycle = flight + 1.4;
      const tt = t % cycle;
      const lat = v.lat / 1000;
      const shooter = tt <= flight ? pos(tt) : null;
      let remote = null;
      if (tt >= lat) { const local = v.adv ? tt : tt - lat; if (local <= flight) remote = pos(local); }
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.bg; g.fillRect(0, 0, c.width, c.height);
      const S = 16, base = c.height - 40, ox = 40;
      g.strokeStyle = k.strong; g.lineWidth = 2; g.beginPath(); g.moveTo(0, base); g.lineTo(c.width, base); g.stroke();
      // trayectoria
      g.setLineDash([4, 5]); g.strokeStyle = k.mute; g.lineWidth = 1.5; g.beginPath();
      for (let s = 0; s <= flight; s += .02) { const p = pos(s); s ? g.lineTo(ox + p.x * S, base - p.y * S * 4) : g.moveTo(ox + p.x * S, base - p.y * S * 4); }
      g.stroke(); g.setLineDash([]);
      g.fillStyle = k.ink; g.fillRect(ox - 30, base - 22, 40, 18);
      g.font = "12px Inter"; g.fillStyle = k.soft; g.fillText("auto del tirador", ox - 30, base + 18);
      const dot = (p, col, lbl, dy) => { if (!p) return; const X = ox + p.x * S, Y = base - p.y * S * 4; g.fillStyle = col; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.fill(); g.fillStyle = col; g.font = "bold 12px Inter"; g.fillText(lbl, X - 30, Y + dy); };
      dot(shooter, k.a, "tirador", -16);
      dot(remote, k.b, "otro jugador", 26);
      if (tt < lat) { g.fillStyle = k.r; g.font = "bold 13px Inter"; g.fillText("El evento todavía viaja por la red…", c.width - 280, 26); }
      const d = shooter && remote ? Math.hypot(shooter.x - remote.x, shooter.y - remote.y) : null;
      ro("d", d === null ? "-" : d.toFixed(2) + " m");
      ro("t", flight.toFixed(2) + " s (vy = 7, g = 22)");
    });
  };

  /* ---------- 8. Largada sincronizada (startTime en el reloj del servidor) ---------- */
  LABS.clock = function (body) {
    const c = canvas(body, 960, 250, "Cuándo arranca cada cliente según el método");
    const v = controls(body, [
      { type: "seg", key: "mode", label: "Cómo avisa el Master", value: "time", options: [["msg", "Manda “¡ya!”"], ["time", "Manda “arrancá a las T” (startTime)"]] },
      { type: "range", key: "l1", label: "Latencia jugador 2", min: 0, max: 400, step: 10, value: 60, fmt: x => x + " ms" },
      { type: "range", key: "l2", label: "Latencia jugador 3", min: 0, max: 400, step: 10, value: 240, fmt: x => x + " ms" }
    ], draw);
    const ro = readout(body, [["gap", "Diferencia entre el primero y el último en arrancar"]]);
    function draw() {
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.elev; g.fillRect(0, 0, c.width, c.height);
      const S = 1.6, ox = 170, players = [["Master (host)", 0], ["Jugador 2", v.l1], ["Jugador 3", v.l2]];
      const lead = 3000; // cuenta 3, 2, 1
      g.font = "13px Inter";
      for (let ms = 0; ms <= 500; ms += 100) { const x = ox + ms * S; g.strokeStyle = k.line; g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 210); g.stroke(); g.fillStyle = k.mute; g.fillText(ms + " ms", x - 14, 230); }
      const starts = players.map(([name, lat], i) => {
        const y = 50 + i * 55;
        g.fillStyle = k.ink; g.fillText(name, 14, y + 5);
        const start = v.mode === "msg" ? lat : 0;
        g.fillStyle = k.vSoft; g.fillRect(ox, y - 12, 500 * S, 24);
        if (v.mode === "msg") { g.fillStyle = k.mute; g.fillRect(ox, y - 3, lat * S, 6); }
        g.fillStyle = i === 0 ? k.v : (i === 1 ? k.a : k.b);
        g.fillRect(ox + start * S - 2, y - 16, 4, 32);
        g.fillText("arranca", ox + start * S + 6, y - 4);
        return start;
      });
      g.fillStyle = k.soft;
      g.fillText(v.mode === "msg" ? "Cada uno arranca cuando le llega el mensaje (barra gris = viaje)." : `Todos leen startTime (publicado ${lead / 1000} s antes) y arrancan cuando PhotonNetwork.Time lo alcanza.`, 14, 20);
      ro("gap", (Math.max(...starts) - Math.min(...starts)) + " ms");
    }
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 9. Dos autos, un pickup (BarrelSystem.OnPickupRequested) ---------- */
  LABS.pickup = function (body) {
    const c = canvas(body, 960, 220, "Quién se queda con el pickup");
    const v = controls(body, [
      { type: "range", key: "ta", label: "Jugador A toca el pickup en", min: 0, max: 300, step: 10, value: 100, fmt: x => x + " ms" },
      { type: "range", key: "la", label: "Latencia de A al Master", min: 0, max: 300, step: 10, value: 180, fmt: x => x + " ms" },
      { type: "range", key: "tb", label: "Jugador B toca el pickup en", min: 0, max: 300, step: 10, value: 160, fmt: x => x + " ms" },
      { type: "range", key: "lb", label: "Latencia de B al Master", min: 0, max: 300, step: 10, value: 40, fmt: x => x + " ms" }
    ], draw);
    const ro = readout(body, [["win", "Barril para"], ["why", "Por qué"]]);
    function draw() {
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.elev; g.fillRect(0, 0, c.width, c.height);
      const S = 1.4, ox = 140;
      const aArr = v.ta + v.la, bArr = v.tb + v.lb;
      const rows = [["Jugador A", v.ta, aArr, k.a, 50], ["Jugador B", v.tb, bArr, k.b, 110]];
      g.font = "13px Inter";
      rows.forEach(([n, t0, t1, col, y]) => {
        g.fillStyle = k.ink; g.fillText(n, 14, y + 4);
        g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(ox + t0 * S, y); g.lineTo(ox + t1 * S, 170); g.stroke();
        g.fillStyle = col; g.beginPath(); g.arc(ox + t0 * S, y, 6, 0, 7); g.fill();
      });
      g.fillStyle = k.ink; g.fillText("Master", 14, 175);
      g.strokeStyle = k.strong; g.lineWidth = 2; g.beginPath(); g.moveTo(ox, 170); g.lineTo(ox + 600 * S, 170); g.stroke();
      const winA = aArr <= bArr;
      g.fillStyle = k.g; g.font = "bold 13px Inter";
      g.fillText("1º", ox + Math.min(aArr, bArr) * S - 6, 195);
      g.fillStyle = k.r; g.fillText("2º → rechazo", ox + Math.max(aArr, bArr) * S - 6, 212);
      ro("win", winA ? "Jugador A" : "Jugador B");
      ro("why", `al Master le llega primero (${Math.min(aArr, bArr)} ms vs ${Math.max(aArr, bArr)} ms)`);
    }
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 11. PID del auto (PidController.Evaluate + CarMotorLocomotion) ---------- */
  LABS.pid = function (body) {
    const c = canvas(body, 960, 320, "Respuesta del PID en el tiempo");
    const v = controls(body, [
      { type: "seg", key: "mode", label: "Qué controlar", value: "speed", options: [["speed", "Velocidad: 0 → 120 → 0 km/h"], ["yaw", "Giro: de A a D de golpe"]] },
      { type: "range", key: "kp", label: "Kp (proporcional)", min: 0, max: 30, step: .5, value: 8 },
      { type: "range", key: "ki", label: "Ki (integral)", min: 0, max: 6, step: .1, value: 2 },
      { type: "range", key: "kd", label: "Kd (derivativo)", min: 0, max: 2, step: .05, value: 0 },
      { type: "check", key: "dm", label: "Derivada sobre la medición (como el juego)", value: true },
      { type: "button", label: "Valores del juego", onClick: () => preset() }
    ], (vals, key) => { if (key === "mode") preset(); else draw(); });
    const ro = readout(body, [["a", "0 → 120 km/h"], ["b", "120 → 0 km/h"], ["c", "Sobrepaso máximo"], ["d", "Pico de salida pedida"]]);
    function preset() {
      const p = v.mode === "speed" ? { kp: 8, ki: 2, kd: 0 } : { kp: 14, ki: 0, kd: .4 };
      body.querySelectorAll(".ctrl input[type=range]").forEach((inp, i) => { const k = ["kp", "ki", "kd"][i]; inp.value = p[k]; inp.dispatchEvent(new Event("input")); });
    }
    function simulate() {
      const dt = 0.02, T = v.mode === "speed" ? 12 : 3;
      const out = [];
      let x = 0, integ = 0, prevErr = null, prevMeas = null, target = 0, peakOut = 0;
      // El giro llega a la física con unos pasos de demora: es lo que hace que un P solo se pase de largo.
      const delayed = v.mode === "yaw" ? [0, 0, 0] : [];
      const limit = v.mode === "speed" ? 40 : 45, ilim = v.mode === "speed" ? 4 : 1;
      if (v.mode === "yaw") x = 2.4 * 0.9;
      for (let t = 0; t <= T; t += dt) {
        let sp;
        if (v.mode === "speed") {
          const goal = t < 7 ? 33.33 : 0, rate = t < 7 ? (33.33 / 6) * (1.35 - 0.7 * clamp(x / 33.33, 0, 1)) : 19;
          target += clamp(goal - target, -rate * dt, rate * dt);
          target = clamp(target, x - 3, x + 3); // SetpointLead
          sp = target;
        } else sp = t < 1 ? 2.4 : -2.4;
        const err = sp - x;
        integ = clamp(integ + err * dt, -ilim, ilim);
        let der = 0;
        if (v.dm) { if (prevMeas !== null) der = -(x - prevMeas) / dt; }
        else if (prevErr !== null) der = (err - prevErr) / dt;
        prevErr = err; prevMeas = x;
        const raw = v.kp * err + v.ki * integ + v.kd * der;
        let u = clamp(raw, -limit, limit);
        peakOut = Math.max(peakOut, Math.abs(raw));
        if (delayed.length) { delayed.push(u); u = delayed.shift(); }
        // planta: rozamiento y arrastre (velocidad) o amortiguación del giro
        const resist = v.mode === "speed" ? (x > 0.05 ? 0.4 : 0) + 0.004 * x * Math.abs(x) : 1.5 * x;
        x += (u - resist) * dt;
        out.push({ t, sp, x, u });
      }
      return { out, peakOut, limit };
    }
    function draw() {
      const { out, peakOut, limit } = simulate();
      const k = C(), g = c.getContext("2d");
      g.fillStyle = k.bg; g.fillRect(0, 0, c.width, c.height);
      const T = out[out.length - 1].t, pad = 40, W = c.width - pad * 2, H = c.height - 60;
      const maxY = v.mode === "speed" ? 40 : 3.5, minY = v.mode === "speed" ? -2 : -3.5;
      const X = t => pad + t / T * W, Y = y => 20 + (maxY - y) / (maxY - minY) * H;
      g.strokeStyle = k.strong; g.lineWidth = 1; g.beginPath(); g.moveTo(pad, Y(0)); g.lineTo(pad + W, Y(0)); g.stroke();
      const plot = (key, col, w, dash, scale = 1) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); out.forEach((p, i) => { const y = Y(p[key] * scale); i ? g.lineTo(X(p.t), y) : g.moveTo(X(p.t), y); }); g.stroke(); g.setLineDash([]); };
      plot("u", k.mute, 1.2, [2, 3], v.mode === "speed" ? 0.5 : 0.06);
      plot("sp", k.v, 2, [6, 4]);
      plot("x", k.a, 3);
      g.fillStyle = k.soft; g.font = "12.5px Inter";
      g.fillText(v.mode === "speed" ? "violeta: velocidad pedida (setpoint) · cian: velocidad real (m/s) · gris: salida del PID (escalada)" : "violeta: giro pedido (rad/s) · cian: giro real · gris: salida del PID (escalada)", pad, c.height - 12);
      for (let s = 0; s <= T; s += v.mode === "speed" ? 2 : .5) { g.fillStyle = k.mute; g.fillText(s + " s", X(s) - 8, c.height - 30); }
      if (v.mode === "speed") {
        const up = out.find(p => p.x >= 33.33 * 0.99 && p.t < 7);
        const down = out.find(p => p.t > 7 && p.x <= 0.5);
        let over = 0; out.forEach(p => { if (p.t < 7) over = Math.max(over, p.x - 33.33); });
        ro("a", up ? up.t.toFixed(2) + " s (meta 6 s)" : "no llega");
        ro("b", down ? (down.t - 7).toFixed(2) + " s (meta ≤ 2 s)" : "no frena a tiempo");
        ro("c", (Math.max(0, over) * 3.6).toFixed(1) + " km/h");
      } else {
        let over = 0; out.forEach(p => { if (p.t > 1) over = Math.max(over, -2.4 - p.x); });
        ro("a", "-"); ro("b", "-"); ro("c", Math.max(0, over).toFixed(2) + " rad/s");
      }
      ro("d", peakOut.toFixed(0) + (peakOut > limit ? ` (se recorta a ${limit})` : ""));
    }
    document.addEventListener("themechange", draw);
    draw();
  };

  /* ---------- 10. XOR de clase vs. AES del guardado ---------- */
  LABS.xor = function (body) {
    body.insertAdjacentHTML("beforeend", `<div class="controls"><div class="ctrl"><label>Texto a guardar</label><input type="text" value='{"nickname":"PixelTurbo"}' style="padding:8px;border-radius:8px;border:1px solid var(--line-strong);background:var(--bg-elev);color:var(--ink);font:13px var(--font-mono)"></div><div class="ctrl"><label>Clave XOR (una letra)</label><input type="text" maxlength="4" value="K" style="padding:8px;border-radius:8px;border:1px solid var(--line-strong);background:var(--bg-elev);color:var(--ink);font:13px var(--font-mono)"></div></div>`);
    const [txt, key] = body.querySelectorAll("input");
    const ro = readout(body, [["enc", "Cifrado (hex)"], ["dec", "XOR otra vez con la misma clave"]]);
    function run() {
      const k = key.value || "K";
      const bytes = Array.from(txt.value).map((ch, i) => ch.charCodeAt(0) ^ k.charCodeAt(i % k.length));
      ro("enc", bytes.slice(0, 18).map(b => b.toString(16).padStart(2, "0")).join(" ") + (bytes.length > 18 ? " …" : ""));
      ro("dec", bytes.map((b, i) => String.fromCharCode(b ^ k.charCodeAt(i % k.length))).join(""));
    }
    txt.addEventListener("input", run); key.addEventListener("input", run); run();
  };

  document.querySelectorAll(".lab[data-lab]").forEach(el => {
    const fn = LABS[el.dataset.lab];
    const body = el.querySelector(".body") || el;
    if (fn) { try { fn(body); } catch (e) { body.insertAdjacentHTML("beforeend", `<p class="note">No se pudo iniciar el laboratorio: ${e.message}</p>`); } }
    // La consigna de “Probá” va al final, después de los controles y las lecturas.
    body.querySelectorAll(":scope > .ask").forEach(a => body.appendChild(a));
  });
})();
