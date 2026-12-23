import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { readApprovedCandidateBatches } from "./lib/weekly-batches.mjs";
import { resolveProfiles } from "../agent/profiles.mjs";
import { browserSnapshot } from "./lib/browser-snapshot.mjs";

const root = resolve(import.meta.dirname, "..");
const graph = JSON.parse(await readFile(resolve(root, "public/snapshots/transmission-v1.1.json"), "utf8"));
const applied = new Set(graph.meta.refresh?.applied_batch_ids || []);
const batches = (await readApprovedCandidateBatches(root)).filter((batch) => applied.has(batch.batch_id));
const events = batches.flatMap((batch) => [
  ...batch.relations
    .filter((relation) => relation.relation_type.startsWith("issuer_"))
    .map((relation) => ({
      id: `${batch.batch_id}:${relation.id}`,
      batch_id: batch.batch_id,
      relation_id: relation.id,
      issuer_id: relation.from_id,
      target_id: relation.to_id,
      relation_type: relation.relation_type,
      kind: relation.replaces_relation_id ? "replaced" : "added",
      recorded_at: batch.reviewed_at,
      effective_at: relation.effective_at || null,
      reviewer: batch.reviewer,
      ...(relation.replaces_relation_id ? { replaces_relation_id: relation.replaces_relation_id } : {}),
    })),
  ...(batch.withdrawn_relations || []).map(({ relation, reason, reason_en: reasonEn }) => ({
    id: `${batch.batch_id}:withdrawn:${relation.id}`,
    batch_id: batch.batch_id,
    relation_id: relation.id,
    issuer_id: relation.from_id,
    target_id: relation.to_id,
    relation_type: relation.relation_type,
    kind: "withdrawn",
    recorded_at: batch.reviewed_at,
    effective_at: null,
    reviewer: batch.reviewer,
    reason,
    ...(reasonEn ? { reason_en: reasonEn } : {}),
  })),
]);

// A missing current record must have an explicit replacement or withdrawal.
const currentIds = new Set(graph.relations.map((relation) => relation.id));
const withdrawals = new Map(batches.flatMap((batch) => (batch.withdrawn_relations || []).map((item) => [item.relation.id, item])));
const replacements = new Map(batches.flatMap((batch) => (batch.replaced_relations || []).map((item) => [item.relation.id, item])));
const historicalRecords = new Map(batches.flatMap((batch) => [
  ...batch.relations.map((relation) => [relation.id, relation]),
  ...(batch.withdrawn_relations || []).map((item) => [item.relation.id, item.relation]),
  ...(batch.replaced_relations || []).map((item) => [item.relation.id, item.relation]),
]));
for (const event of events.filter((item) => item.replaces_relation_id)) {
  if (!historicalRecords.has(event.replaces_relation_id)) throw new Error(`Replacement ${event.relation_id} has no original relation record.`);
}
const archivedRelations = [...historicalRecords.values()].filter((relation) => !currentIds.has(relation.id)).map((relation) => {
  const withdrawal = withdrawals.get(relation.id);
  if (withdrawal) return {
    ...relation,
    lifecycle_status: "withdrawn",
    withdrawal_reason: withdrawal.reason,
    ...(withdrawal.reason_en ? { withdrawal_reason_en: withdrawal.reason_en } : {}),
  };
  const replacement = events.find((event) => event.replaces_relation_id === relation.id);
  if (!replacement) throw new Error(`Missing published relation without a replacement: ${relation.id}`);
  const review = replacements.get(relation.id);
  return {
    ...relation,
    lifecycle_status: "superseded",
    replacement_relation_id: replacement.relation_id,
    ...(review ? { replacement_reason: review.reason, ...(review.reason_en ? { replacement_reason_en: review.reason_en } : {}) } : {}),
  };
});
// Reuse the optional, snapshot-bound response. Never publish withheld briefs.
const profiles = JSON.parse(await readFile(resolve(root, "data/research-profiles.json"), "utf8"));
const { available } = resolveProfiles(graph, profiles);
const history = {
  schema_version: "1.0.0",
  data_updated_at: graph.meta.updated_at,
  research_profiles: Object.fromEntries(available),
  batches: batches.map((batch) => ({ id: batch.batch_id, reviewed_at: batch.reviewed_at })),
  events,
  archived_relations: archivedRelations,
};
await writeFile(resolve(root, "public/snapshots/release-history.json"), `${JSON.stringify(history, null, 2)}\n`);
console.log(`Release history: ${batches.length} batches, ${events.length} relationship events.`);
const { core, chunks, bytes } = browserSnapshot(graph, archivedRelations);
const snapshots = resolve(root, "public/snapshots");
await Promise.all(chunks.map((chunk, i) => writeFile(resolve(snapshots, "evidence-" + i + ".json"), JSON.stringify(chunk))));
await writeFile(resolve(snapshots, "graph-core.json"), JSON.stringify(core));
console.log("Browser graph (gzip bytes):", bytes);
