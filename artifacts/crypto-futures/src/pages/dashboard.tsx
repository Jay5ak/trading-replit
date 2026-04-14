import { useState } from "react";
import { RefreshCw, Activity, AlertCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetFuturesAnalysis,
  getGetFuturesAnalysisQueryKey,
  useGetFuturesSymbols,
  useGetOrderBook,
} from "@workspace/api-client-react";
import { POPULAR_SYMBOLS } from "@/lib/binance";
import { PricePointCard } from "@/components/dashboard/price-point-card";
import { OrderBookDepth } from "@/components/dashboard/order-book-depth";
import { AnalysisDetails } from "@/components/dashboard/analysis-details";

export default function Dashboard() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const queryClient = useQueryClient();

  const { data: symbolsData } = useGetFuturesSymbols();
  const symbols = symbolsData?.symbols ?? POPULAR_SYMBOLS;

  const {
    data: analysis,
    isLoading: isLoadingAnalysis,
    isFetching: isFetchingAnalysis,
    isError: isErrorAnalysis,
    error: analysisError,
  } = useGetFuturesAnalysis(
    { symbol, depth: 100 },
    {
      query: {
        enabled: !!symbol,
        queryKey: getGetFuturesAnalysisQueryKey({ symbol, depth: 100 }),
        refetchInterval: autoRefresh ? 10000 : false,
      },
    }
  );

  const { data: orderBook, isLoading: isLoadingBook } = useGetOrderBook(
    { symbol, depth: 100 },
    {
      query: {
        enabled: !!symbol,
        refetchInterval: autoRefresh ? 10000 : false,
      },
    }
  );

  const handleManualRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getGetFuturesAnalysisQueryKey({ symbol, depth: 100 }) });
  };

  const isLoading = isLoadingAnalysis || isLoadingBook;
  const isFetching = isFetchingAnalysis;
  const errorMessage =
    isErrorAnalysis && analysisError instanceof Error
      ? analysisError.message
      : isErrorAnalysis
      ? "Failed to load analysis"
      : null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-primary/10 flex items-center justify-center">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">Futures Terminal</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Binance Order Book</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <Select value={symbol} onValueChange={setSymbol}>
            <SelectTrigger className="w-[180px] bg-card border-border font-mono font-bold h-9">
              <SelectValue placeholder="Select Symbol" />
            </SelectTrigger>
            <SelectContent>
              {symbols.map((s) => (
                <SelectItem key={s} value={s} className="font-mono">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="h-6 w-px bg-border hidden sm:block" />

          <div className="flex items-center gap-4">
            <div className="flex items-center space-x-2">
              <Switch id="auto-refresh" checked={autoRefresh} onCheckedChange={setAutoRefresh} />
              <Label htmlFor="auto-refresh" className="text-xs font-mono text-muted-foreground cursor-pointer">
                10S SYNC
              </Label>
            </div>

            <button
              onClick={handleManualRefresh}
              disabled={isFetching}
              className={`p-2 rounded-md border border-border bg-card text-muted-foreground hover:text-foreground transition-colors ${
                isFetching ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-6 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
        {/* Top Info Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-4">
            <h2 className="text-3xl font-mono font-bold tracking-tight">{symbol}</h2>
            <span className="text-xl font-mono text-muted-foreground">
              {analysis
                ? `$${analysis.currentPrice.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 4,
                  })}`
                : "---"}
            </span>
          </div>
          {analysis && (
            <div className="text-xs font-mono text-muted-foreground flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-chart-1 animate-pulse" />
              LIVE DATA &bull; {new Date(analysis.timestamp).toLocaleTimeString()}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center min-h-[400px]">
            <div className="flex flex-col items-center gap-4">
              <RefreshCw className="w-8 h-8 text-muted-foreground animate-spin" />
              <p className="text-sm font-mono text-muted-foreground">Fetching order book from Binance...</p>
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
        ) : analysis && orderBook ? (
          <>
            {/* The 4 Key Price Points */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <PricePointCard
                title="SHORT ENTRY"
                subtitle="Resistance level. Enter short here"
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
                subtitle="Support level. Enter long here"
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
              {/* Depth Chart */}
              <Card className="lg:col-span-2 bg-card/50 border-border/50 overflow-hidden flex flex-col">
                <div className="p-4 border-b border-border/50">
                  <h3 className="text-sm font-bold tracking-widest text-muted-foreground uppercase">
                    Order Book Depth
                  </h3>
                </div>
                <div className="flex-1 min-h-[400px] p-4">
                  <OrderBookDepth
                    orderBook={orderBook}
                    currentPrice={analysis.currentPrice}
                    shortEntry={analysis.shortEntry}
                    longEntry={analysis.longEntry}
                  />
                </div>
              </Card>

              {/* Analysis Details */}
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
