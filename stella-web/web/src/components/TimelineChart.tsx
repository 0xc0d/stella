import { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import type { PostListParams } from "@/lib/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_MED = ["Ja", "Fe", "Mr", "Ap", "Ma", "Jn", "Jl", "Au", "Se", "Oc", "No", "De"];
const MONTHS_TINY = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

interface TimelineChartProps {
  params: PostListParams;
  visible: boolean;
  onToggle: () => void;
  onMonthClick?: (yearMonth: string) => void;
}

function pickLabels(containerWidth: number, barCount: number): readonly string[] {
  if (barCount === 0 || containerWidth === 0) return MONTHS_TINY;
  const barWidth = containerWidth / barCount;
  if (barWidth >= 30) return MONTHS;
  if (barWidth >= 18) return MONTHS_MED;
  return MONTHS_TINY;
}

export function TimelineChart({ params, visible, onToggle, onMonthClick }: TimelineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const measureRef = useCallback((node: HTMLDivElement | null) => {
    containerRef.current = node;
    if (node) setContainerWidth(node.getBoundingClientRect().width);
  }, []);

  useEffect(() => {
    if (!visible || !containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) setContainerWidth(entry.contentRect.width);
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
    const labels = isDaily ? MONTHS_TINY : pickLabels(containerWidth, counts.length);

    return counts.map((c, i) => {
      const parts = c.month.split("-");
      const mi = parseInt(parts[1], 10) - 1;
      const isJan = mi === 0;
      const isFirst = i === 0;
      return {
        key: c.month,
        count: c.count,
        pct: max > 0 ? c.count / max : 0,
        label: isDaily ? String(parseInt(parts[2], 10)) : labels[mi],
        year: "'" + parts[0].slice(2),
        showYear: isDaily ? false : (isJan || isFirst),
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
            <span className="text-[10px] opacity-60">
              ({total}{isDaily ? " daily" : ""})
            </span>
          )}
        </span>
        {visible ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {visible && barData.length > 0 && (
        <div className="px-3 pb-2" ref={measureRef} onMouseLeave={() => setHoverIdx(null)}>
          {/* Bars */}
          <div className="flex items-end gap-1" style={{ height: 72 }}>
            {barData.map((b, i) => (
              <div
                key={b.key}
                className="flex-1 min-w-0 h-full flex items-end cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => onMonthClick?.(b.key)}
              >
                <div
                  className={`w-full rounded-sm transition-colors duration-100 ${
                    hoverIdx === i ? "bg-primary/60" : "bg-primary/25"
                  }`}
                  style={{ height: `${Math.max(b.pct * 100, b.count > 0 ? 4 : 0)}%` }}
                />
              </div>
            ))}
          </div>

          {/* Labels: month + year combined */}
          <div className="flex gap-1 mt-1">
            {barData.map((b) => (
              <div key={b.key} className="flex-1 min-w-0 text-center overflow-hidden">
                <div className={`text-[9px] leading-tight truncate ${
                  b.showYear ? "text-foreground/70 font-semibold" : "text-muted-foreground/60"
                }`}>
                  {b.showYear ? b.year : b.label}
                </div>
              </div>
            ))}
          </div>

          {/* Hover tooltip */}
          {hoverIdx !== null && barData[hoverIdx] && (
            <div className="relative" style={{ height: 0 }}>
              <div
                className="absolute bottom-1 pointer-events-none bg-popover border border-border rounded px-1.5 py-0.5 text-[10px] text-popover-foreground shadow-sm z-10 whitespace-nowrap -translate-x-1/2"
                style={{
                  left: `${((hoverIdx + 0.5) / barData.length) * 100}%`,
                }}
              >
                <span className="font-medium">{barData[hoverIdx].count}</span> posts
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
