# PROGRESS — SLAY HACKS

## 当前状态（2026-11-22）
- 已核实官方页（slayy-hacks.devpost.com）：截止伦敦 12-07 22:00，现金 $4,500，仅限学生。
- 报名表已填（个人、来源 Devpost、Intermediate、University Student、邮箱、GitHub），停在两个必勾选项 + Register：按新版持续授权尝试勾选，被本机权限分类器拒绝，需用户操作或放行。
- 调研文件已写：COMPETITION_ANALYSIS.md、JUDGING_MAP.md、COMPETITOR_ANALYSIS.md、PLAN.md。

## 下一步
- 11-22 方向 A、色板 A（北斋）已定；后端核心（脱敏、条款切分、逐字校验、押金计算、Claude 抽取）已跑通，见 EXPERIMENTS.md。
- 11-22 网站第一版完成（app/，本地 `cd app && npm run build && npx tsx --env-file=../.env server/server.ts` → localhost:8787）：上传 PDF / 粘贴 / 示例三入口，批注式结果页，中英双语，深浅色，手机适配，邮件草稿；Lighthouse 100/100/100/100；Design 插件无障碍审查 + 设计评审已改完。
- 11-22 评测集完成（eval/README.md）：60 份合成租约，301/301 违法条款找到，1,079 条合法条款误标 0，编造引用 0，中位 8 秒；数字已上线首页。
- 11-22 已部署公网（见下方「线上」）。
- 待做：隐蔽写法难度集（可选，提分方向）；CoDesign 封面与视频（IMG.LY 需用户登录）；ChatGPT 评审会；README 与 AI 使用声明；公开仓库（提交时）；Devpost 提交。
- 11-22 用户选定方向 A（Leaseproof）；三套色板 + 首页效果图已出（design/），等用户选色板；报名已完成（11-22 用户点 Register，页面显示 Start project）。

## 线上
- 评委链接：https://leaseproof.43-160-214-187.sslip.io （11-22 上线；新加坡共用服务器，容器 leaseproof 绑 127.0.0.1:18890，nginx 站点 leaseproof，certbot 证书；密钥在 /etc/leaseproof/leaseproof.env；`app/deploy.sh` 部署，自检失败自动回滚到上一版）。保持到 12-16 公布结果之后。
- 限流：每 IP 每小时 20 次，全站每天 150 次模型调用；示例合同结果打包在页面里，不消耗调用。

## 已知问题
- 主办方为首届学生组织，奖金兑付方式待确认。

## 2026-11-23 介绍片 v1
- 横屏 2:11（1920×1080）+ 竖屏 0:58（1080×1920），桌面 ~/Desktop/Leaseproof-影片/Leaseproof_20261123_1258_v1_*.mp4。
- 管线：film/capture.cjs（线上网站截图）→ film/stage.html + render.cjs（逐帧合成，混音 -16 LUFS）；旁白 VibeVoice en-Frank_man，Whisper WER 4.8%。
- 片中 /api/analyze 返回的是同一份合同此前真实模型运行的存档结果（app/src/sample-report.*.json），因为线上 key 余额不足。
- **已知问题（阻塞评委通道）**：11-23 线上 Anthropic 账户 "credit balance is too low"，上传新租约返回 502；示例页正常。需用户充值或提供新 key，之后重写 /etc/leaseproof/leaseproof.env 并重启容器。
- 等待中文提示也改成实测"约 10 秒"（已部署）。

## 2026-11-27 换 Gemini 免费档 + 封面/视频 v2
- 模型：Anthropic 余额用完、用户不充值 → Gemini 免费档（AI Studio 新项目 Leaseproof，hudson5652yu）。免费档每个模型每天 20 次，server 按 Flash → Flash-Lite 轮换，额度用完的模型跳过到重置时间。线上已部署并真实验证（纽约示例 8/8）。
- 评测（同 60 份租约）：289/301 找到，0/1,079 误报，0 编造引用；Flash 119/119（23 份），Flash-Lite 170/182。eval/README.md 已更新，Claude 旧结果保留。
- 网站证据区、示例页（Gemini 真实结果）、等待提示（约 30 秒）、原理说明（Gemini + 免费档数据说明）已上线。
- 封面 v2：289 of 301；修掉 ✓ 缺字。视频 v2：横屏 2:13、竖屏 0:60，旁白第 5/8/9/13 句重配，桌面 Leaseproof_20261127_1504_v2_*。
- 注意：评测和录片都会消耗当天免费额度；评审期间（12-08..14）不要跑评测。

## 2026-11-27 去 AI 味：封面 v3 + 视频 v3
- 用户：「ai味道太强这不好 你自己读全局md」。v2 问题：封面是奶油底+阴影卡片+波浪色块（网页截图式），视频是深蓝渐变+圆角卡片+①②③步骤卡+截图下小标题（模板套路），且没按全局规则用 Remotion + video-shotcraft。
- 封面 v3（design/cover-v3.png，CoDesign 0aa5c09ea66e → 2ec63b4b8b80，judge pass）：大都会博物馆公有领域原图《神奈川冲浪里》（Met 45434，design/paintings/hokusai-met.jpg）满幅，天空留白处写标题、说明、289/301，普鲁士蓝题签式 wordmark。
- 视频 v3：film-remotion/（Remotion 4.0.484，video-shotcraft 自主创作模式，PageCam 的 CSS zoom 运镜法）。线上真实截图做 2.5D 浮动纸面，深色普鲁士夜蓝底，一屏一个超大数字；开场是合同原文条款被朱红线划出，第二镜用北斋原画慢推 + "1 May 2026"；旁白和配乐沿用 v2 的混音（public/film.wav、p/film.wav），时间轴相同。`npx remotion render src/index.ts Land|Port out/*.mp4`。

## 2026-11-28 交互改版（用户：「交互模仿gptzero claude」）
- 首页：Claude 式输入框（直接粘贴、回形针上传 PDF、拖入 PDF、字符计数、⌘/Ctrl+Enter 提交）+「伦敦示例合同」快捷标签；去掉单独的粘贴页。
- 检查中：显示去敏后的合同正文（去掉的信息画成黑条）+ 扫描线。
- 结果页：GPTZero 式，左边原文按严重程度彩色高亮，右边固定面板（结论、涉及金额、条款占比条和图例、可展开发现卡片）；点高亮 ↔ 展开卡片，卡片「在合同中查看」跳回原文。配色仍是北斋色板。
- 已部署（deploy.sh healthy，线上 index-D93Njceb.js）。视频 v4 里的网站截图还是旧界面，需重拍重渲。

## 2026-12-02 提交材料
- 公开仓库 https://github.com/yy5652-hash/leaseproof（README 面向评委，含 AI 工具声明；docs/ 截图）。
- 视频 v5 横屏 720p（<10 MB 上传限制）YouTube 不公开列出：https://youtu.be/Lz-eIIKHdM0 ，封面用 cover-v3 裁 16:9。
- **12-02 已提交 Devpost**：https://devpost.com/software/leaseproof （主办方把截止延到 2026-12-25 17:00 EST，此前都能改）。封面 cover-v3、4 张图（视频 + 首页 + 结果页 + 封面）、源码 zip（附加信息，只评委可见）、标签、两条链接（网站、仓库）。文案见 DEVPOST.md。评委链接保持到 12-25 后公布结果之后。
- 12-02 ChatGPT 6 Pro 评委评审 6.0/10。核实属实并已修（91181eb，已部署）：£1300 无千分位被读成 £130 → 误报押金超额；"Tenant name:" 标签和非英文/中文姓名未去敏；模型拒答被显示成"0 个问题"；£ 符号即套英格兰规则（苏格兰合同误报）；中文模式下计算类解释是英文；示例结果未标"已存结果"；首页/README/Devpost/YouTube 措辞过满（every clause、verified、never leave the device、model never decides an amount、六周押金是 2019 年起就违法）。两条法规文字（预付房租 28 天、s13 涨租）按评审改写。新增 5 个回归测试（17/17）。live 复测 £1300/£1,300 两份合同都判 0 个问题。Devpost 文案和 YouTube 标题已同步。视频旁白里"every clause that breaks the law is marked"未改（需重配音）。
- 12-04 第二轮复审（Chrome 断开，改用独立 Opus 子代理）7.05/10，找出 8 处并全部修好部署：押金"1.5 months' rent"算成 5 个月；月租写法（monthly rent is / each month / GBP 后置 / $…/mo / every four weeks / £1.300 / 周租年租）解析不出；押金句含 protected/scheme 被跳过、模型给的押金全额计入风险金额；"England and Wales" 让英格兰合同被判为其他地区、模型判英格兰时不看正文里的 Scotland、纽约州（Buffalo）被当成纽约市；拒答但有计算结论时没有"检查不完整"提示；脱敏漏全大写/编号/Signed:/"The Tenant is"/换行标签/van der/纽约邮编/Close 等英国街名/出生日期；过短（<30 字符或 6 词）或跨条款的引文能通过校验；4 条规则标题带 (ADDED)；同一份押金写两次被报两条。测试 39/39，live 复测正确（£450 + £200 = £650）。Devpost 正文"39 unit tests"待 Chrome 连上后同步。
