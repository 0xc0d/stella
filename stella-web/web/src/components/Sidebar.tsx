import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSites } from "@/hooks/use-sites";
import { useTags } from "@/hooks/use-tags";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { Site, Tag } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";
import { Bookmark, Settings, Globe, Upload, RefreshCw, ExternalLink, AlertTriangle, Trash2, MessageSquare } from "lucide-react";
import { useAnnotatedPosts } from "@/hooks/use-annotations";
import { useNavigate } from "react-router-dom";

interface SidebarProps {
  activeSite: string | null;
  onSelectSite: (slug: string | null) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  showBookmarks: boolean;
  onToggleBookmarks: () => void;
  showAnnotations: boolean;
  onToggleAnnotations: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  activeSite,
  onSelectSite,
  activeTag,
  onSelectTag,
  showBookmarks,
  onToggleBookmarks,
  showAnnotations,
  onToggleAnnotations,
  onOpenSettings,
}: SidebarProps) {
  const { data: sites } = useSites();
  const { data: tags } = useTags();
  const { data: annotatedPosts } = useAnnotatedPosts();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [siteCtx, setSiteCtx] = useState<{ site: Site; x: number; y: number } | null>(null);
  const [tagCtx, setTagCtx] = useState<{ tag: Tag; x: number; y: number } | null>(null);
  const [scraping, setScraping] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteCtx && !tagCtx) return;
    function onMouseDown(e: MouseEvent) {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setSiteCtx(null);
      setTagCtx(null);
    }
    window.addEventListener("mousedown", onMouseDown);
    return () => window.removeEventListener("mousedown", onMouseDown);
  }, [siteCtx, tagCtx]);

  const { data: versionData } = useQuery({
    queryKey: ["version"],
    queryFn: () => api.getVersion(),
    staleTime: Infinity,
  });

  function handleSiteContextMenu(e: React.MouseEvent, site: Site) {
    e.preventDefault();
    setSiteCtx({ site, x: e.clientX, y: e.clientY });
  }

  async function handleScrapeSite(slug: string) {
    setScraping(slug);
    setSiteCtx(null);
    try {
      await api.scrapeSite(slug);
    } catch { /* scrape runs async */ }
    setTimeout(() => setScraping(null), 3000);
  }

  async function handleScrapeAll() {
    setScraping("__all__");
    try {
      await api.scrapeAll();
    } catch { /* scrape runs async */ }
    setTimeout(() => setScraping(null), 5000);
  }

  return (
    <aside className="w-56 shrink-0 border-r border-border h-screen overflow-y-auto p-3 flex flex-col gap-4">
      <div className="flex items-baseline gap-2 px-1">
        <h1 className="text-lg font-bold tracking-widest">STELLA</h1>
        {versionData?.version && (
          <span className="text-[10px] text-muted-foreground">v{versionData.version}</span>
        )}
      </div>

      <section>
        <div className="flex items-center justify-between px-1 mb-1">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            Sites
          </h2>
          <button
            onClick={handleScrapeAll}
            disabled={scraping === "__all__"}
            className="text-muted-foreground hover:text-foreground disabled:opacity-50"
            title="Scrape all sites"
          >
            <RefreshCw size={12} className={scraping === "__all__" ? "animate-spin" : ""} />
          </button>
        </div>
        <button
          onClick={() => onSelectSite(null)}
          className={cn(
            "w-full text-left px-2 py-1 rounded text-sm",
            !activeSite && !showBookmarks && "bg-accent text-accent-foreground"
          )}
        >
          All sites
        </button>
        {sites?.map((site: Site) => (
          <button
            key={site.slug}
            onClick={() => onSelectSite(site.slug)}
            onContextMenu={(e) => handleSiteContextMenu(e, site)}
            className={cn(
              "w-full text-left px-2 py-1 rounded text-sm flex justify-between",
              activeSite === site.slug && "bg-accent text-accent-foreground"
            )}
          >
            <span className="flex items-center gap-1">
              {site.last_error ? (
                <span title="Website is dead"><AlertTriangle size={14} className="text-destructive shrink-0" /></span>
              ) : (
                <Globe size={14} className="shrink-0" />
              )}
              <span className={cn("truncate", site.last_error && "text-muted-foreground line-through")}>{site.name}</span>
              {scraping === site.slug && (
                <RefreshCw size={10} className="animate-spin text-primary" />
              )}
            </span>
            {site.unread_count > 0 && (
              <span className="text-xs text-muted-foreground">
                +{site.unread_count}
              </span>
            )}
          </button>
        ))}
      </section>

      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1 mb-1">
          Tags
        </h2>
        {tags?.map((tag) => (
          <button
            key={tag.id}
            onClick={() =>
              onSelectTag(activeTag === tag.name ? null : tag.name)
            }
            onContextMenu={(e) => { e.preventDefault(); setTagCtx({ tag, x: e.clientX, y: e.clientY }); }}
            className={cn(
              "w-full text-left px-2 py-1 rounded text-sm flex justify-between",
              activeTag === tag.name && "bg-accent text-accent-foreground"
            )}
          >
            <span>{tag.name}</span>
            <span className="text-xs text-muted-foreground">
              {tag.post_count}
            </span>
          </button>
        ))}
      </section>

      <section>
        <button
          onClick={onToggleBookmarks}
          className={cn(
            "w-full text-left px-2 py-1 rounded text-sm flex items-center gap-1",
            showBookmarks && "bg-accent text-accent-foreground"
          )}
        >
          <Bookmark size={14} /> Bookmarks
        </button>
        <button
          onClick={onToggleAnnotations}
          className={cn(
            "w-full text-left px-2 py-1 rounded text-sm flex items-center gap-1",
            showAnnotations && "bg-accent text-accent-foreground"
          )}
        >
          <MessageSquare size={14} /> Notes
          {(annotatedPosts?.length ?? 0) > 0 && (
            <span className="ml-auto text-xs text-muted-foreground">{annotatedPosts!.length}</span>
          )}
        </button>
      </section>

      <div className="mt-auto pt-4 border-t border-border space-y-1">
        <ThemeToggle />
        <button
          onClick={onOpenSettings}
          className="w-full text-left text-sm px-2 py-1 rounded hover:bg-accent flex items-center gap-1"
        >
          <Settings size={14} /> Settings
        </button>
        <button
          onClick={() => navigate("/import")}
          className="w-full text-left text-sm px-2 py-1 rounded hover:bg-accent flex items-center gap-1"
        >
          <Upload size={14} /> Import
        </button>
      </div>

      {(tagCtx || siteCtx) && createPortal(
        <div ref={menuRef}>
          {tagCtx && (
            <div
              className="fixed z-[9999] bg-background border border-border rounded-md shadow-lg py-1 min-w-[160px]"
              style={{ left: tagCtx.x, top: tagCtx.y }}
            >
              <button
                onClick={async () => {
                  if (activeTag === tagCtx.tag.name) onSelectTag(null);
                  await api.deleteTag(tagCtx.tag.id);
                  qc.invalidateQueries({ queryKey: ["tags"] });
                  setTagCtx(null);
                }}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2 text-destructive"
              >
                <Trash2 size={13} /> Delete tag
              </button>
            </div>
          )}
          {siteCtx && (
            <div
              className="fixed z-[9999] bg-background border border-border rounded-md shadow-lg py-1 min-w-[180px]"
              style={{ left: siteCtx.x, top: siteCtx.y }}
            >
              <button
                onClick={() => {
                  window.open(siteCtx.site.base_url, "_blank", "noopener,noreferrer");
                  setSiteCtx(null);
                }}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
              >
                <ExternalLink size={13} /> Go to website
              </button>
              {siteCtx.site.type !== "archive" && (
              <button
                onClick={() => !siteCtx.site.last_error && handleScrapeSite(siteCtx.site.slug)}
                disabled={!!siteCtx.site.last_error}
                className={cn(
                  "w-full text-left px-3 py-1.5 text-sm flex items-center gap-2",
                  siteCtx.site.last_error ? "opacity-40 cursor-not-allowed" : "hover:bg-muted"
                )}
              >
                <RefreshCw size={13} /> Scrape latest articles
                {siteCtx.site.last_error && <span className="text-[10px] text-destructive ml-auto">dead</span>}
              </button>
              )}
              <hr className="border-border my-1" />
              <button
                onClick={() => { navigator.clipboard.writeText(siteCtx.site.base_url); setSiteCtx(null); }}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2"
              >
                <ExternalLink size={13} /> Copy URL
              </button>
            </div>
          )}
        </div>,
        document.body
      )}
    </aside>
  );
}
