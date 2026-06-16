import { CalendarDays, X } from "lucide-react";

interface DateFilterProps {
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  onClear: () => void;
}

export function DateFilter({ dateFrom, dateTo, onDateFromChange, onDateToChange, onClear }: DateFilterProps) {
  const hasFilter = dateFrom || dateTo;
  return (
    <div className="px-3 py-2 border-b border-border flex items-center gap-2 flex-wrap">
      <CalendarDays size={13} className="text-muted-foreground shrink-0" />
      <div className="flex flex-col">
        <span className="text-[10px] text-muted-foreground leading-none mb-0.5">From</span>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => onDateFromChange(e.target.value)}
          className="text-xs bg-background text-foreground border border-border rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-ring"
          title="From date"
        />
      </div>
      <span className="text-xs text-muted-foreground">–</span>
      <div className="flex flex-col">
        <span className="text-[10px] text-muted-foreground leading-none mb-0.5">To</span>
        <input
          type="date"
          value={dateTo}
          onChange={(e) => onDateToChange(e.target.value)}
          className="text-xs bg-background text-foreground border border-border rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-ring"
          title="To date"
        />
      </div>
      {hasFilter && (
        <button
          onClick={onClear}
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5 ml-auto"
          title="Clear dates"
        >
          <X size={12} /> Clear
        </button>
      )}
    </div>
  );
}
