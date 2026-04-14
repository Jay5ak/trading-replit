import { logger } from "./logger";

// Using Binance US — geo-accessible and same API format as global Binance spot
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

export interface RawKline {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FuturesAnalysisResult {
  symbol: string;
  timeframe: string;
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

const TIMEFRAME_BANDS: Record<string, { stopBuffer: number; bucketFactor: number }> = {
  "5m":  { stopBuffer: 0.0035, bucketFactor: 0.0006 },
  "15m": { stopBuffer: 0.0045, bucketFactor: 0.0008 },
  "30m": { stopBuffer: 0.0055, bucketFactor: 0.001  },
  "1h":  { stopBuffer: 0.0065, bucketFactor: 0.0012 },
  "4h":  { stopBuffer: 0.008,  bucketFactor: 0.0015 },
  "1d":  { stopBuffer: 0.011,  bucketFactor: 0.0022 },
  "1w":  { stopBuffer: 0.016,  bucketFactor: 0.0032 },
};

// Binance US uses /api/v3/ (spot) endpoints
export async function fetchOrderBook(symbol: string, limit: number = 100): Promise<RawOrderBook> {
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

export async function fetchKlines(symbol: string, interval: string, limit: number = 100): Promise<RawKline[]> {
  const url = `${BINANCE_BASE}/api/v3/klines?symbol=${symbol.toUpperCase()}&interval=${interval}&limit=${limit}`;
  const response = await fetch(url);

  if (!response.ok) {
    const errText = await response.text();
    logger.error({ symbol, interval, status: response.status, errText }, "Binance klines fetch failed");
    throw new Error(`Binance klines error: ${response.status} - ${errText}`);
  }

  const data = (await response.json()) as [number, string, string, string, string, string, ...unknown[]][];

  return data.map((k) => ({
    time: Math.floor(k[0] / 1000), // Convert ms to seconds for TradingView Lightweight Charts
    open: parseFloat(k[1]),
    high: parseFloat(k[2]),
    low: parseFloat(k[3]),
    close: parseFloat(k[4]),
    volume: parseFloat(k[5]),
  }));
}

function findClusteredWall(levels: RawOrderBookLevel[], bucketSize: number): number {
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

function findWall(levels: RawOrderBookLevel[]): number {
  if (levels.length === 0) return 0;
  return [...levels].sort((a, b) => b.total - a.total)[0]?.price ?? 0;
}

export function analyzeOrderBook(orderBook: RawOrderBook, timeframe: string = "1h"): FuturesAnalysisResult {
  const { bids, asks, symbol, timestamp } = orderBook;

  if (bids.length === 0 || asks.length === 0) {
    throw new Error("Empty order book — cannot analyze");
  }

  const band = TIMEFRAME_BANDS[timeframe] ?? TIMEFRAME_BANDS["1h"]!;
  const bestBid = bids[0]!.price;
  const bestAsk = asks[0]!.price;
  const currentPrice = (bestBid + bestAsk) / 2;
  const spread = bestAsk - bestBid;
  const spreadPercent = (spread / currentPrice) * 100;

  const bidVolume = bids.reduce((sum, l) => sum + l.total, 0);
  const askVolume = asks.reduce((sum, l) => sum + l.total, 0);
  const dominantSide = bidVolume > askVolume ? "buy" : "sell";

  const bucketSize = currentPrice * band.bucketFactor;
  const topBidWall = findClusteredWall(bids, bucketSize) || findWall(bids);
  const topAskWall = findClusteredWall(asks, bucketSize) || findWall(asks);

  const shortEntry = topAskWall > currentPrice ? topAskWall : bestAsk * (1 + band.bucketFactor * 2);
  const shortStopLoss = shortEntry * (1 + band.stopBuffer);

  const longEntry = topBidWall < currentPrice ? topBidWall : bestBid * (1 - band.bucketFactor * 2);
  const longStopLoss = longEntry * (1 - band.stopBuffer);

  const shortRiskPercent = ((shortStopLoss - shortEntry) / shortEntry) * 100;
  const longRiskPercent = ((longEntry - longStopLoss) / longEntry) * 100;
  const range = shortEntry - longEntry;
  const shortRewardRatio = range > 0 ? range / (shortStopLoss - shortEntry) : 0;
  const longRewardRatio = range > 0 ? range / (longEntry - longStopLoss) : 0;

  const fix = (n: number) => parseFloat(n.toFixed(8));

  return {
    symbol,
    timeframe,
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
