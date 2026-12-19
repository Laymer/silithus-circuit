const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const docs = path.resolve(__dirname, "../docs");
const data = vm.runInNewContext(
  fs.readFileSync(path.join(docs, "route-data.js"), "utf8") + "\ndata",
);
test("the 13 stops and the optional northern marker are on the overview", () => {
  assert.equal(data.list.length, 13);
  for (const [i, row] of data.list.entries()) {
    assert.equal(row[0], i + 1);
    assert.ok(row[3].length > 5 && row[4].length > 5);
  }
  for (const id of [...data.list.map((row) => row[0]), "C"]) {
    for (const [x, y] of [data.nodes[id], data.geo[id]]) {
      assert.ok(x > 0 && x < 1002 && y > 0 && y < 860);
    }
  }
});
test("all four loops and the two navigation maps are bundled locally", () => {
  assert.equal(data.picks.length, 4);
  for (const [i, p] of data.picks.entries()) assert.equal(p.length, i ? 5 : 6);
  for (const name of ["atlas", "town", "grind", "A", "B", "C"]) {
    const img = fs.readFileSync(path.join(docs, "maps", name + ".jpg"));
    assert.equal(img.readUInt16BE(0), 0xffd8);
    assert.ok(img.length > 10000);
  }
});
