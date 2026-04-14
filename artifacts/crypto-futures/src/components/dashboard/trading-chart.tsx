import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  LineStyle,
  CrosshairMode,
  CandlestickSeries,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { Kline } from "@workspace/api-client-react";

interface TradingChartProps {
  klines: Kline[];
  currentPrice: number;
  shortEntry: number;
  shortStopLoss: number;
  longEntry: number;
  longStopLoss: number;
}

export function TradingChart({
  klines,
  currentPrice,
  shortEntry,
  shortStopLoss,
  longEntry,
  longStopLoss,
}: TradingChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  // Mount chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "rgba(180,180,200,0.8)",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.04)" },
        horzLines: { color: "rgba(255,255,255,0.04)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed },
        horzLine: { color: "rgba(255,255,255,0.2)", style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor: "rgba(255,255,255,0.08)",
      },
      timeScale: {
        borderColor: "rgba(255,255,255,0.08)",
        timeVisible: true,
        secondsVisible: false,
      },
      width: container.clientWidth,
      height: container.clientHeight || 430,
    });

    chartRef.current = chart;

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "hsl(142,76%,42%)",
      downColor: "hsl(0,72%,48%)",
      borderUpColor: "hsl(142,76%,42%)",
      borderDownColor: "hsl(0,72%,48%)",
      wickUpColor: "hsl(142,76%,42%)",
      wickDownColor: "hsl(0,72%,48%)",
    });

    seriesRef.current = series;

    const observer = new ResizeObserver((entries) => {
      if (entries[0] && chartRef.current) {
        const { width, height } = entries[0].contentRect;
        chartRef.current.applyOptions({ width, height: height || 430 });
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Update candles when klines change
  useEffect(() => {
    const series = seriesRef.current;
    if (!series || klines.length === 0) return;

    const sorted = [...klines]
      .sort((a, b) => a.time - b.time)
      .map((k) => ({
        time: k.time as Time,
        open: k.open,
        high: k.high,
        low: k.low,
        close: k.close,
      }));

    series.setData(sorted);
    chartRef.current?.timeScale().fitContent();
  }, [klines]);

  // Update price lines whenever levels change
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    series.applyOptions({
      priceLines: [
        {
          price: shortStopLoss,
          color: "hsl(32,95%,55%)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "SHORT SL",
        },
        {
          price: shortEntry,
          color: "hsl(0,72%,55%)",
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: "SHORT ENTRY",
        },
        {
          price: currentPrice,
          color: "rgba(255,255,255,0.55)",
          lineWidth: 1,
          lineStyle: LineStyle.Dotted,
          axisLabelVisible: true,
          title: "PRICE",
        },
        {
          price: longEntry,
          color: "hsl(142,76%,42%)",
          lineWidth: 2,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: "LONG ENTRY",
        },
        {
          price: longStopLoss,
          color: "hsl(0,55%,35%)",
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "LONG SL",
        },
      ],
    });
  }, [currentPrice, shortEntry, shortStopLoss, longEntry, longStopLoss]);

  return (
    <div className="relative w-full h-full min-h-[430px]">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute top-3 right-3 flex flex-col gap-1 pointer-events-none">
        <LegendRow color="hsl(32,95%,55%)" label="Short Stop-Loss" dashed />
        <LegendRow color="hsl(0,72%,55%)" label="Short Entry" />
        <LegendRow color="rgba(255,255,255,0.55)" label="Current Price" dashed />
        <LegendRow color="hsl(142,76%,42%)" label="Long Entry" />
        <LegendRow color="hsl(0,55%,35%)" label="Long Stop-Loss" dashed />
      </div>
    </div>
  );
}

function LegendRow({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <div className="flex items-center gap-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-mono text-muted-foreground">
      <span
        className="inline-block w-5 h-px"
        style={{
          background: dashed
            ? `repeating-linear-gradient(to right,${color} 0,${color} 3px,transparent 3px,transparent 6px)`
            : color,
        }}
      />
      {label}
    </div>
  );
}
