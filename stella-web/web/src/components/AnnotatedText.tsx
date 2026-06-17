import type { LocalAnnotation } from "@/lib/annotations";
import { buildSegments, getColorClasses } from "@/lib/annotations";

interface AnnotatedTextProps {
  text: string;
  annotations: LocalAnnotation[];
  searchTerms: string[];
  onAnnotationClick: (annotationId: number, rect: DOMRect) => void;
}

function renderRemarkSup(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\[\d+\])/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    if (m) {
      const num = m[1];
      return (
        <sup
          key={`${keyPrefix}-r${i}`}
          className="text-[var(--color-link)] text-[0.65em] ml-0.5 cursor-pointer hover:opacity-70 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            const el = document.getElementById(`remark-${num}`);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
              el.classList.add("remark-flash");
              setTimeout(() => el.classList.remove("remark-flash"), 1500);
            }
          }}
        >
          {num}
        </sup>
      );
    }
    return part || null;
  });
}

function highlightSearchTerms(text: string, terms: string[], keyPrefix: string = ""): React.ReactNode[] {
  if (!terms.length || !text) return renderRemarkSup(text, keyPrefix);
  const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  const result: React.ReactNode[] = [];
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      result.push(<mark key={`${keyPrefix}-h${i}`} className="bg-yellow-300/40 dark:bg-yellow-400/25 text-foreground rounded-sm px-0.5">{part}</mark>);
    } else {
      result.push(...renderRemarkSup(part, `${keyPrefix}-${i}`));
    }
  });
  return result;
}

export function AnnotatedText({ text, annotations, searchTerms, onAnnotationClick }: AnnotatedTextProps) {
  const segments = buildSegments(text, annotations);

  return (
    <>
      {segments.map((seg, i) => {
        const segText = text.slice(seg.start, seg.end);
        if (!seg.annotations.length) {
          return <span key={i}>{highlightSearchTerms(segText, searchTerms, `s${i}`)}</span>;
        }

        const topAnnotation = seg.annotations[seg.annotations.length - 1];
        const colors = getColorClasses(topAnnotation.color);
        const underlineColor: Record<string, string> = {
          yellow: "decoration-yellow-400/50 dark:decoration-yellow-400/40",
          green: "decoration-green-400/50 dark:decoration-green-400/40",
          blue: "decoration-blue-400/50 dark:decoration-blue-400/40",
          pink: "decoration-pink-400/50 dark:decoration-pink-400/40",
          purple: "decoration-purple-400/50 dark:decoration-purple-400/40",
        };

        return (
          <span
            key={i}
            className={`${colors.bg} cursor-pointer rounded-sm underline decoration-2 underline-offset-4 ${underlineColor[topAnnotation.color] ?? "decoration-yellow-400/70"}`}
            onClick={(e) => {
              const sel = window.getSelection();
              if (sel && !sel.isCollapsed) return;
              e.stopPropagation();
              const rect = (e.target as HTMLElement).getBoundingClientRect();
              onAnnotationClick(topAnnotation.id, rect);
            }}
          >
            {highlightSearchTerms(segText, searchTerms, `a${i}`)}
          </span>
        );
      })}
    </>
  );
}
