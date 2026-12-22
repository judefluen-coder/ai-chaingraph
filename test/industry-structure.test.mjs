import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { loadDataset } from "../agent/dataset.mjs";
import { createResearch } from "../agent/research.mjs";
import { applyCandidateBatch, assertCandidateBatchApplied } from "../scripts/lib/weekly-batches.mjs";
import { structureQuality } from "../scripts/lib/structure-quality.mjs";
import { promoteEvidenceBackedFallbacks } from "../scripts/lib/relationship-quality.mjs";
import { resolveTransmissionStartIds } from "../src/lib/transmissionGraph.js";
import { buildDetailModel, createGraphViewIndex, searchTransmissionGraph } from "../src/lib/transmissionViewModel.js";

const batch = JSON.parse(await readFile(new URL("../data/weekly-candidates/2026-12-22-structure.batch.json", import.meta.url)));
const dataset = await loadDataset();
const { graph } = dataset;

test("each reviewed subnode resolves by either name and shares navigation with MCP", () => {
  const agent = createResearch(dataset);
  for (const e of batch.industry_elements) {
    for (const name of [e.name, e.name_en]) assert.equal(searchTransmissionGraph(graph, name)[0].id, e.id);
    const detail = buildDetailModel(graph, e.id);
    assert.ok(detail.incoming.length + detail.outgoing.length);
    assert.ok(detail.relatedIssuers.length);
    assert.ok(detail.relatedIssuers.every(item => item.mapping.to_id === e.id));
    const list = industry_id => agent.run("list_industry_companies", { industry_id }).result;
    assert.equal(list(e.id).parent_element.id, detail.parentElement.id);
    assert.ok(list(detail.parentElement.id).sub_elements.some(item => item.id === e.id));
  }
  const path = agent.run("trace_industry_path", {
    from_id: "equipment:hybrid_bonders", to_id: "product:ai_accelerators", direction: "downstream", max_depth: 2,
  }).result;
  assert.deepEqual(path.entities.map(e => e.id), ["equipment:hybrid_bonders", "component:hbm", "product:ai_accelerators"]);
  assert.ok(path.steps.every(step => step.relation.claim_ids.length));
});

test("segment-only evidence never leaks into child memberships or path starts, in either order", () => {
  const parent = "component:robotics_components", child = "component:dexterous_hands";
  const issuer = { id: "issuer:fixture", entity_type: "issuer", name: "Fixture" };
  const relation = { id: "relation:fixture", relation_type: "issuer_participates_in_segment",
    from_id: issuer.id, to_id: "segment:robotics_components", attributes: { candidate_element_id: child },
    claim_ids: batch.relations[0].claim_ids };
  for (const relations of [graph.relations, graph.relations.toReversed()]) {
    const fixture = { ...graph, entities: [...graph.entities, issuer], relations: [...relations, relation] };
    assert.deepEqual(resolveTransmissionStartIds(fixture, issuer.id), [parent]);
    assert.ok(!buildDetailModel(fixture, child).relatedIssuers.some(row => row.issuer.id === issuer.id));
    assert.ok(buildDetailModel(fixture, parent).relatedIssuers.some(row => row.issuer.id === issuer.id));
    promoteEvidenceBackedFallbacks(fixture);
    assert.notEqual(fixture.relations.at(-1).to_id, child);
  }
});

test("approved structural changes can replay and malformed dependencies fail validation", () => {
  const baseline = structuredClone(graph);
  const added = new Set([...batch.industry_elements, ...batch.claims, ...batch.relations, ...batch.industry_relations].map(r => r.id));
  for (const key of ["entities", "claims", "relations"]) baseline[key] = baseline[key].filter(r => !added.has(r.id));
  for (const patch of batch.backbone_evidence) {
    const edge = baseline.relations.find(r => r.id === patch.relation_id);
    edge.claim_ids = edge.claim_ids.filter(id => !patch.claim_ids.includes(id));
  }
  const broken = structuredClone(batch);
  broken.industry_relations.at(-1).claim_ids = [];
  assert.throws(() => applyCandidateBatch(baseline, broken), /Missing industry evidence/);
  broken.industry_relations[0].from_id = "segment:hbm";
  assert.throws(() => applyCandidateBatch(baseline, broken), /Invalid parent/);
  assert.equal(applyCandidateBatch(baseline, batch).enriched, batch.backbone_evidence.length);
  assertCandidateBatchApplied(baseline, batch);
  assert.equal(applyCandidateBatch(baseline, batch).relationsAdded, 0);
  const report = structureQuality(baseline, createGraphViewIndex(baseline));
  assert.deepEqual(report.errors, []);
  assert.ok(report.sharedOnly.length && report.reused.length);
  const lost = baseline.relations.find(r => r.id === batch.backbone_evidence[0].relation_id);
  lost.claim_ids = [];
  assert.throws(() => assertCandidateBatchApplied(baseline, batch), /missing approved evidence/);
  assert.ok(structureQuality(baseline, createGraphViewIndex(baseline)).errors.some(msg => msg.includes(lost.id)));
});
