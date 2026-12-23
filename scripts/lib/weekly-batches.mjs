import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { SPECIFIC_RELATION_TYPES } from "./relationship-quality.mjs";
import { dependencyRelationTypes } from "../../src/lib/transmissionGraph.js";
import { validateCommercial } from "./commercial-quality.mjs";

const NEW_ENTITY_TYPES = new Set(["issuer", "security"]);

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function sameRecord(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function addOrConfirm(collection, item, label) {
  invariant(item?.id, `${label} must include an id.`);
  const existing = collection.find((record) => record.id === item.id);
  if (existing) {
    invariant(sameRecord(existing, item), `${label} ${item.id} conflicts with the existing snapshot.`);
    return false;
  }
  collection.push(item);
  return true;
}

function publishedRelation(relation, batchId) {
  const { replaces_relation_id: replacedRelationId, ...record } = relation;
  return {
    ...record,
    attributes: relation.relation_type === "security_issued_by" ? relation.attributes : {
      ...relation.attributes,
      update_batch_id: batchId,
      ...(replacedRelationId ? { replaces_relation_id: replacedRelationId } : {}),
      mapping_precision: relation.attributes?.mapping_precision || "reviewed_typed_anchor",
    },
  };
}

export async function readApprovedCandidateBatches(projectRoot) {
  const directory = resolve(projectRoot, "data/weekly-candidates");
  const filenames = (await readdir(directory))
    .filter((filename) => filename.endsWith(".batch.json"))
    .sort();
  const batches = [];

  for (const filename of filenames) {
    const batch = JSON.parse(await readFile(resolve(directory, filename), "utf8"));
    invariant(batch.batch_id, `${filename} must include batch_id.`);
    invariant(batch.review_status === "approved", `${filename} has not been approved.`);
    invariant(batch.reviewed_at && batch.reviewer, `${filename} must include reviewer and reviewed_at.`);
    batches.push({ ...batch, filename });
  }
  return batches;
}

export function assertCandidateBatchApplied(graph, batch, archivedRelationIds = new Set()) {
  const filename = batch.filename || batch.batch_id;
  const collections = [
    [graph.commercial || [], batch.commercial || [], "commercial record"],
    [graph.entities, [...batch.entities || [], ...batch.industry_elements || []], "entity"],
    [graph.source_documents, batch.source_documents || [], "source"],
    [graph.claims, batch.claims || [], "claim"],
  ];

  for (const [published, expected, label] of collections) {
    const byId = new Map(published.map((record) => [record.id, record]));
    for (const record of expected) {
      invariant(sameRecord(byId.get(record.id), record), `${filename}: applied ${label} ${record.id} differs from its approved batch.`);
    }
  }

  const relationsById = new Map(graph.relations.map((relation) => [relation.id, relation]));
  for (const edge of batch.industry_relations || []) {
    const actual = relationsById.get(edge.id);
    invariant(actual && sameRecord({ ...actual, claim_ids: edge.claim_ids }, edge)
      && (edge.claim_ids || []).every(id => actual.claim_ids?.includes(id)), `${filename}: industry relation ${edge.id} differs from its approved batch.`);
  }
  for (const patch of batch.backbone_evidence || []) {
    const actual = relationsById.get(patch.relation_id);
    invariant(dependencyRelationTypes.has(actual?.relation_type) && patch.claim_ids.every(id => actual.claim_ids?.includes(id)),
      `${filename}: missing approved evidence for ${patch.relation_id}.`);
  }
  for (const relation of batch.relations || []) {
    if (archivedRelationIds.has(relation.id)) {
      invariant(!relationsById.has(relation.id), `${filename}: archived relation ${relation.id} is still published.`);
      continue;
    }
    invariant(
      sameRecord(relationsById.get(relation.id), publishedRelation(relation, batch.batch_id)),
      `${filename}: applied relation ${relation.id} differs from its approved batch.`,
    );
  }
  for (const withdrawal of batch.withdrawn_relations || []) {
    invariant(!relationsById.has(withdrawal.relation.id), `${filename}: withdrawn relation ${withdrawal.relation.id} is still published.`);
  }
  for (const replacement of batch.replaced_relations || []) {
    invariant(!relationsById.has(replacement.relation.id), `${filename}: replaced relation ${replacement.relation.id} is still published.`);
    invariant((batch.relations || []).some((relation) => relation.replaces_relation_id === replacement.relation.id && relation.from_id === replacement.relation.from_id), `${filename}: replaced relation ${replacement.relation.id} has no same-issuer successor.`);
    const source = graph.source_documents.find((item) => item.id === replacement.source_document_id);
    invariant(replacement.reason && source?.issuer_id === replacement.relation.from_id, `${filename}: replaced relation ${replacement.relation.id} needs its issuer's review source and reason.`);
    invariant(replacement.relation.claim_ids?.some((id) => graph.claims.find((claim) => claim.id === id)?.source_document_id === source.id), `${filename}: replaced relation ${replacement.relation.id} must retain its original evidence.`);
  }
}

function validateIndustryBatch(graph, batch, entityTypes, claims, sources) {
  const { industry_elements: elements = [], industry_relations: edges = [], backbone_evidence: patches = [] } = batch;
  if (!elements.length && !edges.length && !patches.length) return;
  const key = r => JSON.stringify([r.from_id, r.relation_type, r.to_id]);
  const known = new Map(graph.relations.map(r => [key(r), r.id]));
  const byId = new Map(graph.relations.map(r => [r.id, r]));
  const anchors = new Map(graph.entities.filter(e => e.attributes?.anchor_role === "segment_transmission_anchor")
    .map(e => [e.attributes.segment_id, e]));
  const children = new Set(elements.map(e => e.id));
  invariant(children.size === elements.length, "Duplicate industry element.");
  for (const e of elements) {
    const { segment_id, chain_id, anchor_role } = e.attributes || {};
    const anchor = anchors.get(segment_id);
    const membership = edges.filter(r => r.relation_type === "segment_has_element" && r.to_id === e.id);
    invariant(anchor_role === "sub_element" && e.name && e.name_en && e.id?.startsWith(e.entity_type + ":")
      && ["component", "equipment", "product", "material", "service"].includes(e.entity_type)
      && anchor && anchor.attributes.chain_id === chain_id && membership.length === 1
      && membership[0].from_id === "segment:" + segment_id, `Invalid parent for ${e.id}.`);
    invariant(batch.relations?.some(r => r.to_id === e.id && SPECIFIC_RELATION_TYPES.has(r.relation_type))
      && edges.some(r => dependencyRelationTypes.has(r.relation_type) && [r.from_id, r.to_id].includes(e.id)),
      `${e.id} needs a company and a dependency.`);
    entityTypes.set(e.id, e.entity_type);
  }
  const typedIds = new Set([...graph.relations.filter(r => r.relation_type === "segment_has_element").map(r => r.to_id), ...children]);
  function verifyEvidence(ids, label) {
    invariant(ids?.length && ids.every(id => sources.get(claims.get(id)?.source_document_id)?.url?.startsWith("https://")),
      `Missing industry evidence for ${label}.`);
  }
  for (const r of edges) {
    invariant(r.id && (!known.has(key(r)) || known.get(key(r)) === r.id), `Duplicate industry edge ${r.id}.`);
    known.set(key(r), r.id);
    if (r.relation_type === "segment_has_element") {
      invariant(children.has(r.to_id) && entityTypes.get(r.from_id) === "segment", `Invalid membership ${r.id}.`);
      continue;
    }
    invariant(dependencyRelationTypes.has(r.relation_type) && typedIds.has(r.from_id) && typedIds.has(r.to_id)
      && r.from_id !== r.to_id && r.relation_summary && r.relation_summary_en, `Invalid dependency ${r.id}.`);
    verifyEvidence(r.claim_ids, r.id);
  }
  for (const patch of patches) {
    invariant(dependencyRelationTypes.has(byId.get(patch.relation_id)?.relation_type), `Unknown dependency ${patch.relation_id}.`);
    verifyEvidence(patch.claim_ids, patch.relation_id);
  }
}

export function applyCandidateBatch(graph, batch) {
  const filename = batch.filename || batch.batch_id;
  const pendingEntities = batch.entities || [];
  const pendingSources = batch.source_documents || [];
  const pendingClaims = batch.claims || [];
  const pendingRelations = batch.relations || [];
  const replacements = batch.replaced_relations || [];
  const withdrawals = batch.withdrawn_relations || [];
  const entityTypes = new Map(graph.entities.map((entity) => [entity.id, entity.entity_type]));
  const existingEntities = new Map(graph.entities.map((entity) => [entity.id, entity]));

  for (const entity of pendingEntities) {
    invariant(entity?.id && NEW_ENTITY_TYPES.has(entity.entity_type), `${filename}: new entities must be issuers or securities.`);
    invariant(!existingEntities.has(entity.id) || sameRecord(existingEntities.get(entity.id), entity), `${filename}: entity ${entity.id} conflicts with the existing snapshot.`);
    invariant(!entityTypes.has(entity.id) || entityTypes.get(entity.id) === entity.entity_type, `${filename}: entity ${entity.id} changes type.`);
    if (entity.entity_type === "issuer") {
      invariant(entity.id.startsWith("issuer:") && entity.name && entity.country, `${filename}: issuer ${entity.id} needs a name and country.`);
    } else {
      invariant(entity.id.startsWith("security:") && entity.name && entity.symbol && entity.stock_code && entity.exchange, `${filename}: security ${entity.id} needs listing identifiers.`);
      invariant(entity.listing_status === "active", `${filename}: newly imported security ${entity.id} must be active.`);
      invariant(entity.security_type && entity.currency, `${filename}: security ${entity.id} needs security_type and currency.`);
    }
    entityTypes.set(entity.id, entity.entity_type);
  }

  const knownSourceIds = new Set(graph.source_documents.map((source) => source.id).concat(pendingSources.map((source) => source.id)));
  const knownClaimIds = new Set(graph.claims.map((claim) => claim.id).concat(pendingClaims.map((claim) => claim.id)));
  const sourcesById = new Map(graph.source_documents.concat(pendingSources).map((source) => [source.id, source]));
  const claimsById = new Map(graph.claims.concat(pendingClaims).map((claim) => [claim.id, claim]));
  validateIndustryBatch(graph, batch, entityTypes, claimsById, sourcesById);

  for (const source of pendingSources) {
    invariant(/^https:\/\//.test(source.url || ""), `${filename}: source ${source.id} must use HTTPS.`);
    invariant(source.publish_date && source.issuer_id, `${filename}: source ${source.id} needs publish_date and issuer_id.`);
    invariant(entityTypes.get(source.issuer_id) === "issuer", `${filename}: source ${source.id} references an unknown issuer.`);
  }
  for (const claim of pendingClaims) {
    invariant(knownSourceIds.has(claim.source_document_id), `${filename}: claim ${claim.id} references an unknown source.`);
    invariant(claim.excerpt && claim.reviewed_at, `${filename}: claim ${claim.id} needs excerpt and reviewed_at.`);
  }
  for (const relation of pendingRelations) {
    invariant(entityTypes.has(relation.from_id) && entityTypes.has(relation.to_id), `${filename}: relation ${relation.id} references an unknown entity.`);
    invariant(relation.claim_ids?.length > 0, `${filename}: relation ${relation.id} needs at least one claim.`);
    invariant(relation.claim_ids.every((claimId) => knownClaimIds.has(claimId)), `${filename}: relation ${relation.id} references an unknown claim.`);

    if (relation.relation_type === "security_issued_by") {
      invariant(entityTypes.get(relation.from_id) === "security", `${filename}: issuance ${relation.id} must start at a security.`);
      invariant(entityTypes.get(relation.to_id) === "issuer", `${filename}: issuance ${relation.id} must end at an issuer.`);
      invariant(relation.evidence_level === "L1", `${filename}: issuance ${relation.id} must use L1 exchange evidence.`);
      continue;
    }

    const targetType = entityTypes.get(relation.to_id);
    if (relation.relation_type === "issuer_participates_in_segment") {
      invariant(entityTypes.get(relation.from_id) === "issuer" && targetType === "segment", `${filename}: broad relation ${relation.id} must link an issuer to a segment.`);
      invariant(relation.attributes?.promotion_locked === true && relation.attributes?.review_reason, `${filename}: broad relation ${relation.id} needs a reviewed reason and promotion lock.`);
      invariant(["L1", "L2"].includes(relation.evidence_level), `${filename}: broad relation ${relation.id} must use L1 or L2 evidence.`);
      invariant(relation.claim_ids.every((claimId) => sourcesById.get(claimsById.get(claimId)?.source_document_id)?.issuer_id === relation.from_id), `${filename}: broad relation ${relation.id} must cite evidence for its issuer.`);
      continue;
    }
    invariant(SPECIFIC_RELATION_TYPES.has(relation.relation_type), `${filename}: relation ${relation.id} must use a specific issuer action.`);
    invariant(entityTypes.get(relation.from_id) === "issuer", `${filename}: relation ${relation.id} must start at an issuer.`);
    invariant(!["domain", "chain", "segment", "issuer", "security"].includes(targetType), `${filename}: relation ${relation.id} must target a typed industry element.`);
    invariant(["L1", "L2"].includes(relation.evidence_level), `${filename}: relation ${relation.id} must use L1 or L2 evidence.`);
    invariant(relation.claim_ids.every((claimId) => sourcesById.get(claimsById.get(claimId)?.source_document_id)?.issuer_id === relation.from_id), `${filename}: relation ${relation.id} must cite evidence for its issuer.`);
  }
  const replacedIds = new Set();
  for (const replacement of replacements) {
    const original = replacement.relation;
    const current = graph.relations.find((relation) => relation.id === original?.id);
    invariant(original?.id && !replacedIds.has(original.id), `${filename}: replaced relations need unique ids.`);
    invariant(current && sameRecord(current, original), `${filename}: replaced relation ${original.id} must match the published record.`);
    invariant(pendingRelations.some((relation) => relation.replaces_relation_id === original.id && relation.from_id === original.from_id), `${filename}: replaced relation ${original.id} needs a same-issuer successor.`);
    invariant(replacement.reason && replacement.source_document_id, `${filename}: replaced relation ${original.id} needs a reason and review source.`);
    invariant(sourcesById.get(replacement.source_document_id)?.issuer_id === original.from_id, `${filename}: replaced relation ${original.id} needs a source for its issuer.`);
    invariant(original.claim_ids?.some((id) => claimsById.get(id)?.source_document_id === replacement.source_document_id), `${filename}: replaced relation ${original.id} must review its original evidence.`);
    replacedIds.add(original.id);
  }
  for (const relation of pendingRelations) {
    if (relation.replaces_relation_id) invariant(replacedIds.has(relation.replaces_relation_id), `${filename}: replacement ${relation.id} needs the exact original relation.`);
  }
  const withdrawnIds = new Set();
  for (const withdrawal of withdrawals) {
    const relation = withdrawal.relation;
    const current = graph.relations.find((item) => item.id === relation?.id);
    invariant(relation?.id && !withdrawnIds.has(relation.id), `${filename}: withdrawn relations need unique ids.`);
    invariant(current && sameRecord(current, relation), `${filename}: withdrawn relation ${relation.id} must match the published record.`);
    invariant(relation.relation_type.startsWith("issuer_") && entityTypes.get(relation.from_id) === "issuer", `${filename}: only issuer mappings can be withdrawn.`);
    invariant(withdrawal.reason && withdrawal.source_document_id, `${filename}: withdrawal ${relation.id} needs a reason and review source.`);
    invariant(sourcesById.get(withdrawal.source_document_id)?.issuer_id === relation.from_id, `${filename}: withdrawal ${relation.id} needs a source for its issuer.`);
    invariant(relation.claim_ids?.some((claimId) => claimsById.get(claimId)?.source_document_id === withdrawal.source_document_id), `${filename}: withdrawal ${relation.id} must review its original evidence.`);
    invariant(!pendingRelations.some((item) => item.replaces_relation_id === relation.id), `${filename}: relation ${relation.id} cannot be replaced and withdrawn together.`);
    withdrawnIds.add(relation.id);
  }

  const newIssuers = pendingEntities.filter((entity) => entity.entity_type === "issuer");
  const newSecurities = pendingEntities.filter((entity) => entity.entity_type === "security");
  for (const issuer of newIssuers) {
    invariant(pendingRelations.some((relation) => relation.from_id === issuer.id && SPECIFIC_RELATION_TYPES.has(relation.relation_type)), `${filename}: new issuer ${issuer.id} needs a specific industry mapping.`);
  }
  for (const security of newSecurities) {
    invariant(pendingRelations.some((relation) => relation.from_id === security.id && relation.relation_type === "security_issued_by"), `${filename}: new security ${security.id} needs an issuance relation.`);
  }

  let entitiesAdded = 0;
  let issuersAdded = 0;
  let securitiesAdded = 0;
  let sourcesAdded = 0;
  let claimsAdded = 0;
  let relationsAdded = 0;
  let relationsWithdrawn = 0;
  for (const entity of pendingEntities.concat(batch.industry_elements || [])) {
    const added = addOrConfirm(graph.entities, entity, "entity");
    entitiesAdded += Number(added);
    issuersAdded += Number(added && entity.entity_type === "issuer");
    securitiesAdded += Number(added && entity.entity_type === "security");
  }
  for (const source of pendingSources) sourcesAdded += Number(addOrConfirm(graph.source_documents, source, "source"));
  for (const claim of pendingClaims) claimsAdded += Number(addOrConfirm(graph.claims, claim, "claim"));
  for (const edge of batch.industry_relations || []) relationsAdded += Number(addOrConfirm(graph.relations, edge, "industry relation"));
  let enriched = 0;
  for (const patch of batch.backbone_evidence || []) {
    const edge = graph.relations.find(r => r.id === patch.relation_id);
    const ids = [...new Set([...patch.claim_ids, ...edge.claim_ids])];
    if (ids.length !== edge.claim_ids.length) {
      edge.claim_ids = ids;
      enriched++;
    }
  }
  for (const relation of pendingRelations) {
    if (relation.replaces_relation_id) {
      graph.relations = graph.relations.filter((existing) => existing.id !== relation.replaces_relation_id);
    }
    relationsAdded += Number(addOrConfirm(graph.relations, publishedRelation(relation, batch.batch_id), "relation"));
  }
  if (withdrawnIds.size) {
    graph.relations = graph.relations.filter((relation) => {
      if (!withdrawnIds.has(relation.id)) return true;
      relationsWithdrawn += 1;
      return false;
    });
  }
  let commercial = 0;
  if (batch.commercial?.length) {
    const records = [...graph.commercial || []];
    for (const row of batch.commercial) {
      invariant(row.batch_id === batch.batch_id && row.reviewed_on === batch.reviewed_at.slice(0, 10), "Commercial review date or batch mismatch.");
      commercial += Number(addOrConfirm(records, row, "commercial record"));
    }
    validateCommercial({ ...graph, commercial: records });
    graph.commercial = records;
  }
  return { entitiesAdded, issuersAdded, securitiesAdded, sourcesAdded, claimsAdded, relationsAdded, relationsWithdrawn,
    ...(enriched && { enriched }), ...(commercial && { commercial }) };
}
