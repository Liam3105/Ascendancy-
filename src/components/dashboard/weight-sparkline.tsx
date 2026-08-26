"use client";

import { Line, LineChart, ResponsiveContainer } from "recharts";
import type { WeightPoint } from "@/lib/dashboard/types";

interface WeightSparklineProps {
  points: WeightPoint[];
}

export function WeightSparkline({ points }: WeightSparklineProps) {
  return (
    <div aria-label="Seven day weight trend" className="h-12 w-24" role="img">
      <ResponsiveContainer height="100%" width="100%">
        <LineChart data={points} margin={{ top: 5, right: 1, bottom: 5, left: 1 }}>
          <Line
            activeDot={false}
            dataKey="weight"
            dot={false}
            isAnimationActive
            stroke="#34d399"
            strokeLinecap="round"
            strokeWidth={2}
            type="monotone"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
