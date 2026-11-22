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
