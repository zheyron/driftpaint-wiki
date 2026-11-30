/* Driftpaint · Explorador del Mapa de sistemas de red y glosario. */
window.DP_GLOSSARY = {
  master: "Master Client: el jugador de la sala que hace de autoridad de la partida. No es un servidor: es un cliente con privilegios. Si se va, Photon elige otro.",
  dueno: "Dueño (Owner/Controller): el jugador que controla un objeto de red. En Driftpaint, cada jugador es dueño de su auto y simula su física.",
  mediator: "INetworkMediator: el contrato con el que el gameplay le habla a la red en idioma del juego (RequestFire, SendPaintDelta) sin conocer Photon.",
  provider: "INetworkProvider: el contrato de transporte (Connect, SendEvent, SetRoomProperties). Lo implementa PhotonManager.",
  raiseevent: "RaiseEvent: mensaje puntual de Photon identificado por un código (byte). No necesita PhotonView.",
  rpc: "RPC: llamada remota a un método marcado con [PunRPC] sobre una PhotonView.",
  roomprop: "Room Property: dato guardado en la sala de Photon. Lo ve cualquiera, incluso quien entra después, y sobrevive a un cambio de Master.",
  playerprop: "Player Property: dato guardado en cada jugador dentro de la sala (equipo, auto, barriles, puntaje).",
  roomobject: "Room Object: objeto de red que pertenece a la sala y no a un jugador. Se crea con InstantiateRoomObject y lo controla el Master.",
  playerttl: "PlayerTtl: milisegundos que la sala guarda el lugar de un jugador desconectado (30.000 en Driftpaint).",
  servertime: "PhotonNetwork.Time: reloj del servidor de Photon, igual en todos los clientes de la sala. Es la base de todas las técnicas de tiempo.",
  senttime: "info.SentServerTime: la hora del servidor en la que el emisor envió el paquete. Permite saber cuánto tardó en llegar.",
  confiable: "Confiable (reliable): Photon reenvía hasta que llega y respeta el orden. No confiable: si se pierde, el próximo paquete lo reemplaza.",
  jitter: "Jitter: variación de la latencia. Los paquetes no llegan a intervalos parejos aunque se envíen parejos.",
  rtt: "RTT (Round Trip Time): tiempo de ida y vuelta de un paquete. Es lo que muestra PhotonNetwork.GetPing().",
  delta: "PaintDelta: el mensaje que el Master manda cada 100 ms con las celdas que cambiaron, agrupadas por jugador.",
  snapshot: "PaintSnapshot: la grilla completa (equipos, dueños y contadores) que recibe quien entra tarde o se reconecta.",
  rle: "RLE (Run-Length Encoding): compresión que guarda pares (cantidad, valor) en lugar de repetir el mismo valor muchas veces.",
  hermite: "Curva de Hermite: interpolación cúbica que respeta la posición y la velocidad en cada extremo, así la trayectoria no tiene quiebres.",
  stencil: "Stencil: un buffer de la GPU donde el shader marca pixeles. La pintura escribe 1 para que otros efectos sepan dónde hay pintura.",
  mpb: "MaterialPropertyBlock: forma de pasarle valores a un renderer sin crear una copia del material.",
  serializationrate: "SerializationRate: cuántas veces por segundo PUN llama a OnPhotonSerializeView (20 en Driftpaint). SendRate es cuántos paquetes salen por segundo (30).",
  remoteconfig: "Unity Remote Config: servicio de Unity Gaming Services que entrega pares clave-valor para cambiar el juego sin publicar una versión nueva."
};

(function () {
  "use strict";
  const D = window.DP_DATA;
  const host = document.getElementById("explorer");
  if (!D || !host) return;
  const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = t => String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const cats = [...new Set(D.sistemas.map(s => s["Categoría"]))];
  const TABS = [
    ["sistemas", "Sistemas", D.sistemas.length],
    ["flujos", "Flujos paso a paso", D.flujos.length],
    ["eventos", "Eventos de red", D.eventos.length],
    ["propiedades", "Propiedades", D.propiedades.length],
    ["scripts", "Scripts", D.scripts.length],
    ["consigna", "Consigna", D.consigna.length]
  ];
  host.innerHTML = `
    <div class="tabs" role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${t[0]}" aria-selected="${i === 0}">${t[1]} <small>(${t[2]})</small></button>`).join("")}</div>
    <div class="bar">
      <input type="search" placeholder="Filtrar: un ID (PIN-03), un script, una palabra…" aria-label="Filtrar el mapa de sistemas">
      <select aria-label="Categoría"><option value="">Todas las categorías</option>${cats.map(c => `<option>${esc(c)}</option>`).join("")}</select>
      <span class="count" aria-live="polite"></span>
    </div>
    <div class="out"></div>`;
  const input = host.querySelector("input"), select = host.querySelector("select"), out = host.querySelector(".out"), count = host.querySelector(".count");
  let tab = "sistemas", openId = null;

  const fieldsSys = ["Qué hace en el juego", "Autoridad (quién decide)", "Cómo viaja por la red", "Mensajes y propiedades", "Confiabilidad y frecuencia", "Scripts principales", "Funciones clave", "Cómo se conecta (resumen)", "Lag, desconexión y casos borde", "Requisito de la consigna", "Tickets", "Estado en Backlog", "Notas: GDD vs. código"];
  const match = (obj, q) => !q || norm(Object.values(obj).join(" ")).includes(q);
  const catOf = obj => obj["Categoría"] || obj["Categorías"] || "";
  const catOk = obj => !select.value || catOf(obj) === select.value || catOf(obj).includes(select.value.slice(0, 3));

  function table(rows, cols) {
    if (!rows.length) return `<div class="empty">No hay filas que coincidan con el filtro. Probá borrar la búsqueda o elegir “Todas las categorías”.</div>`;
    return `<div class="tablewrap"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${linkIds(esc(r[c]))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  const linkIds = html => html.replace(/\b([A-Z]{3}-\d{2})\b/g, '<a class="chip" href="#mapa" data-sys="$1">$1</a>').replace(/ \/ /g, "<br>");

  function render() {
    const q = norm(input.value.trim());
    let html = "", n = 0;
    if (tab === "sistemas") {
      const rows = D.sistemas.filter(s => catOk(s) && match(s, q));
      n = rows.length;
      html = rows.map(s => `<details class="sys" id="sys-${s.ID}" ${s.ID === openId || rows.length === 1 ? "open" : ""}>
        <summary><span class="chip">${esc(s.ID)}</span><span class="name">${esc(s["Sistema / mecánica"])}</span><span class="cat">${esc(s["Categoría"])}</span></summary>
        <dl>${fieldsSys.filter(f => s[f]).map(f => `<dt>${esc(f)}</dt><dd>${linkIds(esc(s[f]))}</dd>`).join("")}
        ${flowFor(s.ID)}</dl></details>`).join("") || `<div class="empty">Ningún sistema coincide con “${esc(input.value)}”.</div>`;
    } else if (tab === "flujos") {
      const rows = D.flujos.filter(r => catOk(r) && match(r, q)); n = rows.length;
      html = table(rows, ["Sistema (ID)", "Flujo", "Paso", "Dónde corre", "Desde", "Hacia", "Vía", "Qué viaja o qué pasa"]);
    } else if (tab === "eventos") {
      const rows = D.eventos.filter(r => catOk(r) && match(r, q)); n = rows.length;
      html = table(rows, ["Código", "Evento", "Sistema (ID)", "Emisor → receptor", "Target y confiabilidad", "Payload real (orden en el código)", "Lo envía", "Lo recibe", "Validación al recibir"]);
    } else if (tab === "propiedades") {
      const rows = D.propiedades.filter(r => catOk(r) && match(r, q)); n = rows.length;
      html = table(rows, ["Clave", "Ámbito", "Sistema (ID)", "Tipo y valor", "Quién la escribe", "Cuándo", "Quién la lee"]);
    } else if (tab === "scripts") {
      const rows = D.scripts.filter(r => catOk(r) && match(r, q)); n = rows.length;
      html = table(rows, ["Capa", "Script", "Ruta", "Responsabilidad en la red", "Qué llama (mediator o provider)", "Qué escucha", "Sistemas (IDs)"]);
    } else {
      const rows = D.consigna.filter(r => match(r, q)); n = rows.length;
      html = table(rows, Object.keys(D.consigna[0] || {}));
    }
    out.innerHTML = html;
    count.textContent = `${n} resultado${n === 1 ? "" : "s"}`;
  }
  function flowFor(id) {
    const steps = D.flujos.filter(f => f["Sistema (ID)"] === id);
    if (!steps.length) return "";
    return `<dt>Flujo paso a paso</dt><dd><div class="tablewrap flow"><table><tbody>${steps.map(f => `<tr><td>${esc(f.Paso)}</td><td><b>${esc(f["Dónde corre"])}</b><br>${esc(f.Desde)} → ${esc(f.Hacia)}<br><small>${esc(f["Vía"])}</small></td><td>${esc(f["Qué viaja o qué pasa"])}</td></tr>`).join("")}</tbody></table></div></dd>`;
  }
  host.querySelectorAll("[role=tab]").forEach(b => b.addEventListener("click", () => {
    host.querySelectorAll("[role=tab]").forEach(x => x.setAttribute("aria-selected", x === b));
    tab = b.dataset.tab; render();
  }));
  input.addEventListener("input", render);
  select.addEventListener("change", render);
  host.addEventListener("click", e => {
    const c = e.target.closest("a.chip[data-sys]");
    if (c) { e.preventDefault(); e.stopPropagation(); window.DP_openSystem(c.dataset.sys); }
  });
  window.DP_openSystem = id => {
    tab = "sistemas"; openId = id;
    host.querySelectorAll("[role=tab]").forEach(x => x.setAttribute("aria-selected", x.dataset.tab === "sistemas"));
    select.value = ""; input.value = id; render();
    const el = document.getElementById("sys-" + id) || host;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  render();
})();
