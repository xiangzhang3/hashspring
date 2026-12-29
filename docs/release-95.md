# HashSpring 验收记录 95

基线为 main ab310c5。独立分支 codex/hs95，未经生产验收。

- 分析详情页、通用侧栏、顶部行情及分享按钮增加客户端错误隔离。行情数据非数组时返回空列表。页面错误如有 digest 则显示编号并在重试时重新加载。
- 历史数字链接先查 slug，再查已发布分析 ID。数据库故障不按缺稿处理。
- 语言切换保留当前页面、查询参数及锚点。HS_LANGUAGE_PREVIEW=1 仅供预览环境开启。未开启时不变更生产根路径跳转。
- 预览首页 /ko /ja /ru /es /pt /ar 提供本地导航、英文分析入口及缺数据提示。阿语 RTL，六页 noindex。未完成全文翻译和全站语言切换。
- npm run build 通过，外部 Google 字体预优化跳过。node tests/regions95.cjs、english-article.cjs、localization.cjs、quotes-brief.cjs、flash-en-backfill.cjs（均在 tests 目录）通过。
- 未关闭 #95。生产原链接 10 次 HTTP 200 不代表浏览器刷新通过。需在实际浏览器开启及关闭翻译，分别直访、站内跳转和刷新，检查正文、控制台与重试。尚无独立永久存档。
- 回滚可撤销本次提交。生产发布后另记部署 ID、日期、复测路径与失败情况。
