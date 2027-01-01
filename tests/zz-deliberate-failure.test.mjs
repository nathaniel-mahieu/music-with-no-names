import assert from "node:assert/strict";
import test from "node:test";

test("deliberate failure to prove CI catches it (STU-31, reverted next commit)", () => {
  assert.equal(1, 2);
});
