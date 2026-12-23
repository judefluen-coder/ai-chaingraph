export const commercialTypes = {
  product: ["产品", "Product"], supply: ["供货或服务", "Supply or service"],
  contract: ["采购协议", "Purchase agreement"], supplier: ["供应商名录", "Supplier listing"],
  cooperate: ["业务与技术合作", "Collaboration"], validation: ["平台验证", "Validation"],
  adopt: ["技术采用", "Technology adoption"],
};
export const commercialStages = {
  listed: ["列名", "Listed"], plan: ["计划", "Planned"], research: ["研发", "R&D"],
  sample: ["送样", "Sampling"], validated: ["验证", "Validated"], product: ["产品披露", "Announced"],
  contract: ["签约", "Signed"], supply: ["供货", "Supplied"], volume: ["量产", "Volume"],
  deployed: ["已应用", "Deployed"], ended: ["已终止", "Ended"], withdrawn: ["已撤回", "Withdrawn"],
};

const cache = new WeakMap();
const trade = row => ["supply", "contract"].includes(row.type);

export function commercialIndex(graph) {
  if (cache.has(graph)) return cache.get(graph);
  const rows = graph.commercial || [];
  const month = [graph.meta.updated_at, graph.meta.refresh?.last_checked_at].filter(Boolean).sort().at(-1)?.slice(0, 7);
  const replaced = new Set(rows.map(row => row.supersedes).filter(Boolean));
  const docs = new Map(graph.source_documents.map(doc => [doc.id, doc]));
  const records = rows.map(row => {
    const evidence = row.source_ids.map(id => docs.get(id));
    const disclosed = evidence.map(doc => doc.publish_date).sort().at(-1);
    const archived = replaced.has(row.id) || ["ended", "withdrawn"].includes(row.stage)
      || Boolean(row.through && row.through < month);
    return { ...row, disclosed, archived, evidence,
      confirmation: new Set(evidence.map(doc => doc.issuer_id)).size !== 2 ? "single"
        : row.independent === true ? "independent" : "both",
      identity_source: row.identity_source_id ? docs.get(row.identity_source_id) : undefined };
  }).sort((a, b) => b.disclosed.localeCompare(a.disclosed) || a.id.localeCompare(b.id));
  const byId = new Map(records.map(r => [r.id, r]));
  const products = records.filter(r => !r.archived && r.type === "product");
  const byEndpoint = new Map();
  for (const row of records) {
    for (const id of [row.from_id, row.to_id]) {
      if (!byEndpoint.has(id)) byEndpoint.set(id, []);
      byEndpoint.get(id).push(row);
    }
  }
  const result = { records, products, byId, byEndpoint };
  cache.set(graph, result);
  return result;
}

export function findProducts(graph, query) {
  const norm = s => s.toLowerCase().replace(/[\s-]+/g, "");
  const q = norm(query);
  const rank = r => r.name.split(/\s+/).some(part => norm(part) === q) ? -1 : norm(r.name).indexOf(q);
  return commercialIndex(graph).products.filter(r => norm(r.name).includes(q) || (r.name_en && norm(r.name_en).includes(q)))
    .sort((a, b) => rank(a) - rank(b) || a.name.length - b.name.length);
}

// Each hop is independently disclosed. Never join product adoption or supplier awards into a purchase chain.
export function commercialView(graph, id) {
  const { byEndpoint, byId } = commercialIndex(graph);
  const direct = byEndpoint.get(id) || [];
  const paths = [];
  for (const first of direct.filter(r => !r.archived && trade(r))) {
    const upstream = first.to_id === id;
    const via = upstream ? first.from_id : first.to_id;
    for (const second of byEndpoint.get(via)) {
      if (!trade(second) || second.archived || (upstream ? second.to_id : second.from_id) !== via) continue;
      const end = upstream ? second.from_id : second.to_id;
      if (end === id) continue;
      paths.push({ direction: upstream ? "upstream" : "downstream", via, end, first, second });
    }
  }
  return { direct, paths, byId };
}

export const evidenceLabels = {
  independent: ["双方独立披露", "Independent disclosures"],
  both: ["双方发布（可能为联合公告）", "Both sides (may be joint)"],
  single: ["单方披露", "One side"],
  candidate: ["待核线索", "Unverified lead"],
};

export function productContext(graph, id) {
  const { byId, products, records } = commercialIndex(graph);
  const product = byId.get(id);
  if (product?.type !== "product" || product.archived) return null;
  const items = [];
  const add = (kind, target, evidence) => {
    if (!byId.get(target)?.archived) items.push({ kind, target, evidence });
  };
  if (product.predecessor_id) add("previous", product.predecessor_id, product);
  for (const part of product.component_ids || []) add("component", part, product);
  for (const other of products) {
    if (other.predecessor_id === id) add("next", other.id, other);
    if (other.component_ids?.includes(id)) add("assembly", other.id, other);
    if (product.family && product.family === other.family && other.from_id === product.from_id
      && id !== other.id && other.id !== product.predecessor_id && other.predecessor_id !== id) {
      add("family", other.id, other);
    }
  }
  for (const r of records) if (!r.archived && r.product_id === id) add("link", r.to_id, r);
  return { product, items };
}

export function commercialNetwork(graph, id, { depth = 1, type = "all", direction = "both",
  confirmation = "all", matches = () => true } = {}) {
  const { direct, paths } = commercialView(graph, id);
  const accept = r => (type === "all" || type === r.type || (type === "trade" && trade(r)))
    && (confirmation === "all" || r.confirmation === confirmation);
  const rows = depth === 2 ? paths : direct.filter(r => !r.archived && r.type !== "product").map(first => ({
    first, direction: first.from_id === id ? "downstream" : "upstream",
    end: first.from_id === id ? first.to_id : first.from_id,
  }));
  return rows.filter(r => (direction === "both" || direction === r.direction) && matches(r.end)
    && accept(r.first) && (!r.second || (accept(r.second) && matches(r.via))));
}

// Common counterparties require two trades on the same side; shared models need exact SKU IDs.
export function compareCommercial(graph, left, right) {
  const a = commercialNetwork(graph, left), b = commercialNetwork(graph, right);
  const results = a.filter(r => r.end === right).map(r => ({ kind: "direct", edges: [r.first] }));
  for (const r of commercialNetwork(graph, left, { depth: 2 })) {
    if (r.end === right) results.push({ kind: "path", via: r.via,
      edges: r.direction === "upstream" ? [r.second, r.first] : [r.first, r.second] });
  }
  for (const x of a) for (const y of b) {
    if (x.direction === y.direction && x.end === y.end && trade(x.first) && trade(y.first)) {
      results.push({ kind: x.direction === "upstream" ? "supplier" : "buyer",
        via: x.end, edges: [x.first, y.first] });
    }
    if (x.first.product_id && x.first.product_id === y.first.product_id) {
      results.push({ kind: "product", via: x.first.product_id, edges: [x.first, y.first] });
    }
  }
  return results;
}
