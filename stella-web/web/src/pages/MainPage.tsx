import { useState } from "react";
import { Sidebar } from "@/components/Sidebar";
import { PostList } from "@/components/PostList";
import { ArticlePanel } from "@/components/ArticlePanel";
import type { PostListParams } from "@/lib/types";

export function MainPage() {
  const [activeSite, setActiveSite] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);

  function handleSelectSite(slug: string | null) {
    setActiveSite(slug);
    setShowBookmarks(false);
    setActiveTag(null);
    setSelectedPostId(null);
  }

  function handleSelectTag(tag: string | null) {
    setActiveTag(tag);
    setShowBookmarks(false);
    setSelectedPostId(null);
  }

  function handleToggleBookmarks() {
    setShowBookmarks(!showBookmarks);
    setActiveSite(null);
    setActiveTag(null);
    setSelectedPostId(null);
  }

  const listParams: PostListParams = {
    site: activeSite ?? undefined,
    tag: activeTag ?? undefined,
    bookmarked: showBookmarks || undefined,
  };

  return (
    <div className="flex h-screen bg-background text-foreground">
      <Sidebar
        activeSite={activeSite}
        onSelectSite={handleSelectSite}
        activeTag={activeTag}
        onSelectTag={handleSelectTag}
        showBookmarks={showBookmarks}
        onToggleBookmarks={handleToggleBookmarks}
      />

      <main className="flex-1 flex min-w-0">
        <div className={selectedPostId ? "w-[40%] border-r border-border" : "flex-1"}>
          <PostList
            params={listParams}
            selectedPostId={selectedPostId}
            onSelectPost={setSelectedPostId}
          />
        </div>

        {selectedPostId && (
          <div className="flex-1 overflow-hidden">
            <ArticlePanel
              postId={selectedPostId}
              onClose={() => setSelectedPostId(null)}
            />
          </div>
        )}
      </main>
    </div>
  );
}
