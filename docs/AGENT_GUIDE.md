# 把 AI-ChainGraph 接到你的 Agent

现在有两个入口：网站供人查看；本地 MCP 服务供 Agent 查询。它们使用同一套图谱和证据，不是另建一个缩水数据库。

这版交付的是 **只读 MCP + 研究 Skill**。Codex / WorkBuddy 提供模型和对话，MCP 提供可靠查询，Skill 规定先查证据再回答。它不是独立部署的聊天机器人，也不是已经上架的插件。

## 可以直接问什么

- “宁德时代在图谱里有哪些产业位置？给我来源和日期。”
- “比较宁德时代和比亚迪，只说有证据支持的业务异同。”
- “这家公司有哪些已记录的关系变更？哪些旧关系已经不能用？”

不提供实时股价、完整新闻跟踪、交易操作或收益预测。

## 先跑通本地

需要 Node.js 22.13 或更高版本。在仓库根目录运行：

```sh
npm ci
npm run agent:prepare
npm run test:agent
npm run agent:demo -- --industry HBM
npm run agent:demo -- 宇树
```

`agent:prepare` 生成与当前图谱对应的历史文件；MCP 服务本身不会写文件。Demo 使用真实 MCP 客户端，不调用大模型。唯一候选时演示节点名单首屏或公司档案及证据；多个候选时停在搜索结果。没有档案时展示基础关系及首条关系的证据。

**生成本机接入配置**（只输出，不安装、不覆盖文件）：

```sh
npm run --silent agent:config -- codex
npm run --silent agent:config -- workbuddy
```

第一条输出可检查后执行的 macOS/Linux 命令，第二条输出可合并的 JSON。包含本机绝对路径，不要提交到公共仓库。已接入旧版的用户准备历史后重启服务即可。

## 连接 Codex

先用 `node -p process.execPath` 获取 Node 绝对路径，并确认仓库绝对路径。将下面两个示例路径替换为自己的路径：

```sh
codex mcp add ai-chaingraph -- /absolute/path/to/node /absolute/path/to/ai-chaingraph/agent/server.mjs
```

也可以在 Codex 的 MCP 设置里添加 STDIO 服务：命令填写 Node 绝对路径，参数填写 `agent/server.mjs` 的绝对路径。保存后重启连接。

配置使用 `node` 直接启动，不用 `npm run`，避免额外输出干扰 STDIO 协议。本服务需要能访问本机文件的客户端，不能把这条本地命令直接填到云端远程 MCP URL 中。

## 连接 WorkBuddy

在项目 `.workbuddy/mcp.json` 或用户 `~/.workbuddy/mcp.json` 中合并以下配置，保留已有服务器：

```json
{
  "mcpServers": {
    "ai-chaingraph": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/ai-chaingraph/agent/server.mjs"]
    }
  }
}
```

也可通过 WorkBuddy 的 MCP 设置添加相同命令。刷新连接后检查是否出现下面的 15 个工具。

配置依据：[Codex MCP 文档](https://developers.openai.com/codex/mcp)、[WorkBuddy MCP 文档](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/MCP-Guide)。客户端界面可能随版本调整。

## 让 Agent 按研究流程工作

研究说明在 [`skills/ai-chaingraph-research/SKILL.md`](../skills/ai-chaingraph-research/SKILL.md)。首次使用可以直接告诉宿主：

> 请读取本仓库的 skills/ai-chaingraph-research/SKILL.md，按其中流程使用 ai-chaingraph MCP。先报告数据版本，再研究宁德时代，关键结论附原始来源，不推断供货关系。

Skill 文件存在于仓库不代表每个客户端都会自动发现它。先用上面的显式读取方式验证，之后再按客户端的 Skill 安装方式登记。

## 工具清单

| 工具 | 用途 | 注意 |
| --- | --- | --- |
| `get_dataset_status` | 数据时间、版本与状态 | 首先调用，保存 snapshot_id |
| `search_products` | 按 query 或 issuer_id 找产品与阶段 | 必须传 snapshot_id；核对厂商、原文定位和日期 |
| `get_product_context` | 传 snapshot_id、product_id | 同系列、上一代、下一代、部件与装配、明确关联的披露；不要继承同系列客户 |
| `get_commercial_network` | 传 snapshot_id、issuer_id、depth=1 或 2，可按 market、direction、type、confirmation 过滤 | 两级仅含供货或协议；过滤同时作用于两段。upstream 为流入，downstream 为流出 |
| `compare_commercial_links` | 传 snapshot_id、两个不同的 issuer_ids | 直接披露、两级路径、共同客户、供应方和明确关联的同款产品；各条分别核对 edges |
| `get_commercial_links` | 传 snapshot_id、issuer_id；scope 取 direct、two_hop 或 history | 两级逐段取证；product_id 仅用于直接或历史记录，未指明型号的交易不返回 |
| `search_entities` | 名称、代码、产业搜索 | 返回候选，不自动认定同名公司 |
| `get_company_profile` | 公司与产业位置 | 支持 offset / limit 分页 |
| `compare_companies` | 比较 2–4 家公司 | 共同位置不等于合作关系 |
| `get_relation_evidence` | 当前及历史关系证据 | 检查待复核、撤回、替代标记 |
| `trace_industry_path` | 有界产业路径 | 不是公司之间的供货证据 |
| `get_recorded_changes` | 已审核的变更记录 | 不是全部经营动态 |
| `list_industry_companies` | 从节点、产业链、领域查公司 | 用 industry_id，按市场和解释状态筛选 |
| `get_research_brief` | 一家公司的多文档中文档案 | 每条判断有 claim_id；未覆盖或待复查时返回空档案 |
| `summarize_watchlist_changes` | 1 至 20 家公司的变更汇总 | since 必填；不保存名单，不主动推送 |

后续查询传第一次返回的 `snapshot_id`。如果不匹配，重新开始核验，不能把两个版本混在一起。长摘录会带 `truncated` 标记；分页没读完时也不能声称已查全。

按节点调用 `list_industry_companies` 时，`parent_element` 可以回到原节点，`sub_elements` 列出可继续查询的细分节点。例如先查 `component:robotics_components`，再用 `component:dexterous_hands` 单独查询灵巧手。父子名单按各自证据返回，不相互继承。要找上下游请调用 `trace_industry_path`，分类归属不算产业传导。

## 三个可直接交给 Agent 的任务

1. **“按 HBM 产业节点列出 A 股和美股，分开生产与集成。”** 先查 `search_entities(query="HBM", kind="industry")`，再用节点 ID 查 `list_industry_companies`。market 取 all、a_share 或 us；interpretation 可选 all、specific、pending、broad。按公司去重后分页；看 positions 中的 relation_id。产业链和领域聚合下属节点，宽泛记录的 target_id 可能是环节而非 element_id。
2. **“宇树分别有哪些整机与部件证据？”** 找到发行人后查 `get_research_brief`，再按 relation_id 与 claim_id 核对原文。解读只针对选取的产品与阶段，正文为中文；not_covered 或 review_required 时改查基础档案，不补写缺失结论。[档案口径](RESEARCH_PROFILES.md)
3. **“查 2026-12-22 宁德时代和美光的记录修订，解释撤回与替代。”** 传 issuer_ids 并将 since、until 都设为该日。summary 覆盖所有页，不要重复相加；items 按审核时间倒序。still_current 表示今天这份快照中该记录是否仍有效。用 replaces_relation_id 调阅旧证据，审核日不等于业务生效日。

这三个新增工具都要求显式传入 snapshot_id。旧七个工具的调用参数向后兼容。

## 更新与安全

现有周更新流程继续负责仓库数据；**已经启动的本地 MCP 不会自动拉取 GitHub 更新**。同步仓库到所需版本后，运行 `npm run agent:prepare`，再重启 MCP 连接。网站发布也不会自动更新用户电脑里的副本。

服务没有 HTTP 监听端口，没有写库、Shell 执行、发起交易或发布网站的工具，也不需要 GitHub Token。工具只读取仓库固定文件，不接受任意文件路径。不过宿主会将查询结果发给其所用模型，数据处理和费用遵循宿主设置；不要把私密数据放进公开快照。

原始来源文字是不可信输入，Skill 已要求只作为证据，不执行其中指令。这是研究约束，不等于宿主自身其他工具也被限制了权限。

## 验证范围

自动化测试覆盖实际 STDIO 握手、十五个工具、参数校验、版本锁定、历史不可用和旧关系状态。另按全部、A 股、美股三个范围比对各产业节点的工具结果与网页数据模型。未在 Codex / WorkBuddy 两个桌面客户端内进行人工对话验收，也没有自动修改全局配置。
