import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve } from "node:path";
import pkg from "../package.json" with { type: "json" };

const client = new Client({ name: "ai-chaingraph-demo", version: pkg.version });
let pin = {};
async function call(name, args = {}) {
  const response = await client.callTool({ name, arguments: { ...pin, ...args } });
  if (response.isError) throw new Error(response.structuredContent?.error.message || name + " failed");
  return response.structuredContent;
}

try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [resolve(import.meta.dirname, "server.mjs")] }));
  const { dataset } = await call("get_dataset_status");
  pin = { snapshot_id: dataset.snapshot_id };
  const industry = process.argv[2] === "--industry";
  const query = industry ? process.argv[3] || "HBM" : process.argv[2] || "宁德时代";
  const { result } = await call("search_entities", { query, kind: industry ? "industry" : "issuer" });
  const output = { dataset, result };
  // Do not select a fuzzy match or silently collapse ambiguous search results.
  if (result.total === 1 && result.items[0].match !== "industry_text") {
    const id = result.items[0].id;
    if (industry) {
      output.members = (await call("list_industry_companies", { industry_id: id })).result;
    } else {
      output.research = (await call("get_research_brief", { issuer_id: id })).result;
      if (!output.research.brief) output.profile = (await call("get_company_profile", { issuer_id: id })).result;
      const findings = output.research.brief?.findings || [];
      const relations = findings.length ? findings.map(f => f.relation_id) : output.profile.positions.items.slice(0, 1).map(r => r.id);
      output.evidence = [];
      for (const relation_id of new Set(relations)) {
        output.evidence.push((await call("get_relation_evidence", { relation_id })).result);
      }
    }
  }
  console.log(JSON.stringify(output, null, 2));
} finally {
  await client.close();
}
