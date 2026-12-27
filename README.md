# 酶筛选 · 0.2.1 网页演示

[打开网页演示](https://basspoom.github.io/EnzymeScreen-Studio/) · [经典版入口](https://basspoom.github.io/EnzymeScreen-Studio/?ui=classic)

打开首页默认进入新版，可在同一任务中切换经典版与新版。经典版从原工作台表单开始，新版可直接旋转三维参考复合物，或进入规则审核、排名与实验反馈。两个界面共用浏览器内的任务数据。

## 本地预览

在仓库根目录运行 `python preview.py`，打开 [新版](http://127.0.0.1:23615/?ui=studio) 或 [经典版](http://127.0.0.1:23615/?ui=classic)。仅监听本机。三维视图需要 WebGL。可点“开始完整演示”，确认反应后，在“文献与证据”和“结构预测”中分别开始下载和模拟预测。确认文献与规则后可查看排名。

| 案例 | 候选记录 | 有归档评分 | 文献 | 核心规则 / 细则 | 参考模型 |
| --- | ---: | ---: | ---: | ---: | --- |
| [C2 · 乙酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C2) | 1,561 | 1,560 | 4 | 9 / 26 | W6R2Y2 |
| [C4 · 丁酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C4) | 1,572 | 1,570 | 5 | 10 / 24 | W6R2Y2、Q9HZY8 |
| [C8 · 辛酸对硝基苯酯](https://basspoom.github.io/EnzymeScreen-Studio/?case=C8) | 1,547 | 1,546 | 7 | 9 / 25 | W6R2Y2、Q1G1I7 |
| [AroQ · 分支酸](https://basspoom.github.io/EnzymeScreen-Studio/?case=AroQ) | 3,074 | 3,067 | 10 | 9 / 36 | P0A9J8 |

每个数据集单独计数。7,754 条候选记录中有 11 条未评分，保留在输入及失败记录中，不参与推荐。`?case=C4&demo=rules` 可新建一个直接进入审核的演示任务，`demo` 也可设为 `papers`、`ranking`、`report` 或 `experiment`。包含 `run` 的地址只能在保存该任务的浏览器和站点使用。

## 交互与数据范围

- 数据取自 0.2.1 工作台的 `four_reactions_rebuild_20261207` 归档，采用 `reference_complexes_20261207` 的审核规则、证据与六个参考复合物，按 `current_rules_evaluation_20261207` 中的 `selection_order` 展示候选。C2 和 AroQ 展示原始评分。C4 和 C8 按参考分支内百分位排序，详情保留分支原始分。未打包实验真值。
- 信息获取、检索、下载、GPU 状态和结构预测进度由浏览器模拟。候选详情和导出中的结构使用相应参考模型。修改规则或换入自定义序列后使用归档数据演示交互，不执行预测、重新测量候选或真实模型训练。请勿将演示输出用于科学结论。
- “实验反馈”默认勾选评分前 10 条，可改数量、搜索、跨页选择，或从排名表带入勾选结果。确认后可下载批次模板，手动填写或导入 `id,activity_percent` 两列结果。部分录入会自动保存在浏览器中。提交后模拟更新剩余候选顺序，排除本轮及此前已测蛋白。命中统计使用相对活性 ≥ 50% 的演示阈值。
- 在工作台所在的 Windows 电脑上，`preview.py` 通过哈希匹配本机文献库，支持定位原文页。仓库不含 PDF。在其他电脑上可用 `python -m http.server 8080 --bind 127.0.0.1` 预览纯静态模式，打开 [静态版](http://127.0.0.1:8080/)，通过证据摘录、页码和 DOI 或 PMID 查阅出处。
- 候选输入与反馈保存在本机站点存储中。清除站点数据会清除任务。站点无构建步骤，使用相对路径和 `.nojekyll`。`demo/` 下的四份 FASTA、参考结构、规则和排序数据可公开下载。

## 文件与检查

`app.js`、`app.css`、`viewer.js` 负责原工作台页面与结构查看，`studio.js` 和 `studio.css` 负责版本切换、案例预览与动效。`demo.js` 读取 `demo/<案例>/` 的 `task.json`、`candidates.fasta`、`ranking.json` 和 mmCIF。`experiment.js` 负责批次与反馈。

可选检查需要 Node.js、Playwright 和 Chromium。预览启动后运行 `node check.cjs`。可用 `CHROMIUM_PATH` 指定浏览器，`PREVIEW_URL` 指定以斜杠结尾的预览根地址。检查涵盖输入 ID 和排名、六个参考场景、文献定位、两种界面、跨页选样和反馈续填。

参考蛋白资料来自原工作台归档的 [UniProt](https://www.uniprot.org/) 条目，化合物图与构象沿用 [PubChem](https://pubchem.ncbi.nlm.nih.gov/) 归档，各页提供对应链接。运行依赖随附许可，包括 [3Dmol.js](vendor/3Dmol-LICENSE.txt)、[PDF.js](vendor/pdfjs/LICENSE)、[JSZip](vendor/JSZip-LICENSE.markdown) 与 [Lucide](vendor/lucide-LICENSE.txt)。
