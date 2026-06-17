import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Sidebar } from "@/components/Sidebar";
import { PostList } from "@/components/PostList";
import { ArticlePanel } from "@/components/ArticlePanel";
import { SearchBar } from "@/components/SearchBar";
import { KeyboardHelp } from "@/components/KeyboardHelp";
import { SettingsSheet } from "@/components/SettingsSheet";
import { useKeyboard } from "@/hooks/use-keyboard";
import { useInfinitePosts } from "@/hooks/use-posts";
import { useUpdatePost } from "@/hooks/use-post";
import { useWebSocket } from "@/hooks/use-websocket";
import type { PostListParams } from "@/lib/types";
import { Menu, X } from "lucide-react";
import { ActiveFilters } from "@/components/ActiveFilters";
import { AdvancedFilter, useDebounce } from "@/components/AdvancedFilter";
import { TimelineChart } from "@/components/TimelineChart";
import { ArchiveImportBar } from "@/components/ArchiveImportBar";
import type { AdvancedFilterState } from "@/components/AdvancedFilter";
import { useSites } from "@/hooks/use-sites";

function readUrlState(sp: URLSearchParams) {
  return {
    site: sp.get("site") || null,
    tag: sp.get("tag") || null,
    bm: sp.get("bm") === "1",
    q: sp.get("q") || "",
    post: sp.get("post") ? Number(sp.get("post")) : null,
    tl: sp.get("tl") !== "0",
    filter: {
      titleWords: sp.get("tw") || "",
      titleMode: (sp.get("tm") || "any") as "any" | "all",
      textWords: sp.get("xw") || "",
      textMode: (sp.get("xm") || "any") as "any" | "all",
      selectedTags: sp.get("ft") ? sp.get("ft")!.split(",") : [],
      selectedSites: sp.get("fs") ? sp.get("fs")!.split(",") : [],
      dateFrom: sp.get("df") || "",
      dateTo: sp.get("dt") || "",
    } satisfies AdvancedFilterState,
  };
}

export function MainPage() {
  useWebSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = useMemo(() => readUrlState(searchParams), []);

  const [activeSite, setActiveSite] = useState<string | null>(initial.site);
  const [activeTag, setActiveTag] = useState<string | null>(initial.tag);
  const [showBookmarks, setShowBookmarks] = useState(initial.bm);
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [scrollToAnnotation, setScrollToAnnotation] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<number | null>(initial.post);
  const [searchQuery, setSearchQuery] = useState(initial.q);
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [advFilter, setAdvFilter] = useState<AdvancedFilterState>(initial.filter);
  const debouncedFilter = useDebounce(advFilter, 400);
  const searchRef = useRef<{ focus: () => void } | null>(null);

  const { data: sites } = useSites();
  const [showTimeline, setShowTimeline] = useState(initial.tl);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const activeSiteIsArchive = activeSite && sites?.some(s => s.slug === activeSite && s.type === "archive");

  const [listWidthPct, setListWidthPct] = useState(40);
  const [focusMode, setFocusMode] = useState(false);
  const isDragging = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (activeSite) sp.set("site", activeSite);
    if (activeTag) sp.set("tag", activeTag);
    if (showBookmarks) sp.set("bm", "1");
    if (searchQuery) sp.set("q", searchQuery);
    if (selectedPostId) sp.set("post", String(selectedPostId));
    if (debouncedFilter.dateFrom) sp.set("df", debouncedFilter.dateFrom);
    if (debouncedFilter.dateTo) sp.set("dt", debouncedFilter.dateTo);
    if (debouncedFilter.titleWords) sp.set("tw", debouncedFilter.titleWords);
    if (debouncedFilter.titleMode !== "any") sp.set("tm", debouncedFilter.titleMode);
    if (debouncedFilter.textWords) sp.set("xw", debouncedFilter.textWords);
    if (debouncedFilter.textMode !== "any") sp.set("xm", debouncedFilter.textMode);
    if (debouncedFilter.selectedTags.length) sp.set("ft", debouncedFilter.selectedTags.join(","));
    if (debouncedFilter.selectedSites.length) sp.set("fs", debouncedFilter.selectedSites.join(","));
    if (!showTimeline) sp.set("tl", "0");
    setSearchParams(sp, { replace: true });
  }, [activeSite, activeTag, showBookmarks, searchQuery, selectedPostId, debouncedFilter, showTimeline]);

  const listParams: PostListParams = {
    site: activeSite ?? (debouncedFilter.selectedSites.length === 1 ? debouncedFilter.selectedSites[0] : undefined),
    tag: activeTag ?? (debouncedFilter.selectedTags.length === 1 ? debouncedFilter.selectedTags[0] : undefined),
    bookmarked: showBookmarks || undefined,
    annotated: showAnnotations || undefined,
    q: searchQuery || undefined,
    date_from: debouncedFilter.dateFrom || undefined,
    date_to: debouncedFilter.dateTo || undefined,
    title_words: debouncedFilter.titleWords || undefined,
    title_mode: debouncedFilter.titleWords ? debouncedFilter.titleMode : undefined,
    text_words: debouncedFilter.textWords || undefined,
    text_mode: debouncedFilter.textWords ? debouncedFilter.textMode : undefined,
  };

  const { data } = useInfinitePosts(listParams);
  const updatePost = useUpdatePost();
  const posts = useMemo(() => data?.pages.flatMap((p) => p.posts ?? []) ?? [], [data]);

  const selectedIndex = useMemo(() => {
    if (!selectedPostId) return -1;
    return posts.findIndex((p) => p.id === selectedPostId);
  }, [selectedPostId, posts]);

  const siteFilters = useRef<Map<string, { filter: AdvancedFilterState; search: string }>>(new Map());

  function handleSelectSite(slug: string | null) {
    const prevKey = activeSite ?? "__all__";
    siteFilters.current.set(prevKey, { filter: advFilter, search: searchQuery });
    const newKey = slug ?? "__all__";
    const saved = siteFilters.current.get(newKey);
    if (saved) {
      setAdvFilter(saved.filter);
      setSearchQuery(saved.search);
    } else {
      setAdvFilter({
        titleWords: "", titleMode: "any", textWords: "", textMode: "any",
        selectedTags: [], selectedSites: [], dateFrom: "", dateTo: "",
      });
      setSearchQuery("");
    }
    setActiveSite(slug);
    setShowBookmarks(false);
    setShowAnnotations(false);
    setActiveTag(null);
    setSelectedPostId(null);
  }

  function handleSelectTag(tag: string | null) {
    setActiveTag(tag);
    setActiveSite(null);
    setShowBookmarks(false);
    setShowAnnotations(false);
    setSelectedPostId(null);
  }

  function handleToggleBookmarks() {
    setShowBookmarks(!showBookmarks);
    setShowAnnotations(false);
    setActiveSite(null);
    setActiveTag(null);
    setSelectedPostId(null);
  }

  function handleToggleAnnotations() {
    setShowAnnotations(!showAnnotations);
    setShowBookmarks(false);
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

  const onDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setListWidthPct(Math.min(80, Math.max(20, pct)));
    }
    function onMouseUp() {
      if (isDragging.current) {
        isDragging.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    }
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    return () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`
          md:relative md:flex md:flex-col
          fixed inset-y-0 left-0 z-40 bg-background
          transition-transform duration-200
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0
        `}
      >
        <Sidebar
          activeSite={activeSite}
          onSelectSite={(s) => { handleSelectSite(s); setSidebarOpen(false); }}
          activeTag={activeTag}
          onSelectTag={(t) => { handleSelectTag(t); setSidebarOpen(false); }}
          showBookmarks={showBookmarks}
          onToggleBookmarks={() => { handleToggleBookmarks(); setSidebarOpen(false); }}
          showAnnotations={showAnnotations}
          onToggleAnnotations={() => { handleToggleAnnotations(); setSidebarOpen(false); }}
          onOpenSettings={() => setShowSettings(true)}
        />
      </div>

      <main className="flex-1 flex min-w-0 overflow-hidden" ref={containerRef}>
        <div
          className={`
            flex flex-col border-r border-border
            ${selectedPostId ? (focusMode ? "hidden" : "hidden md:flex") : "flex-1 flex"}
          `}
          style={selectedPostId && !focusMode ? { width: `${listWidthPct}%`, flexShrink: 0 } : undefined}
        >
          {/* Mobile top bar */}
          <div className="flex items-center gap-2 md:hidden border-b border-border px-2 py-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1 text-muted-foreground hover:text-foreground"
              aria-label="Open sidebar"
            >
              <Menu size={20} />
            </button>
            <div className="flex-1">
              <SearchBar value={searchQuery} onSearch={setSearchQuery} focusRef={searchRef} />
            </div>
          </div>

          {/* Desktop search bar */}
          <div className="hidden md:block">
            <SearchBar value={searchQuery} onSearch={setSearchQuery} focusRef={searchRef} />
          </div>

          {/* Unified advanced filters (includes date, title, text, tags, sites) */}
          <AdvancedFilter value={advFilter} onChange={setAdvFilter} />

          {/* Timeline chart — hidden for archive sites and filtered views */}
          {!activeSiteIsArchive && !showBookmarks && !showAnnotations && !activeTag && <TimelineChart
            params={listParams}
            visible={showTimeline}
            onToggle={() => setShowTimeline((v) => !v)}
            onMonthClick={(period) => {
              const parts = period.split("-");
              if (parts.length === 3) {
                setAdvFilter((f) => ({ ...f, dateFrom: period, dateTo: period }));
              } else {
                const [y, m] = parts;
                const last = new Date(+y, +m, 0).getDate();
                setAdvFilter((f) => ({
                  ...f,
                  dateFrom: `${y}-${m}-01`,
                  dateTo: `${y}-${m}-${String(last).padStart(2, "0")}`,
                }));
              }
            }}
          />}

          {/* Active filter chips */}
          <ActiveFilters
            activeSite={activeSite}
            activeTag={activeTag}
            showBookmarks={showBookmarks}
            dateFrom={debouncedFilter.dateFrom}
            dateTo={debouncedFilter.dateTo}
            onClearSite={() => handleSelectSite(null)}
            onClearTag={() => handleSelectTag(null)}
            onClearBookmarks={() => { setShowBookmarks(false); setSelectedPostId(null); }}
            onClearDates={() => setAdvFilter(f => ({ ...f, dateFrom: "", dateTo: "" }))}
          />

          {activeSiteIsArchive && (
            <ArchiveImportBar onImported={(id) => setSelectedPostId(id)} />
          )}

          <PostList
            params={listParams}
            selectedPostId={selectedPostId}
            onSelectPost={(id) => { setSelectedPostId(id); setScrollToAnnotation(showAnnotations); }}
            highlightTerms={[
              ...(searchQuery ? searchQuery.split(/\s+/).filter(Boolean) : []),
              ...(debouncedFilter.titleWords ? debouncedFilter.titleWords.split("|||").filter(Boolean).map(s => s.trim()) : []),
            ]}
          />
        </div>

        {selectedPostId && !focusMode && (
          <div
            className="hidden md:flex w-1 cursor-col-resize hover:bg-primary/30 active:bg-primary/50 items-center justify-center shrink-0 select-none"
            onMouseDown={onDividerMouseDown}
          />
        )}

        {selectedPostId && (
          <div
            className={`
              flex-1 overflow-hidden
              ${!focusMode ? "hidden md:block" : "block"}
              md:block
            `}
          >
            <ArticlePanel
              postId={selectedPostId}
              onClose={() => { setSelectedPostId(null); setFocusMode(false); setScrollToAnnotation(false); }}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode((f) => !f)}
              scrollToAnnotation={scrollToAnnotation}
              highlightTerms={[
                ...(searchQuery ? searchQuery.split(/\s+/).filter(Boolean) : []),
                ...(debouncedFilter.titleWords ? debouncedFilter.titleWords.split("|||").filter(Boolean).map(s => s.trim()) : []),
                ...(debouncedFilter.textWords ? debouncedFilter.textWords.split("|||").filter(Boolean).map(s => s.trim()) : []),
              ]}
            />
          </div>
        )}

        {selectedPostId && (
          <div className="md:hidden fixed bottom-4 left-4 z-50">
            <button
              onClick={() => { setSelectedPostId(null); setFocusMode(false); }}
              className="flex items-center gap-1 bg-background border border-border rounded-full px-3 py-1.5 text-sm shadow-md"
            >
              <X size={14} /> Back to list
            </button>
          </div>
        )}
      </main>

      <KeyboardHelp open={showHelp} onClose={() => setShowHelp(false)} />
      <SettingsSheet open={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}
