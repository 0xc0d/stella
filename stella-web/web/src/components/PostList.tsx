import { useState } from "react";
import { usePosts } from "@/hooks/use-posts";
import { PostCard } from "./PostCard";
import type { PostListParams } from "@/lib/types";

interface PostListProps {
  params: PostListParams;
  selectedPostId: number | null;
  onSelectPost: (id: number) => void;
}

export function PostList({ params, selectedPostId, onSelectPost }: PostListProps) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = usePosts({ ...params, page });

  if (isLoading && !data) {
    return (
      <div className="p-4 text-muted-foreground text-sm">Loading posts...</div>
    );
  }

  if (!data?.posts?.length) {
    return (
      <div className="p-4 text-muted-foreground text-sm">No posts found.</div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground">
        {data.total} posts · page {data.page}/{data.total_pages}
      </div>

      <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
        {data.posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            isSelected={post.id === selectedPostId}
            onClick={() => onSelectPost(post.id)}
          />
        ))}
      </div>

      {data.total_pages > 1 && (
        <div className="px-3 py-2 border-t border-border flex gap-2 justify-center">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="text-sm px-2 py-1 rounded bg-muted disabled:opacity-30"
          >
            ← Prev
          </button>
          <button
            onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
            disabled={page >= data.total_pages}
            className="text-sm px-2 py-1 rounded bg-muted disabled:opacity-30"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
