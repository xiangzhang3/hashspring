# From Bittensor to SynFutures, why did five wallets move funds within 96 seconds?

Min-jun Kim · HashSpring · [2026-12-30](https://www.hashspring.com/en/analysis/bittensor-synfutures-five-wallets-96-seconds-min-jun-kim)

December 30, 2026 · All times are Beijing time (UTC+8).

On Christmas Day, five wallets moved funds in quick succession over roughly a minute and a half. Five days later, as unusual transfers surfaced on Bittensor, the same five wallets stirred again. According to [a flow diagram published by onchain analyst Naeven](https://x.com/Naeven_/status/2138216374854115756/photo/1), just 96 seconds separated the first and last transfers this time. The wallets sent out about 664.9 ETH in all.

What interests me more is what one of those wallets did beforehand. It had been flagged in connection with the December 21 SynFutures incident. On December 30, it sent the first 9,950 wTAO to the address that went on to sell Bittensor tokens. [StalkChain’s review of the bridge records](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts) also identifies that transfer.

**A wallet linked to an earlier incident supplied the seller with tokens before the sell-off began.** That makes a stronger case for a connection between the two incidents than timing alone. The evidence gets thinner as we follow the trail back toward September.

## Why did selling continue on Ethereum after Bittensor stopped producing blocks?

Between 11:59 a.m. and 2:09 p.m. on December 30, five Bittensor accounts sent out roughly 229,000 TAO. The last account moved about 108,000 TAO, nearly half the total. About 13 minutes later, Bittensor stopped producing blocks. A [community administrator](https://www.odaily.com.cn/zh-CN/newsflash/552390) said the team had detected unusual transfers and was investigating and working on a fix. [TraceFast’s analysis, cited by Cointelegraph](https://cointelegraph.com/news/bittensor-halts-block-production-suspected-12m-exploit), cautioned that transfer records alone could not establish whether the account holders had authorized the transactions.

By then, some of the TAO had crossed to another chain. Wrapped TAO, or wTAO, can change hands on Ethereum. Halting Bittensor temporarily stopped funds still on the native chain from moving. Holders of wTAO already on Ethereum could keep trading.

Two timestamps tell the story. Bittensor stopped producing blocks at 2:22 p.m. The seller’s last wTAO trade on Ethereum went through at 2:33 p.m., about 11 minutes later. [StalkChain counted](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts) 52 sales starting at 12:44 p.m. The address sold 139,204 wTAO for about 5,910 ETH.

Holders of the two assets faced different choices that afternoon. Native TAO could no longer be transferred. A holder could still sell wTAO on Ethereum, but anyone buying at a discount to redeem for TAO faced an uncertain wait and the risk that redemption might fail. [Reported execution prices](https://cointelegraph.com/news/bittensor-halts-block-production-suspected-12m-exploit) fell from roughly $170 per token in early trades to as little as $24 by the end.

South Korean exchange [Upbit](https://upbit.com/service_center/notice?id=a008a87f-6a4f-4a65-8d50-e62bb25388ee) suspended TAO deposits and withdrawals. In [a notice at 3:20 p.m.](https://status.coinbase.com/incidents/s6h7wngjbs7h), Coinbase also suspended trading and staking and warned of delays in sending and receiving TAO.

## How did $39 million in transfers yield about $12.36 million in sales?

The first figure values the TAO that left the five accounts at prevailing prices. The second measures the ETH the seller actually received. Across Ethereum, Base and Robinhood Chain, [Lookonchain](https://x.com/lookonchain/status/2138166523101618538) estimated proceeds of about 7,871 ETH, then worth $12.36 million.

Two things explain the gap. Some tokens had yet to be sold. [StalkChain](https://stalkchain.com/news/suspected-tao-hacker-dumps-158000-tao-12m-eth-bittensor-halts) found that one receiving address still held about 69,161 native TAO when the chain halted. And the tokens that did sell fetched far less than their quoted prices at the time of transfer.

Subtracting the two figures gives $26.64 million. Calling that money recovered would be a mistake. Any assessment of the final loss will have to establish whether balances left on the chain made it back to the original accounts.

## How far can we follow the 9,950 wTAO?

Rewind to just before the first sale. Naeven’s diagram shows an address linked to the SynFutures incident sending nearly 10,000 wTAO directly to the seller at about 12:42 p.m. Trading began roughly two minutes later. [PeckShield](https://x.com/PeckShieldAlert/status/2138177371224301599) also recorded an interaction between the seller and an address labeled SynFutures Exploiter 1.

Those 9,950 wTAO made up only about 7.1% of the seller’s Ethereum sales by volume. The bridge delivered the other roughly 129,300 wTAO directly to the seller. **The smaller transfer offers the most valuable lead. It places a wallet linked to an earlier incident at the very start of this sale.**

Naeven mapped the wallet alongside four others labeled in connection with o2 and Onyx, Kai Finance, Neptune and Decibel. A burst of transfers on December 25 repeated on December 30. The same addresses took part both times, raising the question of whether someone was coordinating them. [Compare the two sequences](https://x.com/Naeven_/status/2138216374854115756/photo/1).

Two sets of five can easily get mixed up here. The five Bittensor accounts that originally moved TAO and the five wallets that sent ETH in the diagram are separate groups for purposes of this analysis. There is no evidence tracing the 664.9 ETH to that day’s TAO sales. Adding it to the proceeds would be unjustified.

## What can a list of 20 incidents establish?

The earliest dated entry on [Naeven’s list](https://x.com/Naeven_/status/2138216374854115756/photo/2) is Hemi on September 7. I counted two entries in September, five in October, four in November and eight in December. Decibel has no date. Hylo on December 11 and Bittensor on December 30 account for about 64% of the dollar amounts listed.

That percentage describes Naeven’s sample. It cannot tell us how much was stolen across the industry. The $12.36 million next to Bittensor, for instance, represents sale proceeds. The $27.52 million at the bottom simply sums the amounts on the list.

One group could have been involved in multiple attacks. Different groups could also have handed assets to the same intermediary to sell. Both scenarios could leave similar trails. To tell them apart, I would look for evidence from before the assets moved. Did the wallets repeatedly receive initial funding from the same source? Do the projects’ own incident reports corroborate one another?

If I could follow just one lead, I would choose the 9,950 wTAO. That transfer connects SynFutures and Bittensor. For Hylo and the other projects on the list, I would want to see a transfer for each that lines up just as closely in timing, direction and amount.
