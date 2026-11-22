# DESIGN — Leaseproof（11-22 用户选定方案 A：北斋）

三套候选色板，均取自公有领域画作（脚本 design/extract.py、design/accents.py，Pillow median-cut 取主色，按规则只调明度不换色相）。

| 方案 | 画作 | 来源 | 主要变量 |
|---|---|---|---|
| A 浅·纸本 | Katsushika Hokusai, *Under the Wave off Kanagawa*, c.1830–32 | Met 45434（公有领域）；图像经 Wikimedia Commons | bg #f8f1df · card #fffcf2 · text #1d2f45 · primary #2b4a69 · accent #a8732a |
| B 深·夜蓝金 | Johannes Vermeer, *Young Woman with a Water Pitcher*, c.1662 | Met 437881（公有领域）；图像经 Wikimedia Commons | bg #121c27 · card #1b2835 · text #f3efe6 · primary/accent #d4a35c |
| C 浅·水色 | Claude Monet, *Water Lilies*, 1906 | Art Institute of Chicago 16568（CC0） | bg #eef4f5 · card #fff · text #1b2f38 · primary #305769 · accent #2f7d8c |

状态色（风险/通过）由画作色相调明度得到。选定后补另一模式（浅/深）一套，并用对比度脚本验证 WCAG AA。
效果图：design/mockup-A-hokusai.jpg、mockup-B-vermeer.jpg、mockup-C-monet.jpg（design/mockup.html?p=a|b|c）。
字体：Fraunces（标题）+ Inter（正文）。产品名 Leaseproof 为暂定，需查重名。

## 前端设计方案（11-22，frontend-design 两轮）
- 主体：学生拿到英文租约，最怕"看不懂、不知道哪条违法"。页面最有代表性的东西就是"一页被律师批注过的合同"。
- 色彩（北斋 A）：纸 #f8f1df、卡 #fffcf2、墨 #1d2f45、普鲁士蓝 #2b4a69（北斋用的柏林蓝，主色/批注墨水）、浪沫 #6e818c（次要文字）、赭 #a8732a（金额强调）、违法 #a4412c、合规 #3f6e5a。深色：底 #14202d、纸 #1b2a3a、墨 #efe6cf、蓝 #8fb3d6。
- 字体：合同正文 Newsreader（文件感）；界面 Public Sans（美国政府公共字体，公文感、中性）。不用大写小标签、不用等宽数字标签、不在按钮后加箭头。
- 版式：首屏左窄栏 = 一句标题 + 三个动作（上传 PDF / 粘贴文字 / 试示例合同）；右宽栏 = 一张"纸"，示例合同条款左侧有普鲁士蓝括线，右页边是批注（法条 + "原文已核对"）。结果页沿用同一张纸，换成用户合同；手机上批注落到条款下方。
- 唯一大胆处：页边批注（墨水括线 + 批注卡）。其余克制：无渐变、无统一圆角卡片墙、阴影只给纸张一层。
- 自查改动：初稿是"米色底 + 衬线大标题 + 强调色单词"（AI 常见套路 1 + 单词强调），改为：标题用 Public Sans 中粗、无单词变色；衬线只用于合同正文；强调色是普鲁士蓝不是陶土色。
