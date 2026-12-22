import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluation, percent, validate, orderResults } from "../src/data.mjs";
test("replay matches the original saved output", () => {
  assert.equal(evaluation.length, 12);
  assert.deepEqual(
    evaluation.filter((x) => x.flagged).map((x) => x.name),
    ["Atelectasis"],
  );
  assert.equal(percent(evaluation[0].score), "47.74%");
  assert.equal(
    (evaluation.reduce((s, x) => s + x.auc, 0) / 12).toFixed(4),
    "0.6789",
  );
});
test("flags sort ahead of higher raw scores below their own cutoffs", () => {
  const rows = [
    { score: 0.6, flagged: false },
    { score: 0.4, flagged: true },
  ];
  assert.equal(orderResults(rows)[0].score, 0.4);
  assert.equal(rows[0].score, 0.6);
});
test("picker enforces type and file size", () => {
  assert.equal(validate({ size: 1000, type: "image/jpeg" }), null);
  assert.ok(validate({ size: 1000, type: "image/gif" }));
  assert.ok(validate({ size: 10 * 1024 * 1024 + 1, type: "image/png" }));
});
import { readAnalysis } from "../src/data.mjs";
test("progress messages can span arbitrary network boundaries", async () => {
  const stream = new ReadableStream({
    start(c) {
      for (const x of [
        '{"completed":0}\n{"comp',
        'leted":12}\n{"result":{"findings":[]}}\n',
      ])
        c.enqueue(new TextEncoder().encode(x));
      c.close();
    },
  });
  const counts = [];
  const data = await readAnalysis(stream, (n) => counts.push(n));
  assert.deepEqual(counts, [0, 12]);
  assert.deepEqual(data, { findings: [] });
});
test("an interrupted stream cannot produce a result", async () => {
  await assert.rejects(
    readAnalysis(
      new ReadableStream({
        start(c) {
          c.close();
        },
      }),
      () => {},
    ),
    /ended early/,
  );
});
