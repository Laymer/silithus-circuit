"use strict";
// This module is shared by the device-only guide and its authenticated companion.
// The only persisted Hyjal fields are the cursor, overall pace and quest states.
const Hyjal = (() => {
  const { stops, quests } = HyjalData;
  const byID = new Map(quests.map((q) => [q.id, q]));
  const route = stops.flatMap((s) => s.ids.map((i) => byID.get(i)));
  const travelQuests = quests.filter((q) => q.group === "T");
  const statusNames = ["Not started", "Accepted", "Ready", "Turned in", "Skipped"];
  const status = (id) => st.hy[id] || 0;
  const sum = (qs) => qs.reduce((n, q) => n + q.xp, 0);
  const completed = (q) => status(q.id) === 3;
  const xy = ([x, y]) => x.toFixed(1) + ", " + y.toFixed(1);
  const active = (q) => [1, 2].includes(status(q.id));
  const settled = (s) => s.ids.every((id) => status(id) >= 3 || (id === 96322 && status(96255) === 4));
  const current = () => stops[st.hStep - 1];
  let tab = "local",
    scale = 1,
    center = [50, 50],
    spot = null,
    initialized = false,
    lastStep;
  function switchZone() {
    const toHyjal = currentView !== "hyjal";
    history.replaceState(
      null,
      "",
      location.pathname + location.search + (toHyjal ? "#hyjal" : "#silithus"),
    );
    view(toHyjal ? "hyjal" : "route");
  }
  function display(mode) {
    const hy = mode === "hyjal";
    $("silithusGuide").hidden = hy;
    $("hyGuide").hidden = !hy;
    document.querySelector("body").classList.toggle("inHyjal", hy);
    $("zoneTitle").textContent = hy ? "Mount Hyjal" : "Silithus";
    $("zoneSub").textContent = hy ? "WoW Forever · Fury · 59–60" : "WoW Forever · Fury · 58–60";
    document.title = hy
      ? "Mount Hyjal · 59–60 | Silithus Circuit"
      : "Silithus · 58–60 | Silithus Circuit";
    $("hSwitch").textContent = hy ? "← Silithus" : "Mount Hyjal ↗";
    for (const id of ["route", "hold", "loop", "killPace", "foodToggle", "grindNote", "rate"])
      $(id).hidden = hy;
    for (const id of ["hDirections", "hRXP", "questPace", "questNote"]) $(id).hidden = !hy;
    $("questRate").disabled = !hy;
    $("rate").disabled = hy;
    if (hy) {
      if (!initialized) initMap();
      draw();
    }
    return hy;
  }
  function paint() {
    const hy = currentView === "hyjal";
    $("stopsLabel").textContent = hy ? "Turned in" : "Stops done";
    $("etaLabel").textContent = hy ? "Route ETA" : "Grind ETA";
    if (!hy) return;
    $("stops").textContent = route.filter(completed).length + " / " + route.length;
    const left = XP.remaining(st.level, st.currentXP);
    $("time").textContent = duration((left * 60) / st.hRate);
    $("hStarter").hidden = st.level !== 58;
    const pending = route.filter((q) => status(q.id) < 3 && !(q.id === 96322 && status(96255) === 4));
    const remaining = sum(pending),
      extra = sum(travelQuests.filter(completed));
    const num = showNumber;
    $("hLedger").innerHTML = `
      <div class="hTotals">
        <div><small>Quest XP turned in</small><strong>${num(sum(route.filter(completed)))}</strong></div>
        <div><small>Quests remaining</small><strong>${num(remaining)} XP</strong></div>
        <div><small>Other XP needed</small><strong>${num(Math.max(0, left - remaining))}</strong></div>
      </div>
      <p>${left ? "Estimated at " + num(st.hRate) + " XP/h." : "Level 60 reached."} ${st.gameAt ? "XP from your last game update." : '<button class="hLink" onclick="GameSync.open()">Connect WoW</button> for automatic updates.'}</p>
      <details><summary>How the XP estimate works</summary>
      <p>All 41 Hyjal turn-ins total ${num(sum(route))} base XP. Travel quests are separate (${num(extra)} of 9,900 XP marked turned in). The checklist never changes your in-game XP entry.</p>
      <p>The last column subtracts available Hyjal rewards from your XP to 60. Skipped quests, including the follow-up to a skipped slime fight, are excluded. Mark any unavailable quests skipped. Your time estimate uses total XP per hour, including travel and kills. Adjust the starting assumption of 70,000 in Update status.</p></details>`;
  }
  function linkBor() {
    if (st.checks.bor) st.hy[8318] = 3;
    else if (status(8318) === 3) delete st.hy[8318];
  }
  function start() {
    if (st.level !== 58) return;
    st.level = 59;
    st.currentXP = 0;
    st.restedProgress = 0;
    save();
  }
  function mark(id, value) {
    if (!byID.has(id) || !Number.isInteger(value) || !statusNames[value]) return;
    if (value) st.hy[id] = value;
    else delete st.hy[id];
    if (id === 8318) {
      if (value === 3) st.checks.bor = true;
      else delete st.checks.bor;
    }
    save();
    if (byID.get(id).group === "T") {
      travelCards();
      return;
    }
    cards();
    drawMap();
    $("hStatus" + id)?.focus?.({ preventScroll: true });
  }
  function npc(q, field, action) {
    const [name, x, y] = q[field];
    const label = `<span>${action}</span> <b>${name}</b> <em>${xy([x, y])}</em>`;
    if (q.group === "T") return `<div class="hNpc">${label}</div>`;
    return `<button class="hNpc" title="Show ${name} on map" onclick="Hyjal.locate(${q.id},'${field}')">${label}</button>`;
  }
  function card(q) {
    const value = status(q.id),
      same = q.take.join() === q.give.join();
    const help = q.hard ? "Bring help" : q.id === 96322 ? "Requires the slime kill" : "";
    const blocked = q.id === 96322 && status(96255) === 4 && value < 3;
    return `<article class="hQuest state${value}" id="q${q.id}">
      <div class="hQuestTitle"><a href="https://www.wowhead.com/forever/quest=${q.id}" rel="noopener" target="_blank">${q.name}</a><strong>+${showNumber(q.xp)} XP</strong></div>
      <p>${q.objective}</p>${GameData.counts(st, q.id)}
      ${npc(q, "take", same ? "Pick up & turn in" : "Pick up")}
      ${same ? "" : npc(q, "give", "Turn in")}
      <div class="hSet"><span>${help ? `<b>${blocked ? "Blocked · slime skipped" : help}</b>` : "Quest status"}</span>
      <select aria-label="${q.name} status" id="hStatus${q.id}" onchange="Hyjal.mark(${q.id}, +this.value)">
        ${statusNames.map((name, i) => `<option value="${i}" ${value === i ? "selected" : ""}>${name}</option>`).join("")}
      </select></div></article>`;
  }
  function travelCards() {
    $("hBor").innerHTML = card(byID.get(8318));
    $("hEvie").innerHTML = card(byID.get(92859));
  }
  function travel() {
    $("hWinterArt").src = "winterspring-base.webp";
    travelCards();
    $("hTravel").showModal();
    $("hTravel").scrollTop = 0;
  }
  function cards() {
    const s = current(),
      open = route.filter(active);
    $("hActive").textContent = "In progress · " + open.length;
    for (const k of ["Local", "Active", "All"])
      $("h" + k).setAttribute("aria-pressed", String(tab === k.toLowerCase()));
    const combine = (ids) => ids.map((id) => card(byID.get(id))).join("");
    const returnQs = s.refs.length ? `<div class="hDivider">Linked quests</div>${combine(s.refs)}` : "";
    const top = [3, 4, 5, 6, 7, 8, 12, 13, 15].includes(st.hStep);
    $("hCards").innerHTML =
      tab === "all"
        ? stops
            .map(
              (ss, i) =>
                `<button class="hJump" onclick="Hyjal.go(${i + 1})">${i + 1} · ${ss.name} ↗</button>${combine(ss.ids)}`,
            )
            .join("")
        : tab === "active"
          ? open.map(card).join("") ||
            '<p class="hEmpty">Set a quest to Accepted or Ready to see it here.</p>'
          : (top ? returnQs + '<div class="hDivider">At this stop</div>' : "") +
            combine(s.ids) +
            (top ? "" : returnQs);
    $("hContinue").innerHTML = tab === "local" && s.ids.length + s.refs.length > 1 ? nextButton() : "";
  }
  function filter(t) {
    tab = t;
    cards();
  }
  function nextButton() {
    return st.hStep < stops.length
      ? `<button class="go" onclick="Hyjal.go(${st.hStep + 1})">Next · ${st.hStep + 1} →</button>`
      : '<button class="go" onclick="openStats()">Check XP</button>';
  }
  function draw() {
    const s = current(),
      n = st.hStep;
    if (n !== lastStep) {
      spot = null;
      tab = "local";
      lastStep = n;
      if (scale > 1) center = s.xy.slice();
    }
    $("hPanel").innerHTML = `
      <div class="hNav"><button aria-label="Previous waypoint" onclick="Hyjal.go(${n - 1})" ${n === 1 ? "disabled" : ""}>←</button>
      <select aria-label="Select waypoint" onchange="Hyjal.go(+this.value)">${stops.map((v, i) => `<option value="${i + 1}" ${n === i + 1 ? "selected" : ""}>${n === i + 1 ? "Stop " + n + " of " + stops.length : i + 1 + " · " + v.name}</option>`).join("")}</select>
      ${nextButton()}</div>
      <div class="row"><h2>${s.name}</h2><button class="hCoord" aria-label="Locate waypoint ${n}" onclick="Hyjal.pin(-1)">⌖ ${xy(s.xy)}</button></div>
      <p>${s.desc}</p>
      ${s.spots.length ? `<div class="hLocations">${s.spots.map(([name], i) => `<button onclick="Hyjal.pin(${i})">⌖ ${name}</button>`).join("")}</div>` : ""}`;
    cards();
    drawMap();
    if ($("hTravel").open) travelCards();
  }
  function go(n) {
    if (!stops[n - 1]) return;
    tab = "local";
    spot = null;
    st.hStep = n;
    save();
    draw();
    const box = $("hPanel").getBoundingClientRect?.();
    if (box && (box.top < 0 || box.top > window.innerHeight - 118))
      $("hPanel").scrollIntoView({ block: "start" });
  }
  // Coordinates use percent of the uncropped world map. Leaders separate nearby
  // pins at overview scale. Fixed-size hit targets remain legible on zoom.
  const at = ([x, y]) => "left:" + x + "%;top:" + y + "%";
  const point = ([x, y]) => [x * 10, (y * 20) / 3].join(",");
  const shown = (s) => s.pin.map((v, i) => s.xy[i] + (v - s.xy[i]) / scale);
  function drawMap() {
    const path = [[86.7, 74.3], ...stops.map((s) => s.xy)].map(point).join(" ");
    const leaders = stops
      .map(
        (s) =>
          `<line x1="${s.xy[0]}%" y1="${s.xy[1]}%" x2="${shown(s)[0]}%" y2="${shown(s)[1]}%"/><circle cx="${s.xy[0]}%" cy="${s.xy[1]}%" r="3.7"/>`,
      )
      .join("");
    $("hOverlay").innerHTML =
      `
      <svg viewBox="0 0 1000 666.66667" aria-hidden="true">
        <polyline points="${path}" fill="none" stroke="#291d0b" stroke-width="8" stroke-linejoin="round"/>
        <polyline points="${path}" fill="none" stroke="#ffe494" stroke-width="4" stroke-dasharray="9 5"/>
        <g stroke="#152728" stroke-width="2.7" fill="#fff6c2">${leaders}</g>
      </svg>` +
      stops
        .map(
          (s, i) =>
            `<button class="hPin ${settled(s) ? "hDone" : ""}" aria-pressed="${st.hStep === i + 1}" aria-label="Waypoint ${i + 1} · ${s.name}" title="${s.name} · ${xy(s.xy)}" style="${at(shown(s))}" onclick="Hyjal.go(${i + 1})">${i + 1}</button>`,
        )
        .join("") +
      (spot ? `<span class="hTarget" style="${at(spot.slice(1))}"></span>` : "");
    $("hSpot").hidden = !spot;
    if (spot)
      $("hSpot").innerHTML =
        spot[0] +
        " · " +
        xy(spot.slice(1)) +
        ' <button onclick="Hyjal.fit()" aria-label="Clear location">×</button>';
    $("hMinus").disabled = scale === 1;
    $("hPlus").disabled = scale === 4;
    position();
  }
  function position() {
    $("hViewport").dataset.zoom = String(scale > 1);
    const edge = 50 / scale;
    center = center.map((n) => Math.max(edge, Math.min(100 - edge, n)));
    const world = $("hWorld");
    world.style.transform = `translate(${50 - center[0] * scale}%, ${50 - center[1] * scale}%) scale(${scale})`;
    world.style.setProperty?.("--inv", 1 / scale);
  }
  function fit() {
    scale = 1;
    spot = null;
    center = [50, 50];
    drawMap();
  }
  function zoom(delta) {
    if (scale === 1 && delta > 0) center = current().xy.slice();
    scale = Math.max(1, Math.min(4, scale + delta));
    if (scale === 1) spot = null;
    drawMap();
  }
  function focusMap(location) {
    spot = location;
    scale = 3;
    center = spot.slice(1);
    drawMap();
    const viewport = $("hViewport");
    if (viewport.getBoundingClientRect().top < 0) viewport.scrollIntoView({ block: "start" });
  }
  function pin(i) {
    focusMap(i < 0 ? [current().name, ...current().xy] : current().spots[i]);
  }
  function locate(id, field) {
    focusMap(byID.get(id)[field]);
  }
  function initMap() {
    initialized = true;
    $("hArt").src = "hyjal-base.webp";
    const v = $("hViewport");
    let drag;
    v.addEventListener("pointerdown", (e) => {
      if (scale <= 1 || e.target.closest("button") || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, origin: center };
      v.setPointerCapture(e.pointerId);
    });
    v.addEventListener("pointermove", (e) => {
      if (!drag) return;
      center = [
        drag.origin[0] - ((e.clientX - drag.x) * 100) / (v.clientWidth * scale),
        drag.origin[1] - ((e.clientY - drag.y) * 100) / (v.clientHeight * scale),
      ];
      position();
    });
    v.addEventListener("lostpointercapture", () => {
      drag = null;
    });
    v.addEventListener("pointercancel", () => {
      drag = null;
    });
  }
  return {
    refresh() {
      cards();
      drawMap();
      if ($("hTravel").open) travelCards();
    },
    switchZone,
    display,
    paint,
    start,
    linkBor,
    mark,
    travel,
    filter,
    go,
    zoom,
    fit,
    pin,
    locate,
  };
})();
