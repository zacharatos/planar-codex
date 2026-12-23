import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, releasedVersions } from "../tools/release-version.mjs";

const changelog = "# Changelog\n\n## [1.10.0]\n\n- New.\n\n## [1.9.0] — 2026-01-01\n";
const released = releasedVersions("aa\trefs/tags/v1.9.0\nbb\trefs/tags/v1.9.0^{}\ncc\trefs/tags/v1.2.0\ndd\trefs/tags/nightly\n");

test("only vX.Y.Z tags count as releases", () => {
  assert.deepEqual([...new Set(released)], ["1.9.0", "1.2.0"]);
});

test("a higher version in module.json is released", () => {
  assert.equal(decide({ version: "1.10.0", released, changelog }).release, true);
  assert.equal(decide({ version: "1.10.0", released: [], changelog }).release, true);
});

test("the same or a lower version is not", () => {
  assert.equal(decide({ version: "1.9.0", released, changelog }).release, false);
  assert.equal(decide({ version: "1.3.0", released, changelog }).release, false);
});

test("a version without a changelog section, or a malformed one, stops the workflow", () => {
  assert.throws(() => decide({ version: "1.11.0", released, changelog }), /CHANGELOG/);
  assert.throws(() => decide({ version: "1.x", released, changelog }), /X\.Y\.Z/);
});
