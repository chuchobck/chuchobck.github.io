/* ==== Configuración: edita aquí ==== */
var CONFIG = {
  // Tu correo de contacto. Si lo dejas vacío, la fila del correo no se muestra.
  email: "mateobenitezcaya@gmail.com"
};

(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  var I18N = window.I18N;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ROUTES = ["projects", "experience", "achievements", "stack", "about", "contact"];
  var HEADINGS = { projects: "projects-title", experience: "exp-title", achievements: "ach-title", stack: "stack-title", about: "about-title", contact: "contact-title" };

  var stage = document.getElementById("stage");
  var edgesSvg = document.getElementById("edges");
  var packetSvg = document.getElementById("packet-layer");
  var visitor = document.getElementById("visitor");
  var hub = document.getElementById("hub");
  var panel = document.getElementById("panel");
  var panelBody = document.getElementById("panel-body");
  var logEl = document.getElementById("log");
  var nodes = {};
  ROUTES.forEach(function (r) { nodes[r] = document.querySelector('.node[data-route="' + r + '"]'); });

  var state = { route: null, layout: null, busy: false, lastRoute: "projects" };
  var edgePaths = {};
  var visitorPath = null;

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lang() { return root.getAttribute("lang") === "en" ? "en" : "es"; }
  function ui() { return I18N.ui[lang()]; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function now() { var d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); }
  function rand(a, b) { return Math.round(a + Math.random() * (b - a)); }
  function label(route) { return nodes[route].querySelector(".node-label").textContent; }

  /* ================= Idioma ================= */
  var textNodes = document.querySelectorAll("[data-i18n]");
  var attrNodes = document.querySelectorAll("[data-i18n-attr]");
  textNodes.forEach(function (el) { el.dataset.es = el.textContent; });
  attrNodes.forEach(function (el) {
    el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
      var attr = pair.split(":")[0].trim();
      el.setAttribute("data-es-" + attr, el.getAttribute(attr) || "");
    });
  });

  function applyLanguage(l) {
    root.setAttribute("lang", l);
    var dict = I18N.en;
    textNodes.forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (l === "en" && dict[key] == null) console.warn("[i18n] falta la clave en inglés:", key);
      el.textContent = l === "en" && dict[key] != null ? dict[key] : el.dataset.es;
    });
    attrNodes.forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var p = pair.split(":"), attr = p[0].trim(), key = p[1].trim();
        el.setAttribute(attr, l === "en" && dict[key] != null ? dict[key] : el.getAttribute("data-es-" + attr));
      });
    });
    var u = ui();
    document.title = state.route ? label(state.route) + " | Wismar Benítez" : u.pageTitle;
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", u.metaDesc);
    var lb = document.getElementById("lang-toggle");
    lb.setAttribute("aria-label", u.langBtn);
    lb.querySelector(".lang-code").textContent = u.langCode;
    updateThemeButton();
    renderPager();
    if (state.layout === "map") { positionMap(); drawEdges(false); }
  }

  document.getElementById("lang-toggle").addEventListener("click", function () {
    var next = lang() === "es" ? "en" : "es";
    store("lang", next);
    applyLanguage(next);
    logSys("locale → " + next);
  });

  /* ================= Tema ================= */
  var themeBtn = document.getElementById("theme-toggle");
  function currentTheme() { return root.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function updateThemeButton() {
    var dark = currentTheme() === "dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? ui().themeToLight : ui().themeToDark);
  }
  function setTheme(t, persist) {
    root.setAttribute("data-theme", t);
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute("content", t === "dark" ? "#0B0D17" : "#F7F8FC");
    });
    if (persist) store("theme", t);
    updateThemeButton();
  }
  themeBtn.addEventListener("click", function () {
    var t = currentTheme() === "dark" ? "light" : "dark";
    setTheme(t, true);
    logSys("theme → " + t);
  });
  var mq = window.matchMedia("(prefers-color-scheme: dark)");
  if (mq.addEventListener) {
    mq.addEventListener("change", function (e) {
      var chosen = false;
      try { chosen = !!localStorage.getItem("theme"); } catch (err) {}
      if (!chosen) setTheme(e.matches ? "dark" : "light", false);
    });
  }

  /* ================= Consola ================= */
  function pushLog(html) {
    var li = document.createElement("li");
    li.innerHTML = '<span class="l-time">' + now() + "</span>" + html;
    if (!reduceMotion) li.className = "is-new";
    logEl.appendChild(li);
    while (logEl.children.length > 30) logEl.removeChild(logEl.firstChild);
  }
  function logReq(method, path, ms) {
    pushLog('<span class="l-method">' + method + '</span><span class="l-path">' + path + '</span><span class="l-ok">200</span>' + ms + " ms");
  }
  function logSys(text) { pushLog('<span class="l-sys">' + text + "</span>"); }

  /* ================= Layout ================= */
  function isWide() { return window.innerWidth >= 1000 && window.innerHeight >= 600; }

  function setLayout(l) {
    state.layout = l;
    body.setAttribute("data-layout", l);
    var stackOpen = l === "stack" && !!state.route;
    stage.inert = stackOpen;
    panel.inert = l === "map" || (l === "stack" && !state.route);
    panel.classList.toggle("is-open", !!state.route);
    if (l === "map") {
      if (!positionMap()) return setLayout("stack");
      drawEdges(false);
    } else {
      edgesSvg.innerHTML = "";
    }
  }

  function desiredLayout() {
    if (!isWide()) return "stack";
    return state.route ? "rail" : "map";
  }

  function transition(fn) {
    if (!reduceMotion && document.startViewTransition) {
      try { return document.startViewTransition(fn).finished.catch(function () {}); } catch (e) {}
    }
    fn();
    return Promise.resolve();
  }

  var geo = null;
  function place(el, x, y) { el.style.setProperty("--x", x + "px"); el.style.setProperty("--y", y + "px"); }

  function positionMap() {
    var W = stage.clientWidth, H = stage.clientHeight;
    var hubW = hub.offsetWidth, hubH = hub.offsetHeight;
    var nodeW = nodes.projects.offsetWidth, nodeH = nodes.projects.offsetHeight;
    var side = (W - hubW) / 2;
    var gap = Math.min(170, side - nodeW - 32);
    if (gap < 44 || H < hubH + 140) return false;

    var cx = W / 2;
    var cy = Math.max(hubH / 2 + 74, Math.min(H / 2 + 22, H - hubH / 2 - 18));
    var spacing = Math.min(128, (H - 48) / 3);
    var leftX = cx - hubW / 2 - gap - nodeW / 2;
    var rightX = cx + hubW / 2 + gap + nodeW / 2;
    var vy = cy - hubH / 2 - 48;

    place(hub, cx, cy);
    place(visitor, cx, vy);
    var order = { left: ["projects", "experience", "achievements"], right: ["stack", "about", "contact"] };
    var pos = {};
    ["left", "right"].forEach(function (s) {
      order[s].forEach(function (r, i) {
        var y = cy + (i - 1) * spacing;
        y = Math.max(nodeH / 2 + 12, Math.min(H - nodeH / 2 - 12, y));
        var x = s === "left" ? leftX : rightX;
        place(nodes[r], x, y);
        pos[r] = { x: x, y: y, side: s };
      });
    });
    geo = { cx: cx, cy: cy, hubW: hubW, hubH: hubH, nodeW: nodeW, gap: gap, vy: vy, vh: visitor.offsetHeight, pos: pos };
    return true;
  }

  var SVGNS = "http://www.w3.org/2000/svg";
  function mkPath(d) {
    var p = document.createElementNS(SVGNS, "path");
    p.setAttribute("d", d);
    edgesSvg.appendChild(p);
    p.style.setProperty("--len", Math.ceil(p.getTotalLength()));
    return p;
  }

  function drawEdges(animate) {
    if (!geo) return;
    edgesSvg.innerHTML = "";
    edgePaths = {};
    var g = geo;
    visitorPath = mkPath("M" + g.cx + " " + (g.vy + g.vh / 2) + "V" + (g.cy - g.hubH / 2));
    ROUTES.forEach(function (r) {
      var p = g.pos[r];
      var sx = p.side === "left" ? g.cx - g.hubW / 2 : g.cx + g.hubW / 2;
      var ex = p.side === "left" ? p.x + g.nodeW / 2 : p.x - g.nodeW / 2;
      var d = (ex - sx) / 2;
      edgePaths[r] = mkPath("M" + sx + " " + g.cy + "C" + (sx + d) + " " + g.cy + " " + (ex - d) + " " + p.y + " " + ex + " " + p.y);
    });
    edgesSvg.classList.toggle("is-drawing", !!animate);
  }

  /* ================= Paquete animado ================= */
  function travel(path, duration) {
    return new Promise(function (resolve) {
      var len = path.getTotalLength();
      var ring = document.createElementNS(SVGNS, "circle");
      var dot = document.createElementNS(SVGNS, "circle");
      ring.setAttribute("r", "10"); ring.setAttribute("class", "packet-ring");
      dot.setAttribute("r", "5"); dot.setAttribute("class", "packet");
      packetSvg.appendChild(ring); packetSvg.appendChild(dot);
      var start = null;
      function step(t) {
        if (start === null) start = t;
        var k = Math.min(1, (t - start) / duration);
        var e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        var pt = path.getPointAtLength(e * len);
        dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
        ring.setAttribute("cx", pt.x); ring.setAttribute("cy", pt.y);
        if (k < 1) requestAnimationFrame(step);
        else { packetSvg.removeChild(dot); packetSvg.removeChild(ring); resolve(); }
      }
      requestAnimationFrame(step);
    });
  }

  function hit(route) {
    var n = nodes[route];
    n.classList.remove("is-hit"); void n.offsetWidth; n.classList.add("is-hit");
  }

  /* ================= Rutas ================= */
  function routeFromHash() {
    var h = location.hash.replace(/^#\/?/, "");
    return ROUTES.indexOf(h) !== -1 ? h : null;
  }

  function showView(route) {
    document.querySelectorAll(".view").forEach(function (v) {
      var on = v.id === route;
      v.hidden = !on;
      if (on && !reduceMotion) { v.classList.remove("is-entering"); void v.offsetWidth; v.classList.add("is-entering"); }
    });
    ROUTES.forEach(function (r) {
      if (r === route) nodes[r].setAttribute("aria-current", "page");
      else nodes[r].removeAttribute("aria-current");
    });
    document.getElementById("brand-route").textContent = route ? "/" + route : "";
    document.getElementById("req-path").textContent = "/" + route;
    document.title = label(route) + " | Wismar Benítez";
    renderPager();
  }

  function renderPager() {
    var pager = document.getElementById("panel-pager");
    var r = state.route;
    if (!r) { pager.innerHTML = ""; return; }
    var i = ROUTES.indexOf(r), html = "";
    var prev = ROUTES[i - 1], next = ROUTES[i + 1];
    if (prev) html += '<a class="pager-link is-prev" href="#' + prev + '" data-route="' + prev + '"><small>' + ui().prev + "</small><span>" + label(prev) + "</span></a>";
    if (next) html += '<a class="pager-link is-next" href="#' + next + '" data-route="' + next + '"><small>' + ui().next + "</small><span>" + label(next) + "</span></a>";
    pager.innerHTML = html;
  }

  async function open(route, opts) {
    opts = opts || {};
    if (state.busy || ROUTES.indexOf(route) === -1) return;
    var ms = rand(6, 24);
    var animate = opts.animate && !reduceMotion;
    state.busy = true;

    if (animate && state.layout === "map" && edgePaths[route]) {
      var live = [visitorPath, edgePaths[route]];
      live.forEach(function (p) { p.classList.add("is-live"); });
      await travel(visitorPath, 260);
      await travel(edgePaths[route], 420);
      hit(route);
      await wait(120);
    } else if (animate) {
      hit(route);
    }

    logReq("GET", "/" + route, ms);
    document.getElementById("req-time").textContent = ms + " ms";
    var wasOpen = !!state.route;
    state.route = route;
    state.lastRoute = route;
    if (!opts.fromPop) history.pushState({ route: route }, "", "#" + route);

    var target = desiredLayout();
    var update = function () {
      showView(route);
      if (state.layout !== target) setLayout(target);
      else { panel.classList.add("is-open"); stage.inert = target === "stack"; panel.inert = false; }
    };
    if (!wasOpen && target === "rail" && animate) await transition(update);
    else update();

    panelBody.scrollTop = 0;
    var focusEl = opts.focusId ? document.getElementById(opts.focusId) : null;
    if (focusEl) {
      focusEl.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
      focusEl.classList.remove("is-flash"); void focusEl.offsetWidth; focusEl.classList.add("is-flash");
    }
    if (opts.focus !== false) {
      var h = document.getElementById(HEADINGS[route]);
      if (h) h.focus({ preventScroll: true });
    }
    state.busy = false;
  }

  async function close(opts) {
    opts = opts || {};
    if (!state.route) return;
    var last = state.route;
    state.route = null;
    if (!opts.fromPop) history.pushState({}, "", location.pathname + location.search);
    document.getElementById("brand-route").textContent = "";
    document.title = ui().pageTitle;
    ROUTES.forEach(function (r) { nodes[r].removeAttribute("aria-current"); });
    logReq("GET", "/", rand(4, 12));

    var target = desiredLayout();
    var update = function () {
      if (state.layout !== target) setLayout(target);
      else { panel.classList.remove("is-open"); stage.inert = false; panel.inert = target === "stack"; }
    };
    if (target === "map" && !reduceMotion) await transition(update);
    else update();
    if (opts.focus !== false) nodes[last].focus({ preventScroll: true });
  }

  /* Clics en enlaces de ruta (nodos, botones, pager, logros) */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-route]");
    if (a) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      var r = a.getAttribute("data-route");
      if (r === state.route && a.getAttribute("data-focus")) {
        var el = document.getElementById(a.getAttribute("data-focus"));
        if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
        return;
      }
      if (r === state.route) return;
      open(r, { animate: true, focusId: a.getAttribute("data-focus") });
      return;
    }
    if (e.target.closest("[data-home]")) { e.preventDefault(); close(); }
  });
  document.getElementById("panel-close").addEventListener("click", function () { close(); });

  window.addEventListener("popstate", function () {
    var r = routeFromHash();
    if (r) open(r, { animate: false, fromPop: true });
    else close({ fromPop: true, focus: false });
  });

  /* Teclado: 1–6 abre, Esc vuelve, flechas recorren nodos */
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key === "Escape" && state.route) { e.preventDefault(); close(); return; }
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= ROUTES.length) { e.preventDefault(); open(ROUTES[n - 1], { animate: true }); return; }
    var cur = e.target.closest && e.target.closest(".node");
    if (cur && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      var i = ROUTES.indexOf(cur.getAttribute("data-route"));
      var step = (e.key === "ArrowDown" || e.key === "ArrowRight") ? 1 : -1;
      nodes[ROUTES[(i + step + ROUTES.length) % ROUTES.length]].focus();
    }
  });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { setLayout(desiredLayout()); }, 120);
  });

  /* ================= Proyectos: filtro ================= */
  var chips = document.querySelectorAll(".chip[data-filter]");
  var projects = document.querySelectorAll("#project-list .project");
  var filterStatus = document.getElementById("filter-status");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter"), shown = 0;
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      projects.forEach(function (p) {
        var match = f === "all" || p.getAttribute("data-cat").split(" ").indexOf(f) !== -1;
        p.hidden = !match;
        if (match) shown++;
      });
      filterStatus.textContent = ui().filterStatus(shown);
      logReq("GET", "/projects?area=" + f, rand(3, 9));
    });
  });

  /* ================= Correo ================= */
  if (CONFIG.email) {
    document.getElementById("email-row").hidden = false;
    document.getElementById("email-link").href = "mailto:" + CONFIG.email;
    document.getElementById("email-text").textContent = CONFIG.email;
    var status = document.getElementById("copy-status"), timer;
    document.getElementById("copy-email").addEventListener("click", function () {
      function done(ok) {
        status.textContent = ok ? ui().copied : ui().copyFail;
        clearTimeout(timer);
        timer = setTimeout(function () { status.textContent = ""; }, 4000);
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(CONFIG.email).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }

  /* ================= CV: si no existe el PDF, se ocultan sus botones ================= */
  var cvLinks = document.querySelectorAll(".cv-link");
  function showCv() { cvLinks.forEach(function (a) { a.classList.add("is-ready"); }); }
  if (cvLinks.length && location.protocol !== "file:" && window.fetch) {
    fetch(cvLinks[0].getAttribute("href"), { method: "HEAD" }).then(function (r) { if (r.ok) showCv(); }, function () {});
  } else { showCv(); }

  /* ================= Arranque ================= */
  document.getElementById("year").textContent = String(new Date().getFullYear());
  setTheme(currentTheme(), false);
  if (lang() === "en") applyLanguage("en");
  else document.getElementById("lang-toggle").setAttribute("aria-label", ui().langBtn);

  document.querySelectorAll(".view").forEach(function (v) { v.hidden = true; });

  // Evita el salto nativo del navegador al ancla del hash
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  function resetScroll() { panelBody.scrollTop = 0; document.querySelector(".workspace").scrollTop = 0; document.querySelector(".app").scrollTop = 0; window.scrollTo(0, 0); }
  window.addEventListener("load", resetScroll);

  var initial = routeFromHash();
  if (initial) {
    state.route = initial;
    state.lastRoute = initial;
    history.replaceState({ route: initial }, "", "#" + initial);
    showView(initial);
    setLayout(desiredLayout());
    logSys("gateway listening on " + location.host);
    logReq("GET", "/" + initial, rand(6, 24));
    requestAnimationFrame(resetScroll);
  } else {
    setLayout(desiredLayout());
    boot();
  }

  async function boot() {
    logSys("gateway listening on " + (location.host || "localhost"));
    if (reduceMotion || state.layout !== "map") {
      logSys(ROUTES.length + "/" + ROUTES.length + " services healthy");
      return;
    }
    stage.classList.add("is-booting");
    var items = [visitor, hub].concat(ROUTES.map(function (r) { return nodes[r]; }));
    items.forEach(function (el, i) { el.style.setProperty("--delay", (i * 0.07) + "s"); });
    await wait(60);
    stage.classList.add("is-booted");
    stage.classList.remove("is-booting");
    drawEdges(true);
    for (var i = 0; i < ROUTES.length; i++) {
      await wait(110);
      pushLog('<span class="l-method">GET</span><span class="l-path">/' + ROUTES[i] + '/health</span><span class="l-ok">200</span>' + rand(2, 6) + " ms");
    }
    logSys(ROUTES.length + "/" + ROUTES.length + " services healthy");
    setTimeout(function () {
      items.forEach(function (el) { el.style.removeProperty("--delay"); });
      stage.classList.remove("is-booted");
      edgesSvg.classList.remove("is-drawing");
    }, 1200);
  }

  /* Latido: un health check de vez en cuando, solo en el mapa */
  if (!reduceMotion) {
    setInterval(function () {
      if (document.hidden || state.layout !== "map" || state.busy) return;
      var r = ROUTES[rand(0, ROUTES.length - 1)];
      var n = nodes[r];
      n.classList.remove("is-ping"); void n.offsetWidth; n.classList.add("is-ping");
      pushLog('<span class="l-method">GET</span><span class="l-path">/' + r + '/health</span><span class="l-ok">200</span>' + rand(2, 6) + " ms");
    }, 9000);
  }
})();
