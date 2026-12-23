import assert from "node:assert/strict";
import test from "node:test";
import { loadDataset } from "../agent/dataset.mjs";
import { validateCommercial } from "../scripts/lib/commercial-quality.mjs";
import { applyCandidateBatch } from "../scripts/lib/weekly-batches.mjs";
import { commercialIndex, commercialNetwork, commercialView, compareCommercial, productContext } from "../src/lib/commercial.js";
import { searchTransmissionGraph } from "../src/lib/transmissionViewModel.js";

const { graph } = await loadDataset();
const { records, products } = commercialIndex(graph);
const direct = records.filter(r => r.type !== "product");
const kingsoft = "issuer:sec-cik-0001795589";
const unitree = "issuer:cn-sh-688836";

test("commercial coverage requires attributable evidence for every product and disclosure", () => {
  validateCommercial(graph);
  assert.ok(products.length >= 100 && direct.length >= 100);
  for (const r of records) {
    assert.ok(r.evidence.length && r.locator);
    assert.ok(r.evidence.every(s => s.url.startsWith("https://")));
  }
  const single = direct.find(r => r.identity_source);
  assert.equal(single.confirmation, "single");
  assert.ok(direct.some(r => r.confirmation === "both"));
  const search = (q, market) => searchTransmissionGraph(graph, q, { products: true, market });
  assert.equal(search("G1")[0].id, "sku:g1");
  assert.ok(!search("G1", "us").some(r => r.id === "sku:g1"));
  assert.ok(search("MI300X")[0].kind === "sku");
  assert.ok(!direct.some(r => r.product_id === "sku:g1"));
});

test("reject missing, unrelated, duplicate or misstated evidence", () => {
  const row = graph.commercial.find(r => r.type === "supply" && !r.product_id);
  const invalid = patch => assert.throws(() => validateCommercial({ ...graph, commercial: [{ ...row, ...patch }] }), /Invalid commercial/);
  invalid({ source_ids: [] });
  invalid({ locator: "" });
  invalid({ locator: "PDF 4NP" });
  invalid({ independent: true });
  invalid({ source_ids: ["missing"] });
  invalid({ source_ids: ["source:unitree-joints-20260602"] });
  invalid({ stage: "listed" });
  invalid({ signed_on: "2026-02-30" });
  invalid({ product_id: "sku:unknown" });
  const first = graph.source_documents.find(d => d.id === row.source_ids[0]);
  const copy = { ...first, id: "mirror", issuer_id: row.from_id, url: first.url + "#copy" };
  assert.throws(() => validateCommercial({ ...graph, source_documents: [...graph.source_documents, copy],
    commercial: [{ ...row, source_ids: [first.id, copy.id] }] }), /Invalid commercial/);
});

test("two hops require two distinct trade disclosures; weekly cutoff archives expired terms", () => {
  const { paths } = commercialView(graph, kingsoft);
  assert.ok(paths.some(path => path.via === unitree));
  for (const id of new Set(direct.flatMap(r => [r.from_id, r.to_id]))) {
    for (const { first, second, via, end } of commercialView(graph, id).paths) {
      assert.equal(new Set([id, via, end]).size, 3);
      for (const edge of [first, second]) assert.ok(["contract", "supply"].includes(edge.type) && !edge.archived);
    }
  }
  const row = graph.commercial.find(r => r.through === "2032-12");
  const archive = last_checked_at => commercialIndex({ ...graph,
    meta: { ...graph.meta, refresh: { last_checked_at } } }).byId.get(row.id).archived;
  assert.equal(archive("2032-12-31"), false);
  assert.equal(archive("2033-01-01"), true);
});

test("product families do not share customer records and components cannot form cycles", () => {
  const thor = productContext(graph, "sku:thor");
  assert.ok(thor.items.some(x => x.kind === "previous" && x.target === "sku:orin"));
  assert.ok(thor.items.filter(x => x.kind === "link").every(x => x.evidence.stage === "plan"));
  assert.ok(productContext(graph, "sku:en1").items.some(x => x.kind === "assembly" && x.target === "sku:t1x"));
  const invalid = patch => assert.throws(() => validateCommercial({ ...graph, commercial: graph.commercial.map(
    r => r.id === "sku:en1" ? { ...r, ...patch } : r) }), /Invalid commercial/);
  invalid({ component_ids: ["sku:t1x"] });
  invalid({ component_ids: ["sku:unknown"] });
  invalid({ predecessor_id: "sku:rtx" });
});

test("both legs obey filters; comparisons preserve trade direction and independent evidence", () => {
  const route = commercialNetwork(graph, kingsoft, { depth: 2, direction: "downstream" })[0];
  assert.equal(route.via, unitree);
  assert.equal(commercialNetwork(graph, kingsoft, { depth: 2, type: "adopt" }).length, 0);
  assert.equal(commercialNetwork(graph, kingsoft, { depth: 2, matches: id => id !== route.end }).length, 0);
  const reverse = compareCommercial(graph, route.end, kingsoft).find(r => r.kind === "path");
  assert.deepEqual(reverse.edges.map(r => r.id), [route.first.id, route.second.id]);
  const both = commercialNetwork(graph, "issuer:cn-sh-688825", { confirmation: "independent" });
  assert.ok(both.some(x => x.end === "issuer:cn-sh-603986" && x.first.evidence.length === 2));
});

test("reviewed withdrawal is replayable, preserves history and stops traversal", () => {
  const g = structuredClone(graph);
  const old = g.commercial.find(r => r.from_id === kingsoft && r.to_id === unitree);
  const withdrawal = { ...old, id: "business:test", batch_id: "test", stage: "withdrawn",
    reason: "Test correction", supersedes: old.id };
  const batch = { batch_id: "test", reviewed_at: old.reviewed_on, commercial: [withdrawal] };
  assert.equal(applyCandidateBatch(g, batch).commercial, 1);
  assert.ok(!applyCandidateBatch(g, batch).commercial);
  const view = commercialView(g, kingsoft);
  assert.ok(view.byId.get(old.id).archived && view.byId.get(withdrawal.id).archived);
  assert.ok(!view.paths.some(path => path.first.id === old.id));
  assert.throws(() => validateCommercial({ ...g, commercial: [...g.commercial, { ...withdrawal, id: "business:again" }] }));
});
