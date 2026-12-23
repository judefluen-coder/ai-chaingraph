import { commercialStages, commercialTypes } from "../../src/lib/commercial.js";

function validDay(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

export function validateCommercial(graph) {
  const issuers = new Set(graph.entities.filter(e => e.entity_type === "issuer").map(e => e.id));
  const elements = new Set(graph.relations.filter(r => r.relation_type === "segment_has_element").map(r => r.to_id));
  const docs = new Map(graph.source_documents.map(s => [s.id, s]));
  const known = new Map(), superseded = new Set(), keys = new Set();
  for (const r of graph.commercial || []) {
    const check = condition => { if (!condition) throw new Error("Invalid commercial record: " + r.id); };
    const product = r.type === "product";
    check(r.id?.startsWith(product ? "sku:" : "business:") && !known.has(r.id)
      && Object.hasOwn(commercialTypes, r.type) && Object.hasOwn(commercialStages, r.stage)
      && issuers.has(r.from_id) && (product ? elements : issuers).has(r.to_id) && r.from_id !== r.to_id
      && r.name?.trim() && r.locator?.trim() && r.batch_id && validDay(r.reviewed_on));
    check(Array.isArray(r.source_ids) && r.source_ids.length && new Set(r.source_ids).size === r.source_ids.length);
    const urls = new Set();
    for (const id of [...r.source_ids, ...r.identity_source_id ? [r.identity_source_id] : []]) {
      const doc = docs.get(id);
      const url = URL.parse(doc?.url);
      check(doc?.title && validDay(doc.publish_date) && doc.publish_date <= r.reviewed_on
        && url?.protocol === "https:" && !url.username && !url.password
        && (doc.issuer_id === r.from_id || (!product && doc.issuer_id === r.to_id)));
      url.hash = "";
      check(!urls.has(url.href));
      urls.add(url.href);
    }
    check(!r.identity_source_id || !r.source_ids.includes(r.identity_source_id));
    if (r.locator.startsWith("PDF ")) check(/^PDF [1-9]\d*\b/.test(r.locator));
    if (r.independent !== undefined) {
      check(r.independent === true && !product && new Set(r.source_ids.map(id => docs.get(id).issuer_id)).size === 2);
    }
    if (r.family !== undefined) check(product && typeof r.family === "string" && r.family.trim());
    if (r.predecessor_id !== undefined) {
      const previous = known.get(r.predecessor_id);
      check(product && previous?.type === "product" && previous.from_id === r.from_id
        && r.family && previous.family === r.family);
    }
    if (r.component_ids !== undefined) {
      check(product && Array.isArray(r.component_ids) && r.component_ids.length > 0
        && new Set(r.component_ids).size === r.component_ids.length);
    }
    if (r.product_id) {
      const sku = known.get(r.product_id);
      check(!product && sku?.type === "product" && sku.from_id === r.from_id);
    }
    if (r.signed_on) check(validDay(r.signed_on) && r.signed_on <= r.reviewed_on);
    if (r.through) check(validDay(r.through + "-01") && (!r.signed_on || r.signed_on.slice(0, 7) <= r.through));
    if (r.supersedes) {
      const old = known.get(r.supersedes);
      check(old && !superseded.has(old.id) && old.type === r.type && old.from_id === r.from_id
        && old.to_id === r.to_id && r.reviewed_on >= old.reviewed_on && r.reason?.trim());
      superseded.add(old.id);
    } else {
      check(!["ended", "withdrawn"].includes(r.stage));
    }
    if (!product && !["ended", "withdrawn"].includes(r.stage)) {
      const allowed = {
        contract: ["contract", "deployed"], supply: ["supply", "deployed"], supplier: ["listed"],
        validation: ["validated"], adopt: ["product", "deployed", "plan", "validated"],
        cooperate: ["plan", "research", "listed", "product", "sample", "validated", "volume", "deployed"],
      };
      check(allowed[r.type].includes(r.stage));
    }
    const key = JSON.stringify([r.from_id, r.to_id, r.type, r.name, r.stage, [...r.source_ids].sort()]);
    check(!keys.has(key));
    keys.add(key);
    known.set(r.id, r);
  }
  const done = new Set(), visiting = new Set();
  function visit(id) {
    if (done.has(id) || elements.has(id)) return;
    const part = known.get(id);
    if (part?.type !== "product" || visiting.has(id)) throw new Error("Invalid commercial component: " + id);
    visiting.add(id);
    for (const ref of part.component_ids || []) visit(ref);
    visiting.delete(id);
    done.add(id);
  }
  for (const row of known.values()) if (row.type === "product") visit(row.id);
}
