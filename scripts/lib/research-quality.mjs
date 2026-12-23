import { buildDetailModel, createGraphViewIndex, searchTransmissionGraph } from "../../src/lib/transmissionViewModel.js";
import { isSemanticReviewPending } from "../../src/lib/semanticReview.js";
import { structureQuality } from "./structure-quality.mjs";
import { INVESTMENT_CONTEXT, SPECIFIC_RELATION_TYPES } from "./relationship-quality.mjs";
import { nextWeeklyCheckAt } from "./weekly-schedule.mjs";
import { resolveProfiles } from "../../agent/profiles.mjs";
import { commercialIndex, commercialNetwork } from "../../src/lib/commercial.js";
import { validateCommercial } from "./commercial-quality.mjs";

const focus = [
  ["HBM", "component:hbm"], ["GPU", "product:ai_accelerators"],
  ["CPO", "component:cpo_silicon_photonics"], ["先进制程", "product:advanced_foundry"],
  ["液冷", "product:liquid_cooling_systems"], ["机器人", "product:industrial_service_robots"],
  ["灵巧手", "component:dexterous_hands"], ["CDU", "equipment:coolant_distribution_units"],
  ["混合键合", "equipment:hybrid_bonders"], ["DIMM", "component:dram_modules"],
];

// A stable window within each Shanghai review week. Never treat a queue entry as evidence.
export function rotate(items, period, count) {
  const sorted = [...items].sort((a, b) => a.id.localeCompare(b.id, "en"));
  if (!sorted.length) return [];
  const start = (period * count) % sorted.length;
  return Array.from({ length: Math.min(count, sorted.length) }, (_, n) => sorted[(start + n) % sorted.length]);
}

export function researchQuality(graph, now, profiles = []) {
  validateCommercial(graph);
  const index = createGraphViewIndex(graph);
  const { sharedOnly, ...structure } = structureQuality(graph, index);
  const { available, stale } = resolveProfiles(graph, profiles);
  const covered = new Set(profiles.map(p => p.issuer_id));
  const candidates = [];
  const week = Math.floor(Date.parse(nextWeeklyCheckAt(now)) / 604800000);
  const local = new Date(now.getTime() + 8 * 3600000);
  const month = local.getUTCFullYear() * 12 + local.getUTCMonth();
  const broad = [], pending = [], thin = [], subjectChecks = [];
  let singleMapping = 0, singleSource = 0, nonPending = 0;
  const missing = [];
  for (const issuer of index.issuers) {
    const mappings = index.issuerMappingsByIssuer.get(issuer.id) || [];
    const sources = new Set();
    let hasSpecific = false;
    for (const r of mappings) {
      const documents = (r.claim_ids || []).map(id => index.sourcesById.get(index.claimsById.get(id)?.source_document_id));
      if (!documents.length || documents.some(doc => !doc?.url)) missing.push(r.id);
      if (r.relation_type === "issuer_produces" && r.claim_ids?.some(id =>
        INVESTMENT_CONTEXT.test(index.claimsById.get(id)?.excerpt))) {
        subjectChecks.push(r);
      }
      for (const doc of documents) if (doc) sources.add(doc.id);
      if (isSemanticReviewPending(r)) pending.push(r);
      else if (SPECIFIC_RELATION_TYPES.has(r.relation_type)) hasSpecific = true;
      else broad.push(r);
    }
    if (hasSpecific) nonPending++;
    if (sources.size === 1) singleSource++;
    if (!covered.has(issuer.id) && sources.size >= 2 && hasSpecific) {
      candidates.push({ id: issuer.id, name: issuer.name, documents: sources.size });
    }
    if (mappings.length === 1) singleMapping++;
    if (hasSpecific && mappings.length === 1 && sources.size === 1) thin.push(mappings[0]);
  }

  const topics = focus.map(([query, id]) => {
    const hits = searchTransmissionGraph(graph, query, { limit: graph.entities.length });
    const names = new Set(hits.filter(hit => hit.kind === "issuer").map(hit => hit.id));
    const members = buildDetailModel(graph, id).relatedIssuers;
    return {
      query, id, rank: hits.findIndex(hit => hit.id === id) + 1, keyword_issuers: names.size,
      mapped_issuers: members.length, overlap: members.filter(m => names.has(m.issuer.id)).length,
      pending: members.filter(m => isSemanticReviewPending(m.mapping)).length,
      broad: members.filter(m => m.mapping.relation_type === "issuer_participates_in_segment").length,
    };
  });

  const task = r => ({
    id: r.id, issuer: index.entitiesById.get(r.from_id).name, target: index.entitiesById.get(r.to_id).name,
    sources: [...new Set((r.claim_ids || []).map(id => index.sourcesById.get(index.claimsById.get(id)?.source_document_id)?.url))],
  });
  const sparse = graph.meta.quality.sparse_segments.map(segment => {
    const element = index.entitiesById.get(index.transmission.primaryElementBySegment.get(segment.segment_id));
    const members = index.issuerIdsByElement.get(element?.id);
    const terms = [...new Set([segment.name, ...(element?.aliases || []),
      ...focus.filter(([, id]) => id === element?.id).map(([query]) => query)])];
    const hits = terms.flatMap(query =>
      searchTransmissionGraph(graph, query, { limit: graph.entities.length }));
    const leads = new Map(hits.filter(hit => hit.kind === "issuer" && !members?.has(hit.id))
      .map(hit => [hit.id, { id: hit.id, name: hit.primary, match: hit.match }]));
    for (const claim of graph.claims) {
      const source = index.sourcesById.get(claim.source_document_id);
      const issuer = index.entitiesById.get(source?.issuer_id);
      if (!issuer || members?.has(issuer.id)) continue;
      if (terms.some(term => claim.excerpt?.includes(term) || claim.excerpt_en?.includes(term))) {
        leads.set(issuer.id, { id: issuer.id, name: issuer.name, match: "claim_text", url: source.url });
      }
    }
    return { ...segment, terms, search_leads_only: rotate(leads.values(), week, 3) };
  });
  const { records, products } = commercialIndex(graph);
  const links = records.filter(r => r.type !== "product");
  const trades = links.filter(r => ["supply", "contract"].includes(r.type));
  const single = links.filter(r => r.confirmation === "single");
  const endpoints = new Set(links.flatMap(r => [r.from_id, r.to_id]));
  const paths = [...endpoints].flatMap(id => commercialNetwork(graph, id, { depth: 2, direction: "downstream" }));
  const linked = new Set(links.filter(r => !r.archived && r.product_id).map(r => r.product_id));
  const thinNetwork = [...endpoints].filter(id => new Set(commercialNetwork(graph, id).map(r => r.end)).size <= 1);
  const checkRecord = r => ({ id: r.id, name: r.name, type: r.type, reviewed_on: r.reviewed_on,
    through: r.through, locator: r.locator, sources: r.evidence.map(s => s.url) });
  const nextMonth = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1)).toISOString().slice(0, 7);
  const leads = graph.claims.filter(c => /供应商|采购协议|主要客户|supply agreement|major customer/i.test(c.excerpt + " " + c.excerpt_en)
    && index.sourcesById.get(c.source_document_id)?.url);
  return {
    data_changed_at: graph.meta.updated_at, checked_at: graph.meta.refresh.last_checked_at,
    commercial: {
      products: products.length, disclosed_links: links.length, archived_links: links.filter(r => r.archived).length,
      supply_or_contract: trades.length, pairs: new Set(links.map(r => [r.from_id, r.to_id].sort().join("|"))).size,
      companies: endpoints.size, product_companies: new Set(products.map(r => r.from_id)).size,
      linked_products: products.filter(p => linked.has(p.id)).length,
      two_hop_paths: new Set(paths.map(p => [p.first.from_id, p.via, p.end].join("|"))).size,
      single: single.length, both: links.filter(r => r.confirmation === "both").length,
      independent: links.filter(r => r.confirmation === "independent").length,
      thin_companies: thinNetwork.length,
      with_evidence: links.filter(r => r.evidence.length && r.locator).length,
    },
    source_cutoff: graph.meta.refresh.source_cutoff_date,
    issuers: index.issuers.length, single_mapping: singleMapping, single_document: singleSource,
    issuers_with_nonpending_specific: nonPending, pending_relations: pending.length,
    missing_evidence: missing, topics, structure,
    profile_count: available.size, multi_document_leads: candidates.length,
    weekly: {
      review_products: rotate(products, week, 5).map(checkRecord),
      seek_product_links: rotate(products.filter(p => !linked.has(p.id)), week, 5).map(checkRecord),
      expand_network: rotate(thinNetwork.map(id => ({ id, name: index.entitiesById.get(id).name })), week, 8),
      verify_paths: rotate(paths.map(p => ({ ...p, id: p.first.id + "|" + p.second.id })), week, 4)
        .map(p => [checkRecord(p.first), checkRecord(p.second)]),
      verify_sources: rotate([...new Set(records.flatMap(r => r.evidence.map(s => s.url)))].map(id => ({ id })), week, 10)
        .map(item => item.id),
      seek_counterparty: rotate(single.filter(r => !r.archived), week, 8).map(checkRecord),
      check_expiry: records.filter(r => !r.archived && r.through && r.through <= nextMonth).map(checkRecord),
      commercial_leads_only: rotate(leads, week, 8).map(c => ({
        id: c.id, confirmation: "candidate", url: index.sourcesById.get(c.source_document_id).url, excerpt: c.excerpt || c.excerpt_en,
      })),
      review_backbone: rotate(sharedOnly, week, 8).map(r => ({
        id: r.id, from: index.entitiesById.get(r.from_id)?.name, to: index.entitiesById.get(r.to_id)?.name,
        sources: r.claim_ids.map(id => index.sourcesById.get(index.claimsById.get(id)?.source_document_id)?.url),
      })),
      stale_profiles: stale,
      review_profiles: rotate([...available.values()].map(p => ({
        id: p.issuer_id, name: p.name, follow_up: p.follow_up,
        sources: [...new Set(p.findings.map(f => f.source.url))],
      })), week, 5),
      profile_candidates: rotate(candidates, week, 5),
      next_check: nextWeeklyCheckAt(now), sparse,
      verify_investee_attribution: subjectChecks.map(task),
      verify_action: rotate(pending, week, 8).map(task),
      review_broad: rotate(broad, week, 6).map(task),
      seek_second_source: rotate(thin, week, 6).map(task),
    },
    monthly: {
      period: local.toISOString().slice(0, 7),
      check_source_access: rotate(graph.source_documents, month, 20).map(({ id, url }) => ({ id, url })),
    },
  };
}
