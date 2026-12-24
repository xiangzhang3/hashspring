import type { FlashItem } from '@/components/FlashFeed';

// Reviewed source summaries only. Never place these in the live ticker.
const sources = [
  {
    id:'anthropic-has-a-new-top-ranked-claude-so-why-did-i-7023ffbc',
    source:'BeInCrypto',category:'AI',link:'https://beincrypto.com/anthropic-claude-opus-stock-nasdaq-100/',
    en:['Claude benchmark gains and a weaker trading session for Anthropic','BeInCrypto reported on December 22 that Claude Opus 5.6 led the Artificial Analysis benchmark. Anthropic shares closed roughly 4% lower. The timing alone does not establish a causal link between the model release and trading.'],
    zh:['Claude 跑分領先，Anthropic 股價當日仍收跌','據 BeInCrypto 12 月 22 日報導，Claude Opus 5.6 在 Artificial Analysis 評測中排名第一。Anthropic 股價當日收跌約 4%。兩件事發生在同一時段，尚不足以證明模型發布導致股價下跌。']
  },
  {
    id:'chainflip-users-face-frozen-withdrawals-after-486--5c48d6f5',
    source:'CryptoSlate',category:'ETH',link:'https://cryptoslate.com/chainflip-users-face-frozen-withdrawals-after-4-86-million-vanishes-from-ethereum-vault/',
    en:['Chainflip paused withdrawals after Ethereum vault outflow','CryptoSlate reported that about $4.86 million left an Ethereum vault. Chainflip suspended withdrawals, deposits and swaps during the investigation. This describes the incident at the time and does not establish the current status of the service.'],
    zh:['Chainflip 以太坊金庫資金流出後曾暫停提領','據 CryptoSlate 報導，約 486 萬美元資產從 Chainflip 的以太坊金庫流出。團隊在調查期間暫停提領、存款和兌換。本摘要記錄事件發生時的狀況，服務現況請以官方公告為準。']
  },
  {
    id:'crypto-fear-and-greed-index-16-days-of-panic-but-i-6c14e364',
    source:'Bitcoinist',category:'BTC',link:'https://bitcoinist.com/crypto-fear-and-greed-index-bitcoin-crash-bottom/',
    en:['Bitcoin sentiment remained in extreme fear for 16 days','Bitcoinist reported a CoinMarketCap sentiment reading of 9 out of 100 during a 16-day stretch of extreme fear. The indicator reflects recent price moves, so this historical reading alone cannot establish a market bottom.'],
    zh:['比特幣市場情緒曾連續 16 天處於極度恐懼','Bitcoinist 引述 CoinMarketCap 數據，市場連續 16 天處於極度恐懼，當時指數僅為 9 分，滿分 100 分。價格走勢本身會影響情緒指標，單憑這項歷史讀數無法確認市場是否已經見底。']
  }
];
export function recoveredFlash(id:string,locale:string):FlashItem|undefined {
  const item=sources.find(entry=>entry.id===id);
  if(!item)return;
  const [title,body]=locale==='zh'?item.zh:item.en;
  return {id,title,body,description:body,source:item.source,category:item.category,link:item.link,level:'blue',
    time:locale==='zh'?'存檔補錄 · 來源摘要':'Archive · reconstructed summary'};
}
