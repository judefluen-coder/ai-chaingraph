import { gzipSync } from "node:zlib";

export function browserSnapshot(graph, archived) {
  const claims = new Map(graph.claims.map(c => [c.id, c]));
  const docs = new Map(graph.source_documents.map(d => [d.id, d]));
  const commercialSources = new Set(graph.commercial.flatMap(r => [...r.source_ids, r.identity_source_id]));
  const chunks = Array.from({ length: 32 }, () => ({ updated_at: graph.meta.updated_at, evidence: {} }));
  const relations = [...graph.relations, ...archived].map((r, index) => {
    if (!r.claim_ids?.length) return r;
    const { claim_ids, attributes, ...record } = r;
    const evidence = claim_ids.map(id => {
      const claim = claims.get(id);
      const source = docs.get(claim?.source_document_id);
      if (!claim || !source) throw new Error("Missing browser evidence: " + r.id);
      return { claim, source };
    });
    const chunk = index % chunks.length;
    chunks[chunk].evidence[r.id] = evidence;
    if (attributes?.review_reason) record.attributes = attributes;
    return { ...record, evidence_chunk: chunk, latest_source: evidence.map(e => e.source.publish_date).sort().at(-1) };
  });
  const core = { ...graph, claims: [], relations: relations.slice(0, graph.relations.length),
    source_documents: graph.source_documents.filter(d => commercialSources.has(d.id)),
    archived_chunks: Object.fromEntries(relations.slice(graph.relations.length).map(r => [r.id, r.evidence_chunk])) };
  const bytes = gzipSync(JSON.stringify(core)).length;
  if (bytes > 1_200_000) throw new Error("Browser graph exceeds 1.2 MB compressed: " + bytes);
  return { core, chunks, bytes };
}
