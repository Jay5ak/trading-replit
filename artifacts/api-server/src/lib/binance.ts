import { logger } from "./logger";

const BINANCE_BASE = "https://api.binance.us";

export interface RawOrderBookLevel {
  price: number;
  quantity: number;
  total: number;
}

export interface RawOrderBook {
  bids: RawOrderBookLevel[];
  asks: RawOrderBookLevel[];
  symbol: string;
  timestamp: string;
}

export interface FuturesAnalysisResult {
  symbol: string;
  currentPrice: number;
  shortEntry: number;
  shortStopLoss: number;
  longEntry: number;
  longStopLoss: number;
  analysisDetails: {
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
  };
  timestamp: string;
}

export async function fetchOrderBook(
  symbol: string,
  limit: number = 100,
): Promise<RawOrderBook> {
  const url = `${BINANCE_BASE}/api/v3/depth?symbol=${symbol.toUpperCase()}&limit=${limit}`;
  const response = await fetch(url);

  if (!response.ok) {
    const errText = await response.text();
    logger.error({ symbol, status: response.status, errText }, "Binance order book fetch failed");
    throw new Error(`Binance API error: ${response.status} - ${errText}`);
  }

  const data = (await response.json()) as {
    bids: [string, string][];
    asks: [string, string][];
  };

  const processSide = (levels: [string, string][]): RawOrderBookLevel[] =>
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

export async function fetchFuturesSymbols(): Promise<string[]> {
  const url = `${BINANCE_BASE}/api/v3/exchangeInfo`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Binance exchange info error: ${response.status}`);
  }

  const data = (await response.json()) as {
    symbols: { symbol: string; status: string; quoteAsset: string }[];
  };

  return data.symbols
    .filter((s) => s.status === "TRADING" && s.quoteAsset === "USDT")
    .map((s) => s.symbol)
    .sort();
}

function findWall(
  levels: RawOrderBookLevel[],
  topN: number = 5,
): number {
  if (levels.length === 0) return 0;
  const sorted = [...levels].sort((a, b) => b.total - a.total);
  return sorted[0]?.price ?? 0;
}

function findClusteredWall(
  levels: RawOrderBookLevel[],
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

export function analyzeOrderBook(
  orderBook: RawOrderBook,
): FuturesAnalysisResult {
  const { bids, asks, symbol, timestamp } = orderBook;

  if (bids.length === 0 || asks.length === 0) {
    throw new Error("Empty order book — cannot analyze");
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

  const topBidWall = findClusteredWall(bids, bucketSize);
  const topAskWall = findClusteredWall(asks, bucketSize);

  const topBidWallExact = findWall(bids);
  const topAskWallExact = findWall(asks);

  const finalBidWall = topBidWall || topBidWallExact;
  const finalAskWall = topAskWall || topAskWallExact;

  const shortEntry = finalAskWall > currentPrice
    ? finalAskWall
    : bestAsk * 1.002;

  const shortStopLossBuffer = shortEntry * 0.008;
  const shortStopLoss = shortEntry + shortStopLossBuffer;

  const longEntry = finalBidWall < currentPrice
    ? finalBidWall
    : bestBid * 0.998;

  const longStopLossBuffer = longEntry * 0.008;
  const longStopLoss = longEntry - longStopLossBuffer;

  const shortRiskPercent = ((shortStopLoss - shortEntry) / shortEntry) * 100;
  const longRiskPercent = ((longEntry - longStopLoss) / longEntry) * 100;

  const shortRewardRatio =
    shortEntry > 0
      ? (shortEntry - longEntry) / (shortStopLoss - shortEntry)
      : 0;
  const longRewardRatio =
    longEntry > 0
      ? (shortEntry - longEntry) / (longEntry - longStopLoss)
      : 0;

  return {
    symbol,
    currentPrice,
    shortEntry: parseFloat(shortEntry.toFixed(8)),
    shortStopLoss: parseFloat(shortStopLoss.toFixed(8)),
    longEntry: parseFloat(longEntry.toFixed(8)),
    longStopLoss: parseFloat(longStopLoss.toFixed(8)),
    analysisDetails: {
      bidVolume: parseFloat(bidVolume.toFixed(2)),
      askVolume: parseFloat(askVolume.toFixed(2)),
      dominantSide,
      shortRiskPercent: parseFloat(shortRiskPercent.toFixed(4)),
      longRiskPercent: parseFloat(longRiskPercent.toFixed(4)),
      shortRewardRatio: parseFloat(shortRewardRatio.toFixed(4)),
      longRewardRatio: parseFloat(longRewardRatio.toFixed(4)),
      topAskWall: parseFloat(finalAskWall.toFixed(8)),
      topBidWall: parseFloat(finalBidWall.toFixed(8)),
      spreadPercent: parseFloat(spreadPercent.toFixed(6)),
    },
    timestamp,
  };
}
