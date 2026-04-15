import { logger } from "./logger";

const OKX_BASE = "https://www.okx.com";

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

// OKX bar intervals
const OKX_BAR_MAP: Record<string, string> = {
  "5m":  "5m",
  "15m": "15m",
  "30m": "30m",
  "1h":  "1H",
  "4h":  "4H",
  "1d":  "1D",
  "1w":  "1W",
};

/**
 * Convert user-facing symbol (e.g. BTCUSDT) to OKX instId (e.g. BTC-USDT-SWAP)
 */
function toOkxInstId(symbol: string): string {
  if (symbol.includes("-")) return symbol; // already OKX format
  // Strip quote suffix and rebuild
  for (const quote of ["USDT", "USDC", "BTC", "ETH"]) {
    if (symbol.endsWith(quote)) {
      const base = symbol.slice(0, -quote.length);
      return `${base}-${quote}-SWAP`;
    }
  }
  return `${symbol}-USDT-SWAP`;
}

export async function fetchOrderBook(symbol: string, limit: number = 100): Promise<RawOrderBook> {
  const instId = toOkxInstId(symbol);
  const sz = Math.min(limit, 400);
  const url = `${OKX_BASE}/api/v5/market/books?instId=${instId}&sz=${sz}`;

  const response = await fetch(url, {
    headers: { "Accept": "application/json" },
  });

  if (!response.ok) {
    const errText = await response.text();
    logger.error({ symbol, instId, status: response.status, errText }, "OKX order book fetch failed");
    throw new Error(`OKX API error: ${response.status} - ${errText}`);
  }

  const json = (await response.json()) as {
    code: string;
    msg: string;
    data: Array<{
      asks: [string, string, string, string][];
      bids: [string, string, string, string][];
      ts: string;
    }>;
  };

  if (json.code !== "0" || !json.data?.length) {
    logger.error({ symbol, instId, json }, "OKX order book bad response");
    throw new Error(`OKX order book error: ${json.msg || "empty data"}`);
  }

  const book = json.data[0]!;

  const processSide = (levels: [string, string, string, string][]): RawOrderBookLevel[] =>
    levels.map(([priceStr, qtyStr]) => {
      const price = parseFloat(priceStr);
      const quantity = parseFloat(qtyStr);
      return { price, quantity, total: price * quantity };
    });

  return {
    symbol: symbol.toUpperCase(),
    bids: processSide(book.bids),
    asks: processSide(book.asks),
    timestamp: new Date(parseInt(book.ts)).toISOString(),
  };
}

export async function fetchFuturesSymbols(): Promise<string[]> {
  const url = `${OKX_BASE}/api/v5/public/instruments?instType=SWAP`;
  const response = await fetch(url, {
    headers: { "Accept": "application/json" },
  });

  if (!response.ok) {
    throw new Error(`OKX instruments error: ${response.status}`);
  }

  const json = (await response.json()) as {
    code: string;
    data: Array<{
      instId: string;
      baseCcy: string;
      quoteCcy: string;
      state: string;
    }>;
  };

  if (json.code !== "0" || !json.data) {
    throw new Error("OKX instruments bad response");
  }

  // Return symbols in BTCUSDT format (base + quote, no dashes, no -SWAP)
  return json.data
    .filter((s) => s.state === "live" && s.quoteCcy === "USDT")
    .map((s) => `${s.baseCcy}USDT`)
    .sort();
}

export async function fetchKlines(symbol: string, interval: string, limit: number = 200): Promise<RawKline[]> {
  const instId = toOkxInstId(symbol);
  const bar = OKX_BAR_MAP[interval] ?? "1H";
  const url = `${OKX_BASE}/api/v5/market/candles?instId=${instId}&bar=${bar}&limit=${limit}`;

  const response = await fetch(url, {
    headers: { "Accept": "application/json" },
  });

  if (!response.ok) {
    const errText = await response.text();
    logger.error({ symbol, instId, interval, bar, status: response.status, errText }, "OKX klines fetch failed");
    throw new Error(`OKX klines error: ${response.status} - ${errText}`);
  }

  const json = (await response.json()) as {
    code: string;
    msg: string;
    // [ts, open, high, low, close, vol, volCcy, volCcyQuote, confirm]
    data: string[][];
  };

  if (json.code !== "0" || !json.data) {
    throw new Error(`OKX klines bad response: ${json.msg}`);
  }

  // OKX returns newest-first, reverse for chronological order
  return json.data
    .filter((k) => k[8] === "1") // only confirmed candles
    .reverse()
    .map((k) => ({
      time: Math.floor(parseInt(k[0]) / 1000),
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
