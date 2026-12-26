import assert from "node:assert/strict";
import test from "node:test";
import { readingFlow } from "../src/lib/readingFlow.js";
import { networkFlow } from "../src/lib/networkFlow.js";
import { parseWorkspaceSearch, serializeWorkspaceSearch } from "../src/lib/workspaceState.js";

const ids = ["root", "a", "b", "c", "d", "e", "f"];
const nodes = ids.map(id => ({ id, data: { title: id } }));
const edges = ids.slice(1).map(id => ({ id, source: "root", target: id }));
const meta = { mode: "traversal", rootId: "root", branches: [] };

test("reading view retains branches, preserves direction and follows the selected edge across layouts", () => {
  const flow = { nodes, edges: [...edges, { id: "up", source: "e", target: "root" }], meta };
  const first = readingFlow(flow);
  assert.equal(first.meta.pages, 2);
  assert.equal(first.nodes.length, 5);
  const last = readingFlow(flow, "e");
  assert.deepEqual(last.edges.map(e => e.id), ["e", "f", "up"]);
  const vertical = nodes.map(n => ({ ...n, data: { ...n.data, layoutDirection: "TB" } }));
  assert.equal(readingFlow({ ...flow, nodes: vertical }, "a", "up").meta.page, 2);
  assert.equal(readingFlow(flow, "unknown").meta.page, 0);
  assert.equal(flow.edges.length, 7);
  assert.equal(readingFlow({ ...flow, meta: { mode: "path" } }).edges.length, 7);
});

test("reading selection survives a link round trip", () => {
  const reading = { branch: "component:hbm", expanded: true };
  assert.deepEqual(parseWorkspaceSearch(serializeWorkspaceSearch({ activeId: "issuer:test", reading })).reading, reading);
  assert.equal(parseWorkspaceSearch("?links=no").reading.expanded, false);
});

test("different commercial types share an accurate label, not an implied common transaction", () => {
  const graph = {
    source_documents: [{ id: "doc", publish_date: "2026-01-02", issuer_id: "root" }],
    meta: { updated_at: "2026-01-03" },
    commercial: [...edges, { id: "z", target: "e" }].map(e => ({
      id: e.id, from_id: "root", to_id: e.target, source_ids: ["doc"], type: e.id === "z" ? "validation" : "adopt",
    })),
  };
  const index = { entitiesById: new Map(ids.map(id => [id, { name: id }])), securitiesByIssuer: new Map() };
  const result = networkFlow(graph, index, "root", { page: 0 }, "all", "TB", "zh", "z");
  assert.equal(result.meta.page, 2);
  assert.equal(result.meta.total, 7);
  assert.equal(result.meta.peers, 6);
  assert.equal(result.edges[0].label, "2 类关系 · 2 条");
  assert.deepEqual(result.edges[0].data.records.map(r => r.id), ["e", "z"]);
  const filtered = networkFlow(graph, index, "root", { type: "validation" }, "all", "LR", "en");
  assert.equal(filtered.edges[0].label, "Validation");
  assert.equal(filtered.meta.total, 1);
});
