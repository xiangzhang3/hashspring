# HashSpring 发稿后阅读检查

第 95 项涉及两条不同路径。文章存在性检查在入口执行，1.5 秒超时会进入容错路径。分析页使用独立阅读页，快讯交给正文服务继续查询。数据库失败日志不能直接证明浏览器显示了错误页。按同一 Vercel request ID 查找 article-read-failed、reader-recovery 及 flash-read-result。浏览器触发的恢复单独发出请求，按路径、时间、错误类别及 digest 关联。translated 只表明浏览器有翻译标记。

## 如何运行

Vercel 正式站每 5 分钟调用 /api/cron/check-publications。仅接受已配置的 CRON_SECRET，预览环境不运行。先应用 supabase/migrations 下的 publication_checks 迁移。仅 service_role 可用，巡检没有写入发稿表的操作。

快讯采用 HashSpring 入库时间 created_at，忽略 RSS 事件时间。已公开分析采用 created_at 与 published_at 较晚者。2026-12-30 06:30 UTC 起的记录满一小时后进入计划，覆盖当时已在站内的近期文章。每日简报是聚合页，没有独立发布事件。每个事件分别检查 en、zh、fil，三语分别记账，不代表已完成翻译。每轮最多 24 个网址，未完成的任务在后续批次补查，最长回看 7 天。撤稿不进入新任务。

巡检对正式网址做 GET，核实规范网址、文章标识、标题、正文或明确标记的存档摘要。只保存测量值、路径和请求编号。巡检 User-Agent 为 HashSpring-ReaderCheck/1.0，分析阅读量不计入该请求。首次遇到超时、错误页、8 秒以上慢页、备用页或翻译占位会再查一次并保留两次结果。异常并发执行时按领取次数限制旧任务写入。只检查服务器返回的可读 HTML，浏览器执行脚本后的结果独立核对。

## 排查

按 checked_at 查看 public.hs_publication_checks。仅用正式站已公开的文章路径进行独立浏览器直访和刷新。确认标题、可见正文、存档标注、来源、页面异常、网络错误和备用页标志。不要把仅有 HTTP 200 的响应计为成功。访问失败时通过 details 中的 requestId 查同一部署记录，区分连接超时、已撤稿、翻译占位、页面异常及纯文字降级。

停用时从 vercel.json 中移除该任务并部署，保留历史记录以便复查。
