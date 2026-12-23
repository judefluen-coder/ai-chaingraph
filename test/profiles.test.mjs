import assert from "node:assert/strict";
import test from "node:test";
import { loadDataset, parseDataset } from "../agent/dataset.mjs";
import { filterProfiles, resolveProfiles } from "../agent/profiles.mjs";
import { researchQuality } from "../scripts/lib/research-quality.mjs";
import { watchlistStatus } from "../src/lib/watchlist.js";

const { graph, profiles } = await loadDataset();
const { available } = resolveProfiles(graph, profiles);
const micron = "issuer:sec-cik-0000723125";

test("browser briefs mirror only currently available research profiles", async () => {
  const { history } = await loadDataset();
  assert.ok(profiles.length >= 30);
  assert.deepEqual(history.research_profiles, Object.fromEntries(available));
});

test("review dates are local and graph revisions use a rolling seven-day window", () => {
  const now = new Date(2026, 11, 23, 0, 5).getTime();
  const records = [{ issuer_id: "a", next_review_at: "2026-12-23" }, { issuer_id: "b", next_review_at: "" }];
  const events = [-7, -8, 0, 1].map(days => ({ issuer_id: "a", recorded_at: new Date(now + days * 86400000).toISOString() }));
  const [due, other] = watchlistStatus(records, { events }, now);
  assert.ok(due.reviewDue && !other.reviewDue);
  assert.equal(due.recentChanges, 2);
  assert.equal(other.recentChanges, 0);
  assert.equal(watchlistStatus(records, null, now)[0].recentChanges, null);
  assert.equal(records[0].reviewDue, undefined);
});

test("pilot records require distinct documents and role/stage must match one finding", () => {
  assert.ok(profiles.length >= 20);
  for (const profile of available.values()) assert.ok(profile.document_count >= 2);
  const matches = (role, stage) => filterProfiles(available, { issuer_id: micron, role, stage });
  assert.equal(matches("manufacture", "volume").length, 1);
  assert.equal(matches("manufacture", "sample").length, 0);
  assert.equal(matches("develop", "sample").length, 1);
  assert.throws(() => resolveProfiles(graph, [profiles[0], profiles[0]]), /Duplicate/);
});

test("invalidated edges, mismatched citations and duplicate documents are held for review", () => {
  const p = profiles.find(x => x.issuer_id === micron);
  const id = p.findings[0].relation_id;
  const changed = { ...graph, relations: graph.relations.filter(r => r.id !== id) };
  const report = researchQuality(changed, new Date(), profiles);
  assert.ok(report.weekly.stale_profiles.some(item => item.id === micron));
  assert.ok(!report.weekly.review_profiles.some(item => item.id === micron));
  assert.ok(!report.weekly.profile_candidates.some(item => profiles.some(p => p.issuer_id === item.id)));
  const mismatched = structuredClone(p);
  mismatched.findings[0].claim_id = profiles[0].findings[0].claim_id;
  assert.equal(resolveProfiles(graph, [mismatched]).available.size, 0);
  assert.equal(resolveProfiles(graph, [{ ...p, findings: p.findings.slice(1) }]).available.size, 0);
});

test("commercial briefs require two live citations from actual endpoints", () => {
  const p = profiles.find(r => r.findings[0].business_id);
  assert.ok(available.has(p.issuer_id));
  const altered = structuredClone(p);
  altered.findings[0].source_id = "source:unknown";
  assert.equal(resolveProfiles(graph, [altered]).available.size, 0);
  const commercial = graph.commercial.map(r => r.id === p.findings[0].business_id ? { ...r, stage: "withdrawn" } : r);
  assert.equal(resolveProfiles({ ...graph, commercial }, [p]).stale[0].id, p.issuer_id);
});

test("a profile-only edit changes the snapshot pin", () => {
  const text = JSON.stringify(graph);
  assert.notEqual(parseDataset(text).snapshotId, parseDataset(text, null, "", JSON.stringify(profiles)).snapshotId);
});
