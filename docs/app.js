"use strict";
// Device-only state, scoped to this project even on a shared GitHub Pages origin.
const XP = window.SilithusXP;
let currentView = "route";
const STORAGE = "silithus-circuit.v1";
function initialState() {
  return {
    version: 1,
    gameAt: 0,
    objectives: {},
    hStep: 1,
    hRate: 70000,
    hy: {},
    step: 1,
    camp: 0,
    checks: {},
    done: {},
    level: 58,
    currentXP: 0,
    restedProgress: 0,
    rate: 35600,
    wellFed: false,
  };
}
function normalized(raw) {
  const valid = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (
    !raw ||
    raw.version !== 1 ||
    !valid(raw.camp, 0, 3) ||
    !valid(raw.step, 1, 13) ||
    !valid(raw.level, 58, 60) ||
    !valid(raw.currentXP, 0, Math.max(0, XP.requirement(raw.level) - 1)) ||
    !valid(raw.restedProgress, 0, 412100) ||
    !valid(raw.rate, 1, 10000000) ||
    typeof raw.wellFed !== "boolean"
  ) {
    throw Error("Invalid Silithus progress.");
  }
  // Imported labels and executable content are never used. Accept only known flags.
  const s = initialState();
  for (const key of ["step", "camp", "level", "currentXP", "restedProgress", "rate", "wellFed"])
    s[key] = raw[key];
  for (let n = 1; n <= 13; n++) if (raw.done?.[n] === true) s.done[n] = true;
  for (const key of [
    "pickup0",
    "pickup1",
    "pickup2",
    "pickup3",
    "pickup4",
    "pickup5",
    "ven1",
    "ven2",
    "str",
    "frag",
    "handin",
    "deserter",
    "tablet",
    "acceptLex",
    "hav",
    "may",
    "exe",
    "rut",
    "fra",
    "lex",
    "true",
    "terr",
    "natalia",
    "purpose",
    "bor",
    "vish",
    "noggle",
  ])
    if (raw.checks?.[key] === true) s.checks[key] = true;
  if (valid(raw.hStep, 1, HyjalData.stops.length)) s.hStep = raw.hStep;
  if (valid(raw.hRate, 1, 10000000)) s.hRate = raw.hRate;
  for (const { id } of HyjalData.quests) if (valid(raw.hy?.[id], 1, 4)) s.hy[id] = raw.hy[id];
  if (s.checks.bor) s.hy[8318] = 3;
  if (s.hy[8318] === 3) s.checks.bor = true;
  GameData.restore(raw, s);
  return s;
}
function restore() {
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved) return normalized(JSON.parse(saved));
  } catch {}
  const s = initialState();
  if (location.hash === "#hyjal") s.level = 59;
  // Optional start values apply once, without overriding an existing save.
  const seed = new URLSearchParams(location.hash.slice(1)).get("start") || window.SILITHUS_START;
  if (seed) {
    const [level, currentXP, restedProgress] = seed.split(",").map(Number);
    try {
      return normalized({ ...s, level, currentXP, restedProgress });
    } catch {}
  }
  return s;
}
let st = restore();
function showNumber(n) {
  return Math.round(n).toLocaleString("en-US");
}
function duration(m) {
  if (!m) return "Level 60";
  const rounded = Math.max(1, Math.round(m));
  return (rounded >= 60 ? Math.floor(rounded / 60) + "h " : "") + (rounded % 60) + "m";
}
function paint() {
  const req = XP.requirement(st.level);
  const pct = req ? (100 * st.currentXP) / req : 100;
  const est = XP.estimate(st);
  $("level").textContent = "Level " + st.level + " · " + Number(pct.toFixed(2)) + "%";
  $("levelAmount").textContent = req
    ? showNumber(st.currentXP) + " / " + showNumber(req) + " XP"
    : "Level cap reached";
  $("earned").style.width = pct + "%";
  $("blue").style.width = (req ? Math.min(100, pct + (100 * st.restedProgress) / req) : 100) + "%";
  const bar = document.querySelector(".track");
  bar.setAttribute("aria-valuenow", String(pct));
  bar.title = showNumber(st.restedProgress) + " rested XP left";
  $("stops").textContent = Object.values(st.done).filter(Boolean).length + " / 13";
  $("left").textContent = showNumber(est.remainingXP);
  $("time").textContent = duration(est.minutes);
  Hyjal.paint();
  GameSync.paint();
}
function save() {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(st));
  } catch {
    $("warn").hidden = false;
    $("warn").textContent = "Local saving is unavailable. Use Update status → Export before closing.";
    $("localText").textContent = "Use Export before closing to keep your progress.";
  }
  paint();
}
function advance(next) {
  st.done[st.step] = true;
  visit(next);
}
function startLoop() {
  st.done[13] = true;
  camp(0);
}
function toggleDone() {
  st.done[st.step] = !st.done[st.step];
  view("route");
}
function turnins() {
  return (
    tick("natalia", "Dearest Natalia", "Commander Mar’alith · 49.2, 34.2") +
    tick("purpose", "A Terrible Purpose", "Commander Mar’alith · 49.2, 34.2") +
    tick("bor", "Secret Communication", "Bor Wildmane · 48.6, 37.8 · 10 texts") +
    tick("vish", "Deathclasp’s Pincer · optional", "Vish Kozus · watchtower top · 50.8, 33.6", op) +
    tick("noggle", "Noggle’s Lost Satchel · if unlocked", "Noggle Ficklespragg · 51.6, 38.5", op)
  );
}
function closeStats() {
  $("stats").close();
}
function openStats() {
  $("lvl").value = st.level;
  $("amount").value = st.currentXP;
  $("rest").value = st.restedProgress;
  $("rate").value = st.rate;
  $("questRate").value = st.hRate;
  $("fed").checked = st.wellFed;
  $("fileStatus").textContent = "";
  sync("amount");
  $("stats").showModal();
}
function profile() {
  return {
    level: Number($("lvl").value),
    currentXP: Number($("amount").value),
    restedProgress: Number($("rest").value),
    rate: Number($("rate").value),
    hRate: Number($("questRate").value),
    wellFed: $("fed").checked,
  };
}
function sync(field) {
  const level = Number($("lvl").value);
  const req = XP.requirement(level);
  for (const id of ["amount", "pct", "rest"]) $(id).disabled = level === 60;
  $("amount").max = req;
  $("rest").max = 412100;
  if (field === "lvl") {
    $("amount").value = 0;
    $("rest").value = 0;
  }
  if (field === "pct") $("amount").value = Math.round((Number($("pct").value) * req) / 100);
  if (["amount", "lvl"].includes(field))
    $("pct").value = req ? Number(((100 * Number($("amount").value)) / req).toFixed(2)) : 100;
  const est = XP.estimate(profile());
  if (currentView === "hyjal") est.minutes = (60 * est.remainingXP) / (profile().hRate || st.hRate);
  $("preview").textContent = showNumber(est.remainingXP) + " XP to go · " + duration(est.minutes);
}
document.getElementById("update").addEventListener("input", (e) => sync(e.target.id));
document.getElementById("update").addEventListener("submit", (e) => {
  e.preventDefault();
  const values = profile();
  if (values.level < 60 && values.currentXP === XP.requirement(values.level)) {
    values.level++;
    values.currentXP = 0;
  }
  values.restedProgress = Math.min(values.restedProgress, XP.remaining(values.level, values.currentXP));
  st = normalized({ ...st, ...values });
  save();
  closeStats();
});
function downloadState() {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(st, null, 2)], { type: "application/json" }),
  );
  a.href = url;
  a.download = "silithus-progress.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  $("fileStatus").textContent = "Exported the last saved status. Save edits before exporting.";
}
document.getElementById("loadFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 30000) throw Error();
    const imported = normalized(JSON.parse(await file.text()));
    if (
      !confirm(
        "Replace this device’s progress with level " + imported.level + ", stop " + imported.step + "?",
      )
    )
      return;
    st = imported;
    closeStats();
    view(currentView);
  } catch {
    $("fileStatus").textContent = "Choose a valid Silithus progress JSON file.";
  } finally {
    e.target.value = "";
  }
});
function restart() {
  if (!confirm("Clear both routes on this device, checkmarks and XP and return to level 58?")) return;
  GameSync.forget();
  st = initialState();
  closeStats();
  view("route");
}

const { list, hold, geo, nodes, picks } = data,
  $ = (id) => document.getElementById(id);
const ax = "#7af1ea",
  go = "#ffdf62",
  op = "#ffaf77",
  lav = "#dfbaff";
const key = (entries) =>
  ($("key").innerHTML = entries
    .map(([color, txt]) => '<span style="color:' + color + '">' + txt + "</span>")
    .join(""));
const btn = (text, action, cl = "") =>
  '<button class="' + cl + '" onclick="' + action + '">' + text + "</button>";
const note = (title, coords, action, color = ax) =>
  '<div class="note"><div class="row"><b style="color:' +
  color +
  '">' +
  title +
  '</b><span class="pos">' +
  coords +
  "</span></div><div>" +
  action +
  "</div></div>";
const tick = (id, task, sub = "", col = "var(--paper)") =>
  '<label><input type="checkbox" ' +
  (st.checks[id] ? "checked" : "") +
  " onchange=\"st.checks['" +
  id +
  '\']=this.checked;Hyjal.linkBor();save()"><div><strong style="color:' +
  col +
  '">' +
  task +
  '</strong><span class="sub">' +
  sub +
  "</span></div></label>";
const pickups = () =>
  hold.map(([npc, xy, quest, col], i) => tick("pickup" + i, quest, npc + " · " + xy, col)).join("");
const finalNotes = () =>
  note("Commander Mar’alith", "49.2, 34.2", "Dearest Natalia and A Terrible Purpose") +
  note("Bor Wildmane", "48.6, 37.8", "Secret Communication · 10 texts") +
  note("Vish Kozus · tower top", "50.8, 33.6", "Deathclasp’s Pincer, if collected", op) +
  note("Noggle Ficklespragg", "51.6, 38.5", "Noggle’s Lost Satchel, if already unlocked", op);
const wildlife = () =>
  note(
    "Windcaller Proudhorn",
    "51.1, 38.3",
    "Securing the Supply Lines. If you take Stepping Up Security, kill 20 Dredge Crushers near 39.5, 50.8 and return to Proudhorn.",
    op,
  ) +
  note(
    "Beetix Ficklespragg",
    "51.6, 38.6",
    "Deadly Desert Venom. The optional follow-up Noggle’s Last Hope needs 3 Stonelash Pincer Stingers, 3 Stonelash Flayer Stingers and 3 Rock Stalker Fangs. Return to Beetix before taking the satchel quest from Noggle.",
    op,
  );
const keepers = () =>
  tick("hav", "Havunth · Chapter 3", "Base Camp · 40.9, 42.2") +
  tick("may", "Mayna · Chapter 1", "Twilight Post · 26.4, 36.6") +
  tick("exe", "Exeter · Chapter 2", "Twilight Outpost · 16.1, 86.4");
const headline = (s, co, t, a, b) =>
  '<div class="row"><div class="meta">' +
  s +
  '</div><span class="pos">' +
  co +
  "</span></div><h2>" +
  t +
  "</h2><p>" +
  a +
  '</p><p class="hint">' +
  b +
  "</p>";
function loadPic(name, alt, limit = "100%") {
  const img = $("map");
  img.style.maxWidth = limit;
  if (img.dataset.name !== name) {
    img.innerHTML = '<img alt="' + alt + '" src="maps/' + name + '.jpg">';
    img.dataset.name = name;
  }
  while (img.children.length > 1) img.removeChild(img.lastElementChild);
}
function visit(n) {
  st.step = n;
  view("route");
}
function camp(n) {
  st.camp = n;
  view("loop");
}
function view(mode) {
  currentView = mode;
  save();
  if (Hyjal.display(mode)) return;
  for (const id of ["route", "hold", "loop"]) {
    $(id).classList.toggle("on", id === mode);
    $(id).setAttribute("aria-pressed", mode === id);
  }
  $("steps").style.display = mode === "route" ? "grid" : "none";
  let n = st.step;
  if (mode === "route") {
    loadPic("atlas", "Thirteen stops from Cenarion Hold through the three Twilight camps");
    key([
      [ax, "To Ortell"],
      [go, "Keepers & return"],
      [op, "Optional"],
      [lav, "Hearthstone"],
    ]);
    for (let id in nodes) {
      const b = document.createElement("button"),
        c = nodes[id];
      b.title = id === "C" ? "Northern camp" : id + " • " + list[id - 1][1];
      b.setAttribute("aria-label", b.title);
      b.classList.toggle("sel", +id === n);
      b.style.left = (c[0] * 100) / 1002 + "%";
      b.style.top = (c[1] * 100) / 860 + "%";
      b.onclick = () => (id === "C" ? camp(3) : visit(+id));
      $("map").appendChild(b);
    }
    const halo = document.createElement("div");
    halo.id = "halo";
    halo.style.left = (geo[n][0] * 100) / 1002 + "%";
    halo.style.top = (geo[n][1] * 100) / 860 + "%";
    $("map").appendChild(halo);
    $("steps").innerHTML =
      list
        .map(([j]) =>
          btn(
            j,
            "visit(" + j + ")",
            (j === n
              ? "on "
              : [2, 10].includes(j)
                ? "opt "
                : [1, 4, 5, 11, 12].includes(j)
                  ? "town "
                  : "") + (st.done[j] ? "finished" : ""),
          ),
        )
        .join("") + btn("C", "camp(3)", "opt");
    const [id, t, co, line1, line2] = list[n - 1];
    let extra = "",
      bar = "";
    if (n === 1) extra = "<h3>Pick up in the Hold</h3>" + pickups();
    if (n === 2)
      extra =
        "<h3>Wildlife on the way</h3>" +
        tick("ven1", "8 Stonelash Scorpid Stingers") +
        tick("ven2", "8 Sand Skitterer Fangs") +
        tick("str", "15 Dredge Strikers", "Leave the ones you miss for the ride east from the Hold.");
    if (n === 3)
      extra =
        "<h3>The Twilight Mystery</h3>" +
        tick("frag", "8 Twilight Tablet Fragments", "Return to Geologist Larksbane at 49.7, 37.5.");
    if (n === 4)
      extra =
        "<h3>At Larksbane</h3>" +
        tick("handin", "Turn in The Twilight Mystery") +
        tick("deserter", "Accept The Deserter") +
        "<h3>Optional turn-ins</h3>" +
        wildlife();
    if ([5, 6, 7, 8].includes(n))
      extra =
        "<h3>The Twilight Lexicon</h3>" +
        keepers() +
        '<p class="hint">Keeper locations are search areas. Give all three chapters to Ortell at stop 11.</p>';
    if (n === 5)
      extra =
        tick("tablet", "Turn in The Deserter") +
        tick("acceptLex", "Accept The Twilight Lexicon") +
        extra;
    if (n === 9)
      extra =
        "<h3>Dearest Natalia</h3>" +
        tick("rut", "Rutgar Glyphshaper", "41.3, 88.5") +
        tick("fra", "Frankal Stonebridge", "40.8, 88.9");
    if (n === 10)
      extra =
        "<h3>Return to the Hold at 12</h3>" +
        note("Vish Kozus · tower top", "50.8, 33.6", "Deathclasp’s Pincer", op) +
        note("Noggle Ficklespragg", "51.6, 38.5", "Noggle’s Lost Satchel, if active", op);
    if (n === 11)
      extra =
        "<h3>Before you hearth</h3>" +
        tick("lex", "Turn in all three chapters") +
        tick(
          "true",
          "Complete True Believers if you have 10 texts",
          "Keep another 10 for Bor. If you are short, finish Bor’s quest on the grind loop.",
        ) +
        tick("terr", "Accept A Terrible Purpose", "Take the parchment to Commander Mar’alith.");
    if (n === 12) extra = "<h3>Turn-ins in the Hold</h3>" + turnins() + wildlife();
    if (n === 13)
      extra =
        '<h3>When the camp is busy</h3><div class="camps">' +
        btn("A · Post", "camp(1)") +
        btn("B · Outpost", "camp(2)") +
        btn("C · North", "camp(3)") +
        "</div>";
    if ([1, 4, 12].includes(n)) bar = btn("Town map", "view('hold')", "small");
    if ([6, 7, 8].includes(n)) bar = btn("Camp map", "camp(" + (n - 6) + ")", "small");
    if (n === 9) bar = btn("Solo → 11", "advance(11)", "small");
    const actions =
      (n > 1 ? btn("Back", "visit(" + (n - 1) + ")", "small") : "") +
      bar +
      (n < 13
        ? btn(st.done[n] ? "Next · " + (n + 1) : "Done → " + (n + 1), "advance(" + (n + 1) + ")", "go")
        : btn("Open loop", "startLoop()", "go"));
    $("card").innerHTML =
      headline(
        "Stop " + n + " of 13" + ([2, 10].includes(n) ? " · Optional" : ""),
        co,
        t,
        n === 13 ? "Ride to G1. Follow G1–G6 clockwise, then repeat." : line1,
        line2,
      ) +
      '<div class="actions">' +
      actions +
      '</div><div class="row donebar">' +
      btn(st.done[n] ? "✓ Stop complete · Undo" : "Mark complete", "toggleDone()", "plain") +
      (n < 13 ? btn("Skip for now", "visit(" + (n + 1) + ")", "plain") : "") +
      "</div>";
    $("extra").innerHTML = extra;
  } else if (mode === "hold") {
    loadPic("town", "Cenarion Hold NPCs, watchtower and inn", "550px");
    key([
      [ax, "Essential"],
      [op, "Optional"],
    ]);
    $("card").innerHTML =
      headline(
        "Stops 1, 4 and 12",
        "51.9, 39.2",
        "Cenarion Hold",
        "Bind at the inn. Pick up the three teal quests first.",
        "Orange quests are optional. Turn finished hunts in at 4 or 12.",
      ) + btn("Return to stop " + n, "visit(" + n + ")", "go");
    $("extra").innerHTML =
      "<h3>1 · Pickups</h3>" +
      pickups() +
      "<h3>4 · After the fragments</h3>" +
      note(
        "Geologist Larksbane",
        "49.7, 37.5",
        "Turn in The Twilight Mystery and accept The Deserter.",
      ) +
      "<h3>12 · After Ortell</h3>" +
      finalNotes() +
      "<h3>4 or 12 · Wildlife</h3>" +
      wildlife();
  } else {
    let i = st.camp;
    const info = [
      [
        "grind",
        "Twilight Base Camp",
        "39, 45",
        "Enter from the east and pull isolated targets around the tents. Leave to the northwest for the Post.",
      ],
      [
        "A",
        "Twilight Post",
        "27, 33",
        "Start on the eastern side. Try the southern tents if the north is occupied.",
      ],
      [
        "B",
        "Twilight Outpost",
        "18, 84",
        "Ride south on the east side of Hive’Zora, then turn southwest.",
      ],
      [
        "C",
        "Northern camp",
        "66, 21",
        "Try this camp at level 59. Check mob levels and stay outside the cave. There is no Keeper here.",
      ],
    ][i];
    loadPic(info[0], info[1] + " pull positions");
    key([
      ["#fffae5", i ? "Melee" : "Avenger"],
      ["#ff9659", i ? "Geolord / Overlord" : "Geolord"],
      ["#edaaff", "Stonecaller"],
    ]);
    $("card").innerHTML =
      '<div class="camps">' +
      ["Base", "A · Post", "B · Outpost", "C · North"]
        .map((t, j) => btn(t, "camp(" + j + ")", j === i ? "on" : ""))
        .join("") +
      "</div>" +
      headline(
        "Clockwise circuit",
        info[2],
        info[1],
        info[3],
        "Follow the numbered pull areas in order, then repeat.",
      ) +
      btn("Return to stop " + n, "visit(" + n + ")", "go");
    const co = (v) => (Math.round(v * 10) / 10).toFixed(1);
    $("extra").innerHTML =
      "<h3>Pull positions</h3><table>" +
      picks[i]
        .map(
          ([x, y], j) =>
            '<tr><td class="npc">' +
            (i ? "" : "G") +
            (j + 1) +
            "</td><td>" +
            (j === 0 ? "Start here" : "") +
            "</td><td>" +
            co(x) +
            ", " +
            co(y) +
            "</td></tr>",
        )
        .join("") +
      "</table>";
  }
}
// The public site stays device-only unless the player opens it from their
// signed-in guide. Use a single pinned origin. Never send a save to a URL
// supplied by a link, a subdomain or an arbitrary localStorage value.
const PINNED_ORIGIN = "2765582442ceb975f0cff921ec9dbb3950294b4e176da834ad204d4d258739e3";
const LINKED = "silithus-circuit.linked.v1";
async function trustedOrigin(candidate) {
  if (!candidate || !globalThis.crypto?.subtle) return false;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(candidate));
  return (
    Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join("") === PINNED_ORIGIN
  );
}
async function openGuide() {
  const hash = new URLSearchParams(location.hash.slice(1));
  let savedOrigin, prior;
  try {
    if (hash.has("local")) localStorage.removeItem(LINKED);
    savedOrigin = localStorage.getItem(LINKED);
    prior = localStorage.getItem(STORAGE);
  } catch {}
  const returnTo = hash.get("pair"),
    req = hash.get("request");
  if (req && /^[a-f0-9-]{36}$/i.test(req) && (await trustedOrigin(returnTo))) {
    history.replaceState(null, "", location.pathname);
    let current = null;
    try {
      if (prior) current = normalized(JSON.parse(prior));
    } catch {}
    // An uninitialized visit to the old site used to write an empty 58/0 save.
    const realSave = current && JSON.stringify(current) !== JSON.stringify(initialState());
    const panel = document.createElement("section");
    const heading = document.createElement("h2"),
      details = document.createElement("p");
    heading.textContent = realSave ? "Connect your Silithus save" : "No progress on this browser";
    details.textContent = realSave
      ? "Level " +
        current.level +
        " · " +
        showNumber(current.currentXP) +
        " XP · stop " +
        current.step +
        ", Hyjal waypoint " +
        current.hStep +
        ". Bring this save into your private guide. Your original stays on this device."
      : "Try again in the browser you used to play, or return to your private guide.";
    const send = document.createElement("button"),
      cancel = document.createElement("button");
    send.textContent = realSave ? "Connect this save" : "Back to private guide";
    send.className = "go";
    send.onclick = () => {
      const reply = new URLSearchParams({ "silithus-return": req });
      if (realSave) {
        reply.set("progress", JSON.stringify(current));
        try {
          localStorage.setItem(LINKED, returnTo);
        } catch {}
      }
      location.replace(returnTo + "/#" + reply);
    };
    cancel.textContent = "Keep using this browser only";
    cancel.className = "plain";

    cancel.onclick = () => {
      try {
        localStorage.removeItem(LINKED);
      } catch {}
      location.reload();
    };
    const note = document.createElement("p");
    note.className = "sub";
    note.textContent =
      "Once connected, this bookmark opens the private guide. To unlink, open the GitHub Pages guide with #local.";
    panel.id = "card";
    panel.append(heading, details, send, cancel, note);
    const main = document.querySelector("main");
    main.replaceChildren(panel);
    return;
  }
  if (!new URLSearchParams(location.search).has("local") && (await trustedOrigin(savedOrigin))) {
    location.replace(savedOrigin + "/" + (location.hash === "#hyjal" ? "#hyjal" : ""));
    return;
  }
  view(location.hash === "#hyjal" ? "hyjal" : "route");
  GameSync.start("device");
}
openGuide().catch(() => view("route"));
