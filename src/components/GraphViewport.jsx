import { useCallback, useEffect, useMemo, useRef } from "react";
import ReactFlow, { Background, Controls, Handle, MarkerType, MiniMap, Position } from "reactflow";
import "reactflow/dist/style.css";
import { ArrowRight, ChevronLeft, ChevronRight, GitCompareArrows, ListTree, Route, X } from "lucide-react";
import { commercialTypes } from "../lib/commercial.js";

const nodeTypes = { transmissionNode: TransmissionNode };

export function GraphViewport({
  flow,
  title,
  subtitle,
  breadcrumbs,
  statusLabel,
  refreshStatus,
  onOpenUpdates,
  showMobileDirectoryToggle,
  onOpenMobileDirectory,
  queryControls,
  network,
  onNetwork,
  locale,
  activeRelationId,
  onSelect,
  onSelectRelation,
  directoryOpen,
  copy,
}) {
  const flowInstanceRef = useRef(null);
  const fitFrameRef = useRef(null);
  const isVertical = flow.nodes.some((node) => node.data?.layoutDirection === "TB");
  const fitViewOptions = useMemo(() => ({ padding: network ? 0.08 : isVertical ? 0.1 : 0.16,
    minZoom: isVertical && !network ? 0.58 : 0.2, maxZoom: 1.04 }), [isVertical, network]);
  const allViewOptions = useMemo(() => ({ padding: 0.1, minZoom: 0.16, maxZoom: 1.04 }), []);
  const renderedEdges = useMemo(() => {
    const names = new Map(flow.nodes.map((node) => [node.id, node.data?.title || node.id]));
    return flow.edges.map((edge) => {
      const canOpenEvidence = Boolean(edge.data?.relationId);
      const description = [names.get(edge.source) || edge.source, edge.label, names.get(edge.target) || edge.target].filter(Boolean).join(" · ");
      return {
        ...edge,
        ariaLabel: canOpenEvidence ? `${description} · ${copy.evidence}` : description,
        focusable: canOpenEvidence,
        className: `${edge.className || ""}${edge.id === activeRelationId || edge.data?.records?.some(r => r.id === activeRelationId) ? " isSelected" : ""}`.trim(),
        markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15 },
      };
    });
  }, [flow.edges, flow.nodes, activeRelationId, copy.evidence]);
  const hasPendingEdges = flow.edges.some((edge) => edge.data?.semanticReviewPending);

  function openFocusedEdge(event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    // React Flow selects focused edges on these keys but does not invoke onEdgeClick.
    const edgeTestId = event.target.closest?.(".react-flow__edge")?.getAttribute("data-testid");
    const relationId = renderedEdges.find((edge) => edgeTestId === `rf__edge-${edge.id}`)?.data?.relationId;
    if (!relationId) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectRelation(relationId);
  }

  const fitGraph = useCallback(() => {
    if (!flowInstanceRef.current || flow.nodes.length === 0) return;
    if (fitFrameRef.current) cancelAnimationFrame(fitFrameRef.current);
    fitFrameRef.current = requestAnimationFrame(() => {
      fitFrameRef.current = requestAnimationFrame(() => flowInstanceRef.current?.fitView(fitViewOptions));
    });
  }, [fitViewOptions, flow.nodes.length]);

  useEffect(() => {
    fitGraph();
  }, [fitGraph, flow.nodes, flow.meta?.mode]);

  useEffect(() => {
    return () => {
      if (fitFrameRef.current) cancelAnimationFrame(fitFrameRef.current);
    };
  }, []);

  return (
    <section className="txGraphViewport" inert={directoryOpen ? "" : undefined}>
      <header className="txGraphHeader">
        <div className="txGraphHeading">
          <div className="txGraphContext">
            <span>{copy.graphEyebrow}</span>
            {statusLabel && <em>{statusLabel}</em>}
            {refreshStatus && refreshStatus.state !== "current" && (
              <button type="button" className="txRefreshWarning" onClick={onOpenUpdates}>
                {refreshStatus?.state === "stale" ? copy.reviewOverdue : copy.reviewUnknown} · {refreshStatus?.checkedDate || "-"}
              </button>
            )}
          </div>
          {breadcrumbs?.length > 0 && (
            <div className="txBreadcrumbs" aria-label={copy.industryPosition}>
              {breadcrumbs.map((item, index) => (
                <span key={`${item}-${index}`}>{index > 0 && <ArrowRight size={12} strokeWidth={1.8} />}{item}</span>
              ))}
            </div>
          )}
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {showMobileDirectoryToggle && (
            <button type="button" className="txMobileDirectoryButton" onClick={onOpenMobileDirectory}>
              <ListTree size={15} strokeWidth={1.8} />{copy.browseDirectory}
            </button>
          )}
        </div>
        {onNetwork && <div className="txSegmented txNetworkSwitch">
          <button type="button" aria-pressed={!network} className={!network ? "isActive" : ""} onClick={() => onNetwork(null)}>{locale === "en" ? "Industry" : "产业图"}</button>
          <button type="button" aria-pressed={!!network} className={network ? "isActive" : ""}
            onClick={() => onNetwork({ type: "all", direction: "both", depth: 1, page: 0 })}>{locale === "en" ? "Business" : "商业图"}</button>
        </div>}
        <GraphQueryControls controls={queryControls} copy={copy} />
      </header>

      {network ? <NetworkFilters value={network} update={onNetwork} meta={flow.meta} en={locale === "en"} /> : <GraphStats meta={flow.meta} copy={copy} />}

      <div className="txGraphCanvas" onKeyDownCapture={openFocusedEdge}>
        {flow.nodes.length === 0 && (
          <div className="txGraphEmpty">
            <Route size={24} strokeWidth={1.6} />
            <strong>{network ? (locale === "en" ? "No matching disclosures" : "暂无符合条件的披露") : copy.noPath}</strong>
          </div>
        )}
        <ReactFlow
          key={`${flow.meta?.mode || "graph"}-${isVertical ? "vertical" : "horizontal"}`}
          nodes={flow.nodes}
          edges={renderedEdges}
          nodeTypes={nodeTypes}
          onNodeClick={(_, node) => onSelect(node.id)}
          onEdgeClick={(_, edge) => {
            const relationId = edge.data?.relationId;
            if (relationId) onSelectRelation(relationId);
          }}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesFocusable
          fitView
          fitViewOptions={fitViewOptions}
          onInit={(instance) => {
            flowInstanceRef.current = instance;
            fitGraph();
          }}
          minZoom={0.16}
          maxZoom={1.55}
          onlyRenderVisibleElements
          defaultEdgeOptions={{ markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15 } }}
        >
          <Background color="#d8dee8" gap={24} size={1} />
          <Controls position="bottom-left" showInteractive={false} fitViewOptions={allViewOptions} />
          {isVertical && !network && <MiniMap position="top-right" style={{ width: 112, height: 84 }} pannable zoomable ariaLabel={copy.graphMiniMap} maskColor="rgba(61, 89, 148, 0.18)" />}
        </ReactFlow>
        <div className="txGraphLegend" aria-label={copy.factDirection}>
          {network ? <span>{network.depth === 2
            ? (locale === "en" ? "Separate disclosures, not a direct deal" : "两段独立披露，不代表首尾交易")
            : (locale === "en" ? "Adoption and listings are not orders" : "采用、合作与名录不等于订单")}</span>
            : <><span><i className="isFact" />{copy.factDirection}</span>
              <span><i className="isCross" />{copy.crossChain}</span></>}
          {hasPendingEdges && <span><i className="isPending" />{copy.semanticReviewPending}</span>}
          {flow.meta?.mode === "shock" && <span><i className="isConditional" />{copy.conditionalLayer}</span>}
        </div>
      </div>
    </section>
  );
}

function NetworkFilters({ value, update, meta, en }) {
  const { page, pages, total } = meta;
  const change = patch => update({ ...value, page: 0, ...patch });
  const types = { all: [value.depth === 2 ? "供货及协议" : "全部关系", value.depth === 2 ? "Trades" : "All links"],
    trade: ["供货及协议", "Trades"], ...commercialTypes };
  return <div className="txNetworkFilters">
    <div className="txSegmented">
      {[1, 2].map(depth => <button type="button" key={depth} className={depth === value.depth ? "isActive" : ""}
        aria-pressed={depth === value.depth} onClick={() => change({ depth, type: "all" })}>
        {en ? (depth === 1 ? "Direct" : "2 hops") : (depth === 1 ? "一级" : "两级")}</button>)}
    </div>
    <select aria-label={en ? "Link type" : "商业类型"} value={value.type} onChange={e => change({ type: e.target.value })}>
      {Object.keys(types).filter(k => k !== "product" && (value.depth === 1 || ["all", "supply", "contract"].includes(k)))
        .map(k => <option value={k} key={k}>{types[k][en ? 1 : 0]}</option>)}
    </select>
    <select aria-label={en ? "Arrow direction" : "商业方向"} value={value.direction} onChange={e => change({ direction: e.target.value })}>
      <option value="both">{en ? "Both" : "双向"}</option>
      <option value="upstream">{en ? "Inbound" : "流入"}</option>
      <option value="downstream">{en ? "Outbound" : "流出"}</option>
    </select>
    <select aria-label={en ? "Evidence" : "披露来源"} value={value.confirmation || "all"} onChange={e => change({ confirmation: e.target.value })}>
      <option value="all">{en ? "All sources" : "全部来源"}</option>
      <option value="single">{en ? "One side" : "单方披露"}</option>
      <option value="both">{en ? "Both / joint" : "双方发布"}</option>
      <option value="independent">{en ? "Independent" : "双方独立"}</option>
    </select>
    <span>{total} {en ? "records" : "条"}</span>
    {pages > 1 && <div>
      <button type="button" title={en ? "Previous" : "上一页"} disabled={!page} onClick={() => change({ page: page - 1 })}><ChevronLeft size={16} /></button>
      {page + 1}/{pages}
      <button type="button" title={en ? "Next" : "下一页"} disabled={page >= pages - 1} onClick={() => change({ page: page + 1 })}><ChevronRight size={16} /></button>
    </div>}
  </div>;
}

function GraphQueryControls({ controls, copy }) {
  if (!controls) return null;
  return (
    <div className="txGraphControls">
      {controls.path && (
        <div className="txPathStatus">
          <Route size={16} strokeWidth={1.8} />
          <span><small>{copy.pathStart}</small><strong>{controls.path.startLabel}</strong></span>
          <ArrowRight size={15} strokeWidth={1.8} />
          <span><small>{copy.pathTarget}</small><strong>{controls.path.targetLabel || copy.awaitingTarget}</strong></span>
          <button type="button" aria-label={copy.cancelPath} title={copy.cancelPath} onClick={controls.path.onCancel}>
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
      )}
      {controls.shock && (
        <div className="txShockStatus">
          <GitCompareArrows size={16} strokeWidth={1.8} />
          <span>{controls.shock.label}</span>
          <button type="button" aria-label={copy.clearEvent} title={copy.clearEvent} onClick={controls.shock.onClear}>
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
      )}
      {controls.showDirection && (
        <div className="txControlGroup">
          <span>{copy.traversalDirection}</span>
          <div className="txSegmented">
            {[
              ["upstream", copy.upstream],
              ["downstream", copy.downstream],
              ["both", copy.both],
            ].map(([value, label]) => (
              <button key={value} type="button" className={controls.direction === value ? "isActive" : ""} aria-pressed={controls.direction === value} onClick={() => controls.onDirectionChange(value)}>{label}</button>
            ))}
          </div>
        </div>
      )}
      {controls.showDepth && (
        <div className="txControlGroup">
          <span>{copy.traversalDepth}</span>
          <div className="txSegmented">
            {[
              [1, copy.direct],
              [3, copy.threeHops],
              [5, copy.fiveHops],
            ].map(([value, label]) => (
              <button key={value} type="button" className={controls.depth === value ? "isActive" : ""} aria-pressed={controls.depth === value} onClick={() => controls.onDepthChange(value)}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GraphStats({ meta, copy }) {
  if (!meta) return null;
  let items = [];
  if (meta.mode === "overview") {
    items = [[copy.domains, meta.domain_count], [copy.chains, meta.chain_count], [copy.relations, meta.dependency_relation_count]];
  } else if (meta.mode === "chain") {
    items = [[copy.elements, meta.element_count], [copy.relations, meta.relation_count], [copy.crossChain, meta.cross_chain_relation_count], [copy.companies, meta.issuer_count]];
  } else if (meta.mode === "path") {
    items = meta.found ? [[copy.pathHops, meta.hops], [copy.crossChainHops, meta.cross_chain_hops]] : [];
  } else {
    items = [[copy.directNodes, meta.direct_element_count], [copy.indirectNodes, meta.indirect_element_count], [copy.chains, meta.chain_count], [copy.scopeCompanies, meta.issuer_count]];
  }
  if (items.length === 0) return null;
  return (
    <div className="txGraphStats">
      {items.map(([label, value]) => <span key={label} title={label === copy.scopeCompanies ? copy.scopeCompaniesHelp : undefined}><strong>{Number(value || 0).toLocaleString()}</strong>{label}</span>)}
      {meta.hidden_node_count > 0 && <em>{copy.visibleLimit} · +{meta.hidden_node_count}</em>}
    </div>
  );
}

function TransmissionNode({ data }) {
  const vertical = data.layoutDirection === "TB";
  return (
    <div className="txNodeBody">
      <Handle type="target" position={vertical ? Position.Top : Position.Left} />
      <div className="txNodeEyebrow">
        <span>{data.eyebrow}</span>
        {data.external && <em>{data.chainLabel}</em>}
      </div>
      <strong>{data.title}</strong>
      <small>{data.subtitle}</small>
      {data.conditionalEffect && <b>{data.conditionalEffect}</b>}
      <Handle type="source" position={vertical ? Position.Bottom : Position.Right} />
    </div>
  );
}
