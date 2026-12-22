import { dependencyRelationTypes } from "../../src/lib/transmissionGraph.js";

export function structureQuality(graph, index) {
  const { segmentIdsByElement, elementIdsBySegment, directIssuerRelationsByElement, chainIdBySegment } = index.transmission;
  const children = index.elements.filter(e => e.attributes?.anchor_role === "sub_element");
  const errors = [], usage = new Map(), documents = new Set(), pairs = new Set();
  const degree = new Map(index.elements.map(e => [e.id, 0]));
  for (const segment of index.segments) {
    const ids = elementIdsBySegment.get(segment.id) || [];
    const primary = ids.filter(id => index.entitiesById.get(id)?.attributes?.anchor_role === "segment_transmission_anchor");
    if (primary.length !== 1) errors.push("Invalid anchor: " + segment.id);
  }
  for (const e of index.elements) {
    const parents = segmentIdsByElement.get(e.id);
    if (parents?.length !== 1 || parents[0] !== "segment:" + e.attributes?.segment_id
      || chainIdBySegment.get(parents[0]) !== "chain:" + e.attributes?.chain_id) {
      errors.push("Invalid membership: " + e.id);
    }
  }
  const edges = graph.relations.filter(r => dependencyRelationTypes.has(r.relation_type));
  for (const r of edges) {
    const key = [r.from_id, r.relation_type, r.to_id].join("|");
    if (pairs.has(key) || r.from_id === r.to_id) errors.push("Invalid dependency: " + r.id);
    pairs.add(key);
    for (const id of [r.from_id, r.to_id]) {
      if (!degree.has(id)) errors.push("Unknown endpoint: " + id);
      else degree.set(id, degree.get(id) + 1);
    }
    if (!r.claim_ids?.length) errors.push("Missing evidence: " + r.id);
    for (const id of new Set(r.claim_ids)) {
      const doc = index.sourcesById.get(index.claimsById.get(id)?.source_document_id);
      if (!doc?.url?.startsWith("https://")) errors.push("Missing source: " + r.id);
      else documents.add(doc.id);
      usage.set(id, (usage.get(id) || 0) + 1);
    }
  }
  const coverage = children.map(e => ({ id: e.id, name: e.name, degree: degree.get(e.id),
    issuers: new Set((directIssuerRelationsByElement.get(e.id) || []).map(r => r.from_id)).size }));
  for (const item of coverage) if (!item.degree) errors.push("Disconnected subnode: " + item.id);
  const reused = [...usage].filter(([, count]) => count >= 5)
    .map(([claim_id, edges]) => ({ claim_id, edges })).sort((a, b) => b.edges - a.edges);
  const sharedOnly = edges.filter(r => r.claim_ids?.length && r.claim_ids.every(id => usage.get(id) >= 5));
  return {
    elements: degree.size, subnodes: children.length, dependencies: edges.length,
    distinct_claims: usage.size, distinct_documents: documents.size, reused, shared_only: sharedOnly.length,
    low_degree: [...degree].filter(([, n]) => n < 2).map(([id]) => id),
    sparse_subnodes: coverage.filter(item => item.issuers < 3), errors, sharedOnly,
  };
}
