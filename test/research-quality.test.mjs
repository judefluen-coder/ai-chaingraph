import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { loadDataset, repositoryRoot } from "../agent/dataset.mjs";
import { researchQuality, rotate } from "../scripts/lib/research-quality.mjs";
import { buildDetailModel } from "../src/lib/transmissionViewModel.js";

test("review windows rotate without duplicates and short queues stay bounded", () => {
  const items = ["d", "b", "c", "a"].map(id => ({ id }));
  assert.deepEqual(rotate([], 1, 3), []);
  assert.equal(rotate(items, 2, 6).length, 4);
  assert.deepEqual(rotate(items, 2, 2), rotate(items.toReversed(), 2, 2));
  assert.equal(new Set([...rotate(items, 0, 2), ...rotate(items, 1, 2)]).size, 4);
});

test("full report keeps sparse discovery separate from observed membership", async () => {
  const { graph } = await loadDataset();
  const report = researchQuality(graph, new Date("2026-12-22T00:00:00Z"));
  assert.deepEqual(report.missing_evidence, []);
  assert.ok(report.issuers_with_nonpending_specific <= graph.meta.quality.issuers_with_specific_relations);
  assert.equal(report.weekly.sparse.length, graph.meta.quality.sparse_segments.length);
  assert.equal(report.monthly.period, "2026-12");
  const members = buildDetailModel(graph, "component:hbm").relatedIssuers.map(item => item.issuer.id);
  const leads = report.weekly.sparse.find(item => item.segment_id === "segment:hbm")?.search_leads_only || [];
  assert.ok(leads.every(lead => !members.includes(lead.id)));
});

test("backfill imports a historical document once without renewing the weekly check", async t => {
  const root = await mkdtemp(join(tmpdir(), "chain-review-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const path of ["scripts", "src/lib", "package.json", "public/snapshots", "data/weekly-candidates", "data/listing-reconciliations", "README.md", "README.en.md"]) {
    await cp(join(repositoryRoot, path), join(root, path), { recursive: true });
  }
  const run = (...flags) => execFileSync(process.execPath, ["scripts/update-weekly-snapshot.mjs", ...flags], { cwd: root, stdio: "pipe" });
  const read = name => readFile(join(root, "public/snapshots", name + ".json"), "utf8");
  const before = JSON.parse(await read("update-status"));
  const file = join(root, "data/weekly-candidates/fixture.batch.json");
  const batch = {
    batch_id: "fixture", reviewer: "test", reviewed_at: new Date().toISOString(), review_status: "approved",
    source_documents: [{ id: "source:fixture", url: "https://example.com/report", publish_date: "2023-01-01", issuer_id: "issuer:cn-sz-300750" }],
    claims: [], relations: [],
  };
  await writeFile(file, JSON.stringify({ ...batch, entities: [{}] }));
  assert.throws(() => run("--backfill"), /full weekly review/);
  await writeFile(file, JSON.stringify(batch));
  run("--backfill");
  const after = JSON.parse(await read("update-status"));
  assert.equal(after.checked_at, before.checked_at);
  assert.equal(after.next_scheduled_at, before.next_scheduled_at);
  assert.equal(after.source_cutoff_date, before.source_cutoff_date);
  assert.equal(after.imported.sources, 1);
  const snapshot = await read("transmission-v1.1");
  run("--backfill");
  assert.equal(await read("transmission-v1.1"), snapshot);
  assert.deepEqual(JSON.parse(await read("update-status")), after);
  run();
  const weekly = JSON.parse(await read("update-status"));
  assert.equal(weekly.imported.batches, 0);
  assert.equal(weekly.changed_at, after.changed_at);
  assert.equal(weekly.changed, false);
});
