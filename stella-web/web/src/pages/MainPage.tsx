import { useState, useRef, useMemo } from "react";
import { Sidebar } from "@/components/Sidebar";
import { PostList } from "@/components/PostList";
import { ArticlePanel } from "@/components/ArticlePanel";
import { SearchBar } from "@/components/SearchBar";
import { KeyboardHelp } from "@/components/KeyboardHelp";
import { SettingsSheet } from "@/components/SettingsSheet";
import { useKeyboard } from "@/hooks/use-keyboard";
import { usePosts } from "@/hooks/use-posts";
import { useUpdatePost } from "@/hooks/use-post";
import type { PostListParams } from "@/lib/types";

export function MainPage() {
  const [activeSite, setActiveSite] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const searchRef = useRef<{ focus: () => void } | null>(null);

  const listParams: PostListParams = {
    site: activeSite ?? undefined,
    tag: activeTag ?? undefined,
    bookmarked: showBookmarks || undefined,
    q: searchQuery || undefined,
  };

  const { data } = usePosts(listParams);
  const updatePost = useUpdatePost();
  const posts = data?.posts ?? [];

  const selectedIndex = useMemo(() => {
    if (!selectedPostId) return -1;
    return posts.findIndex((p) => p.id === selectedPostId);
  }, [selectedPostId, posts]);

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

  useKeyboard(useMemo(() => ({
    "j": () => {
      const next = Math.min(selectedIndex + 1, posts.length - 1);
      if (posts[next]) setSelectedPostId(posts[next].id);
    },
    "ArrowDown": () => {
      const next = Math.min(selectedIndex + 1, posts.length - 1);
      if (posts[next]) setSelectedPostId(posts[next].id);
    },
    "k": () => {
      const prev = Math.max(selectedIndex - 1, 0);
      if (posts[prev]) setSelectedPostId(posts[prev].id);
    },
    "ArrowUp": () => {
      const prev = Math.max(selectedIndex - 1, 0);
      if (posts[prev]) setSelectedPostId(posts[prev].id);
    },
    "Enter": () => {
      if (selectedIndex >= 0 && !selectedPostId) {
        setSelectedPostId(posts[selectedIndex].id);
      }
    },
    "Escape": () => setSelectedPostId(null),
    "b": () => {
      if (selectedPostId) {
        const post = posts.find((p) => p.id === selectedPostId);
        if (post) {
          updatePost.mutate({ id: post.id, data: { is_bookmarked: !post.is_bookmarked } });
        }
      }
    },
    "/": () => searchRef.current?.focus(),
    "?": () => setShowHelp(true),
  }), [selectedIndex, posts, selectedPostId]));

  return (
    <div className="flex h-screen bg-background text-foreground">
      <Sidebar
        activeSite={activeSite}
        onSelectSite={handleSelectSite}
        activeTag={activeTag}
        onSelectTag={handleSelectTag}
        showBookmarks={showBookmarks}
        onToggleBookmarks={handleToggleBookmarks}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="flex-1 flex min-w-0">
        <div className={selectedPostId ? "w-[40%] border-r border-border flex flex-col" : "flex-1 flex flex-col"}>
          <SearchBar onSearch={setSearchQuery} focusRef={searchRef} />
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

      <KeyboardHelp open={showHelp} onClose={() => setShowHelp(false)} />
      <SettingsSheet open={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}
