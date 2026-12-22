import { parseArgs } from "node:util";
import { loadDataset } from "../agent/dataset.mjs";
import { filterProfiles, resolveProfiles } from "../agent/profiles.mjs";
import { searchTransmissionGraph } from "../src/lib/transmissionViewModel.js";

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  role: { type: "string" }, stage: { type: "string" }, json: { type: "boolean" },
} });
if (positionals.length > 1) throw new Error("Quote a multi-word company name.");
const { graph, profiles, history } = await loadDataset();
const { available, stale } = resolveProfiles(graph, profiles);
const ids = positionals.length ? new Set(searchTransmissionGraph(graph, positionals[0], { limit: graph.entities.length })
  .filter(item => item.kind === "issuer").map(item => item.id)) : null;
const results = filterProfiles(available, values).filter(p => !ids || ids.has(p.issuer_id))
  .map(p => ({ ...p, changes: history?.events.filter(e => e.issuer_id === p.issuer_id) ?? null }));
if (values.json) {
  console.log(JSON.stringify({ data_changed_at: graph.meta.updated_at, stale, results }, null, 2));
} else {
  console.log("匹配档案:", results.length, "待重审:", stale.length, "数据变更:", graph.meta.updated_at);
  for (const p of results) {
    console.log("\n" + p.name, p.issuer_id, p.question);
    for (const f of p.findings) {
      console.log("-", f.subject, f.role, f.stage, f.statement);
      console.log(" ", f.source.publish_date, f.source.title, f.source.url);
    }
    console.log("边界:", p.boundary, "\n跟踪:", p.follow_up);
    console.log("已记录的审核事件:", p.changes?.length ?? "历史不可用");
  }
}
