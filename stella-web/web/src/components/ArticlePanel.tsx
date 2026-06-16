import { useEffect } from "react";
import { usePost, useUpdatePost } from "@/hooks/use-post";
import { useSettings } from "@/hooks/use-settings";
import { formatDate } from "@/lib/utils";

interface ArticlePanelProps {
  postId: number;
  onClose: () => void;
}

export function ArticlePanel({ postId, onClose }: ArticlePanelProps) {
  const { data: post, isLoading } = usePost(postId);
  const updatePost = useUpdatePost();
  const { data: settings } = useSettings();
  const fontMap: Record<string, string> = { sans: "sans-serif", serif: "Georgia, serif", mono: "monospace" };
  const articleStyle = {
    fontFamily: fontMap[settings?.font_family || "sans"],
    fontSize: `${settings?.font_size || 16}px`,
    lineHeight: settings?.line_height || "1.8",
    maxWidth: `${settings?.content_width || 700}px`,
  };

  useEffect(() => {
    if (post && !post.is_read) {
      updatePost.mutate({ id: post.id, data: { is_read: true } });
    }
  }, [post?.id]);

  if (isLoading || !post) {
    return (
      <div className="p-6 text-muted-foreground text-sm">Loading article...</div>
    );
  }

  function toggleBookmark() {
    updatePost.mutate({
      id: post!.id,
      data: { is_bookmarked: !post!.is_bookmarked },
    });
  }

  return (
    <div className="p-6 overflow-y-auto h-full">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold leading-tight">{post.title}</h2>
          <div className="text-sm text-muted-foreground mt-1 flex flex-wrap gap-2">
            <span>{formatDate(post.date)}</span>
            <span>{post.site_name}</span>
            {post.language && <span className="uppercase">{post.language}</span>}
          </div>
          {post.tags && post.tags.length > 0 && (
            <div className="flex gap-1 mt-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground ml-2 shrink-0"
          title="Close"
        >
          ✕
        </button>
      </div>

      <div className="flex gap-3 mb-4 text-sm">
        <button
          onClick={toggleBookmark}
          className="hover:text-yellow-500 transition-colors"
        >
          {post.is_bookmarked ? "★ Bookmarked" : "☆ Bookmark"}
        </button>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground"
        >
          🔗 Source
        </a>
      </div>

      <hr className="border-border mb-4" />

      {post.text ? (
        <article style={articleStyle} className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap leading-relaxed">
          {post.text}
        </article>
      ) : (
        <p className="text-muted-foreground italic">
          Article text not available. Visit the source link.
        </p>
      )}
    </div>
  );
}
