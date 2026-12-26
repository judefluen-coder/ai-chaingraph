import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import ReactFlow, { Background, BaseEdge, ControlButton, Controls, getBezierPath, Handle, MarkerType, MiniMap, Position } from "reactflow";
import "reactflow/dist/style.css";
import { ArrowRight, ChevronLeft, ChevronRight, Crosshair, GitCompareArrows, ListTree, Route, X } from "lucide-react";
import { commercialTypes } from "../lib/commercial.js";
import { readingFlow } from "../lib/readingFlow.js";

const nodeTypes = { transmissionNode: TransmissionNode };
const edgeTypes = { branch: BranchEdge };
const HighlightContext = createContext(null);

// Place each label near the outer end of a fan, away from the common junction.
function BranchEdge(props) {
  const [path, x, y] = getBezierPath(props);
  const { sourceX, targetX, sourceY, targetY, sourcePosition, data } = props;
  const vertical = sourcePosition === Position.Bottom;
  const offset = data.incoming ? -0.32 : 0.32;
  return <BaseEdge {...props} path={path}
    labelX={vertical ? x + (targetX - sourceX) * offset : x}
    labelY={vertical ? y : y + (targetY - sourceY) * offset} />;
}

export function GraphViewport({
  flow: complete,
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
  onClearRelation,
  reading,
  onReading,
  collapsed,
  directoryOpen,
  copy,
}) {
  const flowInstanceRef = useRef(null);
  const fitFrameRef = useRef(null);
  const canvasRef = useRef(null);
  const { expanded = false, branch } = reading;
  const [hoverId, setHoverId] = useState(null);
  const [keyboardId, setKeyboardId] = useState(null);
  const [hoverEdge, setHoverEdge] = useState(null);
  const en = locale === "en";
  const overview = complete.meta?.mode === "overview";
  const traversal = complete.meta?.mode === "traversal";
  const flow = useMemo(() => readingFlow(complete, branch, activeRelationId, expanded),
    [complete, branch, expanded, activeRelationId]);
  const selected = flow.edges.find(edge => edge.id === activeRelationId || edge.data?.records?.some(r => r.id === activeRelationId));
  const steps = flow.meta?.mode === "path" ? flow.edges.filter(edge => !edge.data.mapping) : [];
  const stepIndex = Math.max(0, steps.indexOf(selected));
  const focus = flow.nodes.find(n => n.id === (keyboardId || hoverId))?.id;
  const anchor = (!keyboardId && flow.edges.find(edge => edge.id === hoverEdge)) || (!focus && selected);
  const highlighted = useMemo(() => {
    if (anchor) return new Set([anchor.source, anchor.target]);
    if (!focus) return null;
    const related = new Set([focus]);
    for (const edge of flow.edges) {
      if (edge.source === focus) related.add(edge.target);
      if (edge.target === focus) related.add(edge.source);
    }
    return related;
  }, [anchor, focus, flow.edges]);
  const renderedNodes = useMemo(() => flow.nodes.map(node => ({
    ...node,
    ariaLabel: [node.data.title, node.data.subtitle].join(" · "),
  })), [flow.nodes]);
  const isVertical = flow.nodes.some((node) => node.data?.layoutDirection === "TB");
  const fitViewOptions = useMemo(() => {
    const firstDepth = isVertical && flow.nodes.some(node => node.data.kind === "issuer") ? 0 : 1;
    const nodes = overview && isVertical ? flow.nodes.filter(n => n.position.y < 400)
      : selected && !network ? flow.nodes.filter(n => [selected.source, selected.target].includes(n.id))
      : flow.meta?.mode === "path" ? flow.nodes.slice(0, isVertical ? 2 : 3)
      : flow.meta?.focused ? flow.nodes.filter(n => n.id === flow.meta.rootId || n.data.depth <= firstDepth)
      : flow.meta?.rootId && !network && !flow.meta.focused && !expanded ? flow.nodes.filter(n => n.id === flow.meta.rootId)
      : undefined;
    const minZoom = expanded && !overview && !selected ? 0.02 : network || (isVertical && (traversal || selected)) ? 0.52 : 0.78;
    return { nodes, padding: 0.09, minZoom, maxZoom: 1.06 };
  }, [flow, isVertical, network, overview, selected, expanded, traversal]);
  const allViewOptions = useMemo(() => ({ padding: 0.1, minZoom: 0.02, maxZoom: 1.04 }), []);
  const renderedEdges = useMemo(() => {
    const names = new Map(flow.nodes.map((node) => [node.id, node.data?.title || node.id]));
    return flow.edges.map((edge) => {
      const canOpenEvidence = Boolean(edge.data?.relationId);
      const lit = anchor ? anchor === edge : focus && (edge.source === focus || edge.target === focus);
      const side = focus || flow.meta?.rootId;
      const tone = edge.className.includes("isCommercial") ? "isCommercial"
        : edge.target === side ? "isUpstream" : edge.source === side && !edge.data?.mapping ? "isDownstream" : "";
      const description = [names.get(edge.source) || edge.source, edge.label, names.get(edge.target) || edge.target].filter(Boolean).join(" · ");
      return {
        ...edge,
        type: network || flow.meta?.focused ? "branch" : edge.type,
        data: { ...edge.data, incoming: edge.target === flow.meta?.rootId },
        hidden: overview && !expanded && !edge.data.primary && !lit,
        label: (overview && edge.id !== hoverEdge) || (!network && !lit && flow.edges.length > 12) ? undefined : edge.label,
        ariaLabel: canOpenEvidence ? `${description} · ${copy.evidence}` : description,
        focusable: canOpenEvidence,
        className: [edge.className, tone, lit ? "isSelected" : highlighted ? "isDim" : ""].join(" "),
        markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: lit ? "#2355cf" : "#7486a2" },
      };
    });
  }, [flow, anchor, focus, highlighted, expanded, overview, network, copy.evidence, hoverEdge]);
  const hasPendingEdges = flow.edges.some((edge) => edge.data?.semanticReviewPending);

  function openFocusedEdge(event) {
    if (event.key === "Escape" && activeRelationId) {
      onClearRelation();
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    const nodeId = event.target.closest?.(".react-flow__node")?.getAttribute("data-id");
    if (nodeId) {
      event.preventDefault();
      event.stopPropagation();
      onSelect(nodeId);
      return;
    }
    // React Flow selects focused edges on these keys but does not invoke onEdgeClick.
    const edgeTestId = event.target.closest?.(".react-flow__edge")?.getAttribute("data-testid");
    const relationId = renderedEdges.find((edge) => edgeTestId === `rf__edge-${edge.id}`)?.data?.relationId;
    if (!relationId) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectRelation(relationId);
  }

  const fitGraph = useCallback((animate = false) => {
    if (!flowInstanceRef.current || flow.nodes.length === 0) return;
    if (fitFrameRef.current) cancelAnimationFrame(fitFrameRef.current);
    fitFrameRef.current = requestAnimationFrame(() => {
      const duration = animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 200 : 0;
      fitFrameRef.current = requestAnimationFrame(() => flowInstanceRef.current?.fitView({ ...fitViewOptions, duration }));
    });
  }, [fitViewOptions, flow.nodes.length]);

  useEffect(() => {
    fitGraph(Boolean(selected && !network));
  }, [fitGraph, selected, network, collapsed]);

  useEffect(() => {
    let lastHeight = canvasRef.current.clientHeight;
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.target.clientHeight;
      if (isVertical && height !== lastHeight) fitGraph();
      lastHeight = height;
    });
    observer.observe(canvasRef.current);
    return () => {
      observer.disconnect();
      if (fitFrameRef.current) cancelAnimationFrame(fitFrameRef.current);
    };
  }, [isVertical, fitGraph]);

  return (
    <section className={`txGraphViewport mode-${flow.meta?.mode}`} inert={directoryOpen ? "" : undefined}>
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

      {network ? <NetworkFilters value={network} update={onNetwork} meta={flow.meta} en={en} /> : <GraphStats meta={flow.meta} copy={copy}>
        {steps.length > 0 && <div className="txReadingTools txPathSteps">
          <button type="button" title={en ? "Previous step" : "上一段"} disabled={!stepIndex}
            onClick={() => onSelectRelation(steps[stepIndex - 1].id)}><ChevronLeft size={16} /></button>
          <button type="button" aria-live="polite" onClick={() => onSelectRelation(steps[stepIndex].id)}>
            {en ? "Evidence" : "逐段证据"} · {stepIndex + 1}/{steps.length}
          </button>
          <button type="button" title={en ? "Next step" : "下一段"} disabled={stepIndex === steps.length - 1}
            onClick={() => onSelectRelation(steps[stepIndex + 1].id)}><ChevronRight size={16} /></button>
        </div>}
        {(overview || traversal) && <div className="txReadingTools">
          {flow.meta?.focused && flow.meta.pages > 1 && <JumpMenu meta={flow.meta} en={en}
            label={en ? "Branch" : "定位分支"} onJump={next => { onClearRelation(); onReading({ expanded: false, branch: next.id }); }} />}
          <div className="txSegmented">
            {[false, true].map(all => <button type="button" key={String(all)}
              aria-pressed={expanded === all} className={expanded === all ? "isActive" : ""}
              onClick={() => { onReading({ expanded: all, branch }); onClearRelation(); }}>
              {all ? (en ? "All links" : "全部连线") : overview ? (en ? "Main links" : "主干关系") : (en ? "Focus" : "聚焦")}
            </button>)}
          </div>
        </div>}
      </GraphStats>}

      <div className="txGraphCanvas" ref={canvasRef} onKeyDownCapture={openFocusedEdge}
        onFocus={event => {
          const node = event.target.closest?.(".react-flow__node");
          if (node) setKeyboardId(node.dataset.id);
        }} onBlur={() => setKeyboardId(null)}>
        {flow.nodes.length === 0 && (
          <div className="txGraphEmpty">
            <Route size={24} strokeWidth={1.6} />
            <strong>{network ? (locale === "en" ? "No matching disclosures" : "暂无符合条件的披露") : copy.noPath}</strong>
          </div>
        )}
        <HighlightContext.Provider value={highlighted}>
        <ReactFlow
          key={`${flow.meta?.mode || "graph"}-${isVertical ? "vertical" : "horizontal"}`}
          nodes={renderedNodes}
          edges={renderedEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeMouseEnter={(_, node) => setHoverId(node.id)}
          onNodeMouseLeave={() => setHoverId(null)}
          onEdgeMouseEnter={(_, edge) => setHoverEdge(edge.id)}
          onEdgeMouseLeave={() => setHoverEdge(null)}
          onPaneClick={onClearRelation}
          onNodeClick={(_, node) => { setHoverId(null); onSelect(node.id); }}
          onEdgeClick={(_, edge) => {
            const relationId = edge.data?.relationId;
            if (relationId) { setHoverEdge(null); onSelectRelation(relationId); }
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
          minZoom={0.02}
          maxZoom={1.55}
          defaultEdgeOptions={{ markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15 } }}
        >
          <Background color="#d8dee8" gap={24} size={1} />
          <Controls position="bottom-left" showInteractive={false} fitViewOptions={allViewOptions}>
            <ControlButton title={en ? "Refocus" : "回到焦点"} aria-label={en ? "Refocus" : "回到焦点"} onClick={() => fitGraph(true)}><Crosshair /></ControlButton>
          </Controls>
          {isVertical && !network && <MiniMap position="bottom-right" style={{ width: 76, height: 48 }} pannable zoomable ariaLabel={copy.graphMiniMap} maskColor="rgba(61, 89, 148, 0.18)" />}
        </ReactFlow>
        </HighlightContext.Provider>
        <div className="txGraphLegend" aria-label={copy.factDirection}>
          {network ? <span>{network.depth === 2
            ? (locale === "en" ? "Separate disclosures, not a direct deal" : "两段独立披露，不代表首尾交易")
            : (locale === "en" ? "Adoption and listings are not orders" : "采用、合作与名录不等于订单")}</span>
            : <><span><i className="isFact" />{copy.factDirection}</span>
              {!overview && <span><i className="isCross" />{copy.crossChain}</span>}</>}
          {hasPendingEdges && <span><i className="isPending" />{copy.semanticReviewPending}</span>}
          {flow.meta?.mode === "shock" && <span><i className="isConditional" />{copy.conditionalLayer}</span>}
        </div>
      </div>
    </section>
  );
}

function JumpMenu({ meta, onJump, label, en }) {
  return <select className="txJump" aria-label={label} title={label} value="" onChange={e => onJump(meta.choices[e.target.selectedIndex - 1])}>
    <option value="" disabled>{label} · {meta.page + 1}/{meta.pages}</option>
    {meta.choices.map((choice, index) => <option key={index} value={index}>
      {choice.name} · {en ? "p." : "页"}{choice.page + 1}
    </option>)}
  </select>;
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
        .map(k => <option value={k} key={k}>{types[k][en ? 1 : 0]}{meta.counts[k] ? " · " + meta.counts[k] : ""}</option>)}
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
    <span aria-live="polite">{value.depth === 2 ? total + (en ? " paths" : " 条路径")
      : en ? meta.peers + " peers · " + total + " records" : meta.peers + " 家公司 · " + total + " 条披露"}</span>
    {pages > 1 && <div>
      <button type="button" title={en ? "Previous" : "上一页"} disabled={!page} onClick={() => change({ page: page - 1 })}><ChevronLeft size={16} /></button>
      <JumpMenu meta={meta} label={en ? "Jump" : "直达"} en={en} onJump={next => update({ ...value, page: next.page }, next.id)} />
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

function GraphStats({ meta, copy, children }) {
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
  if (items.length === 0) return <div />;
  return (
    <div className="txGraphStats">
      {items.map(([label, value]) => <span key={label} title={label === copy.scopeCompanies ? copy.scopeCompaniesHelp : undefined}><strong>{Number(value || 0).toLocaleString()}</strong>{label}</span>)}
      {!meta.focused && meta.hidden_node_count > 0 && <em>{copy.visibleLimit} · +{meta.hidden_node_count}</em>}
      {children}
    </div>
  );
}

function TransmissionNode({ id, data }) {
  const vertical = data.layoutDirection === "TB";
  const highlighted = useContext(HighlightContext);
  const emphasis = !highlighted ? "" : highlighted.has(id) ? " isLit" : " isDim";
  return (
    <div className={"txNodeBody" + emphasis} title={data.title} data-column={data.column}>
      {data.kind === "chain" ? Object.values(Position).map(position => <Handle key={position} id={position} type="target" position={position} />)
        : <Handle type="target" position={vertical ? Position.Top : Position.Left} />}
      <div className="txNodeEyebrow">
        <span>{data.eyebrow}</span>
        {data.external && <em>{data.chainLabel}</em>}
      </div>
      <strong>{data.title}</strong>
      <small>{data.subtitle}</small>
      {data.conditionalEffect && <b>{data.conditionalEffect}</b>}
      {data.kind === "chain" ? Object.values(Position).map(position => <Handle key={position} id={position} type="source" position={position} />)
        : <Handle type="source" position={vertical ? Position.Bottom : Position.Right} />}
    </div>
  );
}
