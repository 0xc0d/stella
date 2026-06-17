import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useInfinitePosts } from "@/hooks/use-posts";
import { useUpdatePost } from "@/hooks/use-post";
import { PostCard } from "./PostCard";
import { TagPopup } from "./TagPopup";
import type { Post, PostListParams } from "@/lib/types";
import { Loader2, BookmarkPlus, BookmarkMinus, Eye, EyeOff, ExternalLink, Copy, Tag, X, CheckSquare } from "lucide-react";

interface PostListProps {
  params: PostListParams;
  selectedPostId: number | null;
  onSelectPost: (id: number) => void;
  highlightTerms?: string[];
}

export function PostList({ params, selectedPostId, onSelectPost, highlightTerms = [] }: PostListProps) {
  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfinitePosts(params);
  const updatePost = useUpdatePost();

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ post: Post; x: number; y: number } | null>(null);
  const [tagPopup, setTagPopup] = useState<{ postId: number; tags: string[]; x: number; y: number } | null>(null);
  const [bulkSelected, setBulkSelected] = useState<Set<number>>(new Set());
  const lastClickedIdx = useRef<number>(-1);
  const allPosts = useMemo(() => data?.pages.flatMap((p) => p.posts ?? []) ?? [], [data?.pages]);

  const handleContextMenu = useCallback((e: React.MouseEvent, post: Post) => {
    setCtxMenu({ post, x: e.clientX, y: e.clientY });
    setTagPopup(null);
  }, []);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading && !data) {
    return (
      <div className="p-1 space-y-0.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="px-3 py-2 rounded-md animate-pulse">
            <div className="h-4 bg-muted rounded w-3/4 mb-2" />
            <div className="h-3 bg-muted/60 rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  const total = data?.pages[0]?.total ?? 0;
  const dimRead = !params.bookmarked && !params.tag;

  function handlePostClick(post: Post, index: number, e: React.MouseEvent) {
    if (e.shiftKey && lastClickedIdx.current >= 0) {
      e.preventDefault();
      const start = Math.min(lastClickedIdx.current, index);
      const end = Math.max(lastClickedIdx.current, index);
      setBulkSelected(prev => {
        const next = new Set(prev);
        for (let i = start; i <= end; i++) {
          if (allPosts[i]) next.add(allPosts[i].id);
        }
        return next;
      });
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      setBulkSelected(prev => {
        const next = new Set(prev);
        if (next.has(post.id)) next.delete(post.id);
        else next.add(post.id);
        return next;
      });
      lastClickedIdx.current = index;
      return;
    }
    if (bulkSelected.size > 0) {
      setBulkSelected(new Set());
    }
    lastClickedIdx.current = index;
    onSelectPost(post.id);
  }

  if (!allPosts.length) {
    return (
      <div className="p-4 text-muted-foreground text-sm">No posts found.</div>
    );
  }

  function closeCtx() {
    setCtxMenu(null);
  }

  function handleToggleRead(id: number, read: boolean) {
    updatePost.mutate({ id, data: { is_read: read } });
    closeCtx();
  }

  function handleToggleBookmark(id: number, bookmarked: boolean) {
    updatePost.mutate({ id, data: { is_bookmarked: bookmarked } });
    closeCtx();
  }

  function bulkMarkRead(read: boolean) {
    for (const id of bulkSelected) {
      updatePost.mutate({ id, data: { is_read: read } });
    }
    setBulkSelected(new Set());
  }

  function bulkBookmark(bookmarked: boolean) {
    for (const id of bulkSelected) {
      updatePost.mutate({ id, data: { is_bookmarked: bookmarked } });
    }
    setBulkSelected(new Set());
  }

  return (
    <div className="overflow-y-auto flex-1 flex flex-col">
      <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground shrink-0">
        {total} posts
      </div>

      <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
        {allPosts.map((post, i) => (
          <PostCard
            key={post.id}
            post={post}
            isSelected={post.id === selectedPostId}
            isBulkSelected={bulkSelected.has(post.id)}
            onClick={(e: React.MouseEvent) => handlePostClick(post, i, e)}
            dimRead={dimRead}
            onContextMenu={handleContextMenu}
            highlightTerms={highlightTerms}
          />
        ))}

        <div ref={sentinelRef} className="h-4" />

        {isFetchingNextPage && (
          <div className="flex justify-center py-3 text-muted-foreground text-sm gap-2">
            <Loader2 size={14} className="animate-spin mt-0.5" />
            Loading more...
          </div>
        )}
      </div>

      {/* Single shared context menu */}
      {ctxMenu && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={closeCtx} onContextMenu={(e) => { e.preventDefault(); closeCtx(); }} />
          <div
            className="fixed z-[61] bg-background border border-border rounded-md shadow-lg py-1 min-w-[180px]"
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
          >
            <button
              onClick={() => handleToggleRead(ctxMenu.post.id, !ctxMenu.post.is_read)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              {ctxMenu.post.is_read ? <EyeOff size={13} /> : <Eye size={13} />}
              {ctxMenu.post.is_read ? "Mark unread" : "Mark read"}
            </button>
            <button
              onClick={() => handleToggleBookmark(ctxMenu.post.id, !ctxMenu.post.is_bookmarked)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              {ctxMenu.post.is_bookmarked ? <BookmarkMinus size={13} /> : <BookmarkPlus size={13} />}
              {ctxMenu.post.is_bookmarked ? "Remove bookmark" : "Bookmark"}
            </button>
            <button
              onClick={() => {
                setTagPopup({
                  postId: ctxMenu.post.id,
                  tags: ctxMenu.post.tags ?? [],
                  x: ctxMenu.x,
                  y: ctxMenu.y,
                });
                closeCtx();
              }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              <Tag size={13} /> Add tags
            </button>
            <hr className="border-border my-1" />
            <button
              onClick={() => { navigator.clipboard.writeText(ctxMenu.post.url); closeCtx(); }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              <ExternalLink size={13} /> Copy link
            </button>
            <button
              onClick={() => { navigator.clipboard.writeText(ctxMenu.post.title); closeCtx(); }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              <Copy size={13} /> Copy title
            </button>
            <button
              onClick={() => {
                window.open(ctxMenu.post.url, "_blank", "noopener,noreferrer");
                closeCtx();
              }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
            >
              <ExternalLink size={13} /> Open source
            </button>
          </div>
        </>
      )}

      {/* Tag popup (opens from context menu) */}
      {tagPopup && (
        <TagPopup
          postId={tagPopup.postId}
          currentTagNames={tagPopup.tags}
          position={{ x: tagPopup.x, y: tagPopup.y }}
          onClose={() => setTagPopup(null)}
        />
      )}

      {/* Bulk action bar */}
      {bulkSelected.size > 0 && (
        <div className="sticky bottom-0 z-20 px-2 pb-2">
          <div className="flex items-center gap-1.5 bg-primary text-primary-foreground rounded-lg px-3 py-2 shadow-lg text-xs">
            <CheckSquare size={13} />
            <span className="font-medium">{bulkSelected.size} selected</span>
            <div className="flex-1" />
            <button
              onClick={() => bulkMarkRead(true)}
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-primary-foreground/10 transition-colors"
            >
              <Eye size={12} /> Read
            </button>
            <button
              onClick={() => bulkMarkRead(false)}
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-primary-foreground/10 transition-colors"
            >
              <EyeOff size={12} /> Unread
            </button>
            <button
              onClick={() => bulkBookmark(true)}
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-primary-foreground/10 transition-colors"
            >
              <BookmarkPlus size={12} /> Bookmark
            </button>
            <button
              onClick={() => setBulkSelected(new Set())}
              className="flex items-center gap-1 px-2 py-1 rounded hover:bg-primary-foreground/10 transition-colors ml-1"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
