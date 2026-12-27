import { layoutFlow } from "./transmissionViewModel.js";

// Keep the original graph for full view. Reading view follows only actual traversal edges.
export function readingFlow(flow, branch, selectedId, expanded = false) {
  const { meta, edges, nodes } = flow;
  if (meta?.mode !== "traversal" || !meta.rootId) return flow;
  const full = () => flow.layout ? { ...layoutFlow(nodes, edges, flow.layout), meta } : flow;
  if (expanded) return full();
  const vertical = nodes[0]?.data.layoutDirection === "TB";
  const limit = vertical ? 2 : 4;
  const branches = new Set(meta.branches);
  const roots = edges.filter(e => e.source === meta.rootId || e.target === meta.rootId);
  const other = (edge, id) => edge.source === id ? edge.target : edge.source;
  const labels = new Map(nodes.map(n => [n.id, n.data.title]));
  const choices = [...new Set(roots.map(e => other(e, meta.rootId)))];
  const weights = new Map();
  for (const edge of edges) {
    if (!branches.has(edge.id)) continue;
    for (const id of [edge.source, edge.target]) weights.set(id, (weights.get(id) || 0) + 1);
  }
  const weight = id => weights.get(id) || 0;
  choices.sort((a, b) => weight(b) - weight(a));
  const pages = Math.ceil(choices.length / limit);
  const selected = edges.find(e => e.id === selectedId);
  const pinned = selected && roots.includes(selected) ? choices.indexOf(other(selected, meta.rootId)) : -1;
  const current = Math.floor((pinned >= 0 ? pinned : Math.max(0, choices.indexOf(branch))) / limit);
  const ids = new Set([meta.rootId, ...choices.slice(current * limit, (current + 1) * limit)]);
  const focused = roots.filter(e => ids.has(e.source) && ids.has(e.target));
  // One child per branch first, then fill the remaining places in traversal order.
  let frontier = [...ids].slice(1);
  while (frontier.length) {
    const candidates = frontier.map(id => edges.filter(e => branches.has(e.id) &&
      [e.source, e.target].includes(id) && !ids.has(other(e, id))));
    const next = [];
    for (let i = 0; next.length < limit && candidates.some(list => list[i]); i++) {
      for (const [j, list] of candidates.entries()) {
        if (!list[i] || next.length === limit) continue;
        const id = other(list[i], frontier[j]);
        if (ids.has(id)) continue;
        next.push(id);
        ids.add(id);
        focused.push(list[i]);
      }
    }
    frontier = next;
  }
  if (!focused.length || (selected && !focused.includes(selected))) return full();
  const width = vertical ? 174 : 194;
  const visible = nodes.filter(n => ids.has(n.id)).map(n => ({
    ...n, style: { width, height: 90 },
  }));
  return {
    ...layoutFlow(visible, focused, { direction: vertical ? "TB" : "LR", nodeWidth: width, nodeHeight: 90,
      nodeSep: vertical ? 18 : 26, rankSep: vertical ? 68 : 106 }),
    meta: { ...meta, focused: true, pages, page: current, shown: visible.length,
      choices: choices.map((id, i) => ({ id, name: labels.get(id), page: Math.floor(i / limit) })) },
  };
}
