import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const exists = file => fs.existsSync(path.join(root, file));

globalThis.window = {};
for (const file of ["data/services.js", "data/gallery.js"]) vm.runInThisContext(read(file));

test("secrets and placeholder guides are not shipped", () => {
  assert.equal(exists("server/.env"), false);
  for (const name of ["about", "emergency", "guide", "hospitals"]) {
    assert.equal(exists(`tutorials/${name}/guide.pdf`), false, name);
  }
});

test("service audio/tutorial and gallery references exist", () => {
  for (const service of window.services) {
    if (service.media?.audio) assert.ok(exists(service.media.audio), service.media.audio);
    if (service.tutorial) assert.ok(exists(service.tutorial), service.tutorial);
  }
  for (const item of window.galleryItems) assert.ok(exists(item.src), item.src);
});

test("service-worker precache references exist", () => {
  const sw = read("sw.js");
  const assets = [...sw.matchAll(/"\.\/([^"]+)"/g)].map(match => match[1].split("?")[0]).filter(Boolean);
  for (const asset of assets) assert.ok(exists(asset), asset);
});

test("trust and speed regressions stay fixed", () => {
  const app = read("scripts/features/assistant.js") + read("scripts/app.js");
  assert.equal(app.includes("updateAudienceStats"), false);
  assert.equal(app.includes("STATS_STEP_VALUE"), false);
  assert.equal(app.includes("setTimeout(finishSplash, 4800)"), false);
  assert.equal(app.includes("}, 4100);"), false);
  assert.match(read("data/ai-config.js"), /enabled:\s*false/);
});

test("organized modules and original animated design are wired", () => {
  const index = read("index.html");
  for (const file of ["scripts/core/state.js", "scripts/features/search-engine.js", "scripts/features/assistant.js", "styles/main.css", "styles/visual-overrides.css", "styles/animated-polish.css", "styles/citizen-dark-blue.css", "scripts/features/card-interactions.js"]) {
    assert.ok(index.includes(file), file);
    assert.ok(exists(file), file);
  }
  for (const file of ["docs/ARCHITECTURE.md", "docs/DESIGN-SYSTEM.md", "docs/ROADMAP.md", "tools/validate-data.mjs"]) {
    assert.ok(exists(file), file);
  }
});
