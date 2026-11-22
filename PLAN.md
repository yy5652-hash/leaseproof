# SLAY HACKS 计划（待用户确认）

截止：伦敦 2026-12-07 22:00。现金奖 $2,000 / $1,200 / $800 / $500。仅限学生，个人可参赛。

## 路线判断
分数卡在"判断与呈现"（评委主观打分，Responsible AI 单列 15%），不是算力或训练。走"强模型在环 + 程序校验输出"，不训练模型。

## 候选方向（按性价比排序，请选一个）
| # | 方向 | 预期优势 | 成本 | 风险 |
|---|---|---|---|---|
| A（推荐） | **Leaseproof**：海外学生租房合同检查。上传合同 PDF → 浏览器内脱敏 → 逐条标出违法收费、押金、违约、通知期风险，每条附逐字引用（程序校验）+ 英国/纽约法条链接 → 一键生成给房东的英文邮件 | 人群明确（国际学生）、损失可量化、Responsible AI 很好讲；与我们已提交过的项目不重复 | 约 8 个工作日 | 法条库要人工核对，范围先限英格兰 + 纽约市 |
| B | 美国医疗账单审核：对照 CMS 公开的 NCCI 编码规则找重复收费、拆分收费 | 技术分高、数据权威 | 约 10 天 | 需要真实账单样本；评委非美国人可能无感 |
| C | 课程大纲 → 学习计划与考试风险（中英） | 复用 Takeable 能力最快 | 约 5 天 | 与 Takeable 太近，原创性和"本期新做"有风险 |

差异化（我们自己的）：引用必须逐字存在于原文、法条必须来自自建核对过的库，校验不过就不显示 —— 公开同类工具都没有这一步。

## 执行步骤（以 A 为例）
1. 11-23：选画作色板，出 2–3 套色板 + 首页效果图给你挑。
2. 11-24 ~ 11-28：核心流程（PDF 解析、条款切分、模型抽取、引用校验、法条库 ≈40 条）。
3. 11-29 ~ 12-01：自建评测集（公开模板合同 + 手工埋入问题条款，约 30 份），测召回/精确率，得出封面硬数字。
4. 12-02 ~ 12-03：双语、手机端、空状态/报错、Lighthouse ≥90、部署（免登录）。
5. 12-04 ~ 12-05：按 demo-video-spec 出 2–4 分钟视频；README、截图、Devpost 文案（只写亮点）。
6. 12-06：评委视角自评 + 无痕窗口检查所有链接，提交。12-07 留作缓冲。

## 需要你做的
- 报名页最后两个勾选（资格要求、规则与条款）和点 Register。
- 选方向（A/B/C）。

## 按 11-22 新版全局规则的调整
- 报名（第 6 步持续授权）：表单已填好，但本机 Claude Code 的权限分类器拦下了"勾选同意"两次点击，需用户自己点两个勾 + Register，或在权限设置里放行后由 Claude 完成。声明内容全部属实（19 岁、学生、非公司、居住地中国不在排除名单）。
- AI 使用声明（第 2 步）：规则未要求披露 → README 与 Devpost 末尾写明 Claude Code（Anthropic）、OpenAI Codex 及用途；产品内用到的模型在 AI Implementation 一节逐个列名称、来源、用途。
- LLM 比赛六层：本场不是 Kaggle 训练赛，不适用训练层；只借用"能程序校验就不靠模型自评"（引用逐字校验）和"规则能解决的不交给 LLM"（法条库 + 规则引擎，LLM 只做抽取）。
- 评委交付标准：
  - 配色取自公有领域画作（Met/Rijksmuseum/AIC CC0），浅色/深色两套，WCAG AA，记入 DESIGN.md；开发前先出 2–3 套色板 + 首页效果图给用户选。
  - 硬证据：自建评测集的引用校验通过率 / 风险条款召回率，封面、简介、视频、README 四处一致。
  - 评委链接免登录，AI 结果预热缓存，部署自检 + 回滚，链接保持到 12-16 公布后。
  - 第一版完成后开 ChatGPT 评审会（规则未禁止把自己作品给第三方 AI 看），以评委和目标用户两种身份按 5 项评分表打分，改到无高优先级意见。
  - 提交前按 SUBMISSION_CHECKLIST.md 核对；核对通过后按持续授权直接提交，事后记录。
- 演示视频按技能 demo-video-spec 做；本作品免登录，不涉及 login-signup-spec。

## 评委交付标准第 0 条「美观靠工具」（11-22 新增）
- 网站：frontend-design 技能实现（套选定画作色板）→ UI Design Review（ui-review / ui-polish / ui-compare，375 与 1440）→ Design 插件 design-critique、accessibility-review。
- 封面：CoDesign create / video-thumbnail-template，brand 套画作色板；不用网页截图凑封面。
- 视频：20 秒短片 CoDesign launch-video；2–3 分钟介绍片 video-shotcraft；按 demo-video-spec。
- 封面与视频过 CoDesign judge（8 维度均 ≥8），网站过 UI Design Review，再开 ChatGPT 评审会。
- 规则未限制 AI 生成素材。
- 现状（11-22 重启后）：frontend-design、Design（design-critique / accessibility-review）、CoDesign（create / brand / judge / launch-video / animate / video-thumbnail-template）可用；UI Design Review 与 video-shotcraft 未装，网站审查用 design-critique + accessibility-review 代替，长片走 Remotion + demo-video-spec；IMG.LY 未登录，生成素材时请用户登录。
