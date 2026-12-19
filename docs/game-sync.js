"use strict";
// This stays on the PC. Only the normal, validated guide state enters save().
const GameSync = (() => {
  let binding = null,
    cursor = null,
    candidate = null,
    scope = null,
    epoch = 0,
    busy = false;
  let info = "",
    problem = false,
    needsPermission = false,
    temporary = false,
    ready = () => true;
  const supported = () => typeof window.showOpenFilePicker === "function";
  const date = (t) =>
    new Date(t * 1000).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  // Read-only file handles are stored separately from guide exports. On the
  // signed-in site the key is tied to the authenticated save, not the URL.
  let dbPromise;
  function remember(op, value) {
    if (!dbPromise)
      dbPromise = new Promise((resolve, reject) => {
        const r = indexedDB.open("silithus-pc-link", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("links");
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
        r.onblocked = () => reject(Error("Storage unavailable"));
      });
    const key = scope;
    return dbPromise.then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction("links", op === "get" ? "readonly" : "readwrite"),
            store = tx.objectStore("links");
          const r =
            op === "get" ? store.get(key) : op === "put" ? store.put(value, key) : store.delete(key);
          tx.oncomplete = () => resolve(r.result);
          tx.onabort = tx.onerror = () => reject(tx.error);
        }),
    );
  }
  function show(message = "", warn = false) {
    info = message;
    problem = warn;
    paint();
  }
  function paint() {
    if (!scope) return;
    const target = $("gameStrip"),
      stamp = st.gameAt ? "Last game update " + date(st.gameAt) : "";
    const connected = binding && binding.key;
    const source = connected
      ? binding.handle.name === "HyjalProgress.lua"
        ? "Saved file"
        : "Live log"
      : "";
    const label = needsPermission
      ? "Reading paused"
      : candidate
        ? "Confirm character"
        : problem
          ? "Check connection"
          : connected
            ? source + " · " + binding.who
            : binding
              ? "Waiting for WoW"
              : st.gameAt
                ? "Game progress"
                : "Game sync";
    const detail =
      problem || needsPermission
        ? info
        : stamp ||
          info ||
          (supported() ? "Track quests and XP from your gaming PC." : "Set up on your gaming PC.");
    target.dataset.state =
      needsPermission || problem ? "warning" : connected ? "linked" : st.gameAt ? "received" : "idle";
    $("gameStatus").textContent = label;
    $("gameDetail").textContent = detail;
    $("gameOpen").textContent = needsPermission
      ? "Reconnect"
      : candidate
        ? "Confirm"
        : binding || st.gameAt
          ? "Game sync"
          : "Connect WoW";
    $("gameState").textContent = label === "Game sync" ? "Waiting for a connection" : label;
    $("gameMessage").textContent = [
      info || stamp || "Get automatic XP and quest updates while playing.",
      info && stamp && info !== stamp ? stamp : "",
      temporary ? "This session only. Your browser could not remember this file." : "",
    ]
      .filter(Boolean)
      .join(" ");
    $("gameControls").hidden = !binding;
    $("gameCheck").hidden = needsPermission;
    $("gameResume").hidden = !needsPermission;
    $("gamePreview").hidden = !candidate;
    if (candidate) {
      $("gameWho").textContent = candidate.who + " · " + candidate.realm;
      $("gameStats").textContent =
        "Level " + candidate.level + " · " + showNumber(candidate.xp) + " XP · " + date(candidate.at);
    }
    $("gamePicker").hidden = !supported();
    $("gameUnsupported").hidden = supported();
    if ($("gameDialog").open) {
      const ids = [...new Set(Object.keys(st.objectives).map((k) => +k.split(":")[0]))];
      // Only fixed quest labels and validated numeric counters are rendered.
      const content = ids
        .map((id) => {
          const counters = GameData.counts(st, id);
          return counters
            ? '<div class="gameTask"><b>' + GameData.title(id) + "</b>" + counters + "</div>"
            : "";
        })
        .join("");
      $("gameTasks").hidden = !content;
      $("gameTaskList").innerHTML = content;
    }
  }
  function open() {
    $("gameSteps").open = !binding && supported();
    $("gameDialog").showModal();
    paint();
    $("gameDialog").scrollTop = 0;
    check();
  }
  function close() {
    $("gameDialog").close();
  }
  function messageFor(file) {
    return file.name === "HyjalProgress.lua"
      ? "Waiting for a saved snapshot. Use /reload in WoW."
      : "Waiting for the addon. Type /hyjalsync in WoW and keep the guide open.";
  }
  function pause() {
    needsPermission = true;
    show("Allow read access again on the gaming PC.", true);
  }
  function apply(record) {
    if (!ready() || $("stats").open) {
      cursor = null;
      return;
    }
    if (record.at <= st.gameAt) {
      show("Watching " + binding.handle.name + " for your next update.");
      return;
    }
    if (GameData.behind(st, record)) {
      show("XP in the file is below the guide. Waiting for newer progress.", true);
      return;
    }
    const before = JSON.stringify([st.checks, st.hy, st.objectives]);
    if (!GameData.apply(st, record)) return;
    info = "Watching " + binding.handle.name + " for changes.";
    problem = false;
    // The usual save path retains the existing offline queue and conflict
    // resolution. Avoid rebuilding quest controls on every XP-only update.
    save();
    if (before !== JSON.stringify([st.checks, st.hy, st.objectives])) {
      if (currentView === "hyjal") Hyjal.refresh();
      else view(currentView, true);
    }
    paint();
  }
  async function check(force = false) {
    if (!binding || busy || needsPermission || !ready() || $("stats").open || (candidate && !force))
      return;
    const version = epoch,
      handle = binding.handle;
    busy = true;
    try {
      const permitted = await handle.queryPermission({ mode: "read" });
      if (version !== epoch) return;
      if (permitted !== "granted") {
        pause();
        return;
      }
      const next = await GameData.read(handle, force ? null : cursor, binding.key);
      if (version !== epoch || !next) return;
      cursor = { size: next.size, mtime: next.mtime };
      const q = next.record;
      if (!q) {
        if (!candidate)
          show(
            binding.key
              ? "Waiting for " + binding.who + " on " + binding.realm + "."
              : messageFor(handle),
          );
        return;
      }
      if (!binding.key) {
        candidate = q;
        $("gameSteps").open = false;
        show("Check the character and realm before syncing.");
        return;
      }
      apply(q);
    } catch (error) {
      if (version !== epoch) return;
      cursor = null;
      if (error.name === "NotAllowedError" || error.name === "SecurityError") pause();
      else
        show(
          "Cannot read the latest record. Retrying automatically. Re-select the file if it moved.",
          true,
        );
    } finally {
      busy = false;
    }
  }
  async function pick(type) {
    if (!supported()) return;
    let handle;
    try {
      const ext = type === "log" ? ".log" : ".lua";
      [handle] = await window.showOpenFilePicker({
        id: "hyjal-" + type,
        multiple: false,
        types: [
          {
            description: type === "log" ? "WoW live log" : "HyjalProgress saved variables",
            accept: { "text/plain": [ext] },
          },
        ],
      });
    } catch (e) {
      if (e.name !== "AbortError")
        show(
          "The browser could not open this file. Use desktop Chrome or Edge in a separate tab.",
          true,
        );
      return;
    }
    if (!handle) return;
    const kind = GameData.source(handle.name);
    if (type === "log" ? !["filtered", "log"].includes(kind) : kind !== "save") {
      show(
        type === "log"
          ? "Choose General.log or the filtered HyjalProgress.log."
          : "Select HyjalProgress.lua under WTF, outside the AddOns folder.",
        true,
      );
      return;
    }
    epoch++;
    cursor = null;
    candidate = null;
    temporary = false;
    needsPermission = false;
    binding = { handle, key: null };
    $("gameSteps").open = false;
    $("gameDialog").scrollTop = 0;
    show(messageFor(handle));
    await remember("delete").catch(() => {
      temporary = true;
    });
    await check(true);
  }
  async function bind() {
    if (!binding || !candidate || !ready()) return;
    const q = candidate;
    candidate = null;
    binding = { handle: binding.handle, key: q.key, who: q.who, realm: q.realm };
    const version = ++epoch;
    cursor = null;
    apply(q);
    try {
      await remember("put", binding);
    } catch {
      if (version === epoch) temporary = true;
    }
    paint();
  }
  async function forget() {
    epoch++;
    binding = null;
    cursor = null;
    candidate = null;
    needsPermission = false;
    temporary = false;
    $("gameSteps").open = supported();
    show("Disconnected. Your guide progress is unchanged.");
    try {
      await remember("delete");
    } catch {
      show("Reading stopped. Revoke file access in the browser to clear an earlier permission.", true);
    }
  }
  async function resume() {
    if (!binding) return;
    const version = epoch;
    try {
      const answer = await binding.handle.requestPermission({ mode: "read" });
      if (version !== epoch) return;
      if (answer !== "granted") {
        pause();
        return;
      }
      needsPermission = false;
      show("Checking your file…");
      await check(true);
    } catch {
      if (version === epoch) show("Select your file again to resume.", true);
    }
  }
  async function start(key, canApply) {
    if (scope) return;
    scope = key;
    ready = canApply || (() => true);
    paint();
    if (!supported()) return;
    const version = epoch;
    window.addEventListener("focus", () => check());
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) check();
    });
    setInterval(() => check(), 3500);
    try {
      const item = await remember("get");
      if (!item?.key || !GameData.source(item.handle?.name) || version !== epoch) return;
      binding = item;
      show("Checking your file…");
      await check(true);
    } catch {
      /* Browsers with session-only storage still support manual pairing. */
    }
  }
  return { start, open, close, check: () => check(true), resume, forget, bind, pick, paint };
})();
