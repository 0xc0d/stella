import type { LocalAnnotation } from "@/lib/annotations";
import { buildSegments, getColorClasses } from "@/lib/annotations";

interface AnnotatedTextProps {
  text: string;
  annotations: LocalAnnotation[];
  searchTerms: string[];
  onAnnotationClick: (annotationId: number, rect: DOMRect) => void;
}

function highlightSearchTerms(text: string, terms: string[]): React.ReactNode[] {
  if (!terms.length || !text) return [text];
  const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, i) =>
    i % 2 === 1
      ? <mark key={i} className="bg-yellow-300/40 text-foreground rounded-sm px-0.5">{part}</mark>
      : part
  );
}

export function AnnotatedText({ text, annotations, searchTerms, onAnnotationClick }: AnnotatedTextProps) {
  const segments = buildSegments(text, annotations);

  return (
    <>
      {segments.map((seg, i) => {
        const segText = text.slice(seg.start, seg.end);
        if (!seg.annotations.length) {
          return <span key={i}>{highlightSearchTerms(segText, searchTerms)}</span>;
        }

        const topAnnotation = seg.annotations[seg.annotations.length - 1];
        const colors = getColorClasses(topAnnotation.color);
        const underlineColor: Record<string, string> = {
          yellow: "decoration-yellow-400/50 dark:decoration-yellow-500/20",
          green: "decoration-green-400/50 dark:decoration-green-500/20",
          blue: "decoration-blue-400/50 dark:decoration-blue-500/20",
          pink: "decoration-pink-400/50 dark:decoration-pink-500/20",
          purple: "decoration-purple-400/50 dark:decoration-purple-500/20",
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
            {highlightSearchTerms(segText, searchTerms)}
          </span>
        );
      })}
    </>
  );
}
