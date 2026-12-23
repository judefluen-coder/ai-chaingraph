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
      confirmation: new Set(evidence.map(doc => doc.issuer_id)).size === 2 ? "both" : "single",
      identity_source: row.identity_source_id ? docs.get(row.identity_source_id) : undefined };
  }).sort((a, b) => b.disclosed.localeCompare(a.disclosed) || a.id.localeCompare(b.id));
  const byId = new Map(records.map(r => [r.id, r]));
  const products = records.filter(r => !r.archived && r.type === "product");
  const result = { records, products, byId };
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
  const { records, byId } = commercialIndex(graph);
  const direct = records.filter(r => r.from_id === id || r.to_id === id);
  const paths = [];
  for (const first of direct.filter(r => !r.archived && trade(r))) {
    const upstream = first.to_id === id;
    const via = upstream ? first.from_id : first.to_id;
    for (const second of records) {
      if (!trade(second) || second.archived || (upstream ? second.to_id : second.from_id) !== via) continue;
      const end = upstream ? second.from_id : second.to_id;
      if (end === id) continue;
      paths.push({ direction: upstream ? "upstream" : "downstream", via, end, first, second });
    }
  }
  return { direct, paths, byId };
}
