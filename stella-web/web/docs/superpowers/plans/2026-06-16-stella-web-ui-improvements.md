# Stella Web UI Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add infinite scroll, date range filter, tag management in ArticlePanel, expanded font settings, and responsive mobile layout to the stella-web React frontend.

**Architecture:** Five independent UI improvements to existing components — each modifies 1-3 files with no cross-task dependencies. Tasks 1 and 5 both touch `MainPage.tsx` and should be applied sequentially; all others are isolated. No new files are created.

**Tech Stack:** React 19, TanStack Query v5 (`useInfiniteQuery`), Tailwind v4, lucide-react, TypeScript

---

## File Map

| File | Tasks | What changes |
|------|-------|--------------|
| `src/hooks/use-posts.ts` | 1 | Add `useInfinitePosts` alongside existing `usePosts` |
| `src/components/PostList.tsx` | 1 | Rewrite: infinite scroll with IntersectionObserver, remove pagination |
| `src/pages/MainPage.tsx` | 1, 2, 5 | Flatten infinite pages; date filter state + UI; mobile sidebar + responsive layout |
| `src/components/ArticlePanel.tsx` | 3, 4 | Tag management UI; updated fontMap for new fonts |
| `src/components/SettingsSheet.tsx` | 4 | Expanded fonts, section headers with lucide icons, Lucide X close button |
| `index.html` | 4 | Google Fonts preconnect + link |

---

## Task 1: Infinite Scroll (replace pagination)

**Files:**
- Modify: `src/hooks/use-posts.ts`
- Modify: `src/components/PostList.tsx`
- Modify: `src/pages/MainPage.tsx`

- [ ] **Step 1.1: Add `useInfinitePosts` hook to `src/hooks/use-posts.ts`**

Replace the entire file with:

```ts
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PostListParams } from "@/lib/types";

export function usePosts(params: PostListParams) {
  return useQuery({
    queryKey: ["posts", params],
    queryFn: () => api.getPosts(params),
    placeholderData: (prev) => prev,
  });
}

export function useInfinitePosts(params: PostListParams) {
  return useInfiniteQuery({
    queryKey: ["posts", params],
    queryFn: ({ pageParam = 1 }) => api.getPosts({ ...params, page: pageParam as number }),
    getNextPageParam: (lastPage) => {
      if (lastPage.page < lastPage.total_pages) return lastPage.page + 1;
      return undefined;
    },
    initialPageParam: 1,
  });
}
```

- [ ] **Step 1.2: Rewrite `src/components/PostList.tsx` with infinite scroll**

Replace the entire file with:

```tsx
import { useRef, useEffect } from "react";
import { useInfinitePosts } from "@/hooks/use-posts";
import { PostCard } from "./PostCard";
import type { PostListParams } from "@/lib/types";

interface PostListProps {
  params: PostListParams;
  selectedPostId: number | null;
  onSelectPost: (id: number) => void;
}

export function PostList({ params, selectedPostId, onSelectPost }: PostListProps) {
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfinitePosts(params);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const posts = data?.pages.flatMap((p) => p.posts) ?? [];
  const total = data?.pages[0]?.total ?? 0;

  if (isLoading && !data) {
    return (
      <div className="p-4 text-muted-foreground text-sm">Loading posts...</div>
    );
  }

  if (!posts.length) {
    return (
      <div className="p-4 text-muted-foreground text-sm">No posts found.</div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground">
        {total} posts
      </div>

      <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            isSelected={post.id === selectedPostId}
            onClick={() => onSelectPost(post.id)}
          />
        ))}

        <div ref={sentinelRef} className="h-1" />

        {isFetchingNextPage && (
          <div className="p-2 text-center text-muted-foreground text-xs">
            Loading more...
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 1.3: Update `src/pages/MainPage.tsx` to use `useInfinitePosts`**

Change the import line (line 9) from:
```ts
import { usePosts } from "@/hooks/use-posts";
```
to:
```ts
import { useInfinitePosts } from "@/hooks/use-posts";
```

Change the hook call (line 30) from:
```ts
const { data } = usePosts(listParams);
const posts = data?.posts ?? [];
```
to:
```ts
const { data } = useInfinitePosts(listParams);
const posts = data?.pages.flatMap((p) => p.posts) ?? [];
```

- [ ] **Step 1.4: Verify build compiles cleanly**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && npm run build 2>&1 | tail -20
```

Expected: no TypeScript errors related to `usePosts`/`useInfinitePosts`.

- [ ] **Step 1.5: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && git add src/hooks/use-posts.ts src/components/PostList.tsx src/pages/MainPage.tsx && git commit -m "feat: replace pagination with infinite scroll using useInfiniteQuery"
```

---

## Task 2: Date Range Filter

**Files:**
- Modify: `src/pages/MainPage.tsx`

- [ ] **Step 2.1: Add dateFrom/dateTo state and wire into listParams**

In `src/pages/MainPage.tsx`, after the existing `useState` declarations (around line 18, after `const [searchQuery, setSearchQuery] = useState("");`), add:

```ts
const [dateFrom, setDateFrom] = useState("");
const [dateTo, setDateTo] = useState("");
```

In the `listParams` object, add two new fields after `q: searchQuery || undefined`:

```ts
const listParams: PostListParams = {
  site: activeSite ?? undefined,
  tag: activeTag ?? undefined,
  bookmarked: showBookmarks || undefined,
  q: searchQuery || undefined,
  date_from: dateFrom || undefined,
  date_to: dateTo || undefined,
};
```

- [ ] **Step 2.2: Add the date filter bar in JSX**

In `src/pages/MainPage.tsx`, in the JSX between `<SearchBar .../>` and `<PostList .../>`, insert:

```tsx
<div className="px-3 py-2 border-b border-border flex gap-2 items-center flex-wrap">
  <label className="text-xs text-muted-foreground">From</label>
  <input
    type="date"
    value={dateFrom}
    onChange={(e) => setDateFrom(e.target.value)}
    className="text-xs border border-border rounded px-2 py-1 bg-background text-foreground"
  />
  <label className="text-xs text-muted-foreground">To</label>
  <input
    type="date"
    value={dateTo}
    onChange={(e) => setDateTo(e.target.value)}
    className="text-xs border border-border rounded px-2 py-1 bg-background text-foreground"
  />
  {(dateFrom || dateTo) && (
    <button
      onClick={() => { setDateFrom(""); setDateTo(""); }}
      className="text-xs text-muted-foreground hover:text-foreground"
    >
      Clear
    </button>
  )}
</div>
```

- [ ] **Step 2.3: Verify build**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && npm run build 2>&1 | tail -20
```

Expected: clean build.

- [ ] **Step 2.4: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && git add src/pages/MainPage.tsx && git commit -m "feat: add date range filter (from/to) to post list"
```

---

## Task 3: Tag Management in ArticlePanel

**Files:**
- Modify: `src/components/ArticlePanel.tsx`

- [ ] **Step 3.1: Add imports to `ArticlePanel.tsx`**

The current imports at the top of `src/components/ArticlePanel.tsx` are:
```ts
import { useEffect } from "react";
import { usePost, useUpdatePost } from "@/hooks/use-post";
import { useSettings } from "@/hooks/use-settings";
import { formatDate } from "@/lib/utils";
```

Replace with:
```ts
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { usePost, useUpdatePost } from "@/hooks/use-post";
import { useSettings } from "@/hooks/use-settings";
import { useTags } from "@/hooks/use-tags";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
```

- [ ] **Step 3.2: Add hook calls inside the component**

Inside `ArticlePanel`, after `const { data: settings } = useSettings();`, add:
```ts
const qc = useQueryClient();
const { data: allTags } = useTags();
const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
```

- [ ] **Step 3.3: Remove the existing tags display from the header**

Find and remove this block from the JSX (it's in the header section, around lines 52-62):
```tsx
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
```

- [ ] **Step 3.4: Replace close button emoji with Lucide X**

Find the close button (around line 65):
```tsx
<button
  onClick={onClose}
  className="text-muted-foreground hover:text-foreground ml-2 shrink-0"
  title="Close"
>
  ✕
</button>
```

Replace with:
```tsx
<button
  onClick={onClose}
  className="text-muted-foreground hover:text-foreground ml-2 shrink-0"
  title="Close"
>
  <X size={16} />
</button>
```

- [ ] **Step 3.5: Add tag management section below the bookmark/source row**

The bookmark/source row ends with:
```tsx
</div>

<hr className="border-border mb-4" />
```

Insert the tag management section between that closing `</div>` and the `<hr>`:

```tsx
</div>

<div className="mb-4">
  <div className="flex flex-wrap gap-1 items-center">
    {post.tags?.map((tag) => (
      <span key={tag} className="flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
        {tag}
        <button
          onClick={async () => {
            const tagIds = allTags?.filter(t => post.tags?.includes(t.name) && t.name !== tag).map(t => t.id) ?? [];
            await api.setPostTags(post.id, tagIds);
            qc.invalidateQueries({ queryKey: ["post", post.id] });
            qc.invalidateQueries({ queryKey: ["posts"] });
          }}
          className="hover:text-red-500 leading-none"
          title="Remove tag"
        >
          ×
        </button>
      </span>
    ))}
    <div className="relative">
      <button
        onClick={() => setTagDropdownOpen(!tagDropdownOpen)}
        className="text-xs bg-muted hover:bg-muted/80 px-2 py-0.5 rounded-full"
        title="Add tag"
      >
        + tag
      </button>
      {tagDropdownOpen && (
        <div className="absolute top-full left-0 mt-1 z-20 bg-background border border-border rounded shadow-lg min-w-32 max-h-48 overflow-y-auto">
          {allTags?.filter(t => !post.tags?.includes(t.name)).map(t => (
            <button
              key={t.id}
              onClick={async () => {
                const existingIds = allTags?.filter(at => post.tags?.includes(at.name)).map(at => at.id) ?? [];
                await api.setPostTags(post.id, [...existingIds, t.id]);
                qc.invalidateQueries({ queryKey: ["post", post.id] });
                qc.invalidateQueries({ queryKey: ["posts"] });
                setTagDropdownOpen(false);
              }}
              className="block w-full text-left text-xs px-3 py-1.5 hover:bg-muted"
            >
              {t.name}
            </button>
          ))}
          {allTags?.filter(t => !post.tags?.includes(t.name)).length === 0 && (
            <div className="text-xs text-muted-foreground px-3 py-2">No more tags</div>
          )}
        </div>
      )}
    </div>
  </div>
</div>

<hr className="border-border mb-4" />
```

- [ ] **Step 3.6: Verify build**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && npm run build 2>&1 | tail -20
```

Expected: clean build.

- [ ] **Step 3.7: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && git add src/components/ArticlePanel.tsx && git commit -m "feat: add tag management UI to ArticlePanel (add/remove tags inline)"
```

---

## Task 4: Better Settings Panel + Font Expansion

**Files:**
- Modify: `index.html`
- Modify: `src/components/SettingsSheet.tsx`
- Modify: `src/components/ArticlePanel.tsx`

- [ ] **Step 4.1: Add Google Fonts links to `index.html`**

In `/Users/ali/Desktop/Private/stella/stella-web/web/index.html`, inside `<head>`, after `<meta name="viewport" ...>`, add:

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&family=Inter:wght@400;500&family=JetBrains+Mono:wght@400;500&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,500;1,7..72,400&family=Merriweather:ital,wght@0,300;0,400;1,300&family=Source+Code+Pro:wght@400;500&display=swap" rel="stylesheet" />
```

- [ ] **Step 4.2: Rewrite `src/components/SettingsSheet.tsx`**

Replace the entire file with:

```tsx
import { Type, Maximize2, X } from "lucide-react";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const fontOptions = [
  { value: "sans", label: "Sans-serif (system)" },
  { value: "inter", label: "Inter" },
  { value: "merriweather", label: "Merriweather" },
  { value: "georgia", label: "Georgia" },
  { value: "crimson", label: "Crimson Text" },
  { value: "sourcecodepro", label: "Source Code Pro" },
  { value: "jetbrainsmono", label: "JetBrains Mono" },
  { value: "literata", label: "Literata" },
];

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();

  if (!open) return null;

  const fontFamily = settings?.font_family || "sans";
  const fontSize = settings?.font_size || "16";
  const lineHeight = settings?.line_height || "1.8";
  const contentWidth = settings?.content_width || "700";

  function set(key: string, value: string) {
    update.mutate({ [key]: value });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div
        className="w-80 bg-background border-l border-border p-5 overflow-y-auto h-full shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="font-semibold text-base">Reading Settings</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Close settings"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-6">
          {/* Typography section */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Type size={14} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Typography
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground">Font</label>
                <select
                  value={fontFamily}
                  onChange={(e) => set("font_family", e.target.value)}
                  className="w-full mt-1 px-2 py-1.5 border border-border rounded bg-background text-foreground text-sm"
                >
                  {fontOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm text-muted-foreground">
                  Font Size: {fontSize}px
                </label>
                <input
                  type="range"
                  min="12"
                  max="24"
                  value={fontSize}
                  onChange={(e) => set("font_size", e.target.value)}
                  className="w-full mt-1"
                />
              </div>

              <div>
                <label className="text-sm text-muted-foreground">
                  Line Height: {lineHeight}
                </label>
                <input
                  type="range"
                  min="1.2"
                  max="2.4"
                  step="0.1"
                  value={lineHeight}
                  onChange={(e) => set("line_height", e.target.value)}
                  className="w-full mt-1"
                />
              </div>
            </div>
          </div>

          {/* Layout section */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Maximize2 size={14} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Layout
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground">
                  Content Width: {contentWidth}px
                </label>
                <input
                  type="range"
                  min="400"
                  max="1000"
                  step="50"
                  value={contentWidth}
                  onChange={(e) => set("content_width", e.target.value)}
                  className="w-full mt-1"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4.3: Update `fontMap` in `src/components/ArticlePanel.tsx`**

Find the existing `fontMap` line (currently `const fontMap: Record<string, string> = { sans: "sans-serif", serif: "Georgia, serif", mono: "monospace" };`) and replace it with:

```ts
const fontMap: Record<string, string> = {
  sans: "system-ui, sans-serif",
  inter: "'Inter', sans-serif",
  merriweather: "'Merriweather', serif",
  georgia: "Georgia, serif",
  crimson: "'Crimson Text', serif",
  sourcecodepro: "'Source Code Pro', monospace",
  jetbrainsmono: "'JetBrains Mono', monospace",
  literata: "'Literata', serif",
};
```

- [ ] **Step 4.4: Verify build**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && npm run build 2>&1 | tail -20
```

Expected: clean build.

- [ ] **Step 4.5: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && git add index.html src/components/SettingsSheet.tsx src/components/ArticlePanel.tsx && git commit -m "feat: expand font options to 8 and polish settings panel layout"
```

---

## Task 5: Responsive Layout

**Files:**
- Modify: `src/pages/MainPage.tsx`

- [ ] **Step 5.1: Add `sidebarOpen` state and `Menu` import**

At the top of `src/pages/MainPage.tsx`, add to the existing React import:
```ts
import { useState, useRef, useMemo } from "react";
```
(already has `useState` — just ensure it's there)

Add lucide-react import:
```ts
import { Menu } from "lucide-react";
```

Inside `MainPage`, after the other `useState` calls, add:
```ts
const [sidebarOpen, setSidebarOpen] = useState(false);
```

- [ ] **Step 5.2: Replace static sidebar with responsive sidebar wrapper**

Find the current `<Sidebar .../>` JSX block inside the return statement. It currently renders as a bare sibling in the flex container. Replace:

```tsx
<Sidebar
  activeSite={activeSite}
  onSelectSite={handleSelectSite}
  activeTag={activeTag}
  onSelectTag={handleSelectTag}
  showBookmarks={showBookmarks}
  onToggleBookmarks={handleToggleBookmarks}
  onOpenSettings={() => setShowSettings(true)}
/>
```

With:

```tsx
{sidebarOpen && (
  <div
    className="fixed inset-0 z-40 bg-black/50 md:hidden"
    onClick={() => setSidebarOpen(false)}
  />
)}
<div
  className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 fixed md:relative z-50 md:z-auto h-full transition-transform duration-200`}
>
  <Sidebar
    activeSite={activeSite}
    onSelectSite={handleSelectSite}
    activeTag={activeTag}
    onSelectTag={handleSelectTag}
    showBookmarks={showBookmarks}
    onToggleBookmarks={handleToggleBookmarks}
    onOpenSettings={() => setShowSettings(true)}
  />
</div>
```

- [ ] **Step 5.3: Add hamburger button and fix post list width**

Inside the column div that wraps `SearchBar` and `PostList`, add the hamburger bar as the first child:

```tsx
<div className="md:hidden flex items-center px-3 py-2 border-b border-border">
  <button
    onClick={() => setSidebarOpen(true)}
    className="text-muted-foreground hover:text-foreground"
    aria-label="Open sidebar"
  >
    <Menu size={20} />
  </button>
</div>
```

Change the column div className from:
```tsx
<div className={selectedPostId ? "w-[40%] border-r border-border flex flex-col" : "flex-1 flex flex-col"}>
```
to:
```tsx
<div className={selectedPostId ? "w-full md:w-[40%] border-r border-border flex flex-col" : "flex-1 flex flex-col"}>
```

- [ ] **Step 5.4: Make ArticlePanel overlay full-screen on mobile**

Change the ArticlePanel wrapper div className from:
```tsx
<div className="flex-1 overflow-hidden">
```
to:
```tsx
<div className="fixed inset-0 z-30 bg-background md:relative md:inset-auto md:z-auto flex-1 overflow-hidden">
```

- [ ] **Step 5.5: Verify build**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && npm run build 2>&1 | tail -20
```

Expected: clean build with no TypeScript errors.

- [ ] **Step 5.6: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && git add src/pages/MainPage.tsx && git commit -m "feat: responsive layout — mobile sidebar overlay and full-screen article panel"
```

---

## Self-Review Checklist

- [x] **Infinite scroll**: `useInfinitePosts` defined, `PostList` rewritten with IntersectionObserver, `MainPage` updated to flatten pages
- [x] **Date range**: `dateFrom`/`dateTo` state, wired into `listParams`, filter bar JSX added
- [x] **Tag management**: imports added, `useTags`/`useQueryClient`/`api` wired up, old tags block removed, new tag management block added, close button uses Lucide X
- [x] **Settings**: `index.html` gets Google Fonts, `SettingsSheet` rewritten with 8 fonts + section headers + Lucide icons, `ArticlePanel` `fontMap` updated
- [x] **Responsive**: `sidebarOpen` state, `Menu` import, backdrop + sidebar wrapper, hamburger button, mobile-width post list, full-screen article overlay
- [x] **No Go files touched**: confirmed — all changes are `.tsx`, `.ts`, `.html` under `web/`
- [x] **Type consistency**: `fontMap` keys in `ArticlePanel` match `fontOptions` values in `SettingsSheet` exactly (`sans`, `inter`, `merriweather`, `georgia`, `crimson`, `sourcecodepro`, `jetbrainsmono`, `literata`)
- [x] **No placeholders**: every step has complete code
