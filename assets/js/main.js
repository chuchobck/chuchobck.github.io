/* ==== Configuración: edita aquí ==== */
var CONFIG = {
  // Tu correo de contacto. Si lo dejas vacío, la fila del correo no se muestra.
  email: ""
};

(function () {
  "use strict";

  var root = document.documentElement;
  var I18N = window.I18N;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function lang() { return root.getAttribute("lang") === "en" ? "en" : "es"; }
  function ui() { return I18N.ui[lang()]; }

  /* ---------- Idioma ---------- */
  var textNodes = document.querySelectorAll("[data-i18n]");
  var attrNodes = document.querySelectorAll("[data-i18n-attr]");

  // El HTML trae el español: lo guardamos como fuente.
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
        var parts = pair.split(":");
        var attr = parts[0].trim(), key = parts[1].trim();
        var value = l === "en" && dict[key] != null ? dict[key] : el.getAttribute("data-es-" + attr);
        el.setAttribute(attr, value);
      });
    });

    var u = ui();
    document.title = u.pageTitle;
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", u.metaDesc);

    var langBtn = document.getElementById("lang-toggle");
    langBtn.setAttribute("aria-label", u.langBtn);
    langBtn.querySelector(".lang-code").textContent = u.langCode;

    updateThemeButton();
    updateMenuButton();
    renderTerminal(true);
  }

  document.getElementById("lang-toggle").addEventListener("click", function () {
    var next = lang() === "es" ? "en" : "es";
    store("lang", next);
    applyLanguage(next);
  });

  /* ---------- Tema ---------- */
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
    setTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });

  // Si el usuario nunca eligió, seguimos al sistema en vivo.
  var mq = window.matchMedia("(prefers-color-scheme: dark)");
  var hasChoice = false;
  try { hasChoice = !!localStorage.getItem("theme"); } catch (e) {}
  if (!hasChoice && mq.addEventListener) {
    mq.addEventListener("change", function (e) {
      var stillNoChoice = true;
      try { stillNoChoice = !localStorage.getItem("theme"); } catch (err) {}
      if (stillNoChoice) setTheme(e.matches ? "dark" : "light", false);
    });
  }

  /* ---------- Menú móvil ---------- */
  var menuBtn = document.getElementById("menu-toggle");
  var nav = document.getElementById("site-nav");

  function updateMenuButton() {
    var open = menuBtn.getAttribute("aria-expanded") === "true";
    menuBtn.setAttribute("aria-label", open ? ui().menuClose : ui().menuOpen);
  }
  function setMenu(open, returnFocus) {
    menuBtn.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    updateMenuButton();
    if (open) { var first = nav.querySelector("a"); if (first) first.focus(); }
    else if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener("click", function () {
    setMenu(menuBtn.getAttribute("aria-expanded") !== "true", false);
  });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a") && nav.classList.contains("is-open")) setMenu(false, false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("is-open")) setMenu(false, true);
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 820 && nav.classList.contains("is-open")) setMenu(false, false);
  });

  /* ---------- Header y sección activa ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() { header.classList.toggle("is-scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var navLinks = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          if (a.getAttribute("href") === "#" + entry.target.id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) {
      var target = document.querySelector(a.getAttribute("href"));
      if (target) observer.observe(target);
    });
  }

  // El enlace "saltar al contenido" mueve también el foco.
  document.querySelector(".skip-link").addEventListener("click", function () {
    document.getElementById("main").focus({ preventScroll: true });
  });

  /* ---------- Filtro de proyectos ---------- */
  var chips = document.querySelectorAll(".chip[data-filter]");
  var projects = document.querySelectorAll("#project-list .project");
  var filterStatus = document.getElementById("filter-status");

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      var shown = 0;
      projects.forEach(function (p) {
        var match = f === "all" || p.getAttribute("data-cat").split(" ").indexOf(f) !== -1;
        p.hidden = !match;
        if (match) shown++;
      });
      filterStatus.textContent = ui().filterStatus(shown);
    });
  });

  /* ---------- Correo ---------- */
  if (CONFIG.email) {
    document.getElementById("email-row").hidden = false;
    var link = document.getElementById("email-link");
    link.href = "mailto:" + CONFIG.email;
    document.getElementById("email-text").textContent = CONFIG.email;
    var status = document.getElementById("copy-status");
    var timer;
    document.getElementById("copy-email").addEventListener("click", function () {
      function done(ok) {
        status.textContent = ok ? ui().copied : ui().copyFail;
        clearTimeout(timer);
        timer = setTimeout(function () { status.textContent = ""; }, 4000);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(CONFIG.email).then(function () { done(true); }, function () { done(false); });
      } else { done(false); }
    });
  }

  /* ---------- CV: si aún no subiste el PDF, se oculta el botón ---------- */
  var cvLink = document.getElementById("cv-link");
  if (cvLink && location.protocol !== "file:" && window.fetch) {
    fetch(cvLink.getAttribute("href"), { method: "HEAD" }).then(function (r) {
      if (!r.ok) cvLink.hidden = true;
    }, function () {});
  }

  /* ---------- Terminal del hero ---------- */
  var termEl = document.getElementById("terminal-code");
  var termDone = false;

  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function k(s) { return '<span class="t-key">"' + esc(s) + '"</span>'; }
  function str(s) { return '<span class="t-str">"' + esc(s) + '"</span>'; }
  function arr(items) { return "[" + items.map(str).join(", ") + "]"; }

  function responseLines() {
    var t = ui().terminal;
    return [
      '<span class="t-muted">HTTP/1.1</span> <span class="t-ok">200 OK</span>',
      '<span class="t-muted">content-type: application/json</span>',
      "",
      "{",
      "  " + k("name") + ": " + str("Wismar Benítez") + ",",
      "  " + k("role") + ": " + str("Backend & full-stack developer") + ",",
      "  " + k("based_in") + ": " + str("Sangolquí, Ecuador") + ",",
      "  " + k("stack") + ": [",
      "    " + str("Node.js") + ", " + str("TypeScript") + ",",
      "    " + str("NestJS") + ", " + str("PostgreSQL"),
      "  ],",
      "  " + k("building") + ": " + str("Axon") + ",",
      "  " + k("e2e_tests") + ": " + '<span class="t-num">1014</span>' + ",",
      "  " + k("open_to") + ": " + arr(t.open),
      "}"
    ];
  }

  function paint(cmdChars, lineCount, caret) {
    var cmd = ui().terminal.cmd;
    var html = '<span class="t-prompt">$</span> ' + esc(cmd.slice(0, cmdChars));
    if (lineCount > 0) html += "\n" + responseLines().slice(0, lineCount).join("\n");
    if (caret) html += '<span class="t-caret"></span>';
    termEl.innerHTML = html;
  }

  function renderTerminal(instant) {
    if (instant || termDone || reduceMotion) {
      termDone = true;
      paint(ui().terminal.cmd.length, responseLines().length, false);
      return;
    }
    var cmdLen = ui().terminal.cmd.length;
    var total = responseLines().length;
    var c = 0, l = 0;
    (function typeCmd() {
      if (termDone) return;
      if (c <= cmdLen) { paint(c, 0, true); c++; return setTimeout(typeCmd, 45); }
      setTimeout(function printLines() {
        if (termDone) return;
        l++;
        paint(cmdLen, l, l < total);
        if (l < total) setTimeout(printLines, 70);
        else termDone = true;
      }, 350);
    })();
  }

  /* ---------- Arranque ---------- */
  document.getElementById("year").textContent = String(new Date().getFullYear());
  setTheme(currentTheme(), false);
  if (lang() === "en") applyLanguage("en");
  else { updateMenuButton(); document.getElementById("lang-toggle").setAttribute("aria-label", ui().langBtn); }

  termDone = false;
  setTimeout(function () { renderTerminal(false); }, reduceMotion ? 0 : 500);
  requestAnimationFrame(function () { root.classList.add("is-ready"); });
})();
