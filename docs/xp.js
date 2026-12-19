// WoW Forever solo grinding from level 58 or 59 to 60.
// The same functions run in a plain browser script and in Node's test runner.
(function () {
  "use strict";

  const XP_TO_NEXT = { 58: 202300, 59: 209800, 60: 0 };
  const DEFAULT_RATE = 35600;

  function nonnegative(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(n, Number.MAX_SAFE_INTEGER)) : 0;
  }

  function supportedLevel(value) {
    return Math.max(58, Math.min(60, Math.floor(nonnegative(value))));
  }

  function requirement(level) {
    return XP_TO_NEXT[supportedLevel(level)];
  }

  // currentXP is progress within the current level. A full bar counts as a ding.
  function remaining(level, currentXP) {
    const start = supportedLevel(level);
    const bar = Math.max(0, XP_TO_NEXT[start] - Math.round(nonnegative(currentXP)));
    return bar + (start === 58 ? XP_TO_NEXT[59] : 0);
  }

  // rate is unbuffed, unrested kill XP per hour, including ordinary downtime.
  // overheadMinutes adds time for detours or turn-ins outside that measured pace.
  function estimate(options = {}) {
    const remainingXP = remaining(options.level, options.currentXP);
    const questXP = Math.min(remainingXP, Math.round(nonnegative(options.questXP)));
    const progressFromKills = remainingXP - questXP;

    // Quests preserve the blue bar. Its usable progress includes both the
    // normal kill XP and an equal bonus, even when it extends into level 59.
    const restedProgress = Math.min(progressFromKills, Math.round(nonnegative(options.restedProgress)));
    const bonus = restedProgress / 2;
    const killXP = progressFromKills - bonus;

    const rate = nonnegative(options.rate);
    const effectiveRate = (rate >= 1 ? rate : DEFAULT_RATE) * (options.wellFed === true ? 1.05 : 1);
    const grindMinutes = (60 * killXP) / effectiveRate;
    const overheadMinutes = remainingXP ? nonnegative(options.overheadMinutes) : 0;

    return {
      remainingXP,
      questXP,
      restedProgress,
      bonus,
      killXP,
      effectiveRate,
      grindMinutes,
      overheadMinutes,
      minutes: grindMinutes + overheadMinutes,
    };
  }

  const api = Object.freeze({ requirement, remaining, estimate });
  if (typeof window !== "undefined") window.SilithusXP = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
