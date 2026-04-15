import { useEffect, useRef } from "react";
import {
  createChart,
  ColorType,
  LineStyle,
  CrosshairMode,
  CandlestickSeries,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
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

const RED   = "#ef4444";
const GREEN  = "#22c55e";
const WHITE  = "rgba(255,255,255,0.6)";

export function TradingChart({
  klines,
  currentPrice,
  shortEntry,
  shortStopLoss,
  longEntry,
  longStopLoss,
}: TradingChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  const seriesRef    = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const linesRef     = useRef<IPriceLine[]>([]);

  // ── Mount chart once ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "rgba(180,180,200,0.85)",
        fontFamily: "'JetBrains Mono', monospace",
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
      rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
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
      upColor:        "#22c55e",
      downColor:      "#ef4444",
      borderUpColor:  "#22c55e",
      borderDownColor:"#ef4444",
      wickUpColor:    "#22c55e",
      wickDownColor:  "#ef4444",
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
      linesRef.current = [];
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // ── Update candles ────────────────────────────────────────────────────────
  useEffect(() => {
    const series = seriesRef.current;
    if (!series || klines.length === 0) return;

    series.setData(
      [...klines]
        .sort((a, b) => a.time - b.time)
        .map((k) => ({
          time: k.time as Time,
          open: k.open,
          high: k.high,
          low: k.low,
          close: k.close,
        }))
    );
    chartRef.current?.timeScale().fitContent();
  }, [klines]);

  // ── Draw / update price lines ─────────────────────────────────────────────
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    // Remove existing lines
    linesRef.current.forEach((l) => {
      try { series.removePriceLine(l); } catch { /* already removed */ }
    });
    linesRef.current = [];

    const defs = [
      // ── SHORT (red) ──────────────────────────────────
      {
        price: shortStopLoss,
        color: RED,
        lineWidth: 2 as const,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "▲ SHORT SL",
      },
      {
        price: shortEntry,
        color: RED,
        lineWidth: 3 as const,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "◀ SHORT ENTRY",
      },
      // ── Current price (white) ────────────────────────
      {
        price: currentPrice,
        color: WHITE,
        lineWidth: 1 as const,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: true,
        title: "PRICE",
      },
      // ── LONG (green) ─────────────────────────────────
      {
        price: longEntry,
        color: GREEN,
        lineWidth: 3 as const,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "▶ LONG ENTRY",
      },
      {
        price: longStopLoss,
        color: GREEN,
        lineWidth: 2 as const,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "▼ LONG SL",
      },
    ];

    defs.forEach((def) => {
      const line = series.createPriceLine(def);
      linesRef.current.push(line);
    });
  }, [currentPrice, shortEntry, shortStopLoss, longEntry, longStopLoss]);

  return (
    <div className="relative w-full h-full min-h-[430px]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Legend */}
      <div className="absolute top-3 left-3 flex flex-col gap-1 pointer-events-none">
        <LegendRow color={RED}   label="Short Entry"     solid />
        <LegendRow color={RED}   label="Short Stop-Loss" dashed />
        <LegendRow color={WHITE} label="Current Price"   dashed />
        <LegendRow color={GREEN} label="Long Entry"      solid />
        <LegendRow color={GREEN} label="Long Stop-Loss"  dashed />
      </div>
    </div>
  );
}

function LegendRow({
  color,
  label,
  solid,
  dashed,
}: {
  color: string;
  label: string;
  solid?: boolean;
  dashed?: boolean;
}) {
  const bg = solid
    ? color
    : dashed
      ? `repeating-linear-gradient(to right,${color} 0,${color} 5px,transparent 5px,transparent 9px)`
      : color;

  return (
    <div className="flex items-center gap-2 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded">
      <span
        className="inline-block w-6 h-0.5 rounded-full"
        style={{ background: bg }}
      />
      <span className="text-[10px] font-mono" style={{ color }}>
        {label}
      </span>
    </div>
  );
}
