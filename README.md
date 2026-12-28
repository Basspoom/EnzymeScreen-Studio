# 酶筛选

[打开工作台](https://basspoom.github.io/EnzymeScreen-Studio/) · [浏览示例](https://basspoom.github.io/EnzymeScreen-Studio/?examples=NIT)

首页可填写 EC 编号、选择参考蛋白来源、载入候选 FASTA 和指定底物。右上角的「示例」提供四组预置输入。点击案例可检查参数和候选文件，按「开始筛选」后才创建任务并加载反应资料。预填页的「查看结果」可直接查阅独立的归档任务。

本项目是静态交互原型。计算流程由浏览器模拟，数据来自已有归档，不执行新的结构预测或训练。结构预测默认选中 BiooFold2。

## 本地预览

在仓库根目录运行 `python preview.py`，打开 [本机工作台](http://127.0.0.1:23615/)。仅监听本机。示例与任务封面使用 WebGL 显示参考复合物。拖动可调整视角，松开后继续转动。

| 案例 | 参考蛋白 | 候选 | 推荐文献 / 检索结果 | 核心规则 / 细则 |
| --- | --- | ---: | ---: | ---: |
| [NIT · 扁桃腈水解](https://basspoom.github.io/EnzymeScreen-Studio/?case=NIT) | NitA · Q5EG61 对应的 P227T 变体 | 133 | 8 / 14 | 10 / 70 |
| [AmDH · 环己酮与氨的还原胺化](https://basspoom.github.io/EnzymeScreen-Studio/?case=AmDH) | CfusAmDH · S9Q235 | 73 | 10 / 14 | 12 / 61 |
| [GH1 · pNPG 水解](https://basspoom.github.io/EnzymeScreen-Studio/?case=GH1) | TnBgl1A · B9K7M5 | 102 | 5 / 9 | 9 / 50 |
| [IRED · 环己酮与甲胺的还原胺化](https://basspoom.github.io/EnzymeScreen-Studio/?case=IRED) | AspRedAm · Q2TW47 | 171 | 4 / 8 | 10 / 89 |

通过 `?case=AmDH&view=rules` 可直接进入审核。`view` 也可设为 `papers`、`ranking`、`report` 或 `experiment`。带有 `run` 的地址只适用于保存任务的浏览器和站点。旧案例的链接会回到示例列表。

## 交互与数据范围

- 四组案例对应论文补充表 S1 至 S10，含 479 条去重候选、41 组规则和 270 条细则。网页逐条沿用归档排名和原始评分，直方图按 0.02 分箱。网页不包含实验标签、对照模型评分或手稿文件。
- 信息获取、检索、下载、GPU 状态和结构预测进度由浏览器模拟。候选详情和导出中的结构使用相应参考模型。修改规则或换入自定义序列后沿用归档数据，不执行预测、重新测量候选或真实模型训练。请勿将网页输出用于科学结论。
- “实验反馈”默认勾选评分前 10 条，可改数量、搜索、跨页选择，或从排名表带入勾选结果。确认后可下载批次模板，手动填写或导入 `id,activity_percent` 两列结果。部分录入会自动保存在浏览器中。提交后模拟更新剩余候选顺序，排除本轮及此前已测蛋白。命中统计使用相对活性 ≥ 50% 的阈值。
- 候选输入与反馈保存在本机站点存储中。清除站点数据会清除任务。站点无构建步骤，使用相对路径和 `.nojekyll`。`demo/` 下的四份 FASTA、参考结构、规则和排序数据可公开下载。

## 结构与规则

规则审核使用五份归档 BiooFold2 复合物，包含参考蛋白、底物和对应辅酶。NIT 的目标底物为外消旋扁桃腈，规则审核采用归档的 R 构型。AmDH 可切换 NADH 与 NADPH 两种状态，封面、审核视图和 CIF 下载同步更新。修改细则后先保存，再确认评分。

## 文献审核与补充

四个案例共 45 条真实题录，27 篇推荐文献中有 22 篇可在页面内阅读 PDF。检索后可逐篇下载，或勾选后批量下载。每篇下载完成后才会显示「阅读PDF」。仅有题录的条目不提供阅读按钮。

| 案例 | 可在页内阅读的推荐文献 | 仅题录 |
| --- | ---: | --- |
| [NIT](https://basspoom.github.io/EnzymeScreen-Studio/?case=NIT&view=papers) | 6 / 8 | NIT_P3、NIT_P4 |
| [AmDH](https://basspoom.github.io/EnzymeScreen-Studio/?case=AmDH&view=papers) | 8 / 10 | AmDH_P1、AmDH_P5 |
| [GH1](https://basspoom.github.io/EnzymeScreen-Studio/?case=GH1&view=papers) | 4 / 5 | GH1_P5 |
| [IRED](https://basspoom.github.io/EnzymeScreen-Studio/?case=IRED&view=papers) | 4 / 4 | 无 |

全部题录中，[15 份原件随站点发布](demo/articles/README.md)，2 篇由浏览器直接从曼彻斯特大学加载，10 篇通过 Google 文档查看器嵌入公开 PDF。其余 18 篇在文献列表中仅展示题录。外部预览依赖来源站点和阅读服务的可用性。页面模拟下载进度，实际原件在点击阅读或导出文献包时加载，已导入的文件优先在浏览器内打开。

「下载所选文献包」会将题录、来源链接和浏览器能获取并核验的原件打包。解压后打开 `index.html` 即可查阅。「补充文献」支持按 DOI 或标题检索四组归档、上传 PDF 或导入文献包。上传的文件只保存在当前浏览器中，补充记录随任务保存。补充文献不会自动生成已验证的规则。

## 文件与检查

`app.js`、`app.css`、`viewer.js` 负责原工作台页面与结构查看，`studio.js` 和 `studio.css` 负责文献阅读与打包、案例预览与动效。`demo.js` 读取 `demo/<案例>/` 的 `task.json`、`candidates.fasta`、`ranking.json` 和 mmCIF。`experiment.js` 负责批次与反馈。

可选检查需要 Node.js、Playwright 和 Chromium。预览启动后运行 `node check.cjs`。可用 `CHROMIUM_PATH` 指定浏览器，`PREVIEW_URL` 指定以斜杠结尾的预览根地址。检查涵盖首页、示例入口、拖动后恢复旋转、预填输入、反应式对齐、文献选择与检索、报告、输入 ID 和排名、五个参考场景、文献定位、默认预测模型、原始分数分布、跨页选样和反馈续填。

参考蛋白资料来自原工作台归档的 [UniProt](https://www.uniprot.org/) 条目，化合物图与构象沿用 [PubChem](https://pubchem.ncbi.nlm.nih.gov/) 归档，各页提供对应链接。运行依赖随附许可，包括 [3Dmol.js](vendor/3Dmol-LICENSE.txt)、[PDF.js](vendor/pdfjs/LICENSE)、[JSZip](vendor/JSZip-LICENSE.markdown) 与 [Lucide](vendor/lucide-LICENSE.txt)。

## Contributor

[@Basspoom](https://github.com/Basspoom)
