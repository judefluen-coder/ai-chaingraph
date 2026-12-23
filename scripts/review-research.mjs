import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { researchQuality } from "./lib/research-quality.mjs";

const root = resolve(import.meta.dirname, "..");
const graph = JSON.parse(await readFile(resolve(root, "public/snapshots/transmission-v1.1.json"), "utf8"));
const profiles = JSON.parse(await readFile(resolve(root, "data/research-profiles.json"), "utf8"));
const report = researchQuality(graph, new Date(), profiles);
const output = resolve(root, "output");
await mkdir(output, { recursive: true });
await writeFile(resolve(output, "research-quality.json"), JSON.stringify(report, null, 2) + "\n");
const { weekly, monthly, topics, structure, ...metrics } = report;
console.log(metrics);
console.log("Products / counterparty / expiry / trade leads to review:",
  weekly.review_products.length, weekly.seek_counterparty.length, weekly.check_expiry.length, weekly.commercial_leads_only.length);
console.log("Industry elements / subnodes / dependencies / distinct claims / documents / shared evidence only:",
  structure.elements, structure.subnodes, structure.dependencies, structure.distinct_claims, structure.distinct_documents, structure.shared_only);
if (structure.errors.length) throw new Error(structure.errors.join("\n"));
if (weekly.stale_profiles.length) console.warn("Profiles withheld pending review:", weekly.stale_profiles);
console.table(topics);
console.log("Review leads only; check official documents before importing. Full queue: output/research-quality.json");
console.table(weekly.sparse.map(({ name, mapping_count, search_leads_only }) =>
  ({ name, mapping_count, leads: search_leads_only.map(x => x.name).join(", ") })));
console.log("Pending / broad / second-source / monthly URL tasks:",
  weekly.verify_action.length, weekly.review_broad.length, weekly.seek_second_source.length, monthly.check_source_access.length);
if (report.missing_evidence.length) throw new Error("Issuer mappings without retrievable source references.");
if (topics.some(item => !item.rank)) throw new Error("A tracked research topic is missing from search.");
