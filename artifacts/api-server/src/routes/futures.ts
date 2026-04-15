import { Router, type IRouter } from "express";
import {
  GetFuturesAnalysisQueryParams,
  GetOrderBookQueryParams,
  GetKlinesQueryParams,
} from "@workspace/api-zod";
import {
  fetchOrderBook,
  fetchFuturesSymbols,
  fetchKlines,
  analyzeOrderBook,
} from "../lib/okx";

const router: IRouter = Router();

const POPULAR_SYMBOLS = [
  "BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT",
  "ADAUSDT", "DOGEUSDT", "DOTUSDT", "LINKUSDT", "LTCUSDT",
  "AVAXUSDT", "MATICUSDT", "UNIUSDT", "AAVEUSDT", "ATOMUSDT",
  "NEARUSDT", "APTUSDT", "ARBUSDT", "OPUSDT", "SUIUSDT",
  "WLDUSDT", "INJUSDT", "SEIUSDT", "TIAUSDT", "RUNEUSDT",
  "STXUSDT", "ORDIUSDT", "FETUSDT", "AGIXUSDT", "RENDERUSDT",
];

let cachedSymbols: string[] | null = null;
let symbolsCacheTime = 0;
const SYMBOLS_CACHE_TTL = 3600 * 1000;

router.get("/futures/analysis", async (req, res): Promise<void> => {
  const parsed = GetFuturesAnalysisQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { symbol = "BTCUSDT", depth = 100, timeframe = "1h" } = parsed.data;
  const clampedDepth = Math.min(Math.max(depth, 5), 400);

  try {
    const orderBook = await fetchOrderBook(symbol, clampedDepth);
    const analysis = analyzeOrderBook(orderBook, timeframe);
    res.json(analysis);
  } catch (err) {
    req.log.error({ err, symbol }, "Failed to analyze futures order book");
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.get("/futures/symbols", async (req, res): Promise<void> => {
  try {
    const now = Date.now();
    if (!cachedSymbols || now - symbolsCacheTime > SYMBOLS_CACHE_TTL) {
      try {
        cachedSymbols = await fetchFuturesSymbols();
        symbolsCacheTime = now;
      } catch {
        cachedSymbols = POPULAR_SYMBOLS;
        symbolsCacheTime = now;
      }
    }
    res.json({ symbols: cachedSymbols });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch futures symbols");
    res.json({ symbols: POPULAR_SYMBOLS });
  }
});

router.get("/futures/orderbook", async (req, res): Promise<void> => {
  const parsed = GetOrderBookQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { symbol = "BTCUSDT", depth = 50 } = parsed.data;
  const clampedDepth = Math.min(Math.max(depth, 5), 400);

  try {
    const orderBook = await fetchOrderBook(symbol, clampedDepth);
    res.json(orderBook);
  } catch (err) {
    req.log.error({ err, symbol }, "Failed to fetch order book");
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

router.get("/futures/klines", async (req, res): Promise<void> => {
  const parsed = GetKlinesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { symbol = "BTCUSDT", timeframe = "1h", limit = 200 } = parsed.data;
  const clampedLimit = Math.min(Math.max(limit, 10), 300);

  try {
    const klines = await fetchKlines(symbol, timeframe, clampedLimit);
    res.json({ symbol: symbol.toUpperCase(), timeframe, klines });
  } catch (err) {
    req.log.error({ err, symbol }, "Failed to fetch klines");
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(400).json({ error: message });
  }
});

export default router;
