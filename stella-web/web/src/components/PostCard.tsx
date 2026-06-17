import { memo } from "react";
import { cn, formatDate, parseDocNumber, stripRemarkMarkers } from "@/lib/utils";
import type { Post } from "@/lib/types";
import { Star, MessageSquare } from "lucide-react";

function highlightTitle(text: string, terms: string[]): React.ReactNode[] {
  if (!terms.length || !text) return [text];
  const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, i) =>
    i % 2 === 1
      ? <mark key={i} className="bg-yellow-300/40 dark:bg-yellow-400/20 text-foreground rounded-sm">{part}</mark>
      : part
  );
}

interface PostCardProps {
  post: Post;
  isSelected: boolean;
  isBulkSelected?: boolean;
  onClick: (e: React.MouseEvent) => void;
  dimRead?: boolean;
  onContextMenu?: (e: React.MouseEvent, post: Post) => void;
  highlightTerms?: string[];
}

export const PostCard = memo(function PostCard({ post, isSelected, isBulkSelected, onClick, dimRead = true, onContextMenu, highlightTerms = [] }: PostCardProps) {
  return (
    <button
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(e, post);
      }}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 44px" }}
      className={cn(
        "w-full text-left px-3 py-2 rounded-md border transition-colors",
        isSelected
          ? "bg-primary/10 border-primary/30"
          : isBulkSelected
            ? "bg-primary/5 border-primary/20"
            : "border-transparent hover:bg-accent/50",
        dimRead && post.is_read && !isSelected && !isBulkSelected && "opacity-60"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {post.is_bookmarked && (
              <Star size={12} fill="currentColor" className="text-yellow-500 shrink-0" />
            )}
            <span
              className={cn(
                "text-sm truncate",
                post.is_read ? "font-normal" : "font-semibold"
              )}
            >
              {(() => {
                const { cleanTitle } = parseDocNumber(stripRemarkMarkers(post.title_translated || post.title));
                return highlightTerms.length ? highlightTitle(cleanTitle, highlightTerms) : cleanTitle;
              })()}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex gap-2">
            <span>{formatDate(post.date)}</span>
            <span>{post.site_name}</span>
            {(post.annotation_count ?? 0) > 0 && (
              <span className="flex items-center gap-0.5 text-muted-foreground">
                <MessageSquare size={10} />
                {post.annotation_count}
              </span>
            )}
            {post.tags?.map((tag) => (
              <span
                key={tag}
                className="bg-muted px-1.5 rounded text-[10px]"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </button>
  );
});
