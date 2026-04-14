import { Card } from "@/components/ui/card";
import { useEffect, useState } from "react";

interface PricePointCardProps {
  title: string;
  subtitle: string;
  price: number;
  type: "short-entry" | "short-stop" | "long-entry" | "long-stop";
  isUpdating: boolean;
}

export function PricePointCard({ title, subtitle, price, type, isUpdating }: PricePointCardProps) {
  const [prevPrice, setPrevPrice] = useState(price);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (price !== prevPrice) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 500);
      setPrevPrice(price);
      return () => clearTimeout(timer);
    }
  }, [price, prevPrice]);

  const config = {
    "short-entry": {
      borderColor: "border-chart-2/40",
      bgColor: "bg-chart-2/5",
      textColor: "text-chart-2",
      glowColor: "shadow-[0_0_15px_rgba(239,68,68,0.15)]",
    },
    "short-stop": {
      borderColor: "border-chart-3/40",
      bgColor: "bg-chart-3/5",
      textColor: "text-chart-3",
      glowColor: "shadow-[0_0_15px_rgba(249,115,22,0.1)]",
    },
    "long-entry": {
      borderColor: "border-chart-1/40",
      bgColor: "bg-chart-1/5",
      textColor: "text-chart-1",
      glowColor: "shadow-[0_0_15px_rgba(16,185,129,0.15)]",
    },
    "long-stop": {
      borderColor: "border-chart-4/40",
      bgColor: "bg-chart-4/5",
      textColor: "text-chart-4",
      glowColor: "shadow-[0_0_15px_rgba(153,27,27,0.1)]",
    }
  };

  const style = config[type];

  return (
    <Card className={`relative overflow-hidden border-2 ${style.borderColor} ${style.bgColor} ${flash ? style.glowColor : ''} transition-all duration-500`}>
      <div className="p-5 flex flex-col gap-1 z-10 relative">
        <h3 className={`text-sm font-bold tracking-widest ${style.textColor} opacity-90`}>{title}</h3>
        <p className="text-xs text-muted-foreground/80 font-medium mb-2">{subtitle}</p>
        
        <div className="mt-auto flex items-baseline gap-1">
          <span className="text-muted-foreground font-mono text-lg">$</span>
          <span className={`text-4xl font-mono font-bold tracking-tighter ${style.textColor} ${isUpdating ? 'opacity-70' : 'opacity-100'} transition-opacity`}>
            {price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
          </span>
        </div>
      </div>
      
      {/* Decorative background element */}
      <div className={`absolute -right-4 -bottom-4 w-24 h-24 rounded-full blur-3xl opacity-20 ${style.bgColor.replace('/5', '')} pointer-events-none`}></div>
    </Card>
  );
}
