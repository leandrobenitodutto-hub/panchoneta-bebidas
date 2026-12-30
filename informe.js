// ════════════════════════════════════════════════════════════════════════════
// INFORME COCA · unidades vendidas por producto y sucursal (incluye bebidas en combos)
// Usa del index: BEBIDAS_CONFIG, apiFetch, fetchConsumoCombos, procesarBebidas, nN
// ════════════════════════════════════════════════════════════════════════════

const INF_SUCURSALES = [
  { api: "Bv. Sarmiento",        k: "sarm",  corto: "Casa Central", color: "#e87828" },
  { api: "Terminal de Ómnibus",  k: "term",  corto: "Terminal",     color: "#a070e0" },
  { api: "Villa María Shopping", k: "shop",  corto: "Shopping",     color: "#4898e0" },
];
let _informe = null;

const infFmt = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
// Nombre corto del período: "Noviembre 2026" si es un mes, si no "01/11 → 15/11"
function infNombrePeriodo(d, h) {
  const finMes = new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0).getDate();
  if (d.endsWith("-01") && d.slice(0, 7) === h.slice(0, 7)) {
    const mes = MESES[Number(d.slice(5, 7)) - 1];
    const nombre = mes.charAt(0).toUpperCase() + mes.slice(1) + " " + d.slice(0, 4);
    return Number(h.slice(8, 10)) === finMes ? nombre : nombre + ` (al ${h.slice(8, 10)})`;
  }
  return `${infFmt(d).slice(0, 5)} → ${infFmt(h)}`;
}
// Mismo largo de período, inmediatamente antes (si es un mes, el mes anterior completo)
function infPeriodoAnterior(d, h) {
  if (d.endsWith("-01") && d.slice(0, 7) === h.slice(0, 7)) {
    const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
    const pm = new Date(y, m - 2, 1), ul = new Date(y, m - 1, 0);
    const f = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    return [f(pm), f(ul)];
  }
  const a = new Date(d + "T12:00:00Z"), b = new Date(h + "T12:00:00Z");
  const dias = Math.round((b - a) / 86400000) + 1;
  // Hasta 7 días: los mismos días de la semana anterior (ej. lunes a miércoles → lunes a miércoles pasado)
  if (dias <= 7) {
    const da = new Date(a); da.setUTCDate(da.getUTCDate() - 7);
    const ha = new Date(b); ha.setUTCDate(ha.getUTCDate() - 7);
    return [da.toISOString().slice(0, 10), ha.toISOString().slice(0, 10)];
  }
  // Más largo: la misma cantidad de días inmediatamente antes
  const hb = new Date(a); hb.setUTCDate(hb.getUTCDate() - 1);
  const db = new Date(hb); db.setUTCDate(db.getUTCDate() - dias + 1);
  return [db.toISOString().slice(0, 10), hb.toISOString().slice(0, 10)];
}

function mostrarFormInforme() {
  const comparar = _informe ? _informe.comparar : true;
  document.getElementById("mainContent").innerHTML = `
    <div style="background:var(--s1);border:1px solid var(--border);border-radius:12px;padding:14px 18px;margin-bottom:16px">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:18px;color:var(--mustard);letter-spacing:1px">📊 Informe de unidades vendidas</div>
      <div style="font-size:12px;color:var(--text2);margin-top:4px;line-height:1.5">
        Unidades de cada bebida por sucursal en el período de arriba (Desde / Hasta). Incluye las vendidas sueltas, por Pedidos Ya y las que van dentro de los combos.
        Siempre muestra las 3 sucursales.
      </div>
      <label style="display:flex;align-items:center;gap:10px;margin-top:12px;font-size:13px;cursor:pointer">
        <input type="checkbox" id="infComparar" ${comparar ? "checked" : ""} style="width:16px;height:16px;accent-color:#f0c040" onchange="document.getElementById('infCompFechas').style.display=this.checked?'grid':'none'">
        Comparar con otro período
      </label>
      <div id="infCompFechas" style="display:${comparar ? "grid" : "none"};grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
        <div><div class="filtro-label">Comparar desde</div><input type="date" class="filtro-input" id="infDesdeB"></div>
        <div><div class="filtro-label">Comparar hasta</div><input type="date" class="filtro-input" id="infHastaB"></div>
        <div style="grid-column:1/3;font-size:10px;color:var(--muted)">Si lo dejás vacío, compara con el período anterior (si elegiste un mes, el mes anterior completo).</div>
      </div>
    </div>
    <div class="estado" style="padding-top:20px"><div class="estado-icon">📊</div><div class="estado-sub">Elegí el período arriba y tocá <b>Generar informe</b></div></div>`;
}

// Unidades por bebida para una sucursal y período: { "coca 1l": {individual, combo, total}, ... }
function infContar(ventas, combos) { return procesarBebidas(ventas, combos); }

async function infLeerPeriodo(desde, hasta) {
  const ventas = await apiFetch(`/ventas?fecha_desde=${desde}&fecha_hasta=${hasta}`);
  const combosPorSuc = await Promise.all(INF_SUCURSALES.map((s) => fetchConsumoCombos(desde, hasta, [s.api])));
  const porSuc = {};
  INF_SUCURSALES.forEach((s, i) => {
    const vSuc = ventas.filter((v) => (v.sucursal || "").toLowerCase().includes(s.k));
    porSuc[s.api] = infContar(vSuc, combosPorSuc[i]);
  });
  return { desde, hasta, nombre: infNombrePeriodo(desde, hasta), porSuc };
}

async function consultarInforme() {
  const desde = document.getElementById("inputDesde").value;
  const hasta = document.getElementById("inputHasta").value;
  if (!desde || !hasta) { alert("Seleccioná las fechas"); return; }
  if (desde > hasta) { alert("La fecha Desde es posterior a Hasta"); return; }
  const compEl = document.getElementById("infComparar");
  const comparar = compEl ? compEl.checked : false;
  let dB = (document.getElementById("infDesdeB") || {}).value || "";
  let hB = (document.getElementById("infHastaB") || {}).value || "";
  if (comparar && (!dB || !hB)) [dB, hB] = infPeriodoAnterior(desde, hasta);

  const btn = document.getElementById("btnConsultar");
  btn.disabled = true; btn.textContent = "GENERANDO...";
  document.getElementById("mainContent").innerHTML = `<div class="estado"><div class="spinner"></div><div class="estado-title">Armando el informe</div><div class="estado-sub">${infFmt(desde)} → ${infFmt(hasta)}${comparar ? ` vs ${infFmt(dB)} → ${infFmt(hB)}` : ""}</div></div>`;
  try {
    const [A, B] = await Promise.all([infLeerPeriodo(desde, hasta), comparar ? infLeerPeriodo(dB, hB) : null]);
    // El período más viejo va primero en la comparación
    let P = [A];
    if (B) P = B.desde < A.desde ? [B, A] : [A, B];
    _informe = { comparar, periodos: P, promedio: !!(_informe && _informe.promedio) };
    renderInforme();
  } catch (e) {
    document.getElementById("mainContent").innerHTML = `<div class="estado"><div class="estado-icon">⚠️</div><div class="estado-title">Error</div><div class="estado-sub">${e.message}</div></div>`;
  } finally {
    btn.disabled = false; btn.textContent = "GENERAR INFORME";
  }
}

// Filas del informe: un producto por fila, con unidades por sucursal y período
function infFilas() {
  const { periodos } = _informe;
  return BEBIDAS_CONFIG.filter((b) => !b.esComboGenerico).map((b) => {
    const kw = b.keywords[0];
    const datos = periodos.map((p) => {
      const suc = INF_SUCURSALES.map((s) => (p.porSuc[s.api][kw] || { individual: 0, combo: 0, total: 0 }));
      return { suc, total: suc.reduce((t, x) => t + x.total, 0) };
    });
    return { b, datos };
  }).filter((f) => f.datos.some((d) => d.total > 0));
}

const infDias = (p) => Math.round((new Date(p.hasta + "T12:00:00Z") - new Date(p.desde + "T12:00:00Z")) / 86400000) + 1;
const infVar = (a, b) => a > 0 ? ((b - a) / a * 100) : (b > 0 ? null : 0);
const infVarTxt = (a, b) => { const v = infVar(a, b); if (v === null) return "nuevo"; return (v > 0 ? "+" : "") + v.toFixed(1) + "%"; };
const infVarColor = (a, b) => { const v = infVar(a, b); return v === null || v > 0 ? "var(--green)" : v < 0 ? "var(--red)" : "var(--muted)"; };

function renderInforme() {
  const { periodos } = _informe;
  const prom = !!_informe.promedio;
  const filas = infFilas();
  // Con "Promedio por día" cada cantidad se divide por los días del período
  const V = (pi, x) => prom ? x / infDias(periodos[pi]) : x;
  const F = (pi, x) => prom ? V(pi, x).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : nN(x);
  const cats = [];
  filas.forEach((f) => { if (!cats.includes(f.b.categoria)) cats.push(f.b.categoria); });

  const tablaPeriodo = (pi) => {
    const p = periodos[pi];
    const cuerpo = cats.map((cat) => {
      const fc = filas.filter((f) => f.b.categoria === cat);
      const tot = INF_SUCURSALES.map((_, si) => fc.reduce((t, f) => t + f.datos[pi].suc[si].total, 0));
      return `<tr><td colspan="${INF_SUCURSALES.length + 2}" style="background:var(--s2);font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--muted);font-weight:600">${cat}</td></tr>` +
        fc.map((f) => `<tr>
          <td style="font-weight:600;color:${f.b.color}">${f.b.nombre}</td>
          ${f.datos[pi].suc.map((x) => `<td class="num" title="Sueltas ${x.individual} · En combos ${x.combo}">${F(pi, x.total)}</td>`).join("")}
          <td class="num" style="color:var(--mustard);font-weight:700">${F(pi, f.datos[pi].total)}</td></tr>`).join("") +
        (fc.length > 1 ? `<tr><td style="color:var(--text2);font-weight:700">Total ${cat.replace(/^\S+\s/, "")}</td>${tot.map((t) => `<td class="num" style="font-weight:700">${F(pi, t)}</td>`).join("")}<td class="num" style="color:var(--mustard);font-weight:700">${F(pi, tot.reduce((a, b) => a + b, 0))}</td></tr>` : "");
    }).join("");
    const totSuc = INF_SUCURSALES.map((_, si) => filas.reduce((t, f) => t + f.datos[pi].suc[si].total, 0));
    return `<div class="section">
      <div class="stitle"><span>📅</span>${p.nombre} <span style="font-size:11px;color:var(--muted);font-family:'DM Mono',monospace;margin-left:6px">${infFmt(p.desde)} → ${infFmt(p.hasta)} · ${infDias(p)} días${prom ? " · promedio por día" : ""}</span></div>
      <div class="tw" style="overflow-x:auto"><table class="dt">
        <thead><tr><th>Producto</th>${INF_SUCURSALES.map((s) => `<th class="num" style="color:${s.color}">${s.corto}</th>`).join("")}<th class="num">Total</th></tr></thead>
        <tbody>${cuerpo || `<tr><td colspan="5" style="text-align:center;color:var(--muted)">Sin ventas de bebidas</td></tr>`}
        <tr style="background:var(--s2)"><td style="font-weight:700;color:var(--text)">${prom ? "TOTAL POR DÍA" : "TOTAL UNIDADES"}</td>${totSuc.map((t) => `<td class="num" style="font-weight:700;color:var(--text)">${F(pi, t)}</td>`).join("")}<td class="num" style="font-weight:700;color:var(--mustard)">${F(pi, totSuc.reduce((a, b) => a + b, 0))}</td></tr>
        </tbody></table></div></div>`;
  };

  let comparacion = "";
  if (periodos.length === 2) {
    const [pa, pb] = periodos;
    const N = (x) => prom ? x.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : nN(x);
    const filasComp = filas.map((f) => {
      const celdas = INF_SUCURSALES.map((_, si) => {
        const a = V(0, f.datos[0].suc[si].total), b = V(1, f.datos[1].suc[si].total);
        return `<td class="num">${N(a)} → ${N(b)}<div style="font-size:10px;color:${infVarColor(a, b)}">${infVarTxt(a, b)}</div></td>`;
      }).join("");
      const a = V(0, f.datos[0].total), b = V(1, f.datos[1].total);
      return `<tr><td style="font-weight:600;color:${f.b.color}">${f.b.nombre}</td>${celdas}<td class="num" style="font-weight:700;color:var(--mustard)">${N(a)} → ${N(b)}<div style="font-size:10px;color:${infVarColor(a, b)}">${infVarTxt(a, b)}</div></td></tr>`;
    }).join("");
    const tA = V(0, filas.reduce((t, f) => t + f.datos[0].total, 0)), tB = V(1, filas.reduce((t, f) => t + f.datos[1].total, 0));
    comparacion = `<div class="section">
      <div class="stitle"><span>📈</span>Comparación ${pa.nombre} → ${pb.nombre}${prom ? " · promedio por día" : ""}</div>
      <div class="tw" style="overflow-x:auto"><table class="dt">
        <thead><tr><th>Producto</th>${INF_SUCURSALES.map((s) => `<th class="num" style="color:${s.color}">${s.corto}</th>`).join("")}<th class="num">Total</th></tr></thead>
        <tbody>${filasComp}
        <tr style="background:var(--s2)"><td style="font-weight:700;color:var(--text)">${prom ? "TOTAL POR DÍA" : "TOTAL UNIDADES"}</td>${INF_SUCURSALES.map((_, si) => { const a = V(0, filas.reduce((t, f) => t + f.datos[0].suc[si].total, 0)), b = V(1, filas.reduce((t, f) => t + f.datos[1].suc[si].total, 0)); return `<td class="num" style="font-weight:700">${N(a)} → ${N(b)}<div style="font-size:10px;color:${infVarColor(a, b)}">${infVarTxt(a, b)}</div></td>`; }).join("")}
        <td class="num" style="font-weight:700;color:var(--mustard)">${N(tA)} → ${N(tB)}<div style="font-size:10px;color:${infVarColor(tA, tB)}">${infVarTxt(tA, tB)}</div></td></tr>
        </tbody></table></div></div>`;
  }

  document.getElementById("mainContent").innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
      <button onclick="descargarInformeExcel()" style="flex:1;min-width:160px;padding:12px;background:var(--green);color:#0c0b09;border:none;border-radius:8px;font-family:'Bebas Neue',sans-serif;font-size:15px;letter-spacing:1px;cursor:pointer">⬇️ DESCARGAR EXCEL</button>
      <label style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:var(--s2);border:1px solid ${prom ? "var(--mustard)" : "var(--border2)"};border-radius:8px;cursor:pointer;font-size:13px;color:var(--text)">
        <input type="checkbox" ${prom ? "checked" : ""} onchange="_informe.promedio=this.checked;renderInforme()" style="width:16px;height:16px;accent-color:#f0c040"> 📆 Promedio por día
      </label>
      <button onclick="mostrarFormInforme()" style="padding:12px 16px;background:var(--s2);color:var(--text2);border:1px solid var(--border2);border-radius:8px;font-family:'Bebas Neue',sans-serif;font-size:15px;letter-spacing:1px;cursor:pointer">⚙️ OPCIONES</button>
    </div>
    <div class="info-box">💡 Unidades = vendidas sueltas (salón + Pedidos Ya) + las que van dentro de combos. Tocá un número para ver cuántas fueron sueltas y cuántas en combos.${prom ? " Con promedio por día, cada cantidad se divide por los días del período, así podés comparar meses de distinto largo o un mes que todavía no cerró." : ""}</div>
    ${comparacion}
    ${periodos.map((_, i) => tablaPeriodo(i)).reverse().join("")}`;
  document.getElementById("footerInfo").textContent = periodos.map((p) => p.nombre).join(" vs ");
  document.getElementById("headerInfo").textContent = periodos.map((p) => p.nombre).join(" vs ");
}

function descargarInformeExcel() {
  if (!_informe) return;
  if (typeof XLSX === "undefined") { alert("No se pudo cargar el generador de Excel. Revisá la conexión y recargá la página."); return; }
  const { periodos } = _informe;
  const filas = infFilas();
  const wb = XLSX.utils.book_new();
  const sucNombres = INF_SUCURSALES.map((s) => s.corto);

  periodos.forEach((p, pi) => {
    const aoa = [
      ["La Panchoneta · Unidades vendidas por sucursal"],
      [`Período: ${p.nombre} (${infFmt(p.desde)} al ${infFmt(p.hasta)})`],
      ["Incluye bebidas vendidas sueltas, por Pedidos Ya y dentro de combos"],
      [],
      ["Categoría", "Producto", ...sucNombres, "Total", "", ...sucNombres.map((s) => s + " /día"), "Total /día"],
    ];
    const dias = infDias(p);
    const pd = (x) => Math.round(x / dias * 10) / 10;
    filas.forEach((f) => aoa.push([f.b.categoria.replace(/^\S+\s/, ""), f.b.nombre, ...f.datos[pi].suc.map((x) => x.total), f.datos[pi].total, "", ...f.datos[pi].suc.map((x) => pd(x.total)), pd(f.datos[pi].total)]));
    const tot = INF_SUCURSALES.map((_, si) => filas.reduce((t, f) => t + f.datos[pi].suc[si].total, 0));
    const totG = tot.reduce((a, b) => a + b, 0);
    aoa.push(["", "TOTAL UNIDADES", ...tot, totG, "", ...tot.map(pd), pd(totG)]);
    aoa.splice(3, 0, [`Días del período: ${dias}`]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 16 }, { wch: 22 }, ...sucNombres.map(() => ({ wch: 13 })), { wch: 10 }, { wch: 3 }, ...sucNombres.map(() => ({ wch: 16 })), { wch: 11 }];
    XLSX.utils.book_append_sheet(wb, ws, p.nombre.slice(0, 31).replace(/[\\/?*[\]:]/g, "-"));
  });

  if (periodos.length === 2) {
    const [pa, pb] = periodos;
    const cab = ["Producto"];
    sucNombres.forEach((s) => cab.push(`${s} ${pa.nombre}`, `${s} ${pb.nombre}`, `${s} Var %`));
    cab.push(`Total ${pa.nombre}`, `Total ${pb.nombre}`, "Total Var %");
    const pct = (a, b) => { const v = infVar(a, b); return v === null ? "nuevo" : Math.round(v * 10) / 10; };
    const aoa = [[`Comparación ${pa.nombre} vs ${pb.nombre}`], [], cab];
    filas.forEach((f) => {
      const r = [f.b.nombre];
      INF_SUCURSALES.forEach((_, si) => { const a = f.datos[0].suc[si].total, b = f.datos[1].suc[si].total; r.push(a, b, pct(a, b)); });
      r.push(f.datos[0].total, f.datos[1].total, pct(f.datos[0].total, f.datos[1].total));
      aoa.push(r);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 22 }, ...cab.slice(1).map(() => ({ wch: 14 }))];
    XLSX.utils.book_append_sheet(wb, ws, "Comparación");
  }

  // Detalle: sueltas vs combos
  const det = [["Período", "Sucursal", "Producto", "Sueltas (salón + Pedidos Ya)", "En combos", "Total"]];
  periodos.forEach((p, pi) => filas.forEach((f) => INF_SUCURSALES.forEach((s, si) => {
    const x = f.datos[pi].suc[si];
    if (x.total) det.push([p.nombre, s.corto, f.b.nombre, x.individual, x.combo, x.total]);
  })));
  const wsd = XLSX.utils.aoa_to_sheet(det);
  wsd["!cols"] = [{ wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 26 }, { wch: 11 }, { wch: 9 }];
  XLSX.utils.book_append_sheet(wb, wsd, "Detalle sueltas-combos");

  const nombreArchivo = "panchoneta_unidades_" + periodos.map((p) => p.desde.slice(0, 7)).join("_") + ".xlsx";
  XLSX.writeFile(wb, nombreArchivo);
}
