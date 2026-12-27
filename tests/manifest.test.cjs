const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

test("manifest targets the running DSH 0.3 release line", () => {
  assert.equal(manifest.name, "dsh-right-ctrl-send");
  assert.equal(manifest.version, "2.0.0");
  assert.equal(manifest.engines.dsh, "^0.3.0-rc.4");
  assert.equal(manifest.peerDependencies, undefined);
});

test("bundle and client exports point at the shipped files", () => {
  assert.equal(manifest.exports["."], "./index.js");
  assert.equal(manifest.exports["./client"], "./client.js");
  assert.equal(manifest.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(manifest.dsh.client.platform, "web");
  assert.equal(manifest.dsh.client.immediately, true);

  for (const file of ["index.js", "client.js", "cordis.patch.yml", "README.md", "README.zh.md", "LICENSE"]) {
    assert.equal(fs.existsSync(path.join(root, file)), true, `${file} should exist`);
    assert.equal(manifest.files.includes(file), true, `${file} should be packed`);
  }

  const patch = fs.readFileSync(path.join(root, "cordis.patch.yml"), "utf8");
  assert.match(patch, /id:\s*dsh-right-ctrl-send\b/);
  assert.match(patch, /name:\s*['"]dsh-right-ctrl-send['"]/);
});

test("the host entry still exports a valid Cordis plugin", async () => {
  const host = await import(pathToFileURL(path.join(root, "index.js")).href);
  assert.equal(host.name, "dsh-right-ctrl-send");
  assert.deepEqual(host.inject, []);
  assert.equal(typeof host.apply, "function");
});
