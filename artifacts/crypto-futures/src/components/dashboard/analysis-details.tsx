import { AnalysisDetails as AnalysisDetailsType } from "@workspace/api-client-react";
import { Progress } from "@/components/ui/progress";

interface AnalysisDetailsProps {
  details: AnalysisDetailsType;
}

export function AnalysisDetails({ details }: AnalysisDetailsProps) {
  const totalVolume = details.bidVolume + details.askVolume;
  const bidPercent = (details.bidVolume / totalVolume) * 100;
  
  return (
    <div className="flex flex-col h-full gap-6">
      
      {/* Dominant Side Badge */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-background/50 border border-border/50">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Market Bias</span>
        <div className={`px-3 py-1 text-xs font-bold font-mono rounded ${
          details.dominantSide === 'BUY' 
            ? 'bg-chart-1/20 text-chart-1 border border-chart-1/30' 
            : 'bg-chart-2/20 text-chart-2 border border-chart-2/30'
        }`}>
          {details.dominantSide} DOMINANT
        </div>
      </div>

      {/* Volume Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs font-mono">
          <span className="text-chart-1">Bids: {(details.bidVolume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
          <span className="text-chart-2">Asks: {(details.askVolume).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
        </div>
        <div className="h-2 w-full bg-chart-2/30 rounded-full overflow-hidden flex">
          <div 
            className="h-full bg-chart-1 transition-all duration-500 ease-in-out" 
            style={{ width: `${bidPercent}%` }}
          />
        </div>
      </div>

      <div className="h-px w-full bg-border/50 my-2" />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-6">
        <StatItem 
          label="Spread" 
          value={`${details.spreadPercent.toFixed(3)}%`} 
          highlight={details.spreadPercent > 0.1 ? 'text-chart-3' : undefined}
        />
        <div /> {/* Empty cell */}

        <StatItem 
          label="Short Risk/Trade" 
          value={`${details.shortRiskPercent.toFixed(2)}%`}
          valueColor="text-chart-2"
        />
        <StatItem 
          label="Long Risk/Trade" 
          value={`${details.longRiskPercent.toFixed(2)}%`}
          valueColor="text-chart-1"
        />

        <StatItem 
          label="Short Reward Ratio" 
          value={`1 : ${details.shortRewardRatio.toFixed(1)}`}
          valueColor="text-chart-2"
        />
        <StatItem 
          label="Long Reward Ratio" 
          value={`1 : ${details.longRewardRatio.toFixed(1)}`}
          valueColor="text-chart-1"
        />

        <StatItem 
          label="Top Ask Wall" 
          value={`$${details.topAskWall.toLocaleString()}`}
          valueColor="text-chart-2"
        />
        <StatItem 
          label="Top Bid Wall" 
          value={`$${details.topBidWall.toLocaleString()}`}
          valueColor="text-chart-1"
        />
      </div>

    </div>
  );
}

function StatItem({ label, value, valueColor = "text-foreground", highlight }: { label: string, value: string, valueColor?: string, highlight?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">{label}</span>
      <span className={`font-mono text-sm font-bold ${highlight || valueColor}`}>{value}</span>
    </div>
  );
}
