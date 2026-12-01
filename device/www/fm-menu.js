/* fm-menu.js — flat side menu shared by the stock app and our own pages.
 *
 * Replaces the stock collapsible menu with one always-expanded list where
 * hierarchy is shown only by indentation. The menu is a drawer that slides in
 * from the left; its button sits in a thin rail on tablet and desktop, and
 * beside the page heading on a phone. Adds the Dynamic DNS, VPN and Adblock
 * entries.
 *
 * Stock pages (index.html): the menu is injected into Angular's sidenav after
 * the logo, and the stock list is hidden; Angular's logo, login/logout and
 * language picker are kept as-is.
 * Our pages: call FMMenu.render(el) to fill a container.
 *
 * Items mirror the stock defaultMenu (main.js), minus superadmin-only entries.
 * Labels come from the stock i18n files (SIDEMENU.*), English fallback.
 */
(function () {
  var ROOT = "/web_whw/";

  // [depth, i18n key, route (null = heading), fallback label]
  var MENU = [
    [0, "OVERVIEW", "overview", "Overview"],
    [0, "STATUS", null, "Status"],
    [1, "GENERAL", "status/general", "General"],
    [1, "CELLULAR", "status/cellular", "Cellular"],
    [0, "STATISTICS", "statistics", "Statistics"],
    [0, "MESSAGES", "messages", "Messages"],
    [0, "NETWORK", null, "Network"],
    [1, "WIFI", null, "Wi-Fi Networks"],
    [2, "24GHZ", "network/wifi-networks/2.4Ghz", "2.4GHz"],
    [2, "5GHZ", "network/wifi-networks/5Ghz", "5GHz"],
    [2, "WIFI_SCHEDULE", "network/wifi-networks/wifi-schedule", "Wi-Fi Schedule"],
    [1, "CELLULAR", null, "Cellular"],
    [2, "", "network/cellular/accessPoint", "APN"],   // stock label too wide
    [2, "CELL_MGMT", "network/cellular/cellManagement", "Cell Management", "superadmin"],
    [1, "ETHERNET_WAN", "network/ethernetWAN", "Ethernet WAN"],
    [1, "STATICROUTE", "network/staticRoutes", "Static Routes"],
    [1, "LAN_SETTINGS", null, "LAN Settings"],
    [2, "LAN", "network/lan-settings/lan", "LAN"],
    [2, "IPV6LAN", "network/lan-settings/lan-ipv6", "LAN IPv6"],
    [1, "ACS", "network/controller", "ACS", "superadmin"],   // stock: access superadmin
    [1, "CONNECTED_DEVICES", "network/connected-devices", "Connected Devices"],
    [0, "APPLICATION", null, "Application"],
    [1, "PORT_FORWARDING", "application/portforwarding", "Port Forwarding"],
    [1, "PORT_TRIGGERING", "application/porttriggering", "Port Triggering"],
    [1, "NTP", "application/ntp", "NTP"],
    [1, "DDNS", "ddns.html", "Dynamic DNS"],
    [1, "VPN", "vpn.html", "VPN"],
    [0, "SECURITY", null, "Security"],
    [1, "ACCESS_CONTROL", "security/accessControl", "Access Control", "superadmin"],
    [1, "FIREWALL", "security/firewall", "Firewall"],
    [1, "ADBLOCK", "adblock.html", "Adblock"],
    [1, "IPFILTER", "security/IPFilter", "IP Filter"],
    [1, "DMZ_ALG", "security/dmz-alg", "DMZ/ALG"],
    [0, "DIAGNOSTICS", null, "Diagnostics"],
    [1, "LOG", "diagnostics/log", "Logs"],
    [1, "SPEEDTEST", "diagnostics/speedtest", "Speed Test"],
    [0, "SYSTEM", null, "System"],
    [1, "GENERAL", "system/general", "General"],
    [1, "DEVICE_MANAGEMENT", "system/deviceManagement", "Device Management"],
    [1, "LED_MANAGEMENT", "system/ledManagement", "LED Management"]
  ];

  // Labels to use instead of the stock translation (menu and page heading).
  var RENAME = { ACS: "ACS" };   // stock: "ACS - Auto Configuration Server"
  // Stock English label is "Speed Test by Ookla"; the fixed speed test
  // (speed_test_status_web_app.cgi) measures against Cloudflare instead.
  var OOKLA = /\s*by Ookla\s*$/i;

  var CSS =
    /* The menu is a drawer that slides in from the left over the page. On
     tablet and desktop a thin rail down the left edge holds the menu button,
     so there's always a visible cue that the menu is there. On a phone the
     button sits beside the page heading. html.fm-nav-open is set while open. */
    /* stacking: rail 996 < backdrop 997 < drawer 998 < button 999, all under
     Angular's overlay container (1000), so stock dialogs, selects and
     tooltips always open above the drawer */
    ":root{--fm-rail:56px;--fm-drawer:260px}" +
    ".fm-burger{position:fixed;top:35px;left:8px;z-index:999;width:40px;height:40px;" +
      "display:flex;align-items:center;justify-content:center;padding:0;margin:0;" +
      "border:0;border-radius:10px;background:transparent;color:#333;cursor:pointer;" +
      "-webkit-tap-highlight-color:transparent}" +
    ".fm-burger:hover,.fm-burger:focus-visible{background:rgba(127,127,127,.16);outline:none}" +
    ".fm-burger svg{width:22px;height:22px;display:block}" +
    ".fm-burger .fm-x,html.fm-nav-open .fm-burger .fm-bars{display:none}" +
    "html.fm-nav-open .fm-burger .fm-x{display:block}" +
    /* rail (tablet and desktop); the page starts after it */
    "@media (min-width:700px){" +
      "body::before{content:'';position:fixed;top:0;bottom:0;left:0;width:var(--fm-rail);z-index:996;" +
        "background:var(--sideMenu,#fff);border-right:1px solid rgba(127,127,127,.2)}" +
      ".mat-sidenav-content{margin-left:var(--fm-rail)!important}" +
      ".page{margin-left:var(--fm-rail)!important}}" +
    /* phone: no rail, room for the button beside each page heading */
    "@media (max-width:699px){:root{--fm-drawer:min(300px,85vw)}" +
      ".mat-sidenav-content{margin-left:0!important}" +
      ".page{margin-left:0!important}" +
      ".page-title{padding-left:44px!important}}" +
    /* drawer: the stock sidenav (or our pages' .sidenav), off screen until opened */
    ".sidenav-menu,.sidenav{position:fixed!important;top:0!important;bottom:0!important;left:0!important;" +
      "width:var(--fm-drawer)!important;min-height:0!important;z-index:998!important;" +
      "transform:translateX(-100%)!important;visibility:hidden!important;" +
      "transition:transform .2s ease,visibility 0s linear .2s!important}" +
    "html.fm-nav-open .sidenav-menu,html.fm-nav-open .sidenav{transform:none!important;" +
      "visibility:visible!important;box-shadow:0 0 24px rgba(0,0,0,.3);" +
      "transition:transform .2s ease,visibility 0s!important}" +
    /* the stock drawer container makes its own stacking context (z-index:1),
     which would put the rail and backdrop above the drawer */
    ".mat-drawer-container{z-index:auto!important;-webkit-overflow-scrolling:auto!important}" +
    ".sidenav-menu .logout,.sidenav .logout{width:calc(var(--fm-drawer) - 1px)!important}" +
    /* the backdrop starts at the drawer's edge, so it can't cover the drawer
     even where a browser traps the drawer in a lower stacking context (iOS
     Safari with the stock phone layout: the container scrolls, with touch
     scrolling, below 479px) */
    ".fm-backdrop{position:fixed;top:0;right:0;bottom:0;left:var(--fm-drawer);z-index:997;background:rgba(0,0,0,.35);opacity:0;" +
      "pointer-events:none;transition:opacity .2s ease}" +
    "html.fm-nav-open .fm-backdrop{opacity:1;pointer-events:auto}" +
    "html.fm-nav-open body::before{display:none}" +
    "html.fm-nav-open,html.fm-nav-open body{overflow:hidden!important}" +
    "@media (prefers-reduced-motion:reduce){.sidenav-menu,.sidenav,.fm-backdrop{transition:none!important}}" +
    /* the close button sits where the menu button was, the logo beside it */
    ".sidenav-menu .nokia-logo-container,.sidenav .logo{width:150px!important;" +
      "padding:36px 0 30px 64px!important}" +
    ".sidenav-menu .lang-container{margin-right:16px!important}" +
    ".sidenav-menu .sidenav-menu__list{display:none!important}" +
    /* menu: one column, scrolls between the logo and the logout bar */
    ".fm-menu{position:fixed;top:94px;bottom:57px;left:0;width:var(--fm-drawer);" +
      "overflow-y:auto;overscroll-behavior:contain;padding:0 12px 12px 8px;box-sizing:border-box}" +
    ".fm-mg{padding-bottom:8px}" +
    ".fm-mi{display:flex;align-items:center;height:30px;padding-right:12px;border-radius:8px;" +
      "font:400 15px/20px -apple-system,BlinkMacSystemFont,Roboto,Arial,sans-serif;" +
      "color:#757575;text-decoration:none;white-space:nowrap;overflow:hidden;" +
      "text-overflow:ellipsis;outline:none}" +
    /* headings (no route): smaller and greyed out, so they read as labels */
    ".fm-mi.fm-mh{height:24px;font-size:12px;color:#b3b3b3;cursor:default}" +
    "a.fm-mi:hover,a.fm-mi:focus{color:#333;background:#ebebeb}" +
    "a.fm-mi.active{font-weight:700;color:#333;background:#ebebeb}" +
    ".fm-mi .fm-dot{width:8px;height:8px;border-radius:50%;flex:0 0 8px;" +
      "background:var(--primary,#0168ff);margin-right:8px}" +
    /* touch screens: bigger targets */
    "@media (pointer:coarse){.fm-mi{height:40px;font-size:17px}.fm-mi.fm-mh{height:30px;font-size:13px}}";

  var labels = {};

  // "Done" snackbars ("Changes were applied successfully" with an OK button,
  // 5 s) tell you nothing the page doesn't, so they're dismissed as soon as
  // they appear. Failures stay, and so do messages with real information
  // (Ethernet WAN: "takes effect after a reboot"). Texts come from the
  // router's language file, so this works in any language.
  var QUIET = ["COMMON.SAVE_SUCCESS", "NETWORK.CELL_MGMT.CELL_ADDED", "NETWORK.CELL_MGMT.CELL_DELETED",
    "NETWORK.STATICROUTE.ADD_SUCCESS", "NETWORK.STATICROUTE.DELETE_SUCCESS",
    "NETWORK.ACCESS_POINT.AP_CREATED", "NETWORK.ACCESS_POINT.AP_EDITED", "NETWORK.ACCESS_POINT.AP_DELETED",
    "CHANGE_PWD.SUCCESS_MESSAGE", "SIMLOCK.SUCCESS_MESSAGE", "DIAGNOSTICS.SPEEDTEST.STARTED",
    "MESSAGES.SMS_DELETED", "MESSAGES.ALL_SMS_DELETED"];
  var quiet = {};
  function hushSnackbars() {
    [].forEach.call(document.querySelectorAll("snack-bar-container:not([data-fm-seen])"), function (c) {
      var msg = c.querySelector(".mat-simple-snackbar > span, simple-snack-bar > span");
      if (!msg) return;                              // not rendered yet: next mutation
      c.setAttribute("data-fm-seen", "1");
      if (!quiet[msg.textContent.trim()]) return;
      var pane = c.closest(".cdk-overlay-pane");
      if (pane) pane.style.visibility = "hidden";    // never shown, even for a frame
      var ok = c.querySelector(".mat-simple-snackbar-action button");
      if (ok) ok.click();                            // dismiss: the app ignores the action
    });
  }

  function lang() {
    var l = "";
    try { l = localStorage.getItem("language") || ""; } catch (e) {}
    return /^(en|ja)$/.test(l) ? l : "en";
  }
  function href(route) {
    return /\.html$/.test(route) ? ROOT + route : ROOT + "#/" + route;
  }
  function current() {
    if (/\.html$/.test(location.pathname)) return location.pathname.split("/").pop();
    return location.hash.replace(/^#\/?/, "").split("?")[0];
  }
  function indent(depth, active) {   // the active dot takes 16px of the indent
    return (16 + 16 * depth - (active ? 16 : 0)) + "px";
  }

  function build() {
    var nav = document.createElement("nav");
    nav.className = "fm-menu";
    nav.id = "fm-menu";
    var group = null;
    MENU.forEach(function (m) {
      if (m[0] === 0 || !group) {
        group = document.createElement("div");
        group.className = "fm-mg";
        nav.appendChild(group);
      }
      var el = document.createElement(m[2] ? "a" : "div");
      el.className = m[2] ? "fm-mi" : "fm-mi fm-mh";
      if (m[2]) { el.href = href(m[2]); el.setAttribute("data-route", m[2]); }
      if (m[4]) el.setAttribute("data-access", m[4]);
      el.setAttribute("data-depth", m[0]);
      el.style.paddingLeft = indent(m[0], false);
      el.appendChild(document.createTextNode(RENAME[m[1]] || labels[m[1]] || m[3]));
      group.appendChild(el);
    });
    mark(nav);
    return nav;
  }

  // keep the scroll position across full page loads (stock <-> our pages),
  // and make sure the current item is visible
  function placeScroll(nav) {
    try { nav.scrollTop = +sessionStorage.getItem("fm_menu_top") || 0; } catch (e) {}
    var a = nav.querySelector("a.fm-mi.active");
    if (a) {
      // the nav is positioned, so it is the offsetParent of its items
      var top = a.offsetParent === nav ? a.offsetTop : a.offsetTop - nav.offsetTop;
      if (top < nav.scrollTop || top + a.offsetHeight > nav.scrollTop + nav.clientHeight)
        nav.scrollTop = top - nav.clientHeight / 2;
    }
    nav.addEventListener("click", function (e) {   // also closes on the current page
      if (e.target.closest && e.target.closest("a.fm-mi")) setOpen(false);
    });
    nav.addEventListener("scroll", function () {
      try { sessionStorage.setItem("fm_menu_top", nav.scrollTop); } catch (e) {}
    });
  }

  // Items with an access level (ACS) show only to that user, like the stock menu.
  function user() { try { return sessionStorage.getItem("currentUser") || ""; } catch (e) { return ""; } }
  function access(nav) {
    var u = user();
    [].forEach.call(nav.querySelectorAll("[data-access]"), function (el) {
      el.style.display = el.getAttribute("data-access") === u ? "" : "none";
    });
  }

  function mark(nav) {
    access(nav);
    var cur = current();
    [].forEach.call(nav.querySelectorAll("a.fm-mi"), function (a) {
      var on = a.getAttribute("data-route") === cur;
      a.classList.toggle("active", on);
      a.style.paddingLeft = indent(+a.getAttribute("data-depth"), on);
      var dot = a.querySelector(".fm-dot");
      if (on && !dot) {
        dot = document.createElement("span"); dot.className = "fm-dot";
        a.insertBefore(dot, a.firstChild);
      } else if (!on && dot) a.removeChild(dot);
    });
  }
  function markAll() {
    setOpen(false);
    [].forEach.call(document.querySelectorAll(".fm-menu"), mark);
  }

  function relabel() {
    [].forEach.call(document.querySelectorAll(".fm-menu"), function (nav) {
      var items = nav.querySelectorAll(".fm-mi");
      MENU.forEach(function (m, i) {
        var t = items[i] && items[i].lastChild;
        if (t && labels[m[1]]) t.nodeValue = RENAME[m[1]] || labels[m[1]];
      });
    });
  }
  function loadLabels() {
    fetch(ROOT + "assets/i18n/" + lang() + ".json")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        quiet = {};
        QUIET.forEach(function (k) {
          var v = k.split(".").reduce(function (o, p) { return o && o[p]; }, d);
          if (typeof v === "string") quiet[v.trim()] = 1;
        });
        hushSnackbars();
        labels = d.SIDEMENU || {};
        // our speed test runs against Cloudflare, not Ookla (see SPEEDTEST below)
        if (labels.SPEEDTEST) labels.SPEEDTEST = labels.SPEEDTEST.replace(OOKLA, "");
        relabel();
      })
      .catch(function () {});
  }

  // Angular's hash router navigates with pushState, which fires no event
  ["pushState", "replaceState"].forEach(function (k) {
    var orig = history[k];
    history[k] = function () {
      var r = orig.apply(this, arguments); markAll(); return r;
    };
  });
  window.addEventListener("hashchange", markAll);
  window.addEventListener("popstate", markAll);

  // Menu button: opens the menu full screen; the button, Esc, picking a page
  // or going back closes it.
  var burger = null;
  function isOpen() { return document.documentElement.classList.contains("fm-nav-open"); }
  function setOpen(on) {
    if (on === isOpen()) return;
    document.documentElement.classList.toggle("fm-nav-open", on);
    if (!burger) return;
    burger.setAttribute("aria-expanded", on ? "true" : "false");
    burger.setAttribute("aria-label", on ? "Close menu" : "Menu");
    var nav = document.querySelector(".fm-menu");
    if (on && nav) {
      var a = nav.querySelector("a.fm-mi.active");
      // vertical only: scrollIntoView would also scroll sideways while the
      // drawer is still sliding in, cutting off the start of every item
      if (a) {
        var top = a.offsetParent === nav ? a.offsetTop : a.offsetTop - nav.offsetTop;
        if (top < nav.scrollTop || top + a.offsetHeight > nav.scrollTop + nav.clientHeight)
          nav.scrollTop = top - nav.clientHeight / 2;
        a.focus({ preventScroll: true });
      }
    } else if (!on && document.activeElement && nav && nav.contains(document.activeElement)) {
      burger.focus();
    }
  }
  function addBurger() {
    if (burger || !document.body) return;
    burger = document.createElement("button");
    burger.type = "button";
    burger.className = "fm-burger";
    burger.setAttribute("aria-controls", "fm-menu");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Menu");
    burger.innerHTML =
      '<svg class="fm-bars" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
        '<path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
      '<svg class="fm-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
        '<path d="M6 6l12 12M18 6L6 18"/></svg>';
    burger.addEventListener("click", function () { setOpen(!isOpen()); });
    var shade = document.createElement("div");
    shade.className = "fm-backdrop";
    shade.addEventListener("click", function () { setOpen(false); });
    document.body.appendChild(shade);
    document.body.appendChild(burger);
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && isOpen()) setOpen(false);
  });
  // No double-tap zoom on iPhone. iOS ignored touch-action:manipulation on
  // some stock pages, so cancel the second tap of a quick pair and click it
  // ourselves (a fast double tap on a button still counts twice). Form fields
  // are left alone so tapping into them still works. Pinch zoom is unaffected.
  var lastTap = 0;
  document.addEventListener("touchend", function (e) {
    var now = Date.now(), quick = now - lastTap < 350;
    lastTap = now;
    if (!quick || e.touches.length || e.changedTouches.length !== 1) return;
    var t = e.target;
    if (t.closest && t.closest("input,select,textarea,[contenteditable]")) return;
    e.preventDefault();
    if (t.click) t.click();
  }, { passive: false });
  // Login/Logout (stock or ours) changes the page under the drawer: close it
  document.addEventListener("click", function (e) {
    if (isOpen() && e.target.closest &&
        e.target.closest("#logout-button,.login-btn,a[data-fm-logout]")) setOpen(false);
  }, true);
  if (document.body) addBurger();
  else document.addEventListener("DOMContentLoaded", addBurger);

  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  loadLabels();

  // stock app: (re)insert after the logo whenever Angular renders the sidenav
  // Stock tables: copy each column header into its cells' data-label, so
  // fm-theme.css can show rows as cards of "label: value" lines when the
  // table is too wide for its card (phones, and wide tables on tablets).
  // On desktop cells stay on one line, except: text with spaces may wrap at a
  // space (fm-wrap-sp: "Wireless (2.4GHz)", dates), and long unbroken text
  // may break anywhere (fm-wrap: IPv6, odd device names). MAC and IPv4
  // addresses never wrap.
  var MAC = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i, IP4 = /^\d{1,3}(\.\d{1,3}){3}$/;
  function wrapKind(t) {
    if (MAC.test(t) || IP4.test(t)) return "";
    if (/\s/.test(t)) return "space";
    return t.length > 16 ? "any" : "";
  }
  function labelTables() {
    [].forEach.call(document.querySelectorAll(".page table"), function (t) {
      var ths = t.querySelectorAll("tr > th");
      if (!ths.length) return;
      var names = [].map.call(ths, function (th) { return th.textContent.trim(); });
      [].forEach.call(t.querySelectorAll("tr"), function (tr) {
        var tds = tr.querySelectorAll(":scope > td");
        if (tds.length !== names.length) return;     // e.g. a colspan "no entries" row
        [].forEach.call(tds, function (td, i) {
          if (td.getAttribute("data-label") !== names[i]) td.setAttribute("data-label", names[i]);
          var k = wrapKind(td.textContent.trim());
          td.classList.toggle("fm-wrap", k === "any");
          td.classList.toggle("fm-wrap-sp", k === "space");
        });
      });
      // Cards whenever the table doesn't fit its card, so no column is cut
      // off. The width it needs is remembered while it shows as cards.
      // Measured against the page's content edge: the table's own parent
      // grows with it, and an ancestor clips it.
      var page = t.closest(".page");
      if (!page) return;
      var pr = page.getBoundingClientRect(), tr = t.getBoundingClientRect();
      var avail = pr.right - (parseFloat(getComputedStyle(page).paddingRight) || 0) - tr.left;
      if (avail <= 0) return;                        // not laid out yet
      if (!t.classList.contains("fm-cards")) {
        if (tr.width > avail + 1) {
          t.setAttribute("data-fm-need", Math.ceil(tr.width));
          t.classList.add("fm-cards");
        }
      } else if (avail >= +t.getAttribute("data-fm-need")) {
        t.classList.remove("fm-cards");
      }
    });
  }
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer); resizeTimer = setTimeout(labelTables, 150);
  });

  function inject() {
    hushSnackbars();
    labelTables();
    // Overview: open the Radio Access rows (5G/4G) once per render; the user can
    // still collapse them. Marked so a collapse isn't undone.
    if (current() === "overview") {
      [].forEach.call(document.querySelectorAll('mat-expansion-panel-header[aria-expanded="false"]:not([data-fm-auto])'),
        function (hd) { hd.setAttribute("data-fm-auto", "1"); hd.click(); });
    }
    // LAN and LAN IPv6 headings ask for SIDEMENU.ETHERNET, which isn't in the
    // language file, so the raw key showed. The menu calls it LAN Settings.
    // (Waits for the language file, so the label is in the right language.)
    if (labels.LAN_SETTINGS)
      [].forEach.call(document.querySelectorAll(".page-title, .page-title *"), function (el) {
        [].forEach.call(el.childNodes, function (n) {
          if (n.nodeType === 3 && n.nodeValue.indexOf("SIDEMENU.ETHERNET") >= 0)
            n.nodeValue = n.nodeValue.replace("SIDEMENU.ETHERNET", labels.LAN_SETTINGS);
        });
      });
    // Speed Test page heading: drop "by Ookla" (it's a text node after the
    // "Diagnostics /" crumb, rendered by the translate pipe)
    if (current() === "diagnostics/speedtest") {
      [].forEach.call(document.querySelectorAll(".page-title"), function (pt) {
        [].forEach.call(pt.childNodes, function (n) {
          if (n.nodeType === 3 && OOKLA.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(OOKLA, " ");
          else if (n.nodeType === 1 && n.children.length === 0 && OOKLA.test(n.textContent))
            n.textContent = n.textContent.replace(OOKLA, "");
        });
      });
    }
    var h = document.getElementById("headingACS");   // ACS page title
    if (h && h.textContent.trim() !== RENAME.ACS) h.textContent = RENAME.ACS;
    var logo = document.querySelector(".sidenav-menu .nokia-logo-container");
    if (logo && !logo.parentNode.querySelector(".fm-menu")) {
      var nav = build();
      logo.parentNode.insertBefore(nav, logo.nextSibling);
      placeScroll(nav);
    }
  }
  if (document.querySelector("app-root")) {
    new MutationObserver(inject).observe(document.documentElement,
      { childList: true, subtree: true });
  }

  // Session keep-alive. The router ends a session after 900 s without an
  // authenticated request; check_expire only reads the countdown, so the stock
  // app's 10 s polling doesn't count and an idle tab gets logged out. Every
  // 4 minutes, and whenever the tab becomes visible, ask check_expire and, if
  // the session is still valid, make one cheap authenticated request to reset
  // the countdown to 900. It never logs in, so it can't end another session.
  var KEEPALIVE_MS = 240000, lastPing = 0;
  function keepAlive() {
    if (Date.now() - lastPing < 60000) return;
    lastPing = Date.now();
    fetch("/check_expire_web_app.cgi", { credentials: "include", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.expired === "no") {
          return fetch("/device_name_status_web_app.cgi", { credentials: "include", cache: "no-store" });
        }
        // Expired (e.g. the Mac slept): log back in as the same user, if stored.
        // Only from the focused window, so a background window (another
        // profile or a private window) can't take the single session back.
        if (window.FM && FM.hasCred && FM.hasCred() && FM.relogin) {
          if (FM.focused && !FM.focused()) { if (FM.waitFocus) FM.waitFocus(); return; }
          return FM.relogin();
        }
      })
      .catch(function () {});
  }
  setInterval(keepAlive, KEEPALIVE_MS);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") keepAlive();
  });

  window.FMMenu = {
    render: function (el) { var nav = build(); el.appendChild(nav); placeScroll(nav); }
  };
})();
