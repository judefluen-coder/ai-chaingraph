<div align="center">

# AI-ChainGraph

**把 AI 产业链、上市公司和原始证据放进同一张可交互关系图**

从材料、芯片与算力基础设施出发，沿有方向的产业关系追踪到模型、终端和行业应用。<br>
既能从产业寻找公司，也能从公司反查产业位置，并回到每条关系背后的公开来源。

[GitHub Pages 在线体验](https://judefluen-coder.github.io/ai-chaingraph/) · [OpenAI Sites 备用入口](https://ai-chaingraph.judefluen.chatgpt.site/) · [English](README.en.md)

[![Product](https://img.shields.io/badge/product-v2.0.0-1659a5)](package.json)
[![Data](https://img.shields.io/badge/data-v1.2.0-0f766e)](public/snapshots/update-status.json)
[![CI](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/ci.yml/badge.svg)](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/ci.yml)
[![Weekly data quality](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/weekly-data-quality.yml/badge.svg)](https://github.com/judefluen-coder/ai-chaingraph/actions/workflows/weekly-data-quality.yml)
[![Code License: MIT](https://img.shields.io/badge/code-MIT-2ea44f.svg)](LICENSE)
[![Data License: CC BY 4.0](https://img.shields.io/badge/data-CC%20BY%204.0-2ea44f.svg)](DATA_LICENSE.md)

</div>

[![AI-ChainGraph AI 产业传导全景](docs/assets/v2-overview.png)](https://judefluen-coder.github.io/ai-chaingraph/)

> AI-ChainGraph 不是“AI 概念股名单”，也不回答“应该买什么”。它回答的是：**一家公司在 AI 产业链中具体做什么、处在哪一环、上下游如何连接，以及这个判断来自哪里。**

## v2.0.0：从一条产业分支读到原始披露

1. **看全景**：默认显示 12 条产业链和主干连线。悬停或用 Tab 聚焦节点，查看相邻关系；切换「全部连线」检查反向和跨列依赖。主干是布局筛选，不代表商业重要性。
2. **看公司**：搜索「英伟达」，选择「定位分支」查看特定产业位置。聚焦视图只画部分分支，顶部统计仍是整个查询范围。展开后可用画布上的适配按钮查看全图。
3. **看证据**：切到「商业图」，从「直达」选择国际商业机器（IBM）。同方向的披露合并为一条线，详情按关系类型分组，逐条保留日期、阶段与原文。公司数、披露数与产品数分别统计。
4. **分享**：使用搜索栏旁的链接按钮。链接可保留分支或选中披露、筛选和语言，不包含本地笔记。手机上可收起详情继续看图。

![英伟达商业关系与分组证据](docs/assets/v2-evidence.png)

### 顺着商业图，查清上下游和产品来往

搜 **[宇树 G1](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688836&relation=sku%3Ag1)**，可以看到型号、披露阶段和招股书页码。公司披露京东是客户，但没说明买了哪款机器人。因此，京东出现在公司关系里，不会被列为 G1 的买家。

打开 **[金山云的两级商业图](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Asec-cik-0001795589&network=2)**，分别点开两条线：金山云相关主体与宇树签订云服务协议，宇树披露京东是客户。它们不能证明金山云和京东直接交易，也不能证明是同一批产品。

- **看一家公司**：有商业披露的公司可切换「产业图 / 商业图」。一级按方向、类型、市场筛选；两级只连供货、服务和采购协议，逐段看来源。
- **查一个型号**：搜「云燧 T1x」看使用的邃思芯片，搜「DRIVE Thor」回看上一代。系列、代际、部件都不继承客户。
- **对比两家公司**：在「公司对比」中展开公司对，区分直接披露、共同客户或供应方、共同关联产品和两级路径。产业位置重叠另列。

| [v1.9.0 商业网络批次](data/weekly-candidates/2026-12-23-network.batch.json) | 口径 |
| --- | --- |
| 386 条产品，涉及 72 家公司 | 含型号、系列、平台和服务。67 条产品有明确的公司间披露关联。 |
| 403 条商业披露，涉及 233 家公司、318 对公司 | 169 条供货、服务或采购协议（含 1 条历史），按三家公司去重得到 41 条两级路径。 |
| 403 条均有来源和原文定位 | 400 条单方披露，2 条双方发布，1 条双方独立披露。联合公告不算独立核验，未知期限不代表仍在履约。 |

产业骨架扩至 **218 个节点、366 条关系**。快照的 `commercial` 记录与产业路径分开维护，按周轮换复核，未收录不等于不存在。[周更规则](docs/WEEKLY_UPDATES.md)

### 从大类走到具体零部件（v1.7.0）

以前搜「灵巧手」只能找到机器人核心部件。现在可以直接看**哪些公司披露过灵巧手、哪些还在做样品，以及它会用到什么电机和传感器**。

| 搜索 | 沿图谱继续看 |
| --- | --- |
| **灵巧手** | 上游看空心杯电机和六维力传感器；点宇树科技或威孚高科，核对研发与试样披露。 |
| **CDU** | 从冷却液分配单元到冷板式液冷，再到 AI 服务器。 |
| **混合键合设备** | 沿 HBM 到 GPU 与 AI 加速器，区分设备、存储和集成。 |
| **DIMM** | 查看 DRAM 内存模组，核对长鑫科技的产品范围。 |

保留 111 个原环节，新增 **15 个细分节点、38 条公司映射、21 条产业关系**，给 12 条旧关系补了更具体的出处。[本批数据](data/weekly-candidates/2026-12-22-structure.batch.json)来自已有资料的复核，不是新增上市或新公告。父节点的公司不会自动进入细分名单，节点之间有路径也不代表公司之间有订单。

### 看懂一家公司，记住下次查什么

搜索 **宇树科技**，在公司详情的产业位置下方展开 **研究档案**。每条判断旁都有披露日期和原始材料，还能点「查看关系」核对证据。

加入观察后，在研究备注里设置「下次复核」。左侧观察列表会提示到期复查和近 7 天的图谱修订。修订按审核记录统计，不是公司新闻。名单和备注只保存在当前浏览器、当前站点，两个网址不会自动同步。

### 让 Agent 带着出处回答

| 想问什么 | 现在能查到什么 |
| --- | --- |
| HBM 里谁生产，谁只是集成？ | 按产业节点和市场列出公司、动作和待审状态，不拿搜索结果当名单。 |
| 宇树的哪些部件有自研证据？ | 回到产品、业务主体、阶段和原始披露。未建档公司仍可查询基础关系。 |
| 本周我关注的公司有什么修订？ | 一次汇总最多 20 家的新增、替代、撤回。按图谱审核日统计，不是新闻订阅。 |

本地体验：运行 `npm ci`、`npm run agent:prepare`，再试 `npm run agent:demo -- --industry HBM` 或 `npm run agent:demo -- 宇树`。无需模型密钥。**15 个只读 MCP 工具**，不开放交易、写库或发布权限。[接入 Codex / WorkBuddy](docs/AGENT_GUIDE.md) · [研究 Skill](skills/ai-chaingraph-research/SKILL.md)

### 一家公司，能确认到哪一步？

长鑫披露的 DRAM 产品能不能算 HBM？宇树做整机，也做哪些部件？本版 **100 家深度档案** 把业务主体、产品、阶段和证据放在一起，每家引用至少两份公开材料，列出不能推断的结论和下一步核对项。

在仓库运行 `npm run research:profiles -- 长鑫`，或[先看样例和筛选方法](docs/RESEARCH_PROFILES.md)。网页和 Agent 复用同一批档案，未建档公司仍可查看基础关系。

### 搜到公司，不等于证实业务

试着搜索 **HBM**。先打开产业节点看公司和动作，再回到对应披露。产品里集成 HBM，不等于自己生产 HBM；只在行业描述里提到，更不能直接算作图谱关系。

本版保留现有布局，改进了产业缩写、发行人全称和证券代码检索。周检新增历史补查清单，修订保留原记录。[查看本版体检和证据抽样](docs/weekly-reviews/2026-12-22.md) · [更新流程](docs/WEEKLY_UPDATES.md)

## 当前快照

<!-- snapshot-summary:start -->
| 上市发行人 | 产业链 / 环节 | 公司产业映射 | 具体动作关系 | 公开证据来源 |
| ---: | ---: | ---: | ---: | ---: |
| **4,552** | **12 / 111** | **6,768** | **6,148（93.4% 公司）** | **4,696** |

- 数据版本：**v1.2.0**
- 最近核验：**2026-12-21**
- 数据最近变化：**2026-12-23**
- 已收录来源截止：**2026-12-04**
- A 股新增上市核对截止：**2026-12-21**
- 覆盖市场：A 股与美股
<!-- snapshot-summary:end -->

公司可能出现在多个产业环节，因此各产业链的公司数不能直接相加为唯一公司数。检查时间、数据变化时间和上市核对截止日会分别记录，详见 [`update-status.json`](public/snapshots/update-status.json)。

## 30 秒看懂它能做什么

| 研究任务 | AI-ChainGraph 提供的能力 |
| --- | --- |
| 从产业寻找公司 | 从 12 条产业链进入 111 个环节、218 个产业节点，查看相关 A 股和美股上市公司 |
| 从公司反查产业位置 | 按公司名称或股票代码搜索，查看产品、部件、材料、设备、服务与应用映射 |
| 对比几家公司的业务位置 | 公司详情中打开“公司对比”，选择最多 4 家公司，比较动作、共同位置和来源日期，分享可恢复的对比链接 |
| 追踪上下游传导 | 对任意节点进行上游、下游或双向 1 / 3 / 5 跳展开 |
| 比较两个对象的连接 | 设置路径起点，寻找公司与产业要素之间的最短路径 |
| 核验一条关系 | 查看动作类型、证据等级、事实摘录、发布日期和原始公开文件 |
| 保存研究现场 | 将筛选、节点、路径和条件推演写入 URL；观察列表与备注仅保存在本地 |

典型使用路径：

```mermaid
flowchart LR
    A["搜索公司、代码或产业要素"] --> B["沿上下游或最短路径展开"]
    B --> C["查看逐边证据"]
    C --> D["打开原始来源复核"]
```

## 直接探索真实数据

GitHub Pages 是默认公开入口；若所在网络可以正常访问 ChatGPT Sites，也可以使用同一项目的 Sites 版本。

| 示例 | GitHub Pages | OpenAI Sites |
| --- | --- | --- |
| AI 产业传导全景 | [打开](https://judefluen-coder.github.io/ai-chaingraph/) | [备用入口](https://ai-chaingraph.judefluen.chatgpt.site/) |
| AI 芯片与 IP | [打开](https://judefluen-coder.github.io/ai-chaingraph/?chain=chain%3Aai_chips_ip) | [备用入口](https://ai-chaingraph.judefluen.chatgpt.site/?chain=chain%3Aai_chips_ip) |
| 宇树科技（688836） | [打开](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688836) | [备用入口](https://ai-chaingraph.judefluen.chatgpt.site/?entity=issuer%3Acn-sh-688836) |
| 长鑫科技（688825） | [打开](https://judefluen-coder.github.io/ai-chaingraph/?entity=issuer%3Acn-sh-688825) | [备用入口](https://ai-chaingraph.judefluen.chatgpt.site/?entity=issuer%3Acn-sh-688825) |

## 核心体验

公司对比不代表投资排名，共同产业位置不代表已确认的供需关系。对比链接展示当前公开快照，不包含本地笔记。产品目标和试用推广安排见 [目标模式](docs/PRODUCT_TARGET.md) 与 [GTM 实验计划](docs/GTM_PLAN.md)。

### 从产业链看公司

图谱把 EDA、处理器 IP、模拟芯片、GPU、ASIC、边缘芯片等要素放进同一张有方向的关系图。每个节点都能继续展开上下游，并查看对应公司覆盖。

![AI 芯片与 IP 产业链](docs/assets/ai-chaingraph-v1.1-chain.png)

### 从公司回到产业位置和证据

搜索公司名称或股票代码，即可查看它跨越的产业链、产品和应用位置。选择任意一条关系，可以检查关系类型、证据等级、事实摘要、发布日期和原始文件。

![AMD 产业位置与逐边证据](docs/assets/ai-chaingraph-v1.1-evidence.png)

## 证据与数据边界

覆盖广度只有在关系足够具体、来源可以复核时才有意义。v1.2 已将具备具体动作关系的公司比例提升至九成以上；证据不足的公司仍保留为宽口径映射，不使用推断强行补齐。当前数量以快照的质量统计为准。

| 数据语义 | 含义 |
| --- | --- |
| **L1 官方披露** | 公司公告、监管文件或公司正式资料直接支持该关系 |
| **L2 行业资料** | 可归因的公开行业资料支持产业要素之间的结构性关系 |
| **具体关系** | 证据可以说明公司在生产、开发、运营、集成、提供或分销什么 |
| **宽口径映射** | 来源只能支持公司参与较宽范围，不能继续推断到具体产品 |
| **条件传导** | 研究假设叠加层，与已核验的事实关系分开展示 |

当前已知边界：

- 部分公司仍只有宽口径映射，等待更具体的可验证披露。
- 先进制程晶圆代工等少数环节的公司映射不足 5 条；当前数量和名单见快照质量统计。
- A 股新增上市名单已有逐项核对清单；美股上市范围仍需要独立的 SEC 与交易所来源核对。
- 当前产品使用版本化静态快照，不是实时行情、实时公告或交易系统。

覆盖不等于判断，映射不等于推荐。使用任何公司关系前，请检查证据等级、事实摘要和原始来源。

## 直接使用图谱数据

公开站点读取 [`public/snapshots/transmission-v1.1.json`](public/snapshots/transmission-v1.1.json)。文件名中的 `v1.1` 是稳定数据契约版本，快照内容版本由 `meta.data_version` 独立演进，目前为 `v1.2.0`。

```bash
# 查看版本、更新时间和核心数量
jq '.meta | {contract_version, data_version, updated_at, counts}' \
  public/snapshots/transmission-v1.1.json

# 查看当前数据质量和低覆盖环节
jq '.meta.quality | {specific_issuer_rate, sparse_segments}' \
  public/snapshots/transmission-v1.1.json
```

核心数据契约：

```text
entities          公司、证券、产业链、产品、部件、材料、设备、服务与应用
relations         产业依赖、公司产业位置、证券发行关系，以及关联的 claim_ids
claims            可复核事实摘录及其来源文档 ID
source_documents  来源标题、发布日期、公开 URL、语言和关联公司
```

## 更新机制

当前机制是**人工审核数据，脚本导入快照，GitHub Actions 自动守门**，不会把搜索结果或爬虫输出直接写入正式图谱。

```mermaid
flowchart LR
    A["交易所、监管文件与公司披露"] --> B["人工核对与证据审核"]
    B --> C["审核后的增量批次"]
    C --> D["update:weekly 导入"]
    D --> E["测试、快照与关系质量校验"]
    E --> F["推送 main"]
    F --> G["GitHub Pages 自动部署"]
    E --> H["OpenAI Sites 验证后同步发布"]
```

- [`data/listing-reconciliations/`](data/listing-reconciliations/README.md) 记录 A 股新增上市公司的 `included` / `excluded` 结论与理由。
- [`data/weekly-candidates/`](data/weekly-candidates/README.md) 保存通过审核的增量证据批次。
- `npm run update:weekly` 导入批准批次，并生成更新状态与质量统计。
- 每周一的 GitHub Action 检查快照时效、上市核对日期、具体关系比例、测试和生产构建；它目前不自动采集或提交新证据。
- 推送到 `main` 后 GitHub Pages 自动发布；OpenAI Sites 在同一快照验证通过后单独同步。
- 没有新证据时只更新检查时间，不伪造来源截止日或数据变化日期。

完整证据政策和发布流程见 [`docs/WEEKLY_UPDATES.md`](docs/WEEKLY_UPDATES.md)。

## 技术架构

```mermaid
flowchart LR
    A["巨潮资讯、交易所、SEC、公司官网"] --> B["source_documents"]
    B --> C["claims 可复核事实"]
    C --> D["relations 类型化关系"]
    E["entities 公司与产业实体"] --> D
    D --> F["遍历、最短路径与条件影响计算"]
    F --> G["React Flow 研究工作区"]
```

- React 18、Vite、React Flow、Dagre
- 上游 / 下游多跳遍历、最短路径与条件影响计算
- 一份规范化快照生成中英文界面与搜索索引
- 静态部署，无需注册、后端服务或付费 API
- 可恢复的 URL 研究状态、本地观察列表和研究备注

## 本地运行

需要 Node.js `22.13+`。

```bash
git clone https://github.com/judefluen-coder/ai-chaingraph.git
cd ai-chaingraph
npm ci
npm run validate:snapshot
npm run dev
```

完整校验：

```bash
npm test
npm run validate:snapshot
npm run audit:relationships
npm run build
```

## 参与贡献

欢迎补充产业本体、实体归一化、关系证据、双语内容、图布局和数据质量规则。提交前请运行上面的完整校验。

数据贡献不得包含付费数据库导出、受限原文、个人账户数据、凭证或未经许可的长篇内容。贡献格式和审查要求见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

- 软件代码：MIT，见 [LICENSE](LICENSE)。
- 项目原创图谱结构与公开数据：CC BY 4.0，见 [DATA_LICENSE.md](DATA_LICENSE.md)。
- 外部来源文件仍受其原权利人的许可条款约束。

## 免责声明

AI-ChainGraph 是公开信息组织与产业研究辅助工具，不是投资决策工具。图谱中出现某家公司，只表示当前公开证据将它连接到某个产业要素，不代表对公司价值、经营质量、股价走势或未来收益的判断。请始终回到原始来源独立核验。
