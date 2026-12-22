import { z } from "zod";
import { createGraphViewIndex } from "../src/lib/transmissionViewModel.js";
import { isSemanticReviewPending } from "../src/lib/semanticReview.js";

export const roles = ["develop", "manufacture", "provide", "integrate", "operate", "use", "invest", "distribute", "participate"];
export const stages = ["plan", "investment", "research", "sample", "product", "orders", "volume", "deployed"];
const text = z.string().trim().min(1).max(500);
const profiles = z.array(z.strictObject({
  issuer_id: text, question: text, boundary: text, follow_up: text,
  findings: z.array(z.strictObject({
    relation_id: text, claim_id: text, role: z.enum(roles), stage: z.enum(stages),
    subject: z.enum(["issuer", "subsidiary", "group", "joint", "investee"]), statement: text,
  })).min(2).max(10),
}));

// A changed edge invalidates the entire interpretation, including its cross-source caveat.
export function resolveProfiles(graph, records) {
  const index = createGraphViewIndex(graph);
  const available = new Map(), stale = [], seen = new Set();
  for (const record of profiles.parse(records)) {
    const id = record.issuer_id;
    if (seen.has(id)) throw new Error("Duplicate profile: " + id);
    seen.add(id);
    const sources = new Set(), invalid = [];
    const findings = record.findings.map(point => {
      const edge = index.relationsById.get(point.relation_id);
      const claim = index.claimsById.get(point.claim_id);
      const doc = index.sourcesById.get(claim?.source_document_id);
      const url = URL.parse(doc?.url);
      if (edge?.from_id !== id || !edge.claim_ids?.includes(point.claim_id)
        || (edge.lifecycle_status && edge.lifecycle_status !== "active")
        || (edge.review_status && edge.review_status !== "accepted") || isSemanticReviewPending(edge)
        || doc?.issuer_id !== id || !doc.publish_date || !claim.excerpt
        || !url || !["https:", "http:"].includes(url.protocol) || url.username || url.password) {
        invalid.push(point.relation_id);
        return null;
      }
      url.hash = "";
      sources.add(url.href);
      return { ...point, target_id: edge.to_id, recorded_action: edge.relation_type,
        source: { id: doc.id, title: doc.title, url: doc.url, publish_date: doc.publish_date } };
    });
    if (invalid.length || sources.size < 2) {
      stale.push({ id, invalid_relations: invalid, remaining_documents: sources.size, follow_up: record.follow_up });
      continue;
    }
    available.set(id, { ...record, name: index.entitiesById.get(id).name, language: "zh",
      document_count: sources.size, findings });
  }
  return { available, stale };
}

export function filterProfiles(available, { issuer_id, role, stage } = {}) {
  return [...available.values()].filter(p => (!issuer_id || issuer_id === p.issuer_id)
    && p.findings.some(f => (!role || role === f.role) && (!stage || stage === f.stage)));
}
