# Weekly update mechanism

AI-ChainGraph uses a reviewed weekly publication cycle rather than overwriting financial relationships directly from a crawler.

## Cadence

- Monday 09:00 Asia/Shanghai: compare SSE, SZSE, and BSE listing notices with the latest approved manifest under `data/listing-reconciliations/` before reviewing other disclosures.
- Record every new listing as `included` or `excluded` with an official exchange URL and a decision reason. A listing must never disappear merely because it is outside the current ontology.
- Approve a current-period reconciliation only after recording all three exchange check times; future-dated checks or approval before those checks fail validation.
- Add every included A-share as an issuer, security, L1 issuance relation, and at least one evidence-backed typed industry relationship.
- Inspect official disclosures published since the previous source cutoff. Also run the historical review below; an old filing is eligible if it supplies missing evidence.
- Prioritize companies that still have only broad segment mappings and segments with fewer than five issuer mappings.
- Add approved source documents, concise claims, and typed issuer relationships as a `*.batch.json` file under `data/weekly-candidates/`.
- Run `npm run update:weekly` and `npm run build:sites`; the release build includes tests, snapshot and relationship audits, semantic and search-performance checks, browser regression tests, and Sites package validation.
- Review usage-only `issuer_integrates` relations to physical products or materials; the semantic audit blocks new unreviewed candidates and keeps the existing backlog visible rather than treating it as approved evidence.
- Preserve local changes and unpublished commits. Start a `codex/weekly-YYYY-MM-DD` branch from current `origin/main` in a clean workspace; reuse an existing weekly PR when retrying.
- Commit and push the work branch only when validation succeeds. Open a PR, wait for required CI, and merge under the existing branch rules. Never push directly to protected `main`, force-push, or bypass checks.
- After merging, build from that clean main commit and wait for its Pages deployment before publishing the existing OpenAI Sites project. Do not deploy artifacts built from the pre-merge work branch.
- After Pages deploys, rebuild from a clean `main` and run `npm run check:sites-release-ready`; after Sites deploys, run `npm run verify:sites-deployed`. Both commands compare the public commit fingerprint and exact graph/status hashes, not just update dates.
- Monday 10:30 Asia/Shanghai: GitHub Actions checks that the weekly refresh is no more than eight days old and that at least 90% of issuers have a specific relationship.

The local Monday heartbeat is configured separately from GitHub Actions. Actions validates freshness; it does not independently collect evidence or publish Sites. The heartbeat requires an available executor and working credentials. On a temporary network error, retry at most twice, retaining the failed stage and commit SHA. On a quality failure, stop publication and report it; never change review dates merely to make a gate pass. Resume from the actual PR/deployment state to avoid duplicate batches or releases.

## Historical review (v1.3.0)

1. Run `npm run audit:research` before collecting evidence. It reads the current snapshot and writes `output/research-quality.json` (not committed). The full release check regenerates this file and the Monday Actions job retains it for 35 days. This is a diagnostic queue, not a claim of automatic verification.
2. Each Monday at 09:00 Shanghai time the rotating sample changes: up to eight pending actions, six broad mappings and six single-document, single-mapping cases. Inspect issuer, action and target separately. Review the investment flags for control, consolidation and attribution. Counts exclude historical relations. A nonpending record is not necessarily human-verified.
3. For every segment below five mappings, search formal filings using the supplied terms even when no local leads exist. Search hits and existing claim fragments are leads only. Once per calendar month, check the rotating 20 public URLs and record access failures separately from unsupported claims. Do not infer validity from HTTP success.
4. Record reviewed IDs, links, page/section, date, conclusion and unresolved items in `docs/weekly-reviews/`. Use the [first audit](weekly-reviews/2026-12-22.md) as an example. Use approved batches only; never turn the queue into a direct import. Ordinary weekly review uses `npm run update:weekly` (includes a pre-import diagnostic). Run `npm run validate:snapshot` afterwards to refresh the report.
5. Between full reviews, `npm run update:backfill` handles only approved corrections and sources no newer than the current cutoff. It preserves listing reconciliation, last weekly check and schedule, skips unrelated rule promotions and records actual data changes separately. Do not use this command for new listings, fresh disclosures or to clear an overdue check. Replaying applied batches does not duplicate records.

`npm run test:research` rebuilds recorded history and checks 20 repeatable questions. `npm run build:sites` includes these checks, the research audit, browser tests and packaging. Product version in `release-revision.json` follows package.json; data version, contract version, source cutoff and change time are independent. A successful local build does not establish deployment parity.

## Commercial disclosures (v1.9.0)

The web build derives `graph-core.json` and 32 evidence files from the same approved snapshot. Navigation, search, commercial citations and comparison dates are available in the core (1.2 MB gzip budget); industrial excerpts load on selection. Deploy them together with the matching history. A version mismatch must not display stale evidence. The full transmission snapshot remains canonical for MCP and release verification.

The [network batch](../data/weekly-candidates/2026-12-23-network.batch.json) illustrates reviewed product families, same-issuer `predecessor_id` and acyclic `component_ids` (SKU or typed element). Never infer a commercial link from a component or series. Count distinct downstream company triples once, even when several disclosures document a leg.

Confirmation: `independent` requires two endpoint publishers and an explicit reviewed flag for separate disclosures. `both` includes joint releases. `single` is one-sided. `candidate` stays in the review queue only. In addition to expiry checks, inspect weekly `verify_paths`, `seek_product_links`, `expand_network` and `verify_sources` (manual URL checks, not live availability tests).

`npm run audit:research` validates all commercial records and writes coverage, product rotation, single-sided follow-ups, upcoming expiries and candidate excerpts to `output/research-quality.json`. Leads never create links. Read the named parties and transaction stage in the original document. Separate a subsidiary identity check from transaction evidence.

- Append to an approved batch's `commercial` array, following [the first batch](../data/weekly-candidates/2026-12-23-commercial.batch.json). Match `batch_id` and UTC `reviewed_on`. Add SKU records first (issuer to element), then company records (issuer to issuer). Supply and contract arrows run from provider to recipient. Non-trade arrows do not establish payment or delivery.
- Require HTTPS source IDs published by an endpoint, a section or page locator and an explicit stage. Only set `product_id` if the disclosure identifies it. Distinct publishers may mirror one release. Unknown dates stay unset. `signed_on` is the signing date; `through` is the last disclosed month, inclusive, not a renewal assumption.
- Append a new ID with `supersedes` and `reason` to revise, end or withdraw an entry. Do not rewrite the original. Replaced, ended, withdrawn and past-period records appear under history, excluded from active two-hop exploration. Compare dates against the snapshot, not the browser clock. Run `npm run validate:snapshot` after import.

## Industry structure (v1.7.0)

The same audit includes `structure` and `weekly.review_backbone`. Every segment keeps one original anchor. A `sub_element` is a sibling in the stored membership list, displayed below that anchor. Membership is not a transmission edge. Broad positions and automated promotions resolve only to the original anchor.

- Review nodes with fewer than two incident dependencies and subnodes with fewer than three distinct directly mapped issuers. These are leads, not quotas. Segment mapping counts count positions, not unique companies.
- Inspect claims cited by at least five different dependencies. Each week, rotate up to eight links supported exclusively by such claims. Reuse alone does not invalidate evidence. Check both endpoints and direction against the source before adding a more specific citation.
- Use [the structural batch](../data/weekly-candidates/2026-12-22-structure.batch.json) as a template. Add bilingual `industry_elements`, a single matching `segment_has_element` and sourced dependencies in `industry_relations`, and explicit issuer actions under `relations`. Only issuer actions enter company history. Append targeted claims to an existing dependency via `backbone_evidence`; retain the ID and earlier citations.
- Broken parentage, duplicate dependencies, disconnected subnodes and missing dependency references fail the release check. Historical additions go through `npm run update:backfill` and do not renew listing or weekly freshness.

## Evidence policy

L1 official filings and company disclosures are preferred. L2 industry sources are accepted only when the statement is attributable and the public URL is stable. Search snippets, unsourced summaries, and inferred customer or supplier relationships are not publishable evidence.

Every typed relationship must state what the issuer does: produces, develops, operates, integrates, provides, or distributes. A relationship remains `issuer_participates_in_segment` when the evidence does not support a specific action.

If a prior typed mapping overstates an official disclosure, withdraw it in an approved batch with the original relation, review source, and reason. The current graph drops that edge while release history preserves the correction; a lower specific-relation count is preferable to a false claim.

## Commands

```bash
npm run update:weekly
npm run validate:snapshot
npm run audit:relationships -- --min-specific-issuer-rate=0.9 --max-check-age-days=8 --max-a-share-listing-reconciliation-age-days=8
npm run audit:semantic-precision
npm run check:performance
npm run build:sites
```

`npm run update:weekly` derives the A-share reconciliation date from approved, continuous manifests; it cannot be advanced with a command-line flag. `public/snapshots/update-status.json` records the latest check, next scheduled check, reconciliation counts, source cutoff, imported batches, promotions, and current relationship-quality metrics. The A-share field is deliberately scoped: US-listed issuer reconciliation uses separate SEC and exchange-source review and is not implied by this date.

`next_scheduled_at` is the next Monday at 09:00 Asia/Shanghai, not seven days after an ad hoc review. Replaying the same `checked_at` without new batches preserves that check's original change and import summary.

The same command refreshes the marked snapshot summaries in `README.md` and `README.en.md`; `npm run validate:snapshot` rejects either summary if its counts or dates drift from the public snapshot. Text outside those markers remains hand-edited.

`npm run check:performance` caps the compressed graph snapshot and the main parse, index, layout, and traversal phases; browser regression tests also require the desktop and mobile research directories to become usable promptly after the snapshot response. These are release budgets, not claims about network latency on every connection.

`scripts/semantic-review-backlog.json` records unresolved candidate relation IDs captured on 2026-10-10. They are not endorsed facts or an exception to evidence review. `npm run audit:semantic-precision` fails when a new usage-only physical integration mapping appears and reports how many captured candidates have been resolved.
