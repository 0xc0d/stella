import { cn, formatDate } from "@/lib/utils";
import type { Post } from "@/lib/types";

interface PostCardProps {
  post: Post;
  isSelected: boolean;
  onClick: () => void;
}

export function PostCard({ post, isSelected, onClick }: PostCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left px-3 py-2 rounded-md border transition-colors",
        isSelected
          ? "bg-accent border-primary/30"
          : "border-transparent hover:bg-accent/50",
        post.is_read && !isSelected && "opacity-60"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {post.is_bookmarked && (
              <span className="text-yellow-500 shrink-0">★</span>
            )}
            <span
              className={cn(
                "text-sm truncate",
                post.is_read ? "font-normal" : "font-semibold"
              )}
            >
              {post.title}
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
