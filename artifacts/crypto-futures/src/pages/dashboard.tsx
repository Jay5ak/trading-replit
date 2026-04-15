import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Activity, AlertCircle, ChartCandlestick, Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetFuturesAnalysis,
  getGetFuturesAnalysisQueryKey,
  useGetFuturesSymbols,
  useGetKlines,
  getGetKlinesQueryKey,
} from "@workspace/api-client-react";
import { POPULAR_SYMBOLS } from "@/lib/binance";
import { PricePointCard } from "@/components/dashboard/price-point-card";
import { TradingChart } from "@/components/dashboard/trading-chart";
import { AnalysisDetails } from "@/components/dashboard/analysis-details";

const TIMEFRAMES = [
  { value: "5m",  label: "5 min" },
  { value: "15m", label: "15 min" },
  { value: "30m", label: "30 min" },
  { value: "1h",  label: "1 hour" },
  { value: "4h",  label: "4 hours" },
  { value: "1d",  label: "1 day" },
  { value: "1w",  label: "1 week" },
] as const;

type Timeframe = (typeof TIMEFRAMES)[number]["value"];

function SymbolSelector({
  symbols,
  value,
  onChange,
}: {
  symbols: string[];
  value: string;
  onChange: (s: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toUpperCase();
    return q ? symbols.filter((s) => s.includes(q)) : symbols;
  }, [symbols, search]);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between gap-2 w-[180px] h-9 px-3 py-2 rounded-md border border-border bg-card text-sm font-mono font-bold hover:bg-muted transition-colors"
      >
        <span className="truncate">{value}</span>
        <svg className="w-4 h-4 opacity-50 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-10 z-50 w-[220px] rounded-md border border-border bg-card shadow-xl flex flex-col overflow-hidden">
            <div className="p-2 border-b border-border">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search symbol..."
                  className="pl-7 h-7 text-xs font-mono bg-background border-border"
                />
              </div>
            </div>
            <div className="overflow-y-auto max-h-[280px]">
              {filtered.length === 0 ? (
                <div className="px-3 py-4 text-xs text-muted-foreground text-center">No results</div>
              ) : (
                filtered.map((s) => (
                  <button
                    key={s}
                    className={`w-full text-left px-3 py-2 text-xs font-mono hover:bg-muted transition-colors ${s === value ? "bg-primary/10 text-primary" : ""}`}
                    onClick={() => {
                      onChange(s);
                      setOpen(false);
                      setSearch("");
                    }}
                  >
                    {s}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const queryClient = useQueryClient();

  const { data: symbolsData } = useGetFuturesSymbols();
  const symbols = symbolsData?.symbols ?? POPULAR_SYMBOLS;

  const analysisQueryKey = useMemo(
    () => getGetFuturesAnalysisQueryKey({ symbol, depth: 100, timeframe }),
    [symbol, timeframe]
  );

  const klinesQueryKey = useMemo(
    () => getGetKlinesQueryKey({ symbol, timeframe, limit: 200 }),
    [symbol, timeframe]
  );

  const {
    data: analysis,
    isLoading: isLoadingAnalysis,
    isFetching: isFetchingAnalysis,
    isError: isErrorAnalysis,
    error: analysisError,
  } = useGetFuturesAnalysis(
    { symbol, depth: 100, timeframe },
    {
      query: {
        enabled: !!symbol,
        queryKey: analysisQueryKey,
        refetchInterval: autoRefresh ? 15000 : false,
      },
    }
  );

  const { data: klinesData, isLoading: isLoadingKlines } = useGetKlines(
    { symbol, timeframe, limit: 200 },
    {
      query: {
        enabled: !!symbol,
        queryKey: klinesQueryKey,
        refetchInterval: autoRefresh ? 30000 : false,
      },
    }
  );

  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: analysisQueryKey });
    queryClient.invalidateQueries({ queryKey: klinesQueryKey });
  }, [queryClient, analysisQueryKey, klinesQueryKey]);

  const handleManualRefresh = () => {
    queryClient.invalidateQueries({ queryKey: analysisQueryKey });
    queryClient.invalidateQueries({ queryKey: klinesQueryKey });
  };

  const isLoading = isLoadingAnalysis || isLoadingKlines;
  const isFetching = isFetchingAnalysis;
  const errorMessage =
    isErrorAnalysis && analysisError instanceof Error
      ? analysisError.message
      : isErrorAnalysis
        ? "Failed to load analysis"
        : null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <header className="sticky top-0 z-10 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">Futures Terminal</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest">OKX Order Book Analysis</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap justify-end">
          <div className="flex items-center gap-2">
            <ChartCandlestick className="w-4 h-4 text-muted-foreground" />
            <Select value={timeframe} onValueChange={(v) => setTimeframe(v as Timeframe)}>
              <SelectTrigger className="w-[130px] bg-card border-border font-mono font-bold h-9">
                <SelectValue placeholder="Timeframe" />
              </SelectTrigger>
              <SelectContent>
                {TIMEFRAMES.map((tf) => (
                  <SelectItem key={tf.value} value={tf.value} className="font-mono">
                    {tf.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <SymbolSelector symbols={symbols} value={symbol} onChange={setSymbol} />

          <div className="h-6 w-px bg-border hidden sm:block" />

          <div className="flex items-center gap-4">
            <div className="flex items-center space-x-2">
              <Switch id="auto-refresh" checked={autoRefresh} onCheckedChange={setAutoRefresh} />
              <Label htmlFor="auto-refresh" className="text-xs font-mono text-muted-foreground cursor-pointer">
                AUTO SYNC
              </Label>
            </div>
            <button
              onClick={handleManualRefresh}
              disabled={isFetching}
              className={`p-2 rounded-md border border-border bg-card text-muted-foreground hover:text-foreground transition-colors ${isFetching ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-baseline gap-4 flex-wrap">
            <h2 className="text-3xl font-mono font-bold tracking-tight">{symbol}</h2>
            <span className="text-xl font-mono text-muted-foreground">
              {analysis
                ? `$${analysis.currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`
                : "---"}
            </span>
            <span className="text-sm font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
              {TIMEFRAMES.find((t) => t.value === timeframe)?.label ?? timeframe}
            </span>
          </div>
          {analysis && (
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-chart-1 animate-pulse" />
              OKX LIVE • {new Date(analysis.timestamp).toLocaleTimeString()}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center min-h-[400px]">
            <div className="flex flex-col items-center gap-4">
              <RefreshCw className="w-8 h-8 text-muted-foreground animate-spin" />
              <p className="text-sm font-mono text-muted-foreground">Loading OKX order book & candles...</p>
            </div>
          </div>
        ) : errorMessage ? (
          <div className="flex-1 flex items-center justify-center min-h-[400px]">
            <div className="flex flex-col items-center gap-4 max-w-md text-center">
              <AlertCircle className="w-10 h-10 text-chart-2" />
              <p className="text-sm font-mono text-muted-foreground">{errorMessage}</p>
              <button
                onClick={handleManualRefresh}
                className="px-4 py-2 rounded-md border border-border bg-card text-sm font-mono hover:bg-muted transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        ) : analysis ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <PricePointCard
                title="SHORT ENTRY"
                subtitle="Resistance. Enter short here"
                price={analysis.shortEntry}
                type="short-entry"
                isUpdating={isFetching}
              />
              <PricePointCard
                title="SHORT STOP-LOSS"
                subtitle="Close short if price reaches this"
                price={analysis.shortStopLoss}
                type="short-stop"
                isUpdating={isFetching}
              />
              <PricePointCard
                title="LONG ENTRY"
                subtitle="Support. Enter long here"
                price={analysis.longEntry}
                type="long-entry"
                isUpdating={isFetching}
              />
              <PricePointCard
                title="LONG STOP-LOSS"
                subtitle="Close long if price drops here"
                price={analysis.longStopLoss}
                type="long-stop"
                isUpdating={isFetching}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 bg-card/50 border-border/50 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-border/50 flex items-center justify-between">
                  <h3 className="text-sm font-bold tracking-widest text-muted-foreground uppercase">
                    {symbol} · {TIMEFRAMES.find((t) => t.value === timeframe)?.label} · Candlestick
                  </h3>
                  <span className="text-xs font-mono text-muted-foreground">OKX · 200 candles</span>
                </div>
                <div className="flex-1 min-h-[450px] p-2">
                  {klinesData && klinesData.klines.length > 0 ? (
                    <TradingChart
                      klines={klinesData.klines}
                      currentPrice={analysis.currentPrice}
                      shortEntry={analysis.shortEntry}
                      shortStopLoss={analysis.shortStopLoss}
                      longEntry={analysis.longEntry}
                      longStopLoss={analysis.longStopLoss}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center min-h-[400px]">
                      <RefreshCw className="w-6 h-6 text-muted-foreground animate-spin" />
                    </div>
                  )}
                </div>
              </Card>

              <Card className="bg-card/50 border-border/50 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-border/50">
                  <h3 className="text-sm font-bold tracking-widest text-muted-foreground uppercase">
                    Analysis Details
                  </h3>
                </div>
                <div className="p-4 flex-1">
                  <AnalysisDetails details={analysis.analysisDetails} />
                </div>
              </Card>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
