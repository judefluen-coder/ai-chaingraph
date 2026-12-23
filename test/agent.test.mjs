import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { buildDetailModel, createGraphViewIndex } from "../src/lib/transmissionViewModel.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { loadDataset, parseDataset } from "../agent/dataset.mjs";
import { createResearch } from "../agent/research.mjs";

test("dataset identity and unavailable history are explicit", async () => {
  const original = await loadDataset();
  const text = JSON.stringify(original.graph);
  const missing = parseDataset(text);
  assert.equal(missing.historyStatus, "missing");
  assert.equal(parseDataset(text, "{").historyStatus, "invalid");
  assert.equal(parseDataset(text, "{}").historyStatus, "mismatched");
  assert.notEqual(missing.snapshotId, parseDataset(text, null, "changed").snapshotId);
  assert.throws(() => parseDataset("{}"), /Invalid/);
  const research = createResearch(missing);
  assert.throws(() => research.run("get_recorded_changes", { issuer_id: "issuer:cn-sz-300750" }), { code: "HISTORY_UNAVAILABLE" });
  assert.throws(() => research.run("summarize_watchlist_changes", { issuer_ids: ["issuer:cn-sz-300750"] }), { code: "HISTORY_UNAVAILABLE" });
  assert.throws(() => research.run("get_dataset_status", { snapshot_id: "wrong" }), { code: "SNAPSHOT_MISMATCH" });
});

test("every industry element matches website membership and relation IDs in each market", async () => {
  const dataset = await loadDataset();
  const { graph } = dataset;
  const index = createGraphViewIndex(graph);
  const research = createResearch(dataset);
  const list = args => research.run("list_industry_companies", { snapshot_id: dataset.snapshotId, ...args }).result;
  for (const { id } of index.elements) {
    for (const market of ["all", "us", "a_share"]) {
      const expected = buildDetailModel(graph, id, { market }).relatedIssuers;
      let offset = 0;
      const seen = [];
      do {
        const page = list({ industry_id: id, market, offset, limit: 50 });
        assert.equal(page.total, expected.length, id + " " + market);
        seen.push(...page.items.map(row => [row.issuer.id, row.positions[0].relation_id]));
        offset = page.next_offset;
      } while (offset !== null);
      assert.deepEqual(seen, expected.map(row => [row.issuer.id, row.mapping.id]));
    }
  }
  for (const chain of index.chains) {
    assert.equal(list({ industry_id: chain.id }).total, index.issuerIdsByChain.get(chain.id)?.size || 0);
  }
  const industry_id = "domain:chips_manufacturing";
  const broad = list({ industry_id, interpretation: "broad" });
  assert.ok(broad.total && broad.items.every(row => row.positions.every(p => p.action === "issuer_participates_in_segment")));
});

test("profile loss returns an explicit fallback, never stale text", async () => {
  const dataset = await loadDataset();
  const p = dataset.profiles[0];
  const id = p.findings[0].relation_id;
  dataset.graph.relations = dataset.graph.relations.filter(r => r.id !== id);
  const reply = createResearch(dataset).run("get_research_brief", { issuer_id: p.issuer_id });
  assert.equal(reply.result.status, "review_required");
  assert.equal(reply.result.brief, null);
});

test("configuration generator only prints local host settings", () => {
  const config = host => execFileSync(process.execPath, ["agent/config.mjs", host], { encoding: "utf8" });
  const server = resolve("agent/server.mjs");
  assert.deepEqual(JSON.parse(config("workbuddy")).mcpServers["ai-chaingraph"], { command: process.execPath, args: [server] });
  assert.match(config("codex"), /^codex mcp add ai-chaingraph -- '/);
});

test("real stdio handshake and research workflow", { timeout: 30000 }, async () => {
  const client = new Client({ name: "agent-test", version: "1.0.0" });
  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [resolve("agent/server.mjs")] }));
    const { tools } = await client.listTools();
    assert.equal(tools.length, 15);
    assert.ok(tools.every(tool => tool.annotations.readOnlyHint && !tool.annotations.destructiveHint));
    async function call(name, args = {}) {
      const response = await client.callTool({ name, arguments: args });
      assert.ok(!response.isError, JSON.stringify(response));
      return response.structuredContent;
    }
    const status = await call("get_dataset_status");
    assert.equal(status.result.read_only, true);
    const pin = { snapshot_id: status.dataset.snapshot_id };
    const sku = (await call("search_products", { ...pin, query: "G1" })).result.items[0];
    assert.equal(sku.id, "sku:g1");
    assert.match(sku.website_url, /relation=sku%3Ag1/);
    const params = { ...pin, issuer_id: sku.from.id };
    assert.equal((await call("get_commercial_links", { ...params, product_id: sku.id })).result.total, 0);
    const deals = (await call("get_commercial_links", { ...params, limit: 1 })).result;
    assert.equal(deals.next_offset, 1);
    assert.ok(deals.items[0].evidence[0].url.startsWith("https://"));
    const twoHop = (await call("get_commercial_links", { ...pin, issuer_id: "issuer:sec-cik-0001795589", scope: "two_hop" })).result.items[0];
    assert.equal(twoHop.via, sku.from.id);
    assert.equal(twoHop.first.confirmation, "single");
    assert.ok(twoHop.first.identity_only);
    const components = (await call("get_product_context", { ...pin, product_id: "sku:t1x" })).result.items;
    assert.ok(components.some(i => i.kind === "component" && i.target.id === "sku:en1"));
    const root = "issuer:sec-cik-0001795589";
    const routes = (await call("get_commercial_network", { ...pin, issuer_id: root, depth: 2 })).result;
    assert.equal(routes.items[0].second.id, twoHop.second.id);
    const pairs = (await call("compare_commercial_links", { ...pin, issuer_ids: [root, twoHop.end] })).result;
    assert.ok(pairs.items.some(i => i.kind === "path" && i.via.id === sku.from.id));
    assert.ok(!pairs.items.some(i => i.kind === "direct"));
    const link = (await call("get_relation_evidence", { ...pin, relation_id: twoHop.first.id })).result;
    assert.equal(link.evidence.items[0].source.url, twoHop.first.evidence[0].url);
    assert.equal(client.getServerVersion().version, status.dataset.product_version);
    const industry = await call("search_entities", { ...pin, query: "HBM", kind: "industry" });
    const industry_id = industry.result.items[0].id;
    assert.equal(industry_id, "component:hbm");
    const first = (await call("list_industry_companies", { ...pin, industry_id, limit: 1 })).result;
    const rest = (await call("list_industry_companies", { ...pin, industry_id, offset: first.next_offset })).result;
    const rows = [...first.items, ...rest.items];
    assert.equal(first.total, new Set(rows.map(row => row.issuer.id)).size);
    const micron = rows.find(row => row.issuer.id === "issuer:sec-cik-0000723125");
    assert.equal(micron.positions[0].action, "issuer_produces");
    const brief = (await call("get_research_brief", { ...pin, issuer_id: micron.issuer.id })).result.brief;
    for (const point of brief.findings) {
      const source = await call("get_relation_evidence", { ...pin, relation_id: point.relation_id });
      assert.ok(source.result.evidence.items.some(e => e.claim_id === point.claim_id && e.source.url === point.source.url));
    }
    const search = await call("search_entities", { ...pin, query: "宁德时代", kind: "issuer" });
    const issuer = search.result.items[0].id;
    assert.equal(issuer, "issuer:cn-sz-300750");
    assert.equal((await call("search_entities", { query: "300750" })).result.items[0].id, issuer);
    const profile = await call("get_company_profile", { ...pin, issuer_id: issuer, limit: 1 });
    assert.equal(profile.result.positions.items.length, 1);
    const relation = profile.result.positions.items[0];
    const evidence = await call("get_relation_evidence", { ...pin, relation_id: relation.id });
    assert.equal(evidence.result.usable_as_current_record, true);
    assert.ok(evidence.result.evidence.items.length);
    assert.ok(evidence.result.evidence.items[0].source.url.startsWith("https://"));
    const second = (await call("search_entities", { query: "比亚迪", kind: "issuer" })).result.items[0].id;
    const fallback = (await call("get_research_brief", { ...pin, issuer_id: second })).result;
    if (!fallback.brief) assert.equal(fallback.next_tool, "get_company_profile");
    assert.equal((await call("compare_companies", { issuer_ids: [issuer, second] })).result.companies.length, 2);
    const path = await call("trace_industry_path", { from_id: relation.to.id, to_id: relation.to.id });
    assert.equal(path.result.found, true);
    if (status.dataset.history_status === "available") {
      const args = { ...pin, issuer_ids: [issuer, micron.issuer.id, second], since: "2026-12-22", until: "2026-12-22", limit: 1 };
      const digest = (await call("summarize_watchlist_changes", args)).result;
      assert.equal(digest.summary.length, 3);
      assert.ok(digest.summary[0].withdrawn >= 1 && digest.summary[1].replaced >= 1);
      assert.equal(digest.items.length, 1);
      const next = (await call("summarize_watchlist_changes", { ...args, offset: digest.next_offset })).result;
      assert.deepEqual(next.summary, digest.summary);
      assert.notEqual(next.items[0].id, digest.items[0].id);
      assert.ok([digest, next].some(d => d.items[0].reason.text.length > 0));
      const changes = await call("get_recorded_changes", { issuer_id: issuer });
      assert.ok(Array.isArray(changes.result.items));
    } else {
      const changes = await client.callTool({ name: "get_recorded_changes", arguments: { issuer_id: issuer } });
      assert.equal(changes.structuredContent.error.code, "HISTORY_UNAVAILABLE");
    }
    for (const [name, args] of [
      ["get_research_brief", { issuer_id: issuer }],
      ["list_industry_companies", { ...pin, industry_id: issuer }],
      ["list_industry_companies", { ...pin, industry_id, market: "invalid" }],
      ["list_industry_companies", { snapshot_id: "0".repeat(64), industry_id, offset: 1 }],
      ["summarize_watchlist_changes", { ...pin, issuer_ids: [issuer, issuer], since: "2026-12-22" }],
      ["summarize_watchlist_changes", { ...pin, issuer_ids: [issuer, "unknown"], since: "2026-12-22" }],
      ["search_entities", { query: "" }],
      ["search_products", { query: "G1" }],
      ["get_commercial_links", { ...params, product_id: sku.id, scope: "two_hop" }],
      ["search_entities", { query: "test", limit: 100000 }],
      ["search_entities", { query: "test", unexpected: true }],
      ["get_company_profile", { issuer_id: "missing" }],
      ["compare_companies", { issuer_ids: [issuer, issuer] }],
      ["get_recorded_changes", { issuer_id: issuer, since: "2026-02-30" }],
      ["get_recorded_changes", { issuer_id: issuer, since: "2026-10-10", until: "2026-01-01" }],
      ["get_dataset_status", { snapshot_id: "0".repeat(64) }],
    ]) assert.equal((await client.callTool({ name, arguments: args })).isError, true, `${name}: ${JSON.stringify(args)}`);
  } finally {
    await client.close();
  }
});

test("historical relations do not become current records", async () => {
  const dataset = await loadDataset();
  const record = dataset.graph.relations.find(item => item.from_id === "issuer:cn-sz-300750");
  const archived = { ...record, lifecycle_status: "withdrawn", withdrawal_reason: "Test withdrawal" };
  dataset.graph = { ...dataset.graph, relations: dataset.graph.relations.filter(item => item.id !== record.id) };
  dataset.history = { archived_relations: [archived], events: [], batches: [] };
  dataset.historyStatus = "available";
  const research = createResearch(dataset);
  for (const archived of dataset.history.archived_relations.slice(0, 5)) {
    const result = research.run("get_relation_evidence", { relation_id: archived.id, locale: "zh" }).result;
    assert.equal(result.usable_as_current_record, false);
    assert.ok(["superseded", "withdrawn"].includes(result.relation.lifecycle_status));
  }
});
