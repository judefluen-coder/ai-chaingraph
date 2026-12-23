# 上市公司深度档案

**长鑫做 DRAM，能否直接放进 HBM 名单？** 不能。先看[补充法律意见书](https://static.sse.com.cn/stock/disclosure/announcement/c/202605/002170_20260527_0LW5.pdf)界定主营，再看[招股书第 121 页](https://static.sse.com.cn/stock/disclosure/announcement/c/202605/002170_20260520_C5DZ.pdf#page=121)列出的芯片和模组。这两份材料支持 DRAM 产品判断，不足以认定 HBM 量产。下一次应找具体代际、客户验证和出货披露。

**同一公司可以同时处在几个阶段。** [美光量产公告](https://investors.micron.com/news/press-release/2024/Micron-Commences-Volume-Production-of-Industry-Leading-HBM3E-Solution-to-Accelerate-the-Growth-of-AI-02-26-2024/default.aspx)和[2025 财年报告](https://www.sec.gov/Archives/edgar/data/723125/000072312525000028/mu-20250828.htm)对应的是特定日期和产品。HBM3E 的量产不能套到当期仍在送样的 HBM4。单方提及型号也不构成双方确认的在执行合同。

## 怎么查

网页：在公司详情的产业位置下展开「研究档案」，点击资料标题查看原文，点击「查看关系」核对图谱证据。档案随可选的变更记录加载；档案失效或记录不可用时不展示，不影响基础关系查询。

在仓库根目录安装依赖后运行：

```sh
npm run agent:prepare
npm run research:profiles -- 宇树
npm run research:profiles -- --role manufacture --stage volume
npm run --silent research:profiles -- NVDA --json
```

无参数列出全部可用档案。名称和代码按候选匹配，核对发行人 ID；角色和阶段须命中同一条判断，返回整份档案以保留上下文。JSON 包含关系 ID、主张 ID、原始动作和历史事件；历史不可用时为 null，不是零变更。

- 角色：develop 研发、manufacture 生产、provide 提供、integrate 集成、operate 运营、use 使用、distribute 分销、invest 投资、participate 仅参与。
- 阶段：plan 规划、investment 参股、research 研发、sample 样品或试产、product 已披露产品、orders 获单、volume 批产、deployed 已应用。它们不是高低评分。
- 主体：issuer 发行人、subsidiary 子公司、group 集团多主体、investee 参股布局、joint 联合项目。档案解释针对具体产品和阶段，不能将图谱原始动作直接理解为已量产。

## 首批范围与扩展

v1.9.0 共 100 份，其中 40 份从两份商业披露出发。比如 `npm run research:profiles -- 燧原科技` 区分板卡加工和生态合作。每项引用 `business_id` 和交易证据的 `source_id`，可来自交易对方，不使用仅验证身份的来源。查询结果用 relation_id 取证，商业记录没有 claim_id；阶段沿用供货、签约、验证或列名等原始口径。归档后整份档案转入复核。

v1.6.0 从已有公开材料整理了中国巨石、国芯科技、云天励飞、艾森股份、宝鼎科技、海能达、捷顺科技、崇达技术、平治信息、矽电股份，合计 30 家。另有[四条关系修订](../data/weekly-candidates/2026-12-22-light-research.batch.json)：横河精密和星德胜从集成改为部件生产，起帆电缆和 Allegro 从宽泛参与细化为研发。这些是对历史披露的重读，不是新业务公告。

v1.4.0 首批：英伟达、超威半导体、美光、海光、长鑫、台积电、宇树、科沃斯、数据港、微软、云赛智联、荣亿精密、仕佳光子、拓荆科技、景嘉微、广立微、兆易创新、炬芯科技、金海通、鼎龙股份。档案引用两份不同文档，不代表两家独立机构交叉验证，也不代表每个判断都有两份证据。

1. 每周 `npm run audit:research` 在 `output/research-quality.json` 列出失效档案、轮换的 5 家复查对象和最多 5 家多文档候选。补资料从 seek_second_source 开始；清单不自动采信或抓取外部内容。
2. 查原文，记录主体、型号和当时阶段；新增证据走[审核批次](WEEKLY_UPDATES.md)。2026-12-22 的[深度回填](../data/weekly-candidates/2026-12-22-depth.batch.json)补入 5 份文档、替换 8 条关系，保留原始记录，语义待审从 212 条降至 209 条。
3. 按[现有档案](../data/research-profiles.json)补充问题、判断和边界。产业类判断绑定当前同一发行人的关系和主张，至少两份不同来源 URL。旧关系被替换、撤回或进入待审后，整份档案暂停展示，人工复核并更新引用后恢复。不要因文案更新推进周检日期。
4. 首批完成时还有 51 家通过多文档和具体动作初筛；即使全部可用，达到 200 家仍需额外补足至少 129 家的入选条件。每周记录实际复核耗时、通过数和退回原因，再决定下一批规模。
