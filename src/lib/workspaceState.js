import { normalizeComparisonIds } from "./companyComparison.js";
import { commercialTypes } from "./commercial.js";

const VALID_MARKETS = new Set(["all", "a_share", "us"]);
const VALID_DIRECTIONS = new Set(["upstream", "downstream", "both"]);
const VALID_DEPTHS = new Set([1, 3, 5]);
const VALID_LOCALES = new Set(["zh", "en"]);

export function parseWorkspaceSearch(search = "") {
  const params = new URLSearchParams(search);
  const depth = Number(params.get("depth"));
  const market = params.get("market");
  const direction = params.get("direction");
  const locale = params.get("lang");
  const type = params.get("business");
  const level = params.get("network") === "2" ? 2 : 1;

  return {
    reading: { expanded: params.get("links") === "all", branch: params.get("branch") || null },
    ...params.has("network") && { network: {
      depth: level, page: Math.max(0, parseInt(params.get("page"), 10) || 0),
      type: (level === 2 ? ["supply", "contract"] : ["trade", ...Object.keys(commercialTypes).filter(k => k !== "product")]).includes(type) ? type : "all",
      direction: VALID_DIRECTIONS.has(params.get("side")) ? params.get("side") : "both",
      confirmation: ["single", "both", "independent"].includes(params.get("evidence")) ? params.get("evidence") : "all",
    } },
    comparisonIds: normalizeComparisonIds(params.getAll("compare")),
    query: params.get("q") || "",
    activeId: params.get("entity") || null,
    activeRelationId: params.get("relation") || null,
    selectedChainId: params.get("chain") || null,
    marketFilter: VALID_MARKETS.has(market) ? market : "all",
    direction: VALID_DIRECTIONS.has(direction) ? direction : "downstream",
    depth: VALID_DEPTHS.has(depth) ? depth : 3,
    pathStartId: params.get("pathStart") || null,
    pathTargetId: params.get("pathTarget") || null,
    shockType: params.get("shock") || null,
    locale: VALID_LOCALES.has(locale) ? locale : null,
  };
}

export function serializeWorkspaceSearch(state) {
  const params = new URLSearchParams();
  for (const id of normalizeComparisonIds(state.comparisonIds)) params.append("compare", id);

  if (state.selectedChainId) params.set("chain", state.selectedChainId);
  if (state.activeId) params.set("entity", state.activeId);
  if (state.reading?.expanded) params.set("links", "all");
  if (state.reading?.branch && state.activeId) params.set("branch", state.reading.branch);
  if (state.network && state.activeId && !state.pathStartId && !state.shockType) {
    params.set("network", String(state.network.depth));
    if (state.network.type !== "all") params.set("business", state.network.type);
    if (state.network.direction !== "both") params.set("side", state.network.direction);
    if (state.network.confirmation && state.network.confirmation !== "all") params.set("evidence", state.network.confirmation);
    if (state.network.page) params.set("page", String(state.network.page));
  }
  if (state.activeRelationId) params.set("relation", state.activeRelationId);
  if (state.marketFilter && state.marketFilter !== "all") params.set("market", state.marketFilter);
  if (state.direction && state.direction !== "downstream") params.set("direction", state.direction);
  if (state.depth && state.depth !== 3) params.set("depth", String(state.depth));
  if (state.pathStartId) params.set("pathStart", state.pathStartId);
  if (state.pathTargetId) params.set("pathTarget", state.pathTargetId);
  if (state.shockType) params.set("shock", state.shockType);
  if (state.query) params.set("q", state.query);
  if (state.locale && state.locale !== "zh") params.set("lang", state.locale);

  const value = params.toString();
  return value ? `?${value}` : "";
}
