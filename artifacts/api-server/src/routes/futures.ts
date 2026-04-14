import { Router, type IRouter } from "express";
import {
  GetFuturesAnalysisQueryParams,
  GetOrderBookQueryParams,
} from "@workspace/api-zod";
import {
  fetchOrderBook,
  fetchFuturesSymbols,
  analyzeOrderBook,
} from "../lib/binance";

const router: IRouter = Router();

const POPULAR_SYMBOLS = [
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

  const { symbol = "BTCUSDT", depth = 100 } = parsed.data;
  const clampedDepth = Math.min(Math.max(depth, 5), 1000);

  try {
    const orderBook = await fetchOrderBook(symbol, clampedDepth);
    const analysis = analyzeOrderBook(orderBook);
    res.json(analysis);
  } catch (err) {
    req.log.error({ err, symbol }, "Failed to analyze futures order book");
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("Binance API error")) {
      res.status(400).json({ error: message });
      return;
    }
    res.status(500).json({ error: "Failed to fetch order book from Binance" });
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
  const clampedDepth = Math.min(Math.max(depth, 5), 500);

  try {
    const orderBook = await fetchOrderBook(symbol, clampedDepth);
    res.json(orderBook);
  } catch (err) {
    req.log.error({ err, symbol }, "Failed to fetch order book");
    const message = err instanceof Error ? err.message : "Unknown error";
    if (message.includes("Binance API error")) {
      res.status(400).json({ error: message });
      return;
    }
    res.status(500).json({ error: "Failed to fetch order book from Binance" });
  }
});

export default router;
