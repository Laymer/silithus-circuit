"use strict";
// Wire format shared with HyjalProgress. Read only the addon's tagged, numeric
// records. No Lua evaluation, raw log storage or access to the rest of WTF.
const GameData = (() => {
  // At acceptance, at ready-to-turn-in and at hand-in, respectively.
  const desert = {
    8304: [["pickup0"], ["rut", "fra"], ["natalia"]],
    8318: [["pickup1"], [], ["bor"]],
    8284: [["pickup2"], ["frag"], ["handin"]],
    8280: [["pickup3"], ["str"], []],
    8283: [["pickup4"], [], ["vish"]],
    8277: [["pickup5"], ["ven1", "ven2"], []],
    8285: [["deserter"], [], ["tablet"]],
    8279: [["acceptLex"], ["hav", "may", "exe"], ["lex"]],
    8323: [[], [], ["true"]],
    8287: [["terr"], [], ["purpose"]],
    8282: [[], [], ["noggle"]],
  };
  const names = new Map(HyjalData.quests.map((q) => [q.id, q.name]));
  const extra = {
    8304: "Dearest Natalia",
    8284: "The Twilight Mystery",
    8280: "Securing the Supply Lines",
    8283: "Wanted · Deathclasp",
    8277: "Deadly Desert Venom",
    8285: "The Deserter",
    8279: "The Twilight Lexicon",
    8323: "True Believers",
    8287: "A Terrible Purpose",
    8282: "Noggle’s Lost Satchel",
  };
  const known = (id) => names.has(id) || Object.hasOwn(desert, id);
  const title = (id) => names.get(id) || extra[id];
  const inRange = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi;
  const validCount = (key, pair) =>
    /^[1-9]\d{3,4}:[1-8]$/.test(key) &&
    known(+key.split(":")[0]) &&
    Array.isArray(pair) &&
    pair.length === 2 &&
    inRange(pair[1], 1, 9999) &&
    inRange(pair[0], 0, pair[1]);
  function restore(raw, s) {
    if (!inRange(raw.gameAt, 1, 9999999999)) return;
    s.gameAt = raw.gameAt;
    for (const [key, pair] of Object.entries(raw.objectives || {}).slice(0, 64))
      if (validCount(key, pair)) s.objectives[key] = [...pair];
  }
  function decode(hex) {
    if (!/^(?:[0-9A-Fa-f]{2}){1,128}$/.test(hex)) return null;
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(hex.match(/../g), (v) => parseInt(v, 16)),
      );
      return text.trim() && !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(text)
        ? text
        : null;
    } catch {
      return null;
    }
  }
  function packet(raw) {
    if (raw.length > 3200) return null;
    const parts = raw.split("|");
    if (parts.length !== 9 && parts.length !== 10) return null;
    const [tag, when, n, r, level, xp, max, rest, quests, counts] = parts;
    if (
      tag !== "HYP1" ||
      !/^\d{10}$/.test(when) ||
      !/^5[89]$|^60$/.test(level) ||
      ![xp, max, rest].every((v) => /^\d{1,7}$/.test(v))
    )
      return null;
    const who = decode(n),
      realm = decode(r);
    if (!who || !realm || +when < 1600000000 || +when > Math.floor(Date.now() / 1000) + 600)
      return null;
    if (
      +max !== window.SilithusXP.requirement(+level) ||
      !inRange(+xp, 0, Math.max(0, +max - 1)) ||
      !inRange(+rest, 0, 412100)
    )
      return null;
    const states = {},
      objectives = {};
    for (const pair of quests ? quests.split(",") : []) {
      const m = /^([1-9]\d{3,4}):([0-3])$/.exec(pair);
      if (!m || !known(+m[1]) || Object.hasOwn(states, m[1])) return null;
      states[m[1]] = +m[2];
    }
    if (counts !== undefined) {
      const rows = counts.split(",");
      if (rows.length > 64) return null;
      for (const row of rows) {
        const m = /^([1-9]\d{3,4}):([1-8]):(\d{1,4}):(\d{1,4})$/.exec(row);
        if (!m || ![1, 2].includes(states[m[1]])) return null;
        const key = m[1] + ":" + m[2],
          pair = [+m[3], +m[4]];
        if (Object.hasOwn(objectives, key) || !validCount(key, pair)) return null;
        objectives[key] = pair;
      }
    }
    return {
      key: n.toUpperCase() + ":" + r.toUpperCase(),
      who,
      realm,
      at: +when,
      level: +level,
      xp: +xp,
      rest: +level === 60 ? 0 : +rest,
      states,
      objectives,
    };
  }
  const sources = {
    "General.log": "log",
    "HyjalProgress.log": "filtered",
    "HyjalProgress.lua": "save",
  };
  function source(name) {
    return Object.hasOwn(sources, name) ? sources[name] : null;
  }
  function latest(text, type, key) {
    const lines = text.split(/\r?\n/);
    let found = null;
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (line.length > 4096 || !line.includes("HYP1|")) continue;
      let m;
      if (type === "log") m = /\[(?:N|I)\]\s*\[Lua\]\s+(HYP1\|[\dA-Fa-f|:,]+)\|END\s*$/.exec(line);
      else if (type === "filtered") m = /^\s*(HYP1\|[\dA-Fa-f|:,]+)\|END\s*$/.exec(line);
      else if (type === "save")
        m = /^\s*HyjalProgressDB\s*=\s*"(HYP1\|[\dA-Fa-f|:,]+)"\s*;?\s*$/.exec(line);
      const q = m && packet(m[1]);
      if (q && (!key || q.key === key) && (!found || q.at > found.at)) found = q;
    }
    return found;
  }
  // Reopen the handle every time. Reading a bounded overlap also catches
  // records split across writes. A truncated / rotated log restarts at its tail.
  async function read(handle, previous, key) {
    const type = source(handle.name);
    if (!type) throw Error("Unsupported file");
    const file = await handle.getFile(),
      size = file.size,
      mtime = file.lastModified;
    if (previous && size === previous.size && mtime === previous.mtime) return null;
    if (type === "save" && size > 65536) throw Error("Not a progress save");
    const start =
      type === "log"
        ? Math.max(0, size - 2097152, previous && size > previous.size ? previous.size - 4096 : 0)
        : Math.max(0, size - 65536);
    const text = await file.slice(start, size).text();
    return { size, mtime, record: latest(text, type, key) };
  }
  function behind(s, q) {
    return q.level < s.level || (q.level === s.level && q.xp < s.currentXP);
  }
  function apply(s, q) {
    if (q.at <= s.gameAt || behind(s, q)) return false;
    s.level = q.level;
    s.currentXP = q.xp;
    s.restedProgress = q.rest;
    s.gameAt = q.at;
    for (const [id, value] of Object.entries(q.states)) {
      const previous = s.hy[id] || 0;
      // Preserve manual skips when the quest isn't in the log. Some repeatable
      // hand-ins never appear in completed-quest queries after a reload.
      if (names.has(+id) && (previous !== 3 || value > 0)) {
        if (value) s.hy[id] = value;
        else if (previous !== 4) delete s.hy[id];
      }
      const flags = desert[id];
      if (flags) {
        for (let stage = 0; stage < 3; stage++) {
          for (const flag of flags[stage]) {
            if (value > stage) s.checks[flag] = true;
          }
        }
      }
      for (const k of Object.keys(s.objectives)) if (k.startsWith(id + ":")) delete s.objectives[k];
    }
    // Prefer current counters over any retained from an unreadable quest.
    const extra = Object.keys(s.objectives).length + Object.keys(q.objectives).length - 64;
    if (extra > 0) for (const k of Object.keys(s.objectives).slice(0, extra)) delete s.objectives[k];
    Object.assign(s.objectives, q.objectives);
    if (s.hy[8318] === 3) s.checks.bor = true;
    else if (q.states[8318] === 1 || q.states[8318] === 2) delete s.checks.bor;
    return true;
  }
  function counts(s, id) {
    const a = Object.entries(s.objectives || {})
      .filter(([k]) => k.startsWith(id + ":"))
      .sort();
    if (!a.length || (names.has(id) && ![1, 2].includes(s.hy[id]))) return "";
    return (
      '<div class="gameCounts">' +
      a
        .map(
          ([k, [have, need]]) =>
            "<span>Objective " + k.split(":")[1] + " <b>" + have + " / " + need + "</b></span>",
        )
        .join("") +
      "</div>"
    );
  }
  return { restore, latest, read, apply, counts, title, source, behind };
})();
