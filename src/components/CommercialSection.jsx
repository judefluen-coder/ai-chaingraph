import { commercialStages, commercialTypes, commercialView, evidenceLabels, productContext } from "../lib/commercial.js";
import { createGraphViewIndex, issuerMatchesMarket } from "../lib/transmissionViewModel.js";

export function CommercialSection({ graph, entity, market = "all", selectedId, locale, onSelect, onRecord, groupRecords, headingRef }) {
  const index = createGraphViewIndex(graph);
  const view = commercialView(graph, entity.id);
  const { byId } = view;
  const matches = id => issuerMatchesMarket(id, market, index);
  const direct = view.direct.filter(r => r.type === "product" ? matches(r.from_id)
    : matches(r.from_id === entity.id ? r.to_id : r.from_id));
  const paths = view.paths.filter(p => matches(p.via) && matches(p.end));
  if (!direct.length && !groupRecords?.length) return null;
  const en = locale === "en";
  const t = (zh, english) => en ? english : zh;
  const localized = (obj, key = "name") => (en && obj[key + "_en"]) || obj[key];
  const name = id => localized(index.entitiesById.get(id));
  const link = id => <button type="button" onClick={() => onSelect(id)}>{name(id)}</button>;
  const peer = r => r.from_id === entity.id ? r.to_id : r.from_id;
  const selected = !!groupRecords?.length || direct.some(r => r.id === selectedId);
  const expandedId = groupRecords?.length ? null : selectedId;
  const kinds = { family: t("同系列", "Family"), previous: t("上一代", "Previous"), next: t("下一代", "Next"),
    component: t("关键部件", "Component"), assembly: t("装配到", "Assembly") };
  const productLink = id => <button type="button" onClick={() => onRecord(id)}>{localized(byId.get(id))}</button>;
  const source = s => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer">
    {name(s.issuer_id)} · {s.publish_date} · {localized(s, "title")}
  </a>;

  function evidence(r, summarized = false) {
    return <div className="txCommercialEvidence">
      <div>{link(r.from_id)} → {link(r.to_id)}</div>
      {!summarized && <strong>{localized(r)}</strong>}
      <div>{t(...commercialTypes[r.type])} · {t(...commercialStages[r.stage])}
        {r.product_id && <> · {productLink(r.product_id)}</>}</div>
      {r.family && <div>{t("产品系列", "Family")} · {r.family}</div>}
      {r.type === "product" && productContext(graph, r.id)?.items.filter(x => x.kind !== "link").map(x =>
        <div key={x.kind + x.target}>{kinds[x.kind]} · {byId.has(x.target) ? productLink(x.target) : link(x.target)}</div>)}
      {r.signed_on && <div>{t("签署日期", "Signed")} · {r.signed_on}</div>}
      {r.through && <div>{t("披露期限至", "Disclosed through")} · {r.through}</div>}
      {r.reason && <div>{r.reason}</div>}
      <div>{t(...evidenceLabels[r.confirmation])} · {r.locator}</div>
      {r.evidence.map(source)}
      {r.identity_source && <>{t("仅核对主体身份", "Entity identity only")}{source(r.identity_source)}</>}
      <small>{t("核对日期", "Reviewed")} · {r.reviewed_on}</small>
    </div>;
  }

  const current = direct.filter(r => !r.archived);
  const products = current.filter(r => r.type === "product");
  const archived = direct.length - current.length;
  const types = [...new Set(groupRecords?.map(r => r.type))];
  function group(title, rows) {
    if (!rows.length) return null;
    const active = rows.some(r => r.id === expandedId);
    return <details open={active || undefined}>
      <summary>{title} · {rows.length}</summary>
      {rows.sort((a, b) => Number(b.id === expandedId) - Number(a.id === expandedId)).map(r => {
        const related = r.type === "product" ? current.filter(x => x.product_id === r.id) : [];
        return <details key={r.id} open={r.id === expandedId || undefined}>
          <summary>{r.type === "product" ? localized(r) : name(peer(r))} · {t(...commercialStages[r.stage])}
            <small>{r.type === "product" ? name(peer(r)) : localized(r)} · {r.disclosed}</small>
          </summary>
          {evidence(r)}
          {related.map(x => <details key={x.id}><summary>{name(x.to_id)} · {t(...commercialTypes[x.type])}</summary>{evidence(x)}</details>)}
        </details>;
      })}
    </details>;
  }
  const trade = r => ["supply", "contract"].includes(r.type);
  return <details className="txDetailSection txCommercial" open={selected || undefined}>
    <summary ref={selected ? headingRef : null}>{t("产品与商业关系", "Products & business links")}
      <small>{products.length} {t("项产品", "products")} · {current.length - products.length} {t("条商业披露", "business disclosures")}
        {archived > 0 && <> · {archived} {t("条历史记录", "archived")}</>}</small>
    </summary>
    <p>{t("按披露记录展示，不代表持续交易。名录、验证、采用或合作不等于订单。", "Dated disclosures, not ongoing business. Listings, validation, adoption and cooperation are not orders.")}</p>
    {groupRecords?.length > 0 && <section className="txSelectedDisclosure">
      <strong>{name(groupRecords[0].from_id)} → {name(groupRecords[0].to_id)}</strong>
      <small>{groupRecords.length} {t("条披露", "disclosures")} · {types.length} {t("类关系", "link types")}</small>
      {types.map(type => {
        const rows = groupRecords.filter(r => r.type === type);
        return <section key={type}>
          <h4>{t(...commercialTypes[type])} · {rows.length}</h4>
          {rows.map(r => <details key={r.id} open={selectedId === r.id || undefined}>
            <summary>{localized(r)}<small>{r.disclosed} · {t(...commercialStages[r.stage])}</small></summary>
            {evidence(r, true)}
          </details>)}
        </section>;
      })}
    </section>}
    {group(t("具体产品", "Products"), products)}
    {group(t("上游供货与协议", "Inbound supply & agreements"), current.filter(r => trade(r) && r.to_id === entity.id))}
    {group(t("下游供货与协议", "Outbound supply & agreements"), current.filter(r => trade(r) && r.from_id === entity.id))}
    {group(t("供应商名录", "Supplier listings"), current.filter(r => r.type === "supplier"))}
    {group(t("采用、验证与合作", "Adoption, validation & collaboration"), current.filter(r => ["adopt", "validation", "cooperate"].includes(r.type)))}
    {paths.length > 0 && <details>
      <summary>{t("两级路径", "Two-hop paths")} · {paths.length}</summary>
      <p>{t("两段分别披露，不代表首尾交易或同一批产品。", "Separate disclosures, not a direct deal or a shared shipment.")}</p>
      {paths.map(({ first, second, direction }) => {
        const [a, b] = direction === "upstream" ? [second, first] : [first, second];
        return <details key={a.id + b.id}><summary>{[a.from_id, a.to_id, b.to_id].map(name).join(" → ")}</summary>
          {evidence(a)}{evidence(b)}
        </details>;
      })}
    </details>}
    {group(t("历史记录", "History"), direct.filter(r => r.archived))}
  </details>;
}
