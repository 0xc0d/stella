import { cn, formatDate } from "@/lib/utils";
import type { Post } from "@/lib/types";
import { Star } from "lucide-react";

function highlightTitle(text: string, terms: string[]): React.ReactNode[] {
  if (!terms.length || !text) return [text];
  const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, i) =>
    i % 2 === 1
      ? <mark key={i} className="bg-yellow-300/40 rounded-sm">{part}</mark>
      : part
  );
}

interface PostCardProps {
  post: Post;
  isSelected: boolean;
  onClick: () => void;
  dimRead?: boolean;
  onContextMenu?: (e: React.MouseEvent, post: Post) => void;
  highlightTerms?: string[];
}

export function PostCard({ post, isSelected, onClick, dimRead = true, onContextMenu, highlightTerms = [] }: PostCardProps) {
  return (
    <button
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(e, post);
      }}
      className={cn(
        "w-full text-left px-3 py-2 rounded-md border transition-colors",
        isSelected
          ? "bg-accent border-primary/30"
          : "border-transparent hover:bg-accent/50",
        dimRead && post.is_read && !isSelected && "opacity-60"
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
              {highlightTerms.length ? highlightTitle(post.title_translated || post.title, highlightTerms) : (post.title_translated || post.title)}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex gap-2">
            <span>{formatDate(post.date)}</span>
            <span>{post.site_name}</span>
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
}
