# Web UI add-ons

The stock web UI (`/webs/web_whw/`, an Angular app) is left alone apart from
a small, reversible patch to its `index.html` (`device/patch-index.sh`). Every
addition is a separate file next to it:

| File | What it does |
|---|---|
| `fm-menu.js` | Flat menu in a drawer, shared by the stock app and the add-on pages; session keep-alive |
| `fm-theme.css`, `fm-theme.js` | Responsive layout, dark theme that follows the OS |
| `fm-auth.js` | Login helper (reuses the router's own crypto), auto re-login |
| `ddns.html` | Dynamic DNS page (Application → Dynamic DNS) |
| `adblock.html` | Adblock page (Security → Adblock) |
| `vpn.html` | AdGuard VPN page (Application → VPN), see [vpn.md](vpn.md) |
| `fm-manifest.json`, `fm-icon-*.png` | Home-screen app: manifest and icons |

The CGIs that back the pages live in `/webs/` (`device/cgi/`).

## What patch-index.sh changes

It edits the router's own `/webs/web_whw/index.html` in place and keeps the
stock file as `index.html.orig`. Each run regenerates the patched file from
the `.orig`, so it is safe to run again (for example to pick up new `?v=`
numbers). It:

- adds `fm-theme.css` and `fm-theme.js` before `</head>`
- adds `fm-auth.js` (and the stock crypto scripts, if missing) before
  `<app-root>`, and `fm-menu.js` and `fm-sysinfo.js` after it
- replaces the stock `<script type="module">` tags with an **auto-login
  hook**: if a password is stored in the browser, it logs in first, then loads
  the same Angular modules in order. Without one, Angular boots normally and
  shows its own login screen. The module file names are read from the stock
  tags, so other firmware builds work too.

Revert with `cp index.html.orig index.html` (and remove it from the boot
keeper, see below).

## Flat menu

The stock collapsible menu is replaced with one always-expanded list where the
hierarchy is shown only by indentation.

- The menu is a drawer that slides in from the left over the page, which is
  dimmed behind it. On tablet and desktop a thin rail down the left edge holds
  the menu button, so the menu is always signposted; on a phone the button
  sits beside the page heading. Picking a page, the button, a click on the
  dimmed page, or Esc closes it.
- Entries with no page of their own are styled as headings (smaller, grey).
- The three **superadmin-only** stock pages are included, but shown only when
  the logged-in user is superadmin (as in the stock menu):
  Network → Cellular → **Cell Management**, Network → **ACS** (renamed from
  "ACS - Auto Configuration Server") and Security → **Access Control**.
- The menu sits between the logo and the logout bar and scrolls if it
  doesn't fit.
- **"Done" messages are dismissed.** The stock app confirms saves with a
  snackbar ("Changes were applied successfully", OK button, 5 s). These are
  closed as soon as they appear; failures stay, and so do the Ethernet WAN
  messages that say a change needs a reboot. The texts come from the
  router's language file, so it works in any language (list: `QUIET` in
  `fm-menu.js`).
- **LAN and LAN IPv6 headings** read "Network / LAN Settings / …". The
  stock headings ask for `SIDEMENU.ETHERNET`, which isn't in the language
  file, so the raw key showed.
- **Speed Test** drops the stock "by Ookla" (menu and page heading): the
  fixed speed test measures against Cloudflare.
- The language picker is hidden.
- The Overview page's 5G/4G Radio Access panels open once per render; a
  collapse sticks.

## Home-screen app

Saved to an iPhone's home screen (Share → Add to Home Screen) or installed
from Chrome, the UI opens like an app of its own: full screen, no browser
bars, named FastMile, with its own icon (four white signal bars on blue).

- `fm-manifest.json`: name, `start_url`/`scope` `/web_whw/` (so our pages
  stay inside the app), `display: standalone`, icons.
- `fm-icon-180.png` (Apple touch icon), `fm-icon-192.png`, `fm-icon-512.png`
  (also maskable). Drawn for this project; no Nokia artwork.
- Head tags (manifest link, touch icon, `apple-mobile-web-app-capable`,
  title, status bar, `theme-color` for light and dark) go into the stock
  `index.html` through `patch-index.sh`, and are in our pages.
- No double-tap zoom (`touch-action: manipulation` on every element, as it
  isn't inherited; pinch zoom still works). iOS ignored that on some stock
  pages, so `fm-menu.js` also cancels the second tap of a quick double tap
  and sends one click in its place. Form fields are 16px on touch screens so iOS doesn't zoom in
  when one gets focus.
- An installed app has its own storage, separate from Safari: log in once
  inside the app and auto-login works from then on.

## Status → General: System card

`fm-sysinfo.js` puts a **System** card in the first slot of Status → General,
two columns wide beside eSIM. It shows:

- **CPU:** overall %, a bar per core, and the process count
- **Load average:** 1, 5 and 15 minutes
- **Memory:** % used, with used, total and available
- **Uptime:** the time of the last boot, and restarts in the last 7 and 30
  days (hover for the latest ten with their reasons)

The values come from `/webs/sysinfo_web_app.cgi`, which reads `/proc` only and
checks the browser session like the VPN CGI. Each call takes about 1 s (two
CPU samples). The page polls every 5 s, only while it is open and the tab is
visible. The stock **Data Usage** card is hidden there because it repeats the
Cellular WAN totals.

**Load average** is shown as real work against the number of cores, with the
bar turning red above 1 per core. On the tested unit eight kernel threads sit
blocked all the time without using CPU: the watchdog kickers (`wdtk-N`, one
per core), the Wi-Fi/Ethernet offload engine (`wed_taskN`), the modem link
(`ccci_pollN`) and interrupt polling (`isr_count_polli`). Linux counts each as
1 load, so raw load never drops below about 8. The CGI counts those threads by
name on each request and subtracts them; hover the figure for the raw value.
The CPU and memory bars turn red at 90%.

**Restarts** come from the router's own `/configs/reboot_history`, which
records the last 100 boots with a time (UTC) and a reason: a restart from the
web UI or reset button, a factory reset, a watchdog reset, or "Unknown" when
the router went down without saying why (a power cut, hard reset or crash).
The card counts Unknown and watchdog entries in the last 7 days as
unexpected. A boot that is logged twice within a minute counts once.

**Don't read the modem's own CPU/memory through `cfgcli`.** The data model
has `InternetGatewayDevice.X_ALU-COM_ModemDeviceInfo.ProcessStatus` and
`.MemoryStatus`, but reading them on the tested unit ran for minutes and was
followed by a watchdog reset.

## Responsive layout and dark theme

- `fm-theme.js` toggles `html.fm-dark` from `prefers-color-scheme`, live.
- `fm-theme.css` restyles the stock app and the add-on pages for dark mode
  (status dots, error text, tooltips, logo, the Messages icon, Access Control
  labels and so on). Light mode keeps the stock look.
- **Responsive layout.** The stock app sets `min-width:1500px` on the page,
  which forced a horizontal scroll on most screens (we used to work around it
  with `zoom:.9`). `fm-theme.css` removes it and lets pages use the window,
  up to 1400px wide, at 100%. Three widths: wide (1100px and up) keeps the
  stock layouts with fluid columns, medium (700-1099px) uses two columns,
  narrow (under 700px) one column, with wide tables scrolling sideways in
  their card.
- **Tables** (Connected Devices, Port Forwarding, Speed Test history…): the
  stock cap of 110px per cell is removed, so values stay on one line; only
  text with spaces (wraps at a space) and long unbroken values like IPv6
  (break anywhere) wrap when needed. MAC and IPv4 addresses never wrap. A
  table too wide for its card shows each row as a card of "label: value"
  lines instead (labels copied from the column headers by `fm-menu.js`),
  side by side where there's room, so no column is cut off or scrolled out
  of sight.
- Overview, Status → General and Speed Test have their own grid overrides.
  Status → General flows its cards instead of using the stock named areas,
  which left an empty column for a Wi-Fi card this model doesn't show.
- **Form labels.** The stock form grids set their 60px row height with
  `line-height:60px`, so a label that wrapped on a phone ("Enable Single
  SSID", "Reboot Device") had 60px between its lines. Labels now use normal
  line spacing in a row at least 60px tall. Buttons floated beside a
  heading (Wi-Fi Schedule's New Schedule) are kept inside the heading, so
  they no longer squeeze the card below to half width.
- Angular injects the stock component styles after `fm-theme.css`, so the
  overrides use `!important`. They rely on the stock class names: after a
  firmware update a page may fall back to its stock layout.

## Sessions: keep-alive and auto re-login

The router ends a session after **900 s** without an authenticated request.
`check_expire_web_app.cgi` reports the remaining time but doesn't reset it,
so the stock app's 10 s polling doesn't keep a session alive. The router also
allows **one session at a time**: a new login ends the previous one.

- **Stored login:** `fm-auth.js` keeps the password in the browser's
  `localStorage` (`fm_pw`) and the account in `fm_user` (default `admin`).
  It is never written into a file served by the router. A login on the stock
  screen stores both once the app confirms the user, so a superadmin stays
  superadmin after a re-login. `FM.forget()` (or clearing site data) removes
  them; `FM.logout()` ends the session and pauses auto-login.
- **Keep-alive:** `fm-menu.js`, loaded on every page, checks `check_expire`
  every 4 minutes and on tab focus. While the session is valid it makes one
  authenticated GET, which resets the countdown. It never logs in by itself
  on a timer.
- **Auto re-login:** `fm-auth.js` wraps the stock app's `check_expire` poll.
  If it says "expired" and a password is stored, it logs in again (one at a
  time) and gives the app a fresh answer, so there's no "Session expired"
  dialog after the computer sleeps. Network errors on that poll are ignored,
  since Wi-Fi often takes a few seconds to come back after wake. The
  keep-alive also re-logs in on tab focus.
- **Only the focused window re-logs in.** Two windows with separate cookies
  (a private window, another browser profile, a Dock web app) used to take
  the single session from each other every 10 s. A background window now
  holds the "expired" answer back and logs in again when it gets focus. Run
  the mock with `MOCK_SINGLE=1` to get the router's one-session behaviour.
- **Logout means logged out.** Pressing Logout (the stock button, or the
  link on our pages, which now ends the session too) sets `fm_out` in
  `localStorage`. That turns off every automatic login (page load,
  keep-alive, the `check_expire` hook) in all tabs until you log in by hand
  on the stock login screen or a page's password gate. The stored password
  is kept. Before, the keep-alive saw "expired" right after a logout and
  logged straight back in, so the app showed Login while the browser had a
  live session.
- **Limits:** the tab has to stay open. Any other tool that logs in (for
  example `client/fm.py`) logs the browser out.

## Persistence: the boot keeper

The root filesystem is squashfs with a tmpfs overlay, so anything copied into
`/webs` or `/etc` is gone after a reboot. What survives is `/data`.

- The stock `/etc/init.d/1restore` extracts `/data/sysupgrade.tgz` onto `/`
  at boot, then deletes it.
- The installers keep a permanent copy, **`/data/sysupgrade.tgz.real`** (the
  "keeper"), holding every added or patched file plus `/etc/rc.local`.
- `rc.local` (in the keeper) copies the keeper back to
  `/data/sysupgrade.tgz` once the boot has finished (`pcd` has started, plus
  two minutes), so the next boot restores it again. If a boot stalls, nothing
  is re-armed and a power cycle brings the router back on stock firmware.
  It also restores the UCI configs kept in `/data/config/` (DDNS, adblock)
  and starts the VPN service.
- Every installer builds the keeper with `keeper-pack.sh`, which packs files
  and symlinks only. BusyBox `tar` in `1restore` applies each directory
  entry's mode to the live directory, and a keeper with `./` or `etc/` saved
  as 750 (root's umask is 027) left `/` and `/etc` unreadable to non-root
  daemons, so `pcd` never started and the router needed a factory reset.
  `sh keeper-pack.sh --check /data/sysupgrade.tgz.real` tells you if an
  existing keeper is affected. Re-run `update-ui.sh` to rebuild it safely.
- `install.sh` builds the keeper **from scratch**. The other scripts
  (`install-adblock.sh`, `install-speedtest.sh`, `install-agvpn.sh`,
  `update-ui.sh`) unpack the current keeper, add their files and repack it,
  so other members are kept. Each script backs up first to
  `/data/<name>-backup-<stamp>/`.
- To undo everything at the next boot, remove `/data/sysupgrade.tgz` and
  `/data/sysupgrade.tgz.real` and reboot.

## Cache busting

Browsers cache the add-on files aggressively. The pages load them with a
`?v=N` query string; bump N whenever a file changes:

- in the add-on pages (`ddns.html`, `adblock.html`, `vpn.html`) for the files
  they include, and
- for `index.html`, through `patch-index.sh`'s variables `FM_THEME_CSS_V`,
  `FM_THEME_JS_V`, `FM_AUTH_V`, `FM_MENU_V`, `FM_SYSINFO_V` and `FM_MAIN_V` (the patched `main.*.js`),
  then re-run `update-ui.sh`.

## Speed test fix

On the tested firmware the Diagnostics → Speed Test page didn't work.
`install-speedtest.sh` fixes it:

- **CGI:** `speed_test_status_web_app.cgi` runs the measurement on the router
  (download and upload with `curl` against Cloudflare's public speed
  endpoints, and a ping to 1.1.1.1, over the default-route interface). The
  router's own `/usr/bin/ookla` can't start because its configuration URL
  returns 403. Results are returned in the JSON shape the page expects, and a
  history of 20 runs is kept in `/data/speedtest/`. A run can move about 100 MB down and
  20 MB up. Debug state is in `/tmp/speedtest/`; `update-ui.sh` prints it.
- **Bundle patch:** only `GetSpeedTestResult()` and `startSpeedTest()` in the
  live `main.*.js` are redirected to `speed_test_status_web_app.cgi`; every
  other call still goes to `service_function_web_app.cgi`, which runs nothing
  on this unit. The script checks for the patched method bodies (the stock
  bundle already names the CGI elsewhere, so grepping the name alone would
  give a false "already patched").
- **Empty privacy dialog:** the history table reads
  `Servers[0].server.location`. Without that field, every change-detection
  pass threw and Angular stalled, leaving an empty dialog that couldn't be
  closed. The CGI now adds `"Servers":[{"server":{"location":…}}]` to every
  row.

Check on the router:

```sh
grep -o 'API_ENDPOINT+"speed_test_status_web_app.cgi"' /webs/web_whw/main.*.js | wc -l   # 2
```

## DDNS

The firmware ships OpenWrt's full `ddns-scripts` (around 70 providers), but
the stock UI has no page for it, and the native DDNS CGI only supports a
couple of providers. `ddns.html` and `ddns_uci_web_app.cgi` read and write
the `ddns` UCI config directly. The config is kept in `/data/config/ddns` and
restored by `rc.local` at boot.

The Status line comes from the updater's log: "Updated: <address>" after an
update, "Up to date: <address>" when the registered and current addresses
match (normal after a reboot: no update is needed, so none is logged),
"Update pending" when they differ, "Update rejected" or "Updater failed".
The light is green for "Updated" and "Up to date". The CGI is deployed by
`update-ui.sh` too.


## Adblock

`install-adblock.sh` installs OpenWrt's adblock 4.1 (with GNU sort, which it
requires) and the Security → Adblock page. The service is installed switched
off; saving the page with the switch on downloads the lists and restarts
dnsmasq. Lists are fetched to `/tmp` on each start, so they aren't stored in
the keeper.
