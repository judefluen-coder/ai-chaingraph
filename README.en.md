<div align="center">

# AI-ChainGraph

**An evidence-traceable graph of AI value chains, listed companies, and original public sources**

Trace directed industry relationships from materials, chips, and compute infrastructure to models, devices, and applications. Discover companies from an industry element, reverse-map a company to its value-chain positions, and inspect the public evidence behind every mapping.

[GitHub Pages](https://judefluen-coder.github.io/ai-chaingraph/) · [OpenAI Sites mirror](https://ai-chaingraph.judefluen.chatgpt.site/) · [简体中文](README.md)

[![Product](https://img.shields.io/badge/product-v2.0.0-1659a5)](package.json)
[![Data](https://img.shields.io/badge/data-v1.2.0-0f766e)](public/snapshots/update-status.json)
[![CI](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/ci.yml/badge.svg)](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/ci.yml)
[![Weekly data quality](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/weekly-data-quality.yml/badge.svg)](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/weekly-data-quality.yml)
[![Code License: MIT](https://img.shields.io/badge/code-MIT-2ea44f.svg)](LICENSE)
[![Data License: CC BY 4.0](https://img.shields.io/badge/data-CC%20BY%204.0-2ea44f.svg)](DATA_LICENSE.md)

</div>

## v2.0.0: From a branch to a disclosure

1. **Overview** opens on the main links. Hover or tab to a chain to see its neighbors. Switch to **All links** for reverse and cross-column dependencies. Main links are a layout choice, not a ranking.
2. **Industry** opens on selected branches. Use **Branch** to jump to a position. Totals describe the full query, not just the nodes on screen.
3. **Business** separates counterparties, disclosures and products. Jump to IBM from NVIDIA to see records grouped by type, each with its own date, stage and source.
4. **Share** the current branch or selected disclosure from the search bar. Links retain language and filters, not private notes. Collapse the details sheet on a phone to explore the graph.

### Follow a business link back to its evidence

Search for [G1](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688836&relation=sku%3Ag1). Unitree's customer disclosure names JD but does not identify a model. The company link is therefore not a G1 sale. Open [Kingsoft Cloud](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Asec-cik-0001795589) and expand **Products & business links → Two-hop paths** to check each disclosure separately.

Switch from Industry to **Business** on a covered issuer. Filter direct links by market, type and direction or inspect a two-hop path edge by edge. Company comparison separates shared buyers, suppliers and models from direct links. Search **DRIVE Thor** for its predecessor or **Dex3-1** for components. Related models do not inherit customers.

The [network update](data/weekly-candidates/2026-12-23-network.batch.json) brings coverage to **386 products across 72 companies**, 67 explicitly linked to commercial disclosures, and **403 disclosures across 233 companies and 318 pairs**. These include 169 supply, service or agreement records (one historical) and 41 distinct two-hop company paths.

All 403 have source references and locators. 400 are single-sided, two have both publishers (potentially joint releases), and one has separate disclosures from both sides. Unknown duration does not imply continued performance. Business records are separate from 218 industry nodes and 366 dependencies. [Weekly review rules](docs/WEEKLY_UPDATES.md)

### Explore individual components (v1.7.0)

Search **Dexterous hands** to see which companies disclosed work on the hands themselves. Follow the upstream links to coreless motors and six-axis force sensors, or open a company position to check whether the disclosure describes development or samples.

| Search | Follow the graph |
| --- | --- |
| **CDU** | Coolant distribution units to cold plate cooling to AI servers |
| **Hybrid bonding** | Bonding equipment to HBM to AI accelerators |
| **DIMM** | DRAM modules, their applications and the evidence behind each company position |

The [reviewed batch](data/weekly-candidates/2026-12-22-structure.batch.json) keeps all 111 segments and adds **15 subnodes, 38 company positions and 21 industry links**. It adds more specific citations to 12 existing links. This is a review of existing sources, not new listings or announcements. Broad membership does not carry over to subnodes. An industry path does not establish a contract between companies.

### Company briefs and review reminders

Open Unitree's company details and expand **Research brief** below its positions. Each finding links to a dated source and its graph evidence. The existing watchlist now flags due reviews and counts graph revisions recorded over the past seven days, not company news. Notes and watchlists stay in the current browser and do not sync across sites.

### Research with citations

Fifteen read-only MCP tools include product search, direct and two-hop commercial disclosures, **industry membership** by market and review status, **company briefs** with evidence and limits, and **watchlist changes** for up to 20 issuers by review date. This is recorded graph history, not a news feed.

Run `npm ci`, `npm run agent:prepare`, then `npm run agent:demo -- --industry HBM` or `npm run agent:demo -- NVDA`. Generate local settings with `npm run --silent agent:config -- codex` (POSIX shell) or `npm run --silent agent:config -- workbuddy` (JSON). Neither command edits host settings. See the [connection guide](docs/AGENT_GUIDE.md) and [research Skill](skills/ai-chaingraph-research/SKILL.md). Restart MCP after syncing the snapshot; desktop-host acceptance is not yet verified.

### What has a company actually demonstrated?

The **100 research profiles** shared by the website and Agent distinguish actors, products and milestones, with at least two cited documents per issuer, limits and follow-up questions. Try `npm run research:profiles -- CXMT` or [browse the profiles and filters (Chinese)](docs/RESEARCH_PROFILES.md).

### A search hit is not a verified relationship

Search for **HBM** and open the industry node to inspect issuer actions and sources. Integrating HBM into an accelerator is not manufacturing memory. A keyword in an industry description is not a graph edge.

The existing layout now uses improved acronym, legal-name and ticker matching. Weekly review includes historical leads, with corrections preserved in recorded history. [Research audit and evidence sample (Chinese)](docs/weekly-reviews/2026-12-22.md) · [Review workflow](docs/WEEKLY_UPDATES.md)

[![AI-ChainGraph industry transmission overview](docs/assets/v2-overview-en.png)](https://judefluen-coder.github.io/ai-chaingraph/)

> AI-ChainGraph is not another list of "AI concept stocks." It answers: **What does a company actually do in the AI value chain, where does it sit, how is it connected upstream and downstream, and which public source supports that conclusion?**

## Current Snapshot

<!-- snapshot-summary:start -->
| Listed issuers | Chains / segments | Company mappings | Specific mappings | Public sources |
| ---: | ---: | ---: | ---: | ---: |
| **4,552** | **12 / 111** | **6,768** | **6,148 (93.4% of issuers)** | **4,696** |

- Data version: **v1.2.0**
- Last checked: **2026-12-21**
- Data last changed: **2026-12-23**
- Included sources run through: **2026-12-04**
- New A-share listings reconciled through: **2026-12-21**
- Markets: A-shares and US-listed securities
<!-- snapshot-summary:end -->

Companies may appear in multiple segments, so chain-level company counts are not unique-company totals. Check time, actual data-change time, and listing-reconciliation coverage are tracked separately in [`update-status.json`](public/snapshots/update-status.json).

## What You Can Do

| Research task | Capability |
| --- | --- |
| Discover companies from an industry | Navigate 12 chains, 111 segments and 218 industry nodes across A-shares and US listings |
| Reverse-map a company | Search by name or ticker and inspect its products, components, materials, equipment, services, and applications |
| Compare company positions | Open Compare from company details, select up to four issuers, inspect actions, shared positions and source dates, and share a restorable link |
| Trace transmission | Traverse upstream, downstream, or both directions at 1, 3, or 5 hops |
| Compare connections | Set any entity as a path origin and find the shortest path to another entity |
| Verify a relationship | Inspect the action, evidence level, factual excerpt, publication date, and original document |
| Preserve research context | Store filters, nodes, paths, and scenarios in the URL; keep watchlists and notes in the browser |

```mermaid
flowchart LR
    A["Search a company, ticker, or industry element"] --> B["Traverse the graph or find a path"]
    B --> C["Inspect edge-level evidence"]
    C --> D["Open and verify the original source"]
```

## Explore Real Data

GitHub Pages is the default public entry point. The OpenAI Sites deployment is a mirror for networks that can access it.

| Example | GitHub Pages | OpenAI Sites |
| --- | --- | --- |
| AI transmission overview | [Open](https://judefluen-coder.github.io/ai-chaingraph/) | [Mirror](https://ai-chaingraph.judefluen.chatgpt.site/) |
| AI Chips and IP | [Open](https://judefluen-coder.github.io/ai-chaingraph/?chain=chain%3Aai_chips_ip) | [Mirror](https://ai-chaingraph.judefluen.chatgpt.site/?chain=chain%3Aai_chips_ip) |
| Unitree Robotics (688836) | [Open](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688836) | [Mirror](https://ai-chaingraph.judefluen.chatgpt.site/?entity=issuer%3Acn-sh-688836) |
| ChangXin Technology / CXMT (688825) | [Open](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688825) | [Mirror](https://ai-chaingraph.judefluen.chatgpt.site/?entity=issuer%3Acn-sh-688825) |

## Core Experience

Company comparison is not an investment ranking. Shared positions do not establish supplier/customer relationships. Shared links use the current public snapshot and exclude local notes. See the [product target](docs/PRODUCT_TARGET.md) and [GTM experiment plan](docs/GTM_PLAN.md) (Chinese).

### Discover companies from a value chain

The graph places EDA, processor IP, analog chips, GPUs, ASICs, and edge-connectivity chips in one directed view. Every node can be expanded upstream or downstream and inspected for listed-company coverage.

![AI Chips and IP chain](docs/assets/ai-chaingraph-v1.1-chain.png)

### Return from a company to its position and evidence

Search by company or ticker to inspect its positions across chains, products, and applications. Select a relationship to review its evidence level, factual excerpt, publication date, and original source.

![AMD industry position and edge-level evidence](docs/assets/ai-chaingraph-v1.1-evidence.png)

## Evidence and Data Boundaries

Coverage only matters when relationships are specific and reviewable. v1.2 raised the share of issuers with specific action relationships above 90%. Issuers without sufficient evidence remain broadly mapped rather than being assigned a guessed product claim. Current totals are in the snapshot quality statistics.

| Semantic | Meaning |
| --- | --- |
| **L1 official disclosure** | A filing, exchange notice, or official company source directly supports the relationship |
| **L2 industry evidence** | Attributable public industry material supports a structural dependency between industry elements |
| **Specific mapping** | Evidence identifies what the company produces, develops, operates, integrates, provides, or distributes |
| **Broad mapping** | Evidence supports participation in a wider area but not a more specific product claim |
| **Conditional transmission** | A research hypothesis layered over, and visually separated from, verified fact relationships |

Known boundaries:

- Some issuers still have broad mappings only and require more specific, verifiable disclosure.
- A few segments, including advanced foundry, have fewer than five company mappings; see the snapshot quality statistics for current counts and names.
- New A-share listings have an explicit reconciliation manifest; US listing coverage still requires a separate SEC and exchange-source reconciliation.
- The product reads a versioned static snapshot. It is not a real-time filing, market-data, or trading system.

Coverage is not conviction, and a mapping is not a recommendation. Always inspect the evidence level, factual excerpt, and original source.

## Use the Graph Data

The public app reads [`public/snapshots/transmission-v1.1.json`](public/snapshots/transmission-v1.1.json). `v1.1` in the filename is the stable contract version; the snapshot content evolves independently through `meta.data_version`, currently `v1.2.0`.

```bash
# Inspect versions, timestamps, and core counts
jq '.meta | {contract_version, data_version, updated_at, counts}' \
  public/snapshots/transmission-v1.1.json

# Inspect relationship quality and sparse segments
jq '.meta.quality | {specific_issuer_rate, sparse_segments}' \
  public/snapshots/transmission-v1.1.json
```

The public contract has four core collections:

```text
entities          issuers, securities, chains, products, components, materials, equipment, services, and applications
relations         industry dependencies, company positions, security issuance, and linked claim_ids
claims            reviewable factual excerpts linked to source-document IDs
source_documents  source titles, dates, public URLs, languages, and issuer references
```

## Update Mechanism

The current process combines **human-reviewed evidence, scripted snapshot imports, and automated GitHub quality gates**. Search or crawler output is never written directly into the public graph.

```mermaid
flowchart LR
    A["Exchange, regulatory, and company sources"] --> B["Human reconciliation and evidence review"]
    B --> C["Approved incremental batches"]
    C --> D["update:weekly import"]
    D --> E["Tests, snapshot validation, and quality audit"]
    E --> F["Push to main"]
    F --> G["Automatic GitHub Pages deployment"]
    E --> H["Verified OpenAI Sites sync"]
```

- [`data/listing-reconciliations/`](data/listing-reconciliations/README.md) records `included` and `excluded` decisions for new A-share listings.
- [`data/weekly-candidates/`](data/weekly-candidates/README.md) contains approved incremental evidence batches.
- `npm run update:weekly` imports approved batches and generates update-status and quality metrics.
- The Monday GitHub Action checks freshness, listing reconciliation, specific-relationship coverage, tests, and the production build. It does not currently collect or commit new evidence.
- A push to `main` deploys GitHub Pages automatically. OpenAI Sites is synchronized separately after the same snapshot passes validation.
- A run with no new evidence may update the check time, but never fabricates a source-cutoff or data-change date.

See [`docs/WEEKLY_UPDATES.md`](docs/WEEKLY_UPDATES.md) for the full evidence policy and release process.

## Architecture

```mermaid
flowchart LR
    A["CNINFO, exchanges, SEC, and company sites"] --> B["source_documents"]
    B --> C["reviewable claims"]
    C --> D["typed relations"]
    E["company and industry entities"] --> D
    D --> F["traversal, shortest path, and conditional impact"]
    F --> G["React Flow research workspace"]
```

- React 18, Vite, React Flow, and Dagre
- Multi-hop upstream/downstream traversal, shortest paths, and conditional impact utilities
- Chinese and English views generated from one canonical snapshot
- Static deployment with no account, backend service, or paid API required
- Restorable URL state, local watchlists, and local research notes

## Run Locally

Node.js `22.13+` is required.

```bash
git clone https://github.com/judefluen-coder/ai-chaingraph.git
cd ai-chaingraph
npm ci
npm run validate:snapshot
npm run dev
```

Run the complete verification suite with:

```bash
npm test
npm run validate:snapshot
npm run audit:relationships
npm run build
```

## Contributing

Contributions are welcome for ontology quality, entity normalization, evidence links, bilingual UX, graph layout, and validation rules. Run the complete verification suite before opening a pull request.

Do not contribute paid-database exports, restricted full text, personal account data, credentials, or unlicensed long-form content. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

- Software: MIT, see [LICENSE](LICENSE).
- Original graph structure and public project data: CC BY 4.0, see [DATA_LICENSE.md](DATA_LICENSE.md).
- Linked third-party source material remains subject to its owners' terms.

## Disclaimer

AI-ChainGraph is an information-organization and industry-research aid, not an investment-decision tool. A displayed company relationship only means that the current public graph connects the company to an industry element. It does not express a view on company value, business quality, share-price direction, or future returns. Always verify the original source independently.
