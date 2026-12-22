import assert from "node:assert/strict";
import test from "node:test";
import { loadDataset } from "../agent/dataset.mjs";
import { createResearch } from "../agent/research.mjs";
import { buildDetailModel, createGraphViewIndex, getSecurityMarket, searchTransmissionGraph } from "../src/lib/transmissionViewModel.js";
import { findAmbiguousPhysicalIntegrations } from "../scripts/lib/semantic-precision.mjs";

const dataset = await loadDataset();
const { graph, history } = dataset;
const index = createGraphViewIndex(graph);
const research = createResearch(dataset);
const search = (query, options) => searchTransmissionGraph(graph, query, options);
const company = (id) => buildDetailModel(graph, id).mappings;
const members = (id, market) => buildDetailModel(graph, id, { market }).relatedIssuers;
const catl = "issuer:cn-sz-300750";
const byd = "issuer:cn-sz-002594";
const nvidia = "issuer:sec-cik-0001045810";
const compare = (...issuer_ids) => research.run("compare_companies", { issuer_ids }).result;
const evidence = (relation_id) => research.run("get_relation_evidence", { relation_id }).result;

test("01 HBM: lead with the node and trace Micron to a source", () => {
  assert.equal(search("HBM")[0].id, "component:hbm");
  const micron = members("component:hbm").find(x => x.issuer.id === "issuer:sec-cik-0000723125");
  assert.match(evidence(micron.mapping.id).evidence.items[0].source.url, /^https:/);
});
test("02 GPU: accelerator mappings include non-manufacturers", () => {
  assert.equal(search("GPU")[0].id, "product:ai_accelerators");
  assert.ok(members("product:ai_accelerators").some(x => x.mapping.relation_type === "issuer_develops"));
});
test("03 CPO: node returns all mapped issuers, not the search page", () => {
  const id = "component:cpo_silicon_photonics";
  assert.equal(search("CPO")[0].id, id);
  const ids = members(id).map(x => x.issuer.id);
  assert.ok(ids.length > 10);
  assert.deepEqual(new Set(ids), index.issuerIdsByElement.get(id));
});
test("04 security codes resolve to the issuer", () => {
  for (const q of ["300750", "300750.SZ", "ＳＺ３００７５０"]) assert.equal(search(q)[0]?.id, catl);
});
test("05 bilingual names and symbols resolve uniquely", () => {
  for (const q of ["英伟达", "NVIDIA", "nvda"]) {
    const results = search(q);
    assert.equal(results[0].id, nvidia);
    assert.equal(results.filter(x => x.id === nvidia).length, 1);
  }
});
test("06 机器人: company and industry are both reachable", () => {
  const results = search("机器人");
  assert.equal(results[0].id, "issuer:cn-sz-300024");
  assert.ok(results.some(x => x.id === "chain:ai_devices_robotics"));
});
test("07 CXMT: aliases identify the DRAM record; no claims from industry text", () => {
  for (const q of ["长鑫", "CXMT", "长鑫科技"]) assert.equal(search(q)[0].id, "issuer:cn-sh-688825");
  assert.ok(company("issuer:cn-sh-688825").some(m => m.element.id === "component:dram_nand" && m.evidence.length));
});
test("08 Unitree has separate robot and component evidence", () => {
  const mappings = company(search("宇树科技")[0].id);
  for (const id of ["component:robotics_components", "product:industrial_service_robots"]) {
    assert.ok(mappings.some(m => m.element.id === id && m.evidence[0]?.source.url));
  }
});
test("09 HBM: A-share and US results respect listing markets", () => {
  for (const [market, issuer] of [["a_share", "issuer:cn-sh-688041"], ["us", nvidia]]) {
    const results = members("component:hbm", market);
    assert.ok(results.some(x => x.issuer.id === issuer && x.mapping.relation_type === "issuer_integrates"));
    assert.ok(results.every(x => x.securities.some(s => getSecurityMarket(s) === market)));
  }
});
test("10 no matches do not imply absence of business", () => {
  const { result, dataset } = research.run("search_entities", { query: "not-a-record-9999999", kind: "all" });
  assert.equal(result.total, 0);
  assert.match(dataset.warnings.join(" "), /Missing records do not prove/);
});
test("11 storage overlap does not imply a contract or CATL UPS production", () => {
  const pair = compare(catl, byd);
  for (const id of ["component:energy_storage_batteries", "product:energy_storage_systems"]) {
    assert.ok(pair.shared_positions.some(x => x.id === id));
  }
  assert.ok(!company(catl).some(m => m.relation.id === "relation:issuer_segment_fallback:0a1650d139c3554e668ee438"));
});
test("12 pairwise overlap is not a three-company intersection", () => {
  const result = compare(catl, byd, nvidia);
  const id = "component:energy_storage_batteries";
  assert.ok(result.shared_positions.some(item => item.id === id));
  assert.equal(result.companies.filter(c => c.positions.items.some(p => p.to.id === id)).length, 2);
  assert.match(result.shared_positions_meaning, /not necessarily all/);
});
test("13 broad participation remains broad", () => {
  const relation = graph.relations.find(r => r.relation_type === "issuer_participates_in_segment");
  if (relation) assert.equal(evidence(relation.id).relation.interpretation_status, "broad_mapping");
  else assert.equal(graph.meta.quality.generic_relations, 0);
});
test("14 pending actions are not authoritative even at L1", () => {
  for (const { relation } of findAmbiguousPhysicalIntegrations(graph)) {
    const result = evidence(relation.id);
    assert.equal(result.relation.interpretation_status, "pending_semantic_review");
    assert.ok(result.evidence.total);
  }
});
for (const [number, status] of [["15", "superseded"], ["16", "withdrawn"]]) {
  test(number + " archived evidence: " + status, () => {
    const old = history.archived_relations.find(r => r.lifecycle_status === status);
    const result = evidence(old.id);
    assert.equal(result.usable_as_current_record, false);
    assert.ok(result.evidence.total && result.correction_reason.text);
    if (status === "superseded") assert.ok(result.replacement_relation_id);
  });
}
const path = () => research.run("trace_industry_path", {
  from_id: "component:hbm", to_id: "product:advanced_packaging", direction: "downstream", max_depth: 2,
}).result;
test("17 an industry path includes direction and evidence", () => {
  const result = path();
  assert.equal(result.found, true);
  assert.equal(result.steps[0].relation.from.id, "component:hbm");
  assert.ok(result.steps[0].traversal_direction && result.steps[0].relation.claim_ids.length);
});
test("18 unavailable history is not an empty change list", () => {
  const absent = createResearch({ ...dataset, history: null, historyStatus: "missing" });
  assert.throws(() => absent.run("get_recorded_changes", { issuer_id: catl }), { code: "HISTORY_UNAVAILABLE" });
});
test("19 pagination cannot cross snapshot boundaries", () => {
  assert.throws(() => research.run("search_entities", { snapshot_id: "stale", query: "GPU", offset: 1 }), { code: "SNAPSHOT_MISMATCH" });
});
test("20 supplier question: neither a path nor overlap proves a sale", () => {
  assert.match(path().meaning, /not evidence of a company-to-company contract/);
  assert.match(compare(nvidia, "issuer:sec-cik-0000723125").shared_positions_meaning, /Not a supplier relationship/);
});
