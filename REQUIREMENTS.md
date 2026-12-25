# HashSpring 需求规则记录

> 每次更新必须写入此文件，不再重复沟通。

## 品牌 / 翻译规则
- **LBank** 是一个完整的品牌名称（交易所），不可拆分翻译。禁止将 "bank" 单独翻译为"银行"。
- **Bitget** 是一个完整的品牌名称，不可拆分。
- **Bybit** 是一个完整的品牌名称，不可拆分。
- 所有交易所名称（Binance, OKX, Bybit, Bitget, LBank, Coinbase 等）均为专有名词，保持原文。

## 交易所内容限流规则
- **Bitget**: 4小时内最多推送1条。优先级：上线信息 > 功能性信息 > 下架信息 > 其他
- **LBank**: 4小时内只推送上线信息，不推送其他类型
- **Binance / OKX / Bybit**: 不限流，正常推送

## 快讯排序规则
- 严格按发布时间倒序（最新的在最前面）
- 不再按重要级别（red/orange/blue）重排

## SEO 规则
- 快讯 URL 使用 SEO 友好的 slug 格式：`/flash/bitcoin-surges-past-95k-a3f2b1c`
- 不使用纯 hash ID：~~`/flash/hljy9zn`~~

## 推送规则
- Telegram @hashspring 频道需要自动推送重要快讯
- 网站右下角弹窗推送 red/orange 级别快讯

## 云端只读预览
- 使用本地未跟踪的 `.env.local` 配置 `SUPABASE_URL` 和 `SUPABASE_ANON_KEY`（Supabase publishable key）。不配置管理员密钥。公开文章接口读取已发布内容，浏览量更新仅在配置服务端密钥时执行。
- 需要代理的云环境使用 Node.js 24.22，保留环境提供的 HTTPS_PROXY、HTTP_PROXY、NO_PROXY 和 CA 配置。执行 `npm ci`、`npm run build`，再执行 `node --use-env-proxy --use-system-ca --env-file=.env.local scripts/cloud-preview.cjs`。预览入口为 3000 端口，内部转发只监听本机随机端口，仅允许读取 Supabase 表。
- 验收时检查 `/api/health` 中的数据库连接、`/zh/flashnews`、`/zh/analysis` 和 `/api/articles?limit=1` 的真实数据。此启动方式仅用于云端预览。
