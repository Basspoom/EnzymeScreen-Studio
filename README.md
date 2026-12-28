# 酶筛选

[打开工作台](https://basspoom.github.io/EnzymeScreen-Studio/) · [浏览示例](https://basspoom.github.io/EnzymeScreen-Studio/?examples=C2)

首页可填写 EC 编号、选择参考蛋白来源、载入候选 FASTA 和指定底物。右上角的「示例」提供四组预置输入。点击案例可检查参数和候选文件，按「开始筛选」后才创建任务并加载反应资料。预填页的「查看结果」可直接查阅独立的归档任务。

本项目是静态交互原型。计算流程由浏览器模拟，数据来自已有归档，不执行新的结构预测或训练。结构预测默认选中 BiooFold2。

## 本地预览

在仓库根目录运行 `python preview.py`，打开 [本机工作台](http://127.0.0.1:23615/)。仅监听本机。示例与任务封面使用 WebGL 显示参考复合物。拖动可调整视角，松开后继续转动。

| 案例 | 候选记录 | 有归档评分 | 推荐文献 / 检索结果 | 核心规则 / 细则 | 参考模型 |
| --- | ---: | ---: | ---: | ---: | --- |
| [C2 · 乙酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C2) | 1,561 | 1,560 | 4 / 10 | 9 / 26 | W6R2Y2 |
| [C4 · 丁酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C4) | 1,572 | 1,570 | 5 / 10 | 10 / 24 | W6R2Y2、Q9HZY8 |
| [C8 · 辛酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C8) | 1,547 | 1,546 | 7 / 13 | 9 / 25 | W6R2Y2、Q1G1I7 |
| [AroQ · 分支酸](https://basspoom.github.io/EnzymeScreen-Studio/?case=AroQ) | 3,074 | 3,067 | 10 / 17 | 9 / 36 | P0A9J8 |

每个数据集单独计数。7,754 条候选记录中有 11 条未评分，保留在输入及失败记录中，不参与推荐。`?case=C4` 可查看预置输入。`?case=C4&view=rules` 可直接进入审核，`view` 也可设为 `papers`、`ranking`、`report` 或 `experiment`。包含 `run` 的地址只能在保存该任务的浏览器和站点使用。

## 交互与数据范围

- 数据取自酶筛选工作台的 `four_reactions_rebuild_20261207` 归档，采用 `reference_complexes_20261207` 的审核规则、证据与六个参考复合物，按 `current_rules_evaluation_20261207` 中的 `selection_order` 展示候选。排名页和报告的直方图按每条候选的原始评分计数，分箱宽度 0.02，未评分记录不计入。C2 和 AroQ 按原始评分排序。C4 和 C8 按参考分支内百分位排序，详情保留分支原始分。未打包实验真值。
- 信息获取、检索、下载、GPU 状态和结构预测进度由浏览器模拟。候选详情和导出中的结构使用相应参考模型。修改规则或换入自定义序列后沿用归档数据，不执行预测、重新测量候选或真实模型训练。请勿将网页输出用于科学结论。
- “实验反馈”默认勾选评分前 10 条，可改数量、搜索、跨页选择，或从排名表带入勾选结果。确认后可下载批次模板，手动填写或导入 `id,activity_percent` 两列结果。部分录入会自动保存在浏览器中。提交后模拟更新剩余候选顺序，排除本轮及此前已测蛋白。命中统计使用相对活性 ≥ 50% 的阈值。
- 候选输入与反馈保存在本机站点存储中。清除站点数据会清除任务。站点无构建步骤，使用相对路径和 `.nojekyll`。`demo/` 下的四份 FASTA、参考结构、规则和排序数据可公开下载。

## 结构与规则

规则审核使用与归档规则配套的六份 ESMFold2 预测复合物，包含参考蛋白和相应底物。C4 和 C8 可切换参考分支，封面、审核视图和 CIF 下载同步切换。三个酯类任务的五份参考模型只用于蛋白几何审核，底物姿态仍需核实。调整细则后先保存修改，再确认评分。已有结果保留在原任务中。

## 文献审核与补充

每组按原先的证据清单推荐下载，另附来自同反应检索归档的相关题录。可逐篇审核，调整下载名单后再选择用于规则的文献。全文缺失时可打开来源或导入 PDF。仅有题录的记录不计为可读全文。新增文献不会凭空产生已验证的规则。

「补充文献」按 DOI 或标题在四组归档中检索，已有全文可阅读和下载。未命中时可保留待核对题录，自行打开出版页或 PubMed。新上传的 PDF 只保存在本机浏览器，补充记录随当前任务保存。


[文献与证据](https://basspoom.github.io/EnzymeScreen-Studio/?case=C2&view=papers) 支持并排对照、查找、翻页、缩放、全屏、新标签页及下载。窄窗口会切换成列表与阅读标签页。机制审核中点击文献页码可直接定位对应证据。

四组共有 50 条检索记录，含 26 条推荐记录，推荐文献去重后为 18 篇。站点随附 [5 篇开放许可原文及出处](demo/articles/README.md)，其余文章提供 DOI 或 PMID、摘要和证据。通过“导入本机文献”可批量匹配持有的原始 PDF 或配套 ZIP。其他版本可在对应卡片选择“打开本机 PDF”，版本不同可能导致页码偏移。文件仅保存在当前浏览器的 IndexedDB，可单独清除，不会上传。更换设备、站点或浏览器后需重新导入。

在原工作台所在的电脑上，`preview.py` 可按归档文件哈希读取本机文献库。若仅需复现无本机文献的静态站点，可运行 `python -m http.server 8080 --bind 127.0.0.1` 后打开 [静态版](http://127.0.0.1:8080/)。

## 文件与检查

`app.js`、`app.css`、`viewer.js` 负责原工作台页面与结构查看，`studio.js` 和 `studio.css` 负责本机文献、案例预览与动效。`demo.js` 读取 `demo/<案例>/` 的 `task.json`、`candidates.fasta`、`ranking.json` 和 mmCIF。`experiment.js` 负责批次与反馈。

可选检查需要 Node.js、Playwright 和 Chromium。预览启动后运行 `node check.cjs`。可用 `CHROMIUM_PATH` 指定浏览器，`PREVIEW_URL` 指定以斜杠结尾的预览根地址。检查涵盖首页、示例入口、拖动后恢复旋转、预填输入、反应式对齐、文献选择与检索、报告、输入 ID 和排名、六个参考场景、文献定位、默认预测模型、原始分数分布、跨页选样和反馈续填。

参考蛋白资料来自原工作台归档的 [UniProt](https://www.uniprot.org/) 条目，化合物图与构象沿用 [PubChem](https://pubchem.ncbi.nlm.nih.gov/) 归档，各页提供对应链接。运行依赖随附许可，包括 [3Dmol.js](vendor/3Dmol-LICENSE.txt)、[PDF.js](vendor/pdfjs/LICENSE)、[JSZip](vendor/JSZip-LICENSE.markdown) 与 [Lucide](vendor/lucide-LICENSE.txt)。
