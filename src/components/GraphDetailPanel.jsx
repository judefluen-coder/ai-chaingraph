import { useEffect, useRef, useState } from "react";
import { HistoryDetails } from "./HistoryDetails.jsx";
import { historyCopy } from "../lib/releaseHistory.js";
import { isSemanticReviewPending } from "../lib/semanticReview.js";
import { CommercialSection } from "./CommercialSection.jsx";
import { loadEvidence } from "../data/loadGraphData.js";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  ExternalLink,
  FileText,
  GitCompareArrows,
  Route,
  Star,
  X,
} from "lucide-react";
import {
  formatSecurityCode,
  getEntityTypeLabel,
  getRelationLabel,
  getStageLabel,
  localize,
} from "../lib/transmissionViewModel.js";

const eventOptions = [
  ["price_up", "eventPriceUp"],
  ["price_down", "eventPriceDown"],
  ["supply_up", "eventSupplyUp"],
  ["supply_down", "eventSupplyDown"],
  ["demand_up", "eventDemandUp"],
  ["demand_down", "eventDemandDown"],
  ["capacity_up", "eventCapacityUp"],
  ["capacity_down", "eventCapacityDown"],
  ["policy_change", "eventPolicy"],
  ["technology_shift", "eventTechnology"],
];

export function GraphDetailPanel({
  detail,
  relationDetail,
  relationHistory,
  companyHistory,
  profile,
  historyLoading,
  graph,
  commercialId,
  commercialGroup,
  market,
  historyUnavailable,
  onRetryHistory,
  locale,
  copy,
  dataRefresh,
  refreshStatus,
  onOpenUpdates,
  pathStartId,
  shockOverlay,
  watchRecord,
  onToggleWatchlist,
  onCompare,
  onUpdateWatchlist,
  onSelectEntity,
  onSelectRelation,
  onExploreDirection,
  onSetPathStart,
  onRunShock,
  onClearShock,
  onClose,
  interactive,
}) {
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const toggleLabel = minimized ? (locale === "en" ? "Expand details" : "展开详情") : (locale === "en" ? "Minimize details" : "收起详情");
  const [eventType, setEventType] = useState("demand_up");
  const panelRef = useRef(null);
  const headingRef = useRef(null);
  const evidenceRef = useRef(null);

  useEffect(() => {
    setMinimized(false);
  }, [detail?.entity?.id, commercialId, pathStartId]);

  useEffect(() => {
    setShowAllCompanies(false);
  }, [detail?.entity?.id]);

  useEffect(() => {
    if (!interactive || relationDetail) return;
    if (panelRef.current) panelRef.current.scrollTop = 0;
    headingRef.current?.focus({ preventScroll: true });
  }, [detail?.entity?.id, interactive, relationDetail?.relation.id]);

  useEffect(() => {
    if (minimized || (!relationDetail && !commercialId)) return;
    const panel = panelRef.current;
    const heading = evidenceRef.current;
    if (!panel || !heading) return;
    heading.focus({ preventScroll: true });
    const panelBounds = panel.getBoundingClientRect();
    const headingBounds = heading.getBoundingClientRect();
    const headerHeight = panel.querySelector(".txDetailHeader")?.getBoundingClientRect().height || 0;
    const top = panel.scrollTop + headingBounds.top - panelBounds.top - headerHeight - 12;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    panel.scrollTo({ top, behavior });
  }, [relationDetail?.relation.id, commercialId, minimized]);

  if (!detail) return null;
  const { entity } = detail;
  const securities = detail.kind === "issuer" ? detail.securities : [];
  const codes = securities.map(formatSecurityCode).filter(Boolean).join(" · ");

  return (
    <aside ref={panelRef} className={`txDetailPanel${minimized ? " isMinimized" : ""}${commercialId ? " hasEvidence" : ""}`} aria-label={copy.industryPosition}>
      <header className="txDetailHeader txEvidenceHeader">
        <div>
          <span>{getEntityTypeLabel(entity.entity_type, locale)}</span>
          <h2 ref={headingRef} tabIndex={-1}>{localize(entity, "name", locale)}</h2>
          {codes && <small>{codes}</small>}
          <button type="button" className={`txDetailFreshness ${refreshStatus?.state === "stale" ? "isStale" : ""}`} onClick={onOpenUpdates}>
            <span>{copy.checkedOn} <strong>{refreshStatus?.checkedDate || "-"}</strong></span>
            <span>{copy.sourceCutoff} <strong>{dataRefresh?.source_cutoff_date || "-"}</strong></span>
            {refreshStatus?.state !== "current" && <em>{refreshStatus?.state === "stale" ? copy.reviewOverdue : copy.reviewUnknown}</em>}
          </button>
        </div>
        <button type="button" className="txIconButton txMinimize" aria-label={toggleLabel} title={toggleLabel}
          aria-expanded={!minimized} onClick={() => setMinimized(value => !value)}>
          {minimized ? <ChevronsUp size={20} /> : <ChevronsDown size={20} />}
        </button>
        <button type="button" className="txIconButton" aria-label={copy.closeDetails} title={copy.closeDetails} onClick={onClose}>
          <X size={18} strokeWidth={1.8} />
        </button>
      </header>

      <div className="txDetailActions">
        {detail.kind === "issuer" && <button type="button" onClick={onCompare}><GitCompareArrows size={16} />{locale === "en" ? "Compare" : "公司对比"}</button>}
        {detail.kind === "issuer" && (
          <button type="button" className={watchRecord ? "isActive" : ""} aria-pressed={Boolean(watchRecord)} onClick={onToggleWatchlist}>
            <Star size={16} strokeWidth={1.8} fill={watchRecord ? "currentColor" : "none"} />
            {watchRecord ? copy.watching : copy.addToWatchlist}
          </button>
        )}
        {detail.kind === "element" && (
          <>
            <button type="button" onClick={() => onExploreDirection("upstream")}><ArrowDownLeft size={16} strokeWidth={1.8} />{copy.upstream}</button>
            <button type="button" onClick={() => onExploreDirection("downstream")}><ArrowUpRight size={16} strokeWidth={1.8} />{copy.downstream}</button>
          </>
        )}
        <button type="button" className={pathStartId === entity.id ? "isActive" : ""} onClick={() => onSetPathStart(entity.id)}>
          <Route size={16} strokeWidth={1.8} />{copy.setPathStart}
        </button>
      </div>

      {detail.kind !== "issuer" && detail.context && <ContextSection detail={detail} locale={locale} copy={copy} onSelect={onSelectEntity} />}
      {relationDetail && <RelationEvidence key={relationDetail.relation.id} headingRef={evidenceRef} detail={relationDetail} locale={locale} copy={copy} events={relationHistory} loading={historyLoading} unavailable={historyUnavailable} onRetry={onRetryHistory} onSelectRelation={onSelectRelation} />}

      {graph?.commercial && <CommercialSection key={entity.id + ":" + commercialId} graph={graph}
        entity={entity} market={market} selectedId={commercialId} groupRecords={commercialGroup}
        headingRef={evidenceRef} locale={locale} onSelect={onSelectEntity} onRecord={onSelectRelation} />}
      {detail.kind === "issuer" ? (
        <IssuerPositions
          detail={detail}
          locale={locale}
          copy={copy}
          onSelectEntity={onSelectEntity}
          onSelectRelation={onSelectRelation}
        />
      ) : (
        <>
          <DirectRelations
            detail={detail}
            locale={locale}
            copy={copy}
            onSelectEntity={onSelectEntity}
            onSelectRelation={onSelectRelation}
          />
          <RelatedCompanies
            items={detail.relatedIssuers}
            showAll={showAllCompanies}
            onToggle={() => setShowAllCompanies((value) => !value)}
            onSelect={onSelectEntity}
            locale={locale}
            copy={copy}
          />
        </>
      )}

      {detail.kind === "issuer" && profile && (
        <CompanyBrief key={profile.issuer_id} profile={profile} locale={locale} onSelectRelation={onSelectRelation} />
      )}

      {detail.kind === "issuer" && watchRecord && (
        <ResearchNote key={watchRecord.issuer_id} record={watchRecord} copy={copy} onUpdate={onUpdateWatchlist} events={companyHistory} locale={locale} loading={historyLoading} unavailable={historyUnavailable} onRetry={onRetryHistory} onSelectRelation={onSelectRelation} />
      )}

      <details className="txConditionalSection" open={Boolean(shockOverlay)}>
        <summary><GitCompareArrows size={16} strokeWidth={1.8} />{copy.conditionalTransmission}</summary>
        <div>
          <label>
            <span>{copy.eventType}</span>
            <select value={eventType} onChange={(event) => setEventType(event.target.value)}>
              {eventOptions.map(([value, key]) => <option key={value} value={value}>{copy[key]}</option>)}
            </select>
          </label>
          <button type="button" className="txPrimaryButton" onClick={() => onRunShock(eventType)}>{copy.runEvent}</button>
          <p>{copy.eventDisclaimer}</p>
          {shockOverlay && (
            <div className="txImpactSummary">
              <span><strong>{shockOverlay.conditional_impacts.length.toLocaleString()}</strong>{copy.impactElements}</span>
              <span><strong>{shockOverlay.impacted_issuers.length.toLocaleString()}</strong>{copy.impactCompanies}</span>
              <button type="button" onClick={onClearShock}>{copy.clearEvent}</button>
            </div>
          )}
        </div>
      </details>
    </aside>
  );
}

function ContextSection({ detail, locale, copy, onSelect }) {
  const { context, parentElement, subElements } = detail;
  const links = parentElement ? [parentElement] : subElements;
  const parts = [context.domain, context.chain, context.segment].filter(Boolean);
  return (
    <section className="txDetailSection txContextSection">
      <h3>{copy.industryPosition}</h3>
      <div className="txContextPath">
        {parts.map((item, index) => (
          <span key={item.id}>{index > 0 && <ChevronRight size={13} strokeWidth={1.8} />}{localize(item, "name", locale)}</span>
        ))}
      </div>
      {context.stage && <em>{getStageLabel(context.stage, locale)}</em>}
      {links.length > 0 && <div className="txSubElements">
        <strong>{parentElement ? (locale === "en" ? "Parent" : "所属节点") : (locale === "en" ? "Subnodes" : "细分节点")}</strong>
        {links.map(item => <button key={item.id} type="button" onClick={() => onSelect(item.id)}>
          {localize(item, "name", locale)}
        </button>)}
      </div>}
    </section>
  );
}

function RelationEvidence({ headingRef, detail, locale, copy, events, loading, unavailable, onRetry, onSelectRelation }) {
  const { relation, from, to, chunk, updatedAt } = detail;
  const [rows, setRows] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (chunk == null) return;
    let active = true;
    loadEvidence(chunk, relation.id, updatedAt).then(data => {
      if (active) setRows(data);
    }).catch(() => { if (active) setRows([]); });
    return () => { active = false; };
  }, [chunk, relation.id, updatedAt, attempt]);
  const evidence = chunk == null ? detail.evidence : rows;
  const text = historyCopy(locale);
  const summary = localize(relation, "relation_summary", locale);
  const pendingSemanticReview = isSemanticReviewPending(relation);
  const sourceLevel = relation.evidence_level === "L1" ? copy.evidenceL1 : relation.evidence_level === "L2" ? copy.evidenceL2 : copy.industryReference;
  return (
    <section className="txDetailSection txEvidenceSection">
      <div className="txSectionHeading">
        <h3 ref={headingRef} tabIndex={-1}>{copy.evidence}</h3>
        <EvidenceBadge relation={relation} copy={copy} />
      </div>
      <div className="txSelectedRelation">
        <strong>{localize(from, "name", locale)}</strong>
        <span>{getRelationLabel(relation.relation_type, locale)}<ChevronRight size={13} strokeWidth={1.8} /></span>
        <strong>{localize(to, "name", locale)}</strong>
      </div>
      {pendingSemanticReview && <p className="txReviewReason" role="status"><strong>{copy.semanticReviewPending}：</strong> {copy.semanticReviewNotice} {sourceLevel}</p>}
      {relation.attributes?.review_reason && <p className="txReviewReason"><strong>{copy.reviewReason}</strong> {locale === "en" ? relation.attributes.review_reason_en || relation.attributes.review_reason : relation.attributes.review_reason}</p>}
      {relation.lifecycle_status && relation.lifecycle_status !== "active" && <p className="txHistoricalStatus" role="status">{text[relation.lifecycle_status] || relation.lifecycle_status} · {text.archived}
        {relation.withdrawal_reason && <span> {locale === "en" ? relation.withdrawal_reason_en || relation.withdrawal_reason : relation.withdrawal_reason}</span>}
        {relation.replacement_reason && <span> {locale === "en" ? relation.replacement_reason_en || relation.replacement_reason : relation.replacement_reason}</span>}
        {relation.replacement_relation_id && <button type="button" onClick={() => onSelectRelation(relation.replacement_relation_id)}>{text.replacement}</button>}
      </p>}
      {summary && <p className="txRelationSummary">{summary}</p>}
      <div className="txEvidenceList">
        {!evidence ? <span className="txEmptyText">{locale === "en" ? "Loading evidence…" : "正在读取证据…"}</span>
          : chunk != null && !evidence.length ? <button type="button" onClick={() => { setRows(null); setAttempt(n => n + 1); }}>
            {locale === "en" ? "Retry loading evidence" : "重新加载证据"}
          </button>
          : evidence.length === 0 ? <span className="txEmptyText">{copy.noEvidence}</span> : evidence.map(({ claim, source }) => (
          <article key={claim.id}>
            <div>
              <FileText size={15} strokeWidth={1.8} />
              <strong>{localize(source, "title", locale)}</strong>
            </div>
            <p>{localize(claim, "excerpt", locale)}</p>
            <footer>
              {source?.publish_date && <time>{copy.sourceDate} {source.publish_date}</time>}
              {claim.reviewed_at && <time>{copy.reviewedDate} {String(claim.reviewed_at).slice(0, 10)}</time>}
              {source?.url && <a href={source.url} target="_blank" rel="noreferrer">{copy.openSource}<ExternalLink size={13} strokeWidth={1.8} /></a>}
            </footer>
          </article>
        ))}
      </div>
      <HistoryDetails events={events || []} locale={locale} loading={loading} unavailable={unavailable} onRetry={onRetry} />
    </section>
  );
}

function IssuerPositions({ detail, locale, copy, onSelectEntity, onSelectRelation }) {
  return (
    <section className="txDetailSection">
      <div className="txSectionHeading">
        <h3>{copy.companyPositions}</h3>
        <span>{detail.mappings.length}</span>
      </div>
      <div className="txRelationRows">
        {detail.mappings.map((item) => (
          <article key={item.relation.id}>
            <button type="button" className="txRelationMain" onClick={() => onSelectRelation(item.relation.id)}>
              <span>
                <strong>{localize(item.element, "name", locale)}</strong>
                <small>{localize(item.context?.chain, "name", locale)} · {getRelationLabel(item.relation.relation_type, locale)}</small>
              </span>
              <EvidenceBadge relation={item.relation} copy={copy} />
            </button>
            <button type="button" className="txRelationTarget" aria-label={localize(item.element, "name", locale)} onClick={() => onSelectEntity(item.element.id)}>
              <ChevronRight size={16} strokeWidth={1.8} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function DirectRelations({ detail, locale, copy, onSelectEntity, onSelectRelation }) {
  const rows = [...detail.incoming, ...detail.outgoing];
  return (
    <section className="txDetailSection">
      <div className="txSectionHeading">
        <h3>{copy.directRelations}</h3>
        <span>{rows.length}</span>
      </div>
      <div className="txRelationRows">
        {rows.map((item) => {
          const neighbor = item.direction === "upstream" ? item.from : item.to;
          return (
            <article key={item.relation.id}>
              <button type="button" className="txRelationMain" onClick={() => onSelectRelation(item.relation.id)}>
                {item.direction === "upstream" ? <ArrowDownLeft size={16} strokeWidth={1.8} /> : <ArrowUpRight size={16} strokeWidth={1.8} />}
                <span>
                  <strong>{localize(neighbor, "name", locale)}</strong>
                  <small>{item.direction === "upstream" ? copy.upstream : copy.downstream} · {getRelationLabel(item.relation.relation_type, locale)}</small>
                </span>
                <EvidenceBadge relation={item.relation} copy={copy} />
              </button>
              <button type="button" className="txRelationTarget" aria-label={localize(neighbor, "name", locale)} onClick={() => onSelectEntity(neighbor.id)}>
                <ChevronRight size={16} strokeWidth={1.8} />
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function RelatedCompanies({ items, showAll, onToggle, onSelect, locale, copy }) {
  const visible = showAll ? items : items.slice(0, 12);
  return (
    <section className="txDetailSection">
      <div className="txSectionHeading">
        <h3>{copy.relatedCompanies}</h3>
        <span>{items.length}</span>
      </div>
      {visible.length === 0 ? <span className="txEmptyText">{copy.noCompanies}</span> : (
        <div className="txCompanyRows">
          {visible.map(({ issuer, securities, mapping }) => (
            <button type="button" key={issuer.id} onClick={() => onSelect(issuer.id)}>
              <Building2 size={15} strokeWidth={1.8} />
              <span><strong>{localize(issuer, "name", locale)}</strong><small>{securities.map(formatSecurityCode).filter(Boolean).join(" · ")}</small></span>
              <em>{isSemanticReviewPending(mapping) ? copy.semanticReviewPending : mapping?.relation_type === "issuer_participates_in_segment" ? copy.evidenceFallback : copy.typedMapping}</em>
            </button>
          ))}
        </div>
      )}
      {items.length > 12 && <button type="button" className="txShowMore" onClick={onToggle}>{showAll ? copy.showLess : `${copy.showMore} · ${items.length - 12}`}</button>}
    </section>
  );
}

function EvidenceBadge({ relation, copy }) {
  let label = copy.industryReference;
  let className = "isReference";
  if (isSemanticReviewPending(relation)) {
    label = copy.semanticReviewPending;
    className = "isPending";
  } else if (relation.relation_type === "issuer_participates_in_segment") {
    label = copy.evidenceFallback;
    className = "isFallback";
  } else if (relation.evidence_level === "L1") {
    label = copy.evidenceL1;
    className = "isVerified";
  } else if (relation.evidence_level === "L2") {
    label = copy.evidenceL2;
  } else if (relation.relation_basis === "ontology_curated") {
    label = copy.ontologyCurated;
    className = "isOntology";
  }
  return <em className={`txEvidenceBadge ${className}`}>{label}</em>;
}

const stageNames = {
  plan: "规划", investment: "参股", research: "研发", sample: "送样或试产",
  product: "产品披露", orders: "获单", volume: "量产", deployed: "已应用",
};

function CompanyBrief({ profile, locale, onSelectRelation }) {
  const en = locale === "en";
  return <details className="txDetailSection txCompanyBrief">
    <summary>{en ? "Research brief (Chinese)" : "研究档案"} · {profile.document_count} {en ? "sources" : "份资料"}</summary>
    <h3 lang="zh">{profile.question}</h3>
    {profile.findings.map((finding, index) => (
      <article key={index}>
        <time dateTime={finding.source.publish_date}>{finding.source.publish_date} · {en ? finding.stage : finding.stage_label || stageNames[finding.stage]}</time>
        <p lang="zh">{finding.statement}</p>
        <a href={finding.source.url} target="_blank" rel="noreferrer" lang="zh">{finding.source.title} <ExternalLink size={12} /></a>
        <button type="button" onClick={() => onSelectRelation(finding.relation_id)}>{historyCopy(locale).relation}</button>
      </article>
    ))}
    <p lang="zh"><strong>不能据此推断：</strong>{profile.boundary}</p>
    <p lang="zh"><strong>后续核对：</strong>{profile.follow_up}</p>
  </details>;
}

function ResearchNote({ record, copy, onUpdate, events, locale, loading, unavailable, onRetry, onSelectRelation }) {
  return (
    <section className="txDetailSection txResearchNote">
      <div className="txSectionHeading">
        <h3>{copy.researchNote}</h3>
        <span>{record.updated_at ? String(record.updated_at).slice(0, 10) : ""}</span>
      </div>
      <div className="txResearchNoteGrid">
        <label>
          <span>{copy.priority}</span>
          <select value={record.priority} onChange={(event) => onUpdate({ priority: event.target.value })}>
            <option value="high">{copy.priority_high}</option>
            <option value="medium">{copy.priority_medium}</option>
            <option value="low">{copy.priority_low}</option>
          </select>
        </label>
        <label>
          <span>{copy.nextReview}</span>
          <input type="date" value={record.next_review_at} onChange={(event) => onUpdate({ next_review_at: event.target.value })} />
        </label>
        <label className="isWide">
          <span>{copy.tags}</span>
          <input value={record.tags} placeholder={copy.tagsPlaceholder} onChange={(event) => onUpdate({ tags: event.target.value })} />
        </label>
        <label className="isWide">
          <span>{copy.thesis}</span>
          <textarea value={record.thesis} placeholder={copy.thesisPlaceholder} rows={4} onChange={(event) => onUpdate({ thesis: event.target.value })} />
        </label>
      </div>
      <HistoryDetails title={historyCopy(locale).recent} events={events || []} locale={locale} loading={loading} unavailable={unavailable} onRetry={onRetry} onSelectRelation={onSelectRelation} />
    </section>
  );
}
