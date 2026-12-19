"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const xp = require("../docs/xp.js");

const start = { level: 58, currentXP: 202300 * 0.29, restedProgress: 202300 * 0.56 };

test("a browser script exposes the same calculator without requiring Node", () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("../docs/xp.js"), "utf8"), { window });
  assert.equal(window.SilithusXP.estimate(start).minutes, xp.estimate(start).minutes);
});

test("both level bars and the level cap", () => {
  assert.equal(xp.requirement("58"), 202300);
  assert.equal(xp.requirement(59), 209800);
  assert.equal(xp.requirement(60), 0);
  assert.equal(xp.remaining(58, 0), 412100);
  assert.equal(xp.remaining(58, 202300), 209800);
  assert.equal(xp.remaining(59, "12345"), 197455);
  assert.equal(xp.remaining(59, 209800), 0);
  assert.equal(xp.estimate({ level: 60, overheadMinutes: 45 }).minutes, 0);
});

test("58 at 29% with rested progress to 85% needs 296,789 normal-rate kill XP", () => {
  const result = xp.estimate(start);
  assert.equal(result.remainingXP, 353433);
  assert.equal(result.bonus, 56644);
  assert.equal(result.killXP, 296789);
  assert.equal(result.effectiveRate, 35600);
  assert.equal(result.minutes, (60 * 296789) / 35600);
});

test("quests preserve rest, food affects kill rate only, detours add actual minutes", () => {
  const result = xp.estimate({
    ...start,
    questXP: 38900,
    rate: "36000",
    wellFed: true,
    overheadMinutes: 18,
  });
  assert.equal(result.bonus, 56644);
  assert.equal(result.killXP, 257889);
  assert.equal(result.effectiveRate, 37800);
  assert.equal(result.grindMinutes, (60 * 257889) / 37800);
  assert.equal(result.minutes, result.grindMinutes + 18);
});

test("blue progress crosses the level boundary and cannot exceed needed kills", () => {
  const result = xp.estimate({ level: 58, currentXP: 202000, restedProgress: 240000, questXP: 10100 });
  assert.equal(result.remainingXP, 210100);
  assert.equal(result.restedProgress, 200000);
  assert.equal(result.bonus, 100000);
  assert.equal(result.killXP, 100000);
});

test("quest XP alone can finish the level while retaining turn-in time", () => {
  const result = xp.estimate({
    level: 59,
    currentXP: 209000,
    questXP: 2000,
    restedProgress: 10000,
    overheadMinutes: 2,
  });
  assert.equal(result.questXP, 800);
  assert.equal(result.bonus, 0);
  assert.equal(result.killXP, 0);
  assert.equal(result.minutes, 2);
});

test("negative, empty and out-of-range form values stay finite", () => {
  assert.equal(xp.remaining(57, -1), 412100);
  assert.equal(xp.remaining(58, 999999), 209800);
  assert.equal(xp.remaining(61, 0), 0);
  for (const rate of [undefined, "", -1, 0, "not a number", Infinity]) {
    const result = xp.estimate({
      level: "59",
      rate,
      currentXP: "",
      questXP: -100,
      restedProgress: -42,
      overheadMinutes: -9,
    });
    assert.equal(result.effectiveRate, 35600);
    assert.equal(result.minutes, (60 * 209800) / 35600);
  }
});
