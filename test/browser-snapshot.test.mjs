import assert from "node:assert/strict";
import test from "node:test";
import { loadDataset } from "../agent/dataset.mjs";
import { browserSnapshot } from "../scripts/lib/browser-snapshot.mjs";
import { commercialIndex } from "../src/lib/commercial.js";
import { buildRelationDetailModel } from "../src/lib/transmissionViewModel.js";

test("browser split preserves every current and historical citation and commercial source", async () => {
  const { graph, history } = await loadDataset();
  const { core, chunks } = browserSnapshot(graph, history.archived_relations);
  assert.equal(core.claims.length, 0);
  assert.deepEqual(commercialIndex(core).records, commercialIndex(graph).records);
  for (const r of [...graph.relations, ...history.archived_relations]) {
    if (!r.claim_ids?.length) continue;
    const detail = buildRelationDetailModel(core, r.id, history);
    const chunk = chunks[detail.chunk];
    assert.equal(chunk.updated_at, graph.meta.updated_at);
    const original = buildRelationDetailModel(graph, r.id, history).evidence;
    assert.deepEqual(chunk.evidence[r.id], original);
    if (detail.relation.latest_source) {
      assert.equal(detail.relation.latest_source, original.map(e => e.source.publish_date).sort().at(-1));
    }
  }
});
