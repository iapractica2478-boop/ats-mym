/* Análisis de Trabajo Seguro (ATS) - M & M TORRES
   Formulario web estático: funciona en celular y computador.
   Mismo esquema del Permiso de Trabajo en Alturas. */
(function () {
  "use strict";

  var CFG = window.ATS_CONFIG || {};
  var CAT = window.ATS_CATALOGO || { peligros: [], simultaneas: [] };
  var DESTINO = CFG.correoDestino || "auxingenieria@mymtorres.com";
  var DEST = DESTINO;
  var STORE_KEY = "ats_borrador_v1";
  var MAX_WORKERS = 10, MIN_WORKERS = 3, N_PASOS = 6;
  var OTRO = "__otro__", TODOS = "__todos__";
  var VERSION_TXT = "VERSIÓN 3<br>FECHA: 16-03-2024";

  // ---------- Estructura del formato (igual al Excel, hoja "ATS (2)") ----------
  var PERMISOS = [
    { k: "alturas", t: "Trabajo en Alturas / andamios, escaleras, estructuras" },
    { k: "excavacion", t: "Trabajo de excavación" },
    { k: "electrico", t: "Trabajo eléctrico" },
    { k: "caliente", t: "Trabajo en caliente" }
  ];
  var CIERRE = [
    "1. ¿Este análisis de riesgos lo he (hemos) hecho a conciencia?",
    "2. ¿Hay deficiencias o falta implementar controles, puede ocurrir un accidente?",
    "3. Si la tarea involucra algún riesgo potencial de FATALIDAD, avise al supervisor.",
    "4. ¿Todos los controles están implementados, hay poca posibilidad que ocurra un accidente?"
  ];
  var TIPOS_DOC = ["C.C", "C.E", "PAP", "P.T", "P.E.P"];
  var PERSONAS = [
    { k: "autoriza", t: "9. Persona que autoriza el trabajo" },
    { k: "coordinador", t: "10. Coordinador de trabajo en alturas (si aplica)" }
  ];
  var FRASE = "REALIZANDO JUNTOS EL ANÁLISIS DE TRABAJO SEGURO CREAMOS UN AMBIENTE DE TRABAJO LIBRE DE LESIONES Y ENFERMEDADES QUE NOS PERMITE REGRESAR SANOS Y SALVOS A NUESTROS HOGARES DESPUÉS DE NUESTRA JORNADA LABORAL.";

  // ---------- Estado ----------
  var S = {};
  var personal = (CFG.personal || []).slice();

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (k) { if (k) e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); });
    return e;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function hoyCorta() { var d = new Date(); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); }
  function horaAhora() { var d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }

  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } }
  function load() { try { var r = localStorage.getItem(STORE_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }

  function toast(msg, ms) {
    var t = $("toast"); t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.add("hidden"); }, ms || 3500);
  }
  function busy(on, txt) { $("busyText").textContent = txt || "Generando PDF…"; $("busy").classList.toggle("hidden", !on); }

  // ---------- Controles ----------
  function seg(key, opts, onChange) {
    opts = opts || ["SI", "NO", "N/A"];
    var box = el("div", { class: "seg", role: "group", "data-seg": key });
    function paint() { box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-v") === S[key] ? "true" : "false"); }); }
    opts.forEach(function (o) {
      var b = el("button", { type: "button", "data-v": o, "aria-pressed": S[key] === o ? "true" : "false", text: o });
      b.addEventListener("click", function () {
        S[key] = S[key] === o ? "" : o;
        paint(); save(); if (onChange) onChange();
      });
      box.appendChild(b);
    });
    box._paint = paint;
    return box;
  }
  function bindInput(node, key) {
    node.setAttribute("data-k", key);
    if (S[key] != null) node.value = S[key];
    node.addEventListener("input", function () { S[key] = node.value; node.classList.remove("req-missing"); save(); });
    node.addEventListener("change", function () { S[key] = node.value; save(); });
    return node;
  }
  function textInput(key, ph, cls) {
    return bindInput(el("input", { type: "text", placeholder: ph || "", class: cls || "", autocomplete: "off" }), key);
  }

  // ---------- Firma ----------
  var sig = { key: null, btn: null, drawn: false };
  function sigButton(key, label) {
    var b = el("button", { type: "button", class: "sig-btn", "aria-label": "Firmar: " + label });
    function paint() {
      b.innerHTML = "";
      if (S[key]) b.appendChild(el("img", { src: S[key], alt: "Firma" }));
      else b.textContent = "✍ Toque para firmar";
    }
    paint();
    b._paint = paint;
    b.addEventListener("click", function () { openSig(key, b, label); });
    return b;
  }
  function openSig(key, btn, label) {
    sig.key = key; sig.btn = btn; sig.drawn = false;
    $("sigTitle").textContent = "Firma – " + (label || "");
    var c = $("sigCanvas"), ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    if (S[key]) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, c.width, c.height); }; im.src = S[key]; sig.drawn = true; }
    $("sigModal").classList.remove("hidden");
  }
  function initSigPad() {
    var c = $("sigCanvas"), ctx = c.getContext("2d"), drawing = false, last = null;
    function pos(e) { var r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * c.width / r.width, y: (e.clientY - r.top) * c.height / r.height }; }
    c.addEventListener("pointerdown", function (e) { drawing = true; last = pos(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
    c.addEventListener("pointermove", function (e) {
      if (!drawing) return; var p = pos(e);
      ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#0b1f66";
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; sig.drawn = true; e.preventDefault();
    });
    function up() { drawing = false; }
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    $("sigClear").addEventListener("click", function () { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); sig.drawn = false; });
    $("sigCancel").addEventListener("click", function () { $("sigModal").classList.add("hidden"); });
    $("sigOk").addEventListener("click", function () {
      S[sig.key] = sig.drawn ? c.toDataURL("image/png") : "";
      save(); sig.btn._paint(); $("sigModal").classList.add("hidden");
    });
  }

  // ---------- Personal (desde Excel) ----------
  function loadPersonal() {
    if (!window.XLSX || location.protocol === "file:") return Promise.resolve(false);
    return fetch("LISTADO_PERSONAL.xlsx", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      var wb = XLSX.read(buf, { type: "array" });
      var ws = wb.Sheets[wb.SheetNames[0]];
      var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
      var head = (rows[0] || []).map(function (h) { return String(h).toUpperCase().trim(); });
      var iN = head.findIndex(function (h) { return h.indexOf("NOMBRE") >= 0; });
      var iC = head.findIndex(function (h) { return h === "CC" || h.indexOf("CEDULA") >= 0 || h.indexOf("CÉDULA") >= 0 || h.indexOf("DOCUMENTO") >= 0; });
      var iK = head.findIndex(function (h) { return h.indexOf("CARGO") >= 0; });
      if (iN < 0) iN = 0; if (iC < 0) iC = 1;
      var list = [];
      rows.slice(1).forEach(function (r) {
        var n = String(r[iN] || "").trim(), c = String(r[iC] || "").replace(/[^\dA-Za-z]/g, "");
        if (n) list.push({ nombre: n, cc: c, cargo: iK >= 0 ? String(r[iK] || "").trim() : "" });
      });
      if (list.length) { personal = list; return true; }
      return false;
    }).catch(function () { return false; });
  }
  function sortPersonal() { personal.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); }); }

  // ---------- 1. Datos básicos ----------
  function ciudadTxt() { return S.ciudad === OTRO ? (S.ciudadOtra || "") : (S.ciudad || ""); }
  function lugarTxt() { var c = ciudadTxt(); return c + (S.sitio ? (c ? " - " : "") + S.sitio : ""); }
  function buildBasicos() {
    var sel = $("ciudad");
    sel.innerHTML = "";
    sel.appendChild(el("option", { value: "", text: "Seleccione la ciudad…" }));
    (CFG.ciudades || []).forEach(function (c) { sel.appendChild(el("option", { value: c, text: c })); });
    sel.appendChild(el("option", { value: OTRO, text: "Otra…" }));
    ["empresa", "ciudad", "ciudadOtra", "sitio", "observaciones"].forEach(function (id) { bindInput($(id), id); });
    function toggleOtra() { $("ciudadOtraWrap").classList.toggle("hidden", sel.value !== OTRO); }
    sel.addEventListener("change", toggleOtra); toggleOtra();
    $("fecha").value = S.fecha;
  }

  // ---------- 2. Permisos ----------
  function buildPermisos() {
    var host = $("permisos"); host.innerHTML = "";
    PERMISOS.forEach(function (p) {
      var cb = el("input", { type: "checkbox" });
      cb.checked = !!S["perm_" + p.k];
      cb.addEventListener("change", function () { S["perm_" + p.k] = cb.checked; save(); });
      host.appendChild(el("label", { class: "tog" }, [cb, p.t]));
    });
  }

  // ---------- 3. Pasos ----------
  function buildPasos() {
    var host = $("pasos"); host.innerHTML = "";
    for (var i = 1; i <= N_PASOS; i++) {
      host.appendChild(el("div", { class: "paso" }, [el("b", { text: String(i) }), textInput("paso" + i, i === 1 ? "Ej: Inspección y alistamiento de equipos" : "")]));
    }
  }

  // ---------- 4 y 5. Peligros / simultáneas ----------
  function riesgoItem(key, r, otro) {
    var box = el("div", { class: "riesgo" + (S[key] === "SI" ? " si" : "") });
    var label = el("div", { class: "row-label", text: r.riesgo });
    var s = seg(key, null, function () { box.classList.toggle("si", S[key] === "SI"); });
    box.appendChild(el("div", { class: "row" }, [label, s]));
    if (otro) box.appendChild(textInput(key + "_txt", "¿Cuál? Peligro / riesgo / control", "otro-txt"));
    else if (r.consecuencias || r.controles) {
      box.appendChild(el("details", null, [
        el("summary", { text: "Ver consecuencias y controles" }),
        el("p", { html: "<b>Consecuencias:</b> " + esc(r.consecuencias) }),
        el("p", { html: "<b>Medidas de control:</b> " + esc(r.controles) })
      ]));
    }
    return box;
  }
  function buildGrupos(hostId, grupos, pfx, nOtros) {
    var host = $(hostId); host.innerHTML = "";
    grupos.forEach(function (g, gi) {
      var gb = el("div", { class: "grupo" }, [el("h3", { text: g.peligro })]);
      g.riesgos.forEach(function (r, ri) { gb.appendChild(riesgoItem(pfx + gi + "_" + ri, r)); });
      host.appendChild(gb);
    });
    if (nOtros) {
      var ob = el("div", { class: "grupo" }, [el("h3", { text: "Otro, ¿cuál?" })]);
      for (var o = 0; o < nOtros; o++) ob.appendChild(riesgoItem(pfx + "otro" + o, { riesgo: "Otro " + (nOtros > 1 ? (o + 1) : "") }, true));
      host.appendChild(ob);
    }
  }
  function marcarNaVacios() {
    CAT.peligros.forEach(function (g, gi) { g.riesgos.forEach(function (r, ri) { var k = "pel" + gi + "_" + ri; if (!S[k]) S[k] = "N/A"; }); });
    save(); buildGrupos("peligros", CAT.peligros, "pel", 2);
    toast("Se marcó N/A en los riesgos que estaban vacíos.");
  }

  // ---------- 6. Cierre ----------
  function buildCierre() {
    var host = $("cierre"); host.innerHTML = "";
    CIERRE.forEach(function (q, i) {
      host.appendChild(el("div", { class: "row" }, [el("div", { class: "row-label", text: q }), seg("cie" + i, ["SI", "NO"])]));
    });
  }

  // ---------- 7. Trabajadores ----------
  function workerName(i) { return S["w" + i + "_sel"] === OTRO ? (S["w" + i + "_nombreOtro"] || "") : (S["w" + i + "_nombre"] || ""); }
  function workerDoc(i) { return S["w" + i + "_sel"] === OTRO ? (S["w" + i + "_ccOtro"] || "") : (S["w" + i + "_cc"] || ""); }
  function workerTipo(i) { return S["w" + i + "_tipo"] || "C.C"; }

  function buildWorkers() {
    var host = $("workers"); host.innerHTML = "";
    var n = Math.max(MIN_WORKERS, Math.min(MAX_WORKERS, S.nW || MIN_WORKERS));
    for (var i = 1; i <= n; i++) host.appendChild(buildWorker(i));
    $("btnAddWorker").classList.toggle("hidden", n >= MAX_WORKERS);
  }
  function buildWorker(i) {
    var p = "w" + i + "_";
    var selN = el("select", { class: "pick", "aria-label": "Nombre trabajador " + i, id: p + "selN" });
    var selC = el("select", { class: "pick", "aria-label": "Documento trabajador " + i, id: p + "selC" });
    selN.appendChild(el("option", { value: "", text: "Seleccione nombre…" }));
    selC.appendChild(el("option", { value: "", text: "Seleccione número…" }));
    personal.forEach(function (x, idx) {
      selN.appendChild(el("option", { value: String(idx), text: x.nombre }));
      selC.appendChild(el("option", { value: String(idx), text: x.cc }));
    });
    selN.appendChild(el("option", { value: OTRO, text: "Otro (escribir)…" }));
    selC.appendChild(el("option", { value: OTRO, text: "Otro (escribir)…" }));

    var ccOtro = textInput(p + "ccOtro", "Número"); ccOtro.setAttribute("inputmode", "numeric");
    var otroWrap = el("div", { class: "grid2" + (S[p + "sel"] === OTRO ? "" : " hidden"), style: "margin-top:8px" }, [
      el("label", null, ["Nombre y apellidos", textInput(p + "nombreOtro", "Nombre y apellidos")]),
      el("label", null, ["Número de documento", ccOtro])
    ]);

    var cur = S[p + "sel"];
    if (cur === OTRO) { selN.value = OTRO; selC.value = OTRO; }
    else if (S[p + "nombre"]) {
      var idx = personal.findIndex(function (x) { return x.nombre === S[p + "nombre"]; });
      if (idx >= 0) { selN.value = String(idx); selC.value = String(idx); }
    }
    var cargo = textInput(p + "cargo", "Ej: Técnico, Liniero, Supervisor");

    function apply(v) {
      selN.value = v; selC.value = v;
      S[p + "sel"] = v;
      if (v === OTRO) { S[p + "nombre"] = ""; S[p + "cc"] = ""; otroWrap.classList.remove("hidden"); }
      else {
        otroWrap.classList.add("hidden");
        var x = personal[+v];
        S[p + "nombre"] = v === "" || !x ? "" : x.nombre;
        S[p + "cc"] = v === "" || !x ? "" : x.cc;
        if (x && x.cargo && !S[p + "cargo"]) { S[p + "cargo"] = x.cargo; cargo.value = x.cargo; }
      }
      selN.classList.remove("req-missing");
      save();
    }
    selN.addEventListener("change", function () { apply(selN.value); });
    selC.addEventListener("change", function () { apply(selC.value); });

    var tipo = el("select", { "aria-label": "Clase de documento " + i });
    TIPOS_DOC.forEach(function (t) { tipo.appendChild(el("option", { value: t, text: t })); });
    tipo.value = workerTipo(i);
    tipo.addEventListener("change", function () { S[p + "tipo"] = tipo.value; save(); });

    return el("div", { class: "worker" }, [
      el("div", { class: "worker-head" }, [el("span", { class: "worker-num", text: String(i) }), "Trabajador " + i]),
      el("div", { class: "grid2" }, [
        el("label", { class: "span2" }, ["Nombres y apellidos", selN]),
        el("label", null, ["Clase de documento", tipo]),
        el("label", null, ["Número de documento", selC])
      ]),
      otroWrap,
      el("div", { class: "grid2", style: "margin-top:10px" }, [
        el("label", null, ["Cargo", cargo]),
        el("label", null, ["Firma", sigButton(p + "firma", "Trabajador " + i)])
      ])
    ]);
  }

  // ---------- 9-10. Personas ----------
  function buildPersonas() {
    var dl = $("dlPersonal");
    if (!dl) { dl = el("datalist", { id: "dlPersonal" }); document.body.appendChild(dl); }
    dl.innerHTML = "";
    personal.forEach(function (x) { dl.appendChild(el("option", { value: x.nombre })); });
    document.querySelectorAll(".person").forEach(function (box) {
      var k = "p_" + box.getAttribute("data-key") + "_";
      box.innerHTML = "";
      var n = textInput(k + "nombre", "Escriba o seleccione"); n.setAttribute("list", "dlPersonal");
      var c = textInput(k + "cc", "Número"); c.setAttribute("inputmode", "numeric");
      n.addEventListener("input", function () {
        var m = personal.find(function (x) { return x.nombre.toLowerCase() === n.value.trim().toLowerCase(); });
        if (m) { c.value = m.cc; S[k + "cc"] = m.cc; save(); }
      });
      box.appendChild(el("div", { class: "grid2" }, [
        el("label", null, ["Nombre y apellido completo", n]),
        el("label", null, ["CC", c]),
        el("label", { class: "span2" }, ["Firma", sigButton(k + "firma", box.closest(".card").querySelector("h2").textContent)])
      ]));
    });
  }

  function defaults() {
    if (!S.fecha) S.fecha = hoyCorta();
    if (S.empresa == null) S.empresa = CFG.empresa || "M & M TORRES";
  }
  function buildAll() {
    defaults();
    buildBasicos(); buildPermisos(); buildPasos();
    buildGrupos("peligros", CAT.peligros, "pel", 2);
    buildGrupos("simultaneas", CAT.simultaneas, "sim", 1);
    buildCierre(); buildWorkers(); buildPersonas();
    actualizarEstado();
  }

  // ---------- Validación ----------
  function validar() {
    var faltan = [];
    function mark(node, name) { if (node) node.classList.add("req-missing"); faltan.push({ node: node, name: name }); }
    if (!ciudadTxt()) mark(S.ciudad === OTRO ? $("ciudadOtra") : $("ciudad"), "Lugar");
    if (!S.paso1) mark(document.querySelector('[data-k="paso1"]'), "Paso 1 de la tarea");
    if (!workerName(1)) mark($("w1_selN"), "Trabajador 1");
    if (faltan.length) {
      toast("Complete: " + faltan.map(function (f) { return f.name; }).join(", "), 5000);
      if (faltan[0].node) faltan[0].node.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    return true;
  }

  // ---------- Réplica del formato para PDF ----------
  function X(v, want) { return v === want ? "X" : ""; }
  function v(k) { return esc(S[k] || ""); }
  function sigImg(k) { return S[k] ? '<img src="' + S[k] + '" alt="">' : ""; }
  function header() {
    return '<table class="hdr"><colgroup><col style="width:15%"><col style="width:65%"><col style="width:20%"></colgroup><tr>' +
      '<td><img src="' + (window.TSA_LOGO || "img/logo-mym.png") + '" alt=""></td>' +
      '<td class="c b" style="font-size:13px">ANÁLISIS DE TRABAJO SEGURO</td>' +
      '<td class="c b" style="font-size:9px">' + VERSION_TXT + "</td></tr></table>";
  }
  function sec(t, cols) { return '<tr><td class="sec" colspan="' + cols + '">' + esc(t) + "</td></tr>"; }
  function cols(ws) { return "<colgroup>" + ws.map(function (w) { return '<col style="width:' + w + '%">'; }).join("") + "</colgroup>"; }

  // Cada bloque: { head: filas de encabezado (se repiten si el bloque sigue en otra hoja), rows: [fn(primeraEnHoja) -> html] }
  function bloques() {
    var B = [];
    // 1. Datos básicos
    B.push({ cg: cols([14, 56, 10, 20]), head: sec("1. Datos básicos", 4), rows: [function () {
      return '<tr><td class="b">Empresa:</td><td class="g">' + v("empresa") + '</td><td class="b">Fecha:</td><td class="g c">' + esc(S.fecha) + "</td></tr>" +
        '<tr><td class="b">Lugar:</td><td class="g" colspan="3">' + esc(lugarTxt()) + "</td></tr>";
    }] });
    // 2. Permisos
    B.push({ cg: cols([4, 46, 4, 46]), head: sec("2. Permisos de trabajo: marque los permisos de trabajo requeridos para la tarea y mantenga el formato respectivo en el sitio", 4), rows: [function () {
      function c(p) { return '<td class="x">' + (S["perm_" + p.k] ? "X" : "") + "</td><td>" + esc(p.t) + "</td>"; }
      return "<tr>" + c(PERMISOS[0]) + c(PERMISOS[1]) + "</tr><tr>" + c(PERMISOS[2]) + c(PERMISOS[3]) + "</tr>";
    }] });
    // 3. Pasos
    var pr = [];
    for (var i = 1; i <= N_PASOS; i++) (function (i) { pr.push(function () { return '<tr><td class="c b">' + i + '</td><td class="g">' + v("paso" + i) + "</td></tr>"; }); })(i);
    B.push({ cg: cols([4, 96]), head: sec("3. Pasos de la tarea - Describa el paso a paso de la tarea a ejecutar", 2), rows: pr });
    // 4. Peligros
    B.push(tablaRiesgos("4. Peligros - Riesgos - Consecuencias - Medidas de control", "Peligro", "Riesgo", CAT.peligros, "pel", 2));
    // 5. Simultáneas
    B.push(tablaRiesgos("5. Operaciones / trabajos simultáneos: verifique y coordine con los vecinos de trabajo el control de los riesgos de las tareas", "Operaciones / trabajos simultáneos", "Peligro / Riesgo", CAT.simultaneas, "sim", 1));
    // 6. Cierre
    B.push({ cg: cols([84, 8, 8]), head: sec("6. Análisis de cierre - Verifiquemos que ahora es seguro hacer la tarea", 3) + "<tr><th></th><th>SI</th><th>NO</th></tr>",
      rows: CIERRE.map(function (q, qi) { return function () { return "<tr><td>" + esc(q) + '</td><td class="x">' + X(S["cie" + qi], "SI") + '</td><td class="x">' + X(S["cie" + qi], "NO") + "</td></tr>"; }; }) });
    // 7. Firmas
    var wr = [];
    for (var w = 1; w <= MAX_WORKERS; w++) (function (w) {
      wr.push(function () {
        var n = workerName(w);
        return '<tr><td class="c b">' + w + '</td><td class="g">' + esc(n) + '</td><td class="g c">' + (n ? esc(workerTipo(w)) + " " : "") + esc(workerDoc(w)) +
          '</td><td class="g">' + v("w" + w + "_cargo") + '</td><td class="sig">' + sigImg("w" + w + "_firma") + "</td></tr>";
      });
    })(w);
    B.push({ cg: cols([4, 34, 20, 18, 24]), head: sec("7. Firmas de los trabajadores", 5) +
      '<tr><th>N.º</th><th>Nombres y apellidos</th><th style="font-size:7.5px">Clase de documento (C.C / C.E / PAP / P.T / P.E.P) y número</th><th>Cargo</th><th>Firma</th></tr>', rows: wr });
    // 8. Observaciones
    B.push({ cg: cols([100]), head: sec("8. Observaciones", 1), rows: [function () { return '<tr><td class="multi g" style="height:54px">' + v("observaciones") + "</td></tr>"; }] });
    // 9-10
    PERSONAS.forEach(function (pp) {
      var k = "p_" + pp.k + "_";
      B.push({ cg: cols([40, 25, 35]), head: sec(pp.t, 3) + "<tr><th>Nombre y apellido completo</th><th>CC</th><th>Firma</th></tr>",
        rows: [function () { return '<tr><td class="g">' + v(k + "nombre") + '</td><td class="g c">' + v(k + "cc") + '</td><td class="sig">' + sigImg(k + "firma") + "</td></tr>"; }] });
    });
    return B;
  }

  function tablaRiesgos(titulo, h1, h2, grupos, pfx, nOtros) {
    var flat = [];
    grupos.forEach(function (g, gi) { g.riesgos.forEach(function (r, ri) { flat.push({ p: g.peligro, r: r, k: pfx + gi + "_" + ri }); }); });
    for (var o = 0; o < nOtros; o++) flat.push({ p: "Otro, ¿cuál?", r: { riesgo: S[pfx + "otro" + o + "_txt"] || "", consecuencias: "", controles: "" }, k: pfx + "otro" + o, otro: true });
    var rows = flat.map(function (it, idx) {
      return function (first) {
        var prev = !first && idx > 0 ? flat[idx - 1] : null;
        function cell(txt, prevTxt, cls) {
          var same = prev && txt && txt === prevTxt;
          return '<td class="sm' + (cls ? " " + cls : "") + '"' + (same ? ' style="border-top:hidden"' : "") + ">" + (same ? "" : esc(txt)) + "</td>";
        }
        var val = S[it.k];
        return "<tr>" + cell(it.p, prev && prev.p, "b") + '<td class="sm">' + esc(it.r.riesgo) + "</td>" +
          cell(it.r.consecuencias, prev && prev.r.consecuencias) + cell(it.r.controles, prev && prev.r.controles) +
          '<td class="x">' + X(val, "SI") + '</td><td class="x">' + X(val, "NO") + '</td><td class="x">' + X(val, "N/A") + "</td></tr>";
      };
    });
    return { cg: cols([12, 20, 25, 31, 4, 4, 4]), head: sec(titulo, 7) +
      "<tr><th>" + esc(h1) + "</th><th>" + esc(h2) + "</th><th>Consecuencias</th><th>Medidas de control</th><th>SI</th><th>NO</th><th>N/A</th></tr>", rows: rows };
  }

  var PAGE_BODY_H = 1056 - 72 - 26; // alto carta menos márgenes y pie de página
  function maquetar(host) {
    var pages = [], page, body;
    function nueva() {
      page = el("div", { class: "sheet" });
      body = el("div", { html: header() });
      page.appendChild(body); host.appendChild(page); pages.push(page);
    }
    function tabla(b) {
      var t = el("table", { html: b.cg + "<tbody>" + b.head + "</tbody>" });
      body.appendChild(t); return t;
    }
    nueva();
    bloques().forEach(function (b) {
      var t = tabla(b), first = true;
      b.rows.forEach(function (fn) {
        var tb = t.tBodies[0], n0 = tb.rows.length;
        tb.insertAdjacentHTML("beforeend", fn(first));
        if (body.offsetHeight > PAGE_BODY_H) {
          while (tb.rows.length > n0) tb.deleteRow(n0);
          if (first) body.removeChild(t);
          nueva(); t = tabla(b);
          t.tBodies[0].insertAdjacentHTML("beforeend", fn(true));
        }
        first = false;
      });
    });
    var foot = el("div", { class: "foot", text: FRASE });
    body.appendChild(foot);
    if (body.offsetHeight > PAGE_BODY_H) { body.removeChild(foot); nueva(); body.appendChild(foot); }
    pages.forEach(function (pg, i) { pg.appendChild(el("div", { class: "pg", text: "Página " + (i + 1) + " de " + pages.length })); });
    return pages;
  }

  function fileName() {
    var c = ciudadTxt().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
    return "ATS_" + S.fecha.split("/").reverse().join("-") + (c ? "_" + c : "") + "_" + horaAhora().replace(":", "") + ".pdf";
  }

  function renderPdf() {
    var host = $("pdfHost");
    host.innerHTML = "";
    var pages = maquetar(host);
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait", compress: true });
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    var chain = Promise.resolve();
    pages.forEach(function (pg, idx) {
      chain = chain.then(function () {
        return html2canvas(pg, { scale: 2, backgroundColor: "#ffffff", logging: false, useCORS: true, windowWidth: 900 });
      }).then(function (cv) {
        if (idx > 0) doc.addPage();
        var ratio = Math.min(W / cv.width, H / cv.height);
        doc.addImage(cv.toDataURL("image/jpeg", 0.9), "JPEG", (W - cv.width * ratio) / 2, 0, cv.width * ratio, cv.height * ratio);
      });
    });
    return chain.then(function () {
      doc.setProperties({ title: "Análisis de Trabajo Seguro (ATS)", subject: lugarTxt() + " " + S.fecha, author: S.empresa || "M & M TORRES" });
      host.innerHTML = "";
      return doc.output("blob");
    });
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = el("a", { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function blobToBase64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(",")[1]); };
      r.onerror = rej; r.readAsDataURL(blob);
    });
  }

  // ---------- Estado de envío ----------
  function actualizarEstado() {
    var b = $("estadoBanner");
    if (S.enviado) {
      b.className = "estado cerrado";
      b.innerHTML = "<b>🟢 ATS enviado</b> a las " + esc(S.enviado) + ". Pulse <b>Nuevo</b> para empezar otro ATS.";
    } else { b.className = "estado hidden"; b.innerHTML = ""; }
  }
  function marcarEnviado() { S.enviado = horaAhora(); save(); actualizarEstado(); }

  function riesgosSi() {
    var out = [];
    CAT.peligros.forEach(function (g, gi) { g.riesgos.forEach(function (r, ri) { if (S["pel" + gi + "_" + ri] === "SI") out.push(g.peligro + ": " + r.riesgo); }); });
    for (var o = 0; o < 2; o++) if (S["pelotro" + o] === "SI") out.push("Otro: " + (S["pelotro" + o + "_txt"] || ""));
    return out;
  }
  function asunto() { return "ATS - " + lugarTxt() + " - " + S.fecha + (S.empresa ? " - " + S.empresa : ""); }
  function cuerpo() {
    var ws = [], pasos = [], perms = [];
    var nW = Math.max(MIN_WORKERS, S.nW || MIN_WORKERS);
    for (var i = 1; i <= nW; i++) if (workerName(i)) ws.push("  " + i + ". " + workerName(i) + " - " + workerTipo(i) + " " + workerDoc(i) + (S["w" + i + "_cargo"] ? " - " + S["w" + i + "_cargo"] : ""));
    for (var p = 1; p <= N_PASOS; p++) if (S["paso" + p]) pasos.push("  " + p + ". " + S["paso" + p]);
    PERMISOS.forEach(function (x) { if (S["perm_" + x.k]) perms.push(x.t); });
    var rs = riesgosSi().map(function (x) { return "  - " + x; });
    return "Cordial saludo,\n\nSe envía el Análisis de Trabajo Seguro (ATS) en PDF adjunto.\n\n" +
      "Empresa: " + (S.empresa || "") + "\n" +
      "Lugar: " + lugarTxt() + "\n" +
      "Fecha: " + S.fecha + "\n" +
      "Permisos de trabajo requeridos: " + (perms.join(", ") || "ninguno") + "\n\n" +
      "Pasos de la tarea:\n" + (pasos.join("\n") || "  -") + "\n\n" +
      "Riesgos identificados (SI):\n" + (rs.join("\n") || "  -") + "\n\n" +
      "Trabajadores:\n" + (ws.join("\n") || "  -") + "\n\n" +
      (S.mailDe ? "Enviado por: " + S.mailDe + "\n" : "") + (S.empresa || "M & M TORRES");
  }

  var lastPdf = null;
  function makePdf() {
    var sg = JSON.stringify(S);
    if (lastPdf && lastPdf.sig === sg) return Promise.resolve(lastPdf);
    busy(true, "Generando PDF…");
    return renderPdf().then(function (blob) {
      lastPdf = { sig: sg, blob: blob, name: fileName() };
      return lastPdf;
    }).finally(function () { busy(false); });
  }
  function onPdf() {
    if (!validar()) return;
    makePdf().then(function (p) { download(p.blob, p.name); toast("PDF guardado: " + p.name); })
      .catch(function (e) { console.error(e); toast("No se pudo generar el PDF. Intente de nuevo."); });
  }

  // ---------- Envío del correo ----------
  function enviarManual(p) {
    marcarEnviado();
    var file = null;
    try { file = new File([p.blob], p.name, { type: "application/pdf" }); } catch (e) { /* navegador antiguo */ }
    var esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (esMovil && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { navigator.clipboard && navigator.clipboard.writeText(DEST); } catch (e) { /* opcional */ }
      return navigator.share({ files: [file], title: asunto(), text: "Para: " + DEST + "\n\n" + cuerpo() })
        .then(function () { toast("Escoja Gmail y envíe a " + DEST + " (correo copiado, péguelo en Para).", 7000); })
        .catch(function (e) { if (e && e.name === "AbortError") return; mailtoFallback(p); });
    }
    mailtoFallback(p);
    return Promise.resolve();
  }
  function listaMailto() { return DEST.split(/,\s*/).map(encodeURIComponent).join(","); }
  var gmailWin = null;
  function usaGmail() { return String(CFG.salidaCorreo || "gmail").toLowerCase() === "gmail"; }
  function mailtoFallback(p) {
    download(p.blob, p.name);
    var nota = "\n\n(Adjunte el archivo " + p.name + " que se acaba de descargar.)";
    if (usaGmail()) {
      var g = "https://mail.google.com/mail/?view=cm&fs=1&to=" + listaMailto() +
        "&su=" + encodeURIComponent(asunto()) + "&body=" + encodeURIComponent(cuerpo() + nota);
      if (gmailWin && !gmailWin.closed) { gmailWin.location.href = g; gmailWin = null; }
      else setTimeout(function () { var w = window.open(g, "_blank"); if (!w) location.href = g; }, 300);
      toast("Se descargó el PDF. En Gmail pulse el clip 📎 y adjunte " + p.name + ".", 8000);
      return;
    }
    var href = "mailto:" + listaMailto() + "?subject=" + encodeURIComponent(asunto()) + "&body=" + encodeURIComponent(cuerpo() + nota);
    setTimeout(function () { location.href = href; }, 400);
    toast("Se descargó el PDF. Adjúntelo en el correo que se abrió para " + DEST + ".", 7000);
  }
  function cerrarGmailWin() { if (gmailWin && !gmailWin.closed) gmailWin.close(); gmailWin = null; }

  var EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
  function listaCorreos() { return (CFG.correosDestino && CFG.correosDestino.length ? CFG.correosDestino : [DESTINO]).slice(); }
  function abrirDestino() {
    var sel = $("mailSel"), otro = $("mailOtro"), extra = $("mailExtra"), wrapO = $("mailOtroWrap");
    sel.innerHTML = "";
    if (listaCorreos().length > 1) sel.appendChild(el("option", { value: TODOS, text: "Todos los correos del ATS (" + listaCorreos().length + ")" }));
    listaCorreos().forEach(function (c) { sel.appendChild(el("option", { value: c, text: c })); });
    sel.appendChild(el("option", { value: OTRO, text: "Otro correo (escribir)…" }));
    if (S.mailSel && (S.mailSel === OTRO || S.mailSel === TODOS || listaCorreos().indexOf(S.mailSel) >= 0)) sel.value = S.mailSel;
    otro.value = S.mailOtro || ""; extra.value = S.mailExtra || ""; $("mailDe").value = S.mailDe || "";
    function tog() { wrapO.classList.toggle("hidden", sel.value !== OTRO); }
    sel.onchange = tog; tog();
    [otro, extra].forEach(function (x) { x.classList.remove("req-missing"); });
    $("mailModal").classList.remove("hidden");
  }
  function confirmarDestino() {
    var sel = $("mailSel"), otro = $("mailOtro"), extra = $("mailExtra");
    var lista = [];
    if (sel.value === OTRO) {
      var o = otro.value.trim();
      if (!EMAIL_RE.test(o)) { otro.classList.add("req-missing"); otro.focus(); toast("Escriba un correo válido."); return; }
      lista.push(o);
    } else if (sel.value === TODOS) lista = listaCorreos();
    else lista.push(sel.value);
    var ex = extra.value.split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    for (var i = 0; i < ex.length; i++) {
      if (!EMAIL_RE.test(ex[i])) { extra.classList.add("req-missing"); extra.focus(); toast("Correo no válido: " + ex[i]); return; }
      if (lista.indexOf(ex[i]) < 0) lista.push(ex[i]);
    }
    if (lista.length > 5) { toast("Máximo 5 destinatarios por envío. Quite las copias o escoja un solo correo en \"Enviar a\".", 7000); return; }
    S.mailDe = $("mailDe").value.trim();
    S.mailSel = sel.value; S.mailOtro = otro.value.trim(); S.mailExtra = extra.value.trim(); save();
    DEST = lista.join(", ");
    $("mailModal").classList.add("hidden");
    var esMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (usaGmail() && !esMovil && !(CFG.urlEnvioCorreo || "").trim()) {
      try {
        gmailWin = window.open("", "_blank");
        if (gmailWin) gmailWin.document.write("<p style='font:16px Arial;padding:20px'>Preparando el correo en Gmail…</p>");
      } catch (e) { gmailWin = null; }
    }
    enviar();
  }
  function onEnviar() { if (!validar()) return; abrirDestino(); }
  function enviar() {
    makePdf().then(function (p) {
      var url = (CFG.urlEnvioCorreo || "").trim();
      if (!url) return enviarManual(p);
      busy(true, "Enviando correo a " + DEST + "…");
      return blobToBase64(p.blob).then(function (b64) {
        return fetch(url, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ to: DEST, from: S.mailDe || "", subject: asunto(), body: cuerpo(), filename: p.name, pdf: b64, remitente: "ATS - Análisis de Trabajo Seguro" })
        });
      }).then(function (r) {
        return r.text().then(function (t) {
          try { return JSON.parse(t); } catch (x) { throw new Error("respuesta no válida del script: " + t.slice(0, 80)); }
        });
      }).then(function (j) {
        busy(false);
        if (j && j.ok) { cerrarGmailWin(); marcarEnviado(); toast("✔ Enviado a " + DEST, 5000); }
        else throw new Error((j && j.error) || "Error del servidor");
      }).catch(function (e) {
        busy(false); console.error(e);
        toast("No se pudo enviar automáticamente (" + (e && e.message ? e.message : e) + "). Se abrirá el envío manual.", 9000);
        return enviarManual(p);
      });
    }).catch(function (e) { busy(false); cerrarGmailWin(); console.error(e); toast("No se pudo generar el PDF. Intente de nuevo."); });
  }

  function onNuevo() {
    if (!confirm("¿Borrar todos los datos y empezar un ATS nuevo?")) return;
    S = {}; lastPdf = null; save(); buildAll(); window.scrollTo(0, 0);
  }

  // ---------- Inicio ----------
  function init() {
    S = load() || {};
    initSigPad();
    buildAll();
    $("btnPdf").addEventListener("click", onPdf);
    $("btnEnviar").addEventListener("click", onEnviar);
    $("btnNuevo").addEventListener("click", onNuevo);
    $("btnNaTodo").addEventListener("click", marcarNaVacios);
    $("btnAddWorker").addEventListener("click", function () {
      S.nW = Math.min(MAX_WORKERS, Math.max(MIN_WORKERS, S.nW || MIN_WORKERS) + 1); save(); buildWorkers();
      var w = document.querySelectorAll(".worker"); w[w.length - 1].scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("mailOk").addEventListener("click", confirmarDestino);
    $("mailCancel").addEventListener("click", function () { $("mailModal").classList.add("hidden"); });
    loadPersonal().then(function (fromExcel) {
      sortPersonal();
      $("personalInfo").textContent = personal.length + " persona(s) en el listado" + (fromExcel ? " (LISTADO_PERSONAL.xlsx)" : "") +
        ". Al escoger el nombre, el número de documento se llena solo (y viceversa).";
      buildWorkers(); buildPersonas();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  window.__ATS = { state: function () { return S; }, makePdf: makePdf };
})();
