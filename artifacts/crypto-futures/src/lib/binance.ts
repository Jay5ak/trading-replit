const BINANCE_SPOT_BASE = "https://api.binance.com";

export interface OrderBookLevel {
  price: number;
  quantity: number;
  total: number;
}

export interface OrderBook {
  symbol: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  timestamp: string;
}

export interface AnalysisDetails {
  bidVolume: number;
  askVolume: number;
  dominantSide: string;
  shortRiskPercent: number;
  longRiskPercent: number;
  shortRewardRatio: number;
  longRewardRatio: number;
  topAskWall: number;
  topBidWall: number;
  spreadPercent: number;
}

export interface FuturesAnalysis {
  symbol: string;
  currentPrice: number;
  shortEntry: number;
  shortStopLoss: number;
  longEntry: number;
  longStopLoss: number;
  analysisDetails: AnalysisDetails;
  timestamp: string;
}

export async function fetchOrderBook(
  symbol: string,
  limit: number = 100,
): Promise<OrderBook> {
  const url = `${BINANCE_SPOT_BASE}/api/v3/depth?symbol=${symbol.toUpperCase()}&limit=${limit}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Binance API error: ${response.status}`);
  }

  const data = (await response.json()) as {
    bids: [string, string][];
    asks: [string, string][];
  };

  const processSide = (levels: [string, string][]): OrderBookLevel[] =>
    levels.map(([priceStr, qtyStr]) => {
      const price = parseFloat(priceStr);
      const quantity = parseFloat(qtyStr);
      return { price, quantity, total: price * quantity };
    });

  return {
    symbol: symbol.toUpperCase(),
    bids: processSide(data.bids),
    asks: processSide(data.asks),
    timestamp: new Date().toISOString(),
  };
}

export async function fetchSymbols(): Promise<string[]> {
  try {
    const url = `${BINANCE_SPOT_BASE}/api/v3/exchangeInfo`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Failed");
    const data = (await response.json()) as {
      symbols: { symbol: string; status: string; quoteAsset: string; isSpotTradingAllowed: boolean }[];
    };
    return data.symbols
      .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT" && s.isSpotTradingAllowed)
      .map((s) => s.symbol)
      .sort();
  } catch {
    return POPULAR_SYMBOLS;
  }
}

function findClusteredWall(
  levels: OrderBookLevel[],
  bucketSize: number,
): number {
  if (levels.length === 0) return 0;
  const buckets = new Map<number, number>();
  for (const level of levels) {
    const bucket = Math.round(level.price / bucketSize) * bucketSize;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + level.total);
  }
  let maxTotal = 0;
  let wallPrice = 0;
  for (const [price, total] of buckets) {
    if (total > maxTotal) {
      maxTotal = total;
      wallPrice = price;
    }
  }
  return wallPrice;
}

function findLargestWall(levels: OrderBookLevel[]): number {
  if (levels.length === 0) return 0;
  return [...levels].sort((a, b) => b.total - a.total)[0]!.price;
}

export function analyzeOrderBook(orderBook: OrderBook): FuturesAnalysis {
  const { bids, asks, symbol, timestamp } = orderBook;

  if (bids.length === 0 || asks.length === 0) {
    throw new Error("Empty order book");
  }

  const bestBid = bids[0]!.price;
  const bestAsk = asks[0]!.price;
  const currentPrice = (bestBid + bestAsk) / 2;
  const spread = bestAsk - bestBid;
  const spreadPercent = (spread / currentPrice) * 100;

  const bidVolume = bids.reduce((sum, l) => sum + l.total, 0);
  const askVolume = asks.reduce((sum, l) => sum + l.total, 0);
  const dominantSide = bidVolume > askVolume ? "buy" : "sell";

  const bucketSize = currentPrice * 0.001;

  const topBidWall =
    findClusteredWall(bids, bucketSize) || findLargestWall(bids);
  const topAskWall =
    findClusteredWall(asks, bucketSize) || findLargestWall(asks);

  const shortEntry =
    topAskWall > currentPrice ? topAskWall : bestAsk * 1.002;
  const shortStopLoss = shortEntry * 1.008;

  const longEntry =
    topBidWall < currentPrice ? topBidWall : bestBid * 0.998;
  const longStopLoss = longEntry * 0.992;

  const shortRiskPercent = ((shortStopLoss - shortEntry) / shortEntry) * 100;
  const longRiskPercent = ((longEntry - longStopLoss) / longEntry) * 100;

  const shortRewardRatio =
    shortEntry > longEntry
      ? (shortEntry - longEntry) / (shortStopLoss - shortEntry)
      : 0;
  const longRewardRatio =
    shortEntry > longEntry
      ? (shortEntry - longEntry) / (longEntry - longStopLoss)
      : 0;

  const fix = (n: number) => parseFloat(n.toFixed(8));

  return {
    symbol,
    currentPrice,
    shortEntry: fix(shortEntry),
    shortStopLoss: fix(shortStopLoss),
    longEntry: fix(longEntry),
    longStopLoss: fix(longStopLoss),
    analysisDetails: {
      bidVolume: parseFloat(bidVolume.toFixed(2)),
      askVolume: parseFloat(askVolume.toFixed(2)),
      dominantSide,
      shortRiskPercent: parseFloat(shortRiskPercent.toFixed(4)),
      longRiskPercent: parseFloat(longRiskPercent.toFixed(4)),
      shortRewardRatio: parseFloat(shortRewardRatio.toFixed(4)),
      longRewardRatio: parseFloat(longRewardRatio.toFixed(4)),
      topAskWall: fix(topAskWall),
      topBidWall: fix(topBidWall),
      spreadPercent: parseFloat(spreadPercent.toFixed(6)),
    },
    timestamp,
  };
}

export const POPULAR_SYMBOLS = [
  "BTCUSDT",
  "ETHUSDT",
  "BNBUSDT",
  "SOLUSDT",
  "XRPUSDT",
  "ADAUSDT",
  "DOGEUSDT",
  "DOTUSDT",
  "LINKUSDT",
  "LTCUSDT",
  "AVAXUSDT",
  "MATICUSDT",
  "UNIUSDT",
  "AAVEUSDT",
  "ATOMUSDT",
  "NEARUSDT",
  "APTUSDT",
  "ARBUSDT",
  "OPUSDT",
  "SUIUSDT",
  "INJUSDT",
  "TIAUSDT",
  "JUPUSDT",
  "WIFUSDT",
  "BONKUSDT",
];
