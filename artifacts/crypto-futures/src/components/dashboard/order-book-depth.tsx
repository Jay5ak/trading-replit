import { OrderBook } from "@workspace/api-client-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ReferenceLine } from "recharts";

interface OrderBookDepthProps {
  orderBook: OrderBook;
  currentPrice: number;
  shortEntry: number;
  longEntry: number;
}

export function OrderBookDepth({ orderBook, currentPrice, shortEntry, longEntry }: OrderBookDepthProps) {
  // Process order book data for the chart
  // We want to show cumulative volume
  const processedBids = [...orderBook.bids].reverse().map(b => ({
    price: b.price,
    bidTotal: b.total,
    askTotal: 0,
    type: 'bid'
  }));

  const processedAsks = [...orderBook.asks].map(a => ({
    price: a.price,
    bidTotal: 0,
    askTotal: a.total,
    type: 'ask'
  }));

  const data = [...processedBids, ...processedAsks];

  // Calculate domain for Y axis to make it look balanced
  const maxVolume = Math.max(
    ...data.map(d => Math.max(d.bidTotal, d.askTotal))
  );

  return (
    <div className="w-full h-full min-h-[350px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
          barCategoryGap={0}
          barGap={0}
        >
          <XAxis 
            dataKey="price" 
            tickFormatter={(val) => `$${val.toLocaleString()}`}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12, fontFamily: 'var(--app-font-mono)' }}
            tickLine={false}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            minTickGap={50}
          />
          <YAxis 
            tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(1)}k` : val}
            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12, fontFamily: 'var(--app-font-mono)' }}
            tickLine={false}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            domain={[0, maxVolume * 1.1]}
            orientation="right"
          />
          <RechartsTooltip 
            cursor={{ fill: 'hsl(var(--muted)/0.2)' }}
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const data = payload[0].payload;
                const isBid = data.type === 'bid';
                return (
                  <div className="bg-card border border-border p-3 rounded-md shadow-lg">
                    <p className="font-mono text-sm font-bold mb-1">
                      Price: ${data.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                    <p className={`font-mono text-xs ${isBid ? 'text-chart-1' : 'text-chart-2'}`}>
                      {isBid ? 'Bid' : 'Ask'} Volume: {isBid ? data.bidTotal.toLocaleString() : data.askTotal.toLocaleString()}
                    </p>
                  </div>
                );
              }
              return null;
            }}
          />
          
          <ReferenceLine x={currentPrice} stroke="hsl(var(--foreground))" strokeDasharray="3 3" label={{ position: 'top', value: 'CURRENT', fill: 'hsl(var(--foreground))', fontSize: 10, fontFamily: 'var(--app-font-mono)' }} />
          <ReferenceLine x={shortEntry} stroke="hsl(var(--chart-2))" strokeOpacity={0.5} label={{ position: 'top', value: 'SHORT ENTRY', fill: 'hsl(var(--chart-2))', fontSize: 10, fontFamily: 'var(--app-font-mono)' }} />
          <ReferenceLine x={longEntry} stroke="hsl(var(--chart-1))" strokeOpacity={0.5} label={{ position: 'top', value: 'LONG ENTRY', fill: 'hsl(var(--chart-1))', fontSize: 10, fontFamily: 'var(--app-font-mono)' }} />

          <Bar dataKey="bidTotal" fill="hsl(var(--chart-1))" opacity={0.6} isAnimationActive={false} />
          <Bar dataKey="askTotal" fill="hsl(var(--chart-2))" opacity={0.6} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
