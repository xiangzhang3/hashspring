# 从 Bittensor 追到 SynFutures，5 个钱包为何在 96 秒内接连转账？

Min-jun Kim · HashSpring · [2026-12-30](https://www.hashspring.com/zh/analysis/bittensor-synfutures-five-wallets-96-seconds-min-jun-kim)

2026 年 12 月 30 日 · 文中时间均为北京时间

圣诞节那天，5 个钱包在约一分半钟里接连转账。5 天后，Bittensor 发生异常转账，这 5 个钱包又动了。根据链上分析师 Naeven 公布的[资金流向图](https://x.com/Naeven_/status/2138216374854115756/photo/1)，这一次，从第一笔到最后一笔只隔了 96 秒，共转出约 664.9 枚 ETH。

我更在意其中一个钱包在这轮转账前做了什么。它被标记为与 12 月 21 日的 SynFutures 事件有关。到了 12 月 30 日，抛售 Bittensor 代币的地址收到的第一批 9,950 枚 wTAO，就是从它手中转来的。[StalkChain 对跨链记录的核对](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts)也指向这笔转账。

**一个与旧案有关的钱包，在新一轮抛售开始前就把代币转给了卖家。** 这比几个钱包在相近时间转账更能说明两起事件之间的联系。至于这条线能不能一直追到 9 月，证据还差几步。

## Bittensor 停了，以太坊上的抛售为什么还在继续？

12 月 30 日 11 时 59 分至 14 时 09 分，Bittensor 上 5 个账户先后转出约 22.9 万枚 TAO。最后一个账户转出约 10.8 万枚，接近全部转出量的一半。约 13 分钟后，Bittensor 停止出块。社区管理员随后表示，网络发现异常转账，团队正在调查并着手修复。[Cointelegraph 引述 TraceFast 的追踪](https://cointelegraph.com/news/bittensor-halts-block-production-suspected-12m-exploit)也提醒，单看转账记录，无法判断账户持有人是否授权。[社区回应](https://www.odaily.com.cn/zh-CN/newsflash/552390)

此时，一部分 TAO 已经跨了链。以太坊上的 wTAO 是 TAO 的封装版本，持有人可以在以太坊上转让和卖出它。Bittensor 停止出块，能让原链上还没转走的资金暂时动不了。但已经到了以太坊的 wTAO，仍可以在那里成交。

两个时间点最能说明问题。Bittensor 在 14 时 22 分停止出块，抛售地址在以太坊上的最后一笔 wTAO 成交却发生在 14 时 33 分。相隔约 11 分钟。[StalkChain 统计](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts)，从 12 时 44 分起，该地址分 52 笔卖掉 139,204 枚 wTAO，换回约 5,910 枚 ETH。

持有这两种资产的人，也在同一天下午面对两种处境。原链上的 TAO 暂时转不出去。以太坊上的 wTAO 仍然能卖，但当原链无法正常完成兑回时，愿意接手折价资产、再换回 TAO 的买家也要承担等待时间和能否兑回的风险。该地址早期卖出的价格约为每枚 170 美元，到最后已低至约 24 美元。[成交价格追踪](https://cointelegraph.com/news/bittensor-halts-block-production-suspected-12m-exploit)

韩国交易所 [Upbit](https://upbit.com/service_center/notice?id=a008a87f-6a4f-4a65-8d50-e62bb25388ee) 暂停了 TAO 充值和提现。[Coinbase 在 15 时 20 分发布的公告](https://status.coinbase.com/incidents/s6h7wngjbs7h)还暂停了交易和质押，并提示发送及接收延迟。

## 转出了约 3,900 万美元，为什么只换回约 1,236 万美元？

前一个数字来自 5 个账户转出的 TAO，按当时币价估值约 3,900 万美元。后一个数字来自抛售钱包实际换回的 ETH。把以太坊、Base 和 Robinhood Chain 的卖出合在一起，[Lookonchain](https://x.com/lookonchain/status/2138166523101618538) 估计卖方换得约 7,871 枚 ETH，当时价值约 1,236 万美元。

两个数字之间有两层差别。一部分代币还没有卖。据 [StalkChain 的追踪](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts)，停链时，一个接收地址里还留有约 69,161 枚原生 TAO。另一部分已经卖出的代币，实际成交价远低于转出时的市场报价。

因此，两者相减得出的 2,664 万美元，不能当作已经追回的资金。停在链上的余额能否返还原账户，才是以后评估实际损失时要核对的问题。

## 从 9,950 枚 wTAO 能追到多远？

把时钟拨回第一笔卖出之前。按 Naeven 的图，约 12 时 42 分，一个与 SynFutures 事件相关的地址将近万枚 wTAO 直接转给卖家。约两分钟后，卖家开始成交。[PeckShield](https://x.com/PeckShieldAlert/status/2138177371224301599) 也记录了卖家与标记为 SynFutures Exploiter 1 的地址有过交互。

这 9,950 枚只占卖家在以太坊上售出总量的约 7.1%。其余约 12.93 万枚由跨链桥直接送到卖家手中。**这笔小得多的转账提供了最有价值的关联线索，因为它把一个此前涉案的钱包放到了这次卖出的起点。**

Naeven 进一步把这个钱包与另外 4 个钱包放在同一张图里，分别标注为与 o2 和 Onyx、Kai Finance、Neptune 以及 Decibel 有关。12 月 25 日出现过的集中转账，12 月 30 日又出现了一次。两次都由同一组地址参与，值得调查它们是否由同一方调度。[两次转账的对照图](https://x.com/Naeven_/status/2138216374854115756/photo/1)

这里容易看错两组数字。最早转出 TAO 的 5 个 Bittensor 账户，与图上转出 ETH 的 5 个关联钱包，属于两组不同的观察对象。也没有证据说明，这 664.9 枚 ETH 来自当天卖出的 TAO，不能把它再加到卖出所得中。

## 一张列了 20 起事件的表，能证明多少？

[原始清单](https://x.com/Naeven_/status/2138216374854115756/photo/2)最早有日期的一条是 9 月 7 日的 Hemi。按表内日期重新统计，9 月有 2 条，10 月 5 条，11 月 4 条，12 月 8 条，另有一条 Decibel 未标明日期。12 月 11 日的 Hylo 和 12 月 30 日的 Bittensor，合计占清单所列金额约 64%。

这个比例反映的是 Naeven 选出的样本。它不能用来推算整个行业的失窃规模。尤其是 Bittensor 一栏填入的 1,236 万美元，对应卖出所得。因此，表尾的 2,752 万美元也只能作为清单上的金额合计。

同一批人可能参与了多起攻击，也可能有不同的人把资产交给同一方处置。两种情况都可能在资金图上留下相似的轨迹。要区分它们，最有分量的证据应该出现在资产转出之前。比如，这些事件中的钱包是否反复由同一来源提供早期资金，相关项目的正式复盘能否相互印证。

如果只能留下一条线索继续追，我会选那 9,950 枚 wTAO。它把 SynFutures 和 Bittensor 连在了一起。至于 Hylo 和名单上的其他项目，还需要各自拿出这样一笔能对得上时间、方向和金额的转账。
