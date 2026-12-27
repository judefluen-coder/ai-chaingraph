import { commercialNetwork, commercialTypes } from "./commercial.js";
import { formatSecurityCode, issuerMatchesMarket, layoutFlow, localize } from "./transmissionViewModel.js";

export function networkFlow(graph, index, root, network, market, direction, locale, selectedId) {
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
  const pairs = [...groups.values()];
  // A shared disclosure must stay visible when the recipient has a different page size.
  const pinned = !paths && selectedId ? pairs.findIndex(pair => pair.some(r => r.id === selectedId)) : -1;
  const page = pinned >= 0 ? Math.floor(pinned / size) : Math.min(network.page || 0, Math.max(0, pages - 1));
  const slice = pairs.slice(page * size, (page + 1) * size);
  const edges = (paths ? slice.flat().map(r => [r]) : slice).map(group => {
    const [r] = group;
    const types = new Set(group.map(row => row.type));
    const label = types.size > 1 ? (en ? types.size + " types" : types.size + " 类关系") : commercialTypes[r.type][en ? 1 : 0];
    const trade = group.every(row => ["supply", "contract"].includes(row.type));
    return { id: r.id, source: r.from_id, target: r.to_id,
      label: group.length > 1 ? label + (en ? " · " + group.length : " · " + group.length + " 条") : label,
      className: trade ? "txFlowEdge isPath" : "txFlowEdge isCommercial",
      data: { relationId: r.id, records: group } };
  });
  const nodes = [...new Set(edges.flatMap(e => [e.source, e.target]))].map(id => ({
    id, type: "transmissionNode",
    className: "txFlowNode txIssuerNode" + (id === root ? " isSelected" : ""),
    data: { title: localize(index.entitiesById.get(id), "name", locale), layoutDirection: direction,
      eyebrow: id === root ? (en ? "Focus" : "当前公司") : (en ? "Counterparty" : "关联公司"),
      subtitle: (index.securitiesByIssuer.get(id) || []).map(formatSecurityCode).join(" · ") },
  }));
  const counts = {};
  if (!paths) {
    for (const { first } of commercialNetwork(graph, root, { ...network, type: "all", matches: id => issuerMatchesMarket(id, market, index) })) {
      counts[first.type] = (counts[first.type] || 0) + 1;
    }
  }
  const width = vertical && !paths ? 176 : 196;
  for (const node of nodes) node.style = { width, height: 86 };
  return { ...layoutFlow(nodes, edges, { direction, nodeWidth: width, nodeHeight: 86, nodeSep: 22, rankSep: vertical ? 68 : 154 }),
    meta: { mode: "network", rootId: root, page, pages, total: rows.length, counts,
      peers: new Set(rows.map(r => r.end)).size,
      choices: pairs.map(([first, second], i) => {
        const forward = first.from_id === root;
        const peer = forward ? first.to_id : first.from_id;
        const name = id => localize(index.entitiesById.get(id), "name", locale);
        const label = second && paths ? [peer, forward ? second.to_id : second.from_id].map(name).join(" / ") : name(peer);
        return { id: first.id, page: Math.floor(i / size), name: label };
      }) } };
}
