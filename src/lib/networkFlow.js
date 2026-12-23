import { commercialNetwork, commercialTypes } from "./commercial.js";
import { formatSecurityCode, issuerMatchesMarket, layoutFlow, localize } from "./transmissionViewModel.js";

export function networkFlow(graph, index, root, network, market, direction, locale) {
  const en = locale === "en";
  const paths = network.depth === 2;
  if (paths) direction = "TB";
  const vertical = direction === "TB";
  const rows = commercialNetwork(graph, root, { ...network, matches: id => issuerMatchesMarket(id, market, index) });
  // Keep parallel disclosures on one clickable edge. A path page always shows both legs.
  const groups = new Map();
  for (const { first, second } of rows) {
    const key = paths ? first.id + "|" + second.id : first.from_id + "|" + first.to_id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(first);
    if (second) groups.get(key).push(second);
  }
  const size = paths ? 1 : vertical ? 2 : 5;
  const pages = Math.ceil(groups.size / size);
  const page = Math.min(network.page, Math.max(0, pages - 1));
  const slice = [...groups.values()].slice(page * size, (page + 1) * size);
  const edges = (paths ? slice.flat().map(r => [r]) : slice).map(group => {
    const [r] = group;
    const label = commercialTypes[r.type][en ? 1 : 0];
    return { id: r.id, source: r.from_id, target: r.to_id,
      label: group.length > 1 ? label + " +" + (group.length - 1) : label,
      className: ["supply", "contract"].includes(r.type) ? "txFlowEdge isPath" : "txFlowEdge isMapping",
      data: { relationId: r.id, records: group } };
  });
  const nodes = [...new Set(edges.flatMap(e => [e.source, e.target]))].map(id => ({
    id, type: "transmissionNode",
    className: "txFlowNode txIssuerNode" + (id === root ? " isSelected" : ""),
    data: { title: localize(index.entitiesById.get(id), "name", locale), layoutDirection: direction,
      eyebrow: id === root ? (en ? "Focus" : "当前公司") : (en ? "Counterparty" : "关联公司"),
      subtitle: (index.securitiesByIssuer.get(id) || []).map(formatSecurityCode).join(" · ") },
  }));
  return { ...layoutFlow(nodes, edges, { direction, nodeWidth: 220, nodeHeight: 92, nodeSep: 28, rankSep: vertical ? 66 : 142 }),
    meta: { mode: "network", page, pages, total: rows.length } };
}
