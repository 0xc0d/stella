import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import type { PostListParams } from "@/lib/types";

const MONTH_LONG = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_MED = ["Ja", "Fe", "Mr", "Ap", "Ma", "Jn", "Jl", "Au", "Se", "Oc", "No", "De"];
const MONTH_TINY = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

interface TimelineChartProps {
  params: PostListParams;
  visible: boolean;
  onToggle: () => void;
  onMonthClick?: (yearMonth: string) => void;
}

function pickLabels(containerWidth: number, barCount: number): readonly string[] {
  if (barCount === 0 || containerWidth === 0) return MONTH_TINY;
  const barWidth = containerWidth / barCount;
  if (barWidth >= 28) return MONTH_LONG;
  if (barWidth >= 16) return MONTH_MED;
  return MONTH_TINY;
}

export function TimelineChart({ params, visible, onToggle, onMonthClick }: TimelineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  const measureRef = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node;
    if (node) setContainerWidth(node.getBoundingClientRect().width);
  }, []);

  useEffect(() => {
    if (!visible || !containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [visible]);

  const { data: monthlyCounts } = useQuery({
    queryKey: ["stats", "timeline", "monthly", params],
    queryFn: () => api.getTimelineCounts(params, "monthly"),
    staleTime: 5 * 60_000,
    enabled: visible,
  });

  const distinctMonths = monthlyCounts?.length ?? 0;
  const needsDaily = distinctMonths > 0 && distinctMonths <= 1;

  const { data: dailyCounts } = useQuery({
    queryKey: ["stats", "timeline", "daily", params],
    queryFn: () => api.getTimelineCounts(params, "daily"),
    staleTime: 5 * 60_000,
    enabled: visible && needsDaily,
  });

  const counts = needsDaily ? dailyCounts : monthlyCounts;
  const isDaily = needsDaily && !!dailyCounts;
  const total = counts?.reduce((s, c) => s + c.count, 0) ?? 0;

  const barData = useMemo(() => {
    if (!counts || counts.length === 0) return [];
    const max = Math.max(...counts.map((c) => c.count));
    const labels = isDaily ? MONTH_TINY : pickLabels(containerWidth, counts.length);

    return counts.map((c) => {
      const parts = c.month.split("-");
      let label: string;
      let subLabel: string | null = null;
      if (isDaily) {
        label = parts[2];
        if (parts[2] === "01" || c === counts[0]) {
          subLabel = MONTH_TINY[parseInt(parts[1], 10) - 1];
        }
      } else {
        const mi = parseInt(parts[1], 10) - 1;
        label = labels[mi];
        if (mi === 0 || c === counts[0]) {
          subLabel = "'" + parts[0].slice(2);
        }
      }
      return {
        key: c.month,
        count: c.count,
        height: max > 0 ? (c.count / max) * 80 : 0,
        label,
        subLabel,
      };
    });
  }, [counts, isDaily, containerWidth]);

  return (
    <div className="border-b border-border">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <BarChart3 size={12} />
          Timeline
          {visible && total > 0 && (
            <span className="text-[10px] opacity-70">
              ({total} posts{isDaily ? ", daily" : ""})
            </span>
          )}
        </span>
        {visible ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {visible && barData.length > 0 && (
        <div className="px-3 pb-2" ref={measureRef}>
          <div className="flex items-end w-full gap-1" style={{ height: 100 }}>
            {barData.map((b) => (
              <div key={b.key} className="flex-1 flex flex-col items-center min-w-0">
                <div
                  className="w-full bg-primary/60 hover:bg-primary rounded-t-sm transition-colors relative group cursor-pointer"
                  style={{ height: Math.max(b.height, b.count > 0 ? 2 : 0) }}
                  onClick={() => onMonthClick?.(b.key)}
                >
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-background border border-border rounded px-1.5 py-0.5 text-[10px] text-foreground whitespace-nowrap shadow-md z-10">
                    {b.key}: {b.count}
                  </div>
                </div>
                <span className="text-[9px] text-muted-foreground mt-0.5 leading-none w-full text-center overflow-hidden">
                  {b.label}
                </span>
                {b.subLabel && (
                  <span className="text-[8px] text-muted-foreground/60 leading-none">
                    {b.subLabel}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
