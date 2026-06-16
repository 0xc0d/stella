import { useSites } from "@/hooks/use-sites";
import { useTags } from "@/hooks/use-tags";
import { cn } from "@/lib/utils";
import type { Site } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";

interface SidebarProps {
  activeSite: string | null;
  onSelectSite: (slug: string | null) => void;
  activeTag: string | null;
  onSelectTag: (tag: string | null) => void;
  showBookmarks: boolean;
  onToggleBookmarks: () => void;
  onOpenSettings: () => void;
}

const LANG_FLAGS: Record<string, string> = {
  de: "\u{1F1E9}\u{1F1EA}",
  tr: "\u{1F1F9}\u{1F1F7}",
  ru: "\u{1F1F7}\u{1F1FA}",
  en: "\u{1F1EC}\u{1F1E7}",
};

export function Sidebar({
  activeSite,
  onSelectSite,
  activeTag,
  onSelectTag,
  showBookmarks,
  onToggleBookmarks,
  onOpenSettings,
}: SidebarProps) {
  const { data: sites } = useSites();
  const { data: tags } = useTags();

  return (
    <aside className="w-56 shrink-0 border-r border-border h-screen overflow-y-auto p-3 flex flex-col gap-4">
      <h1 className="text-lg font-bold tracking-widest px-1">STELLA</h1>

      <section>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1 mb-1">
          Sites
        </h2>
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
            className={cn(
              "w-full text-left px-2 py-1 rounded text-sm flex justify-between",
              activeSite === site.slug && "bg-accent text-accent-foreground"
            )}
          >
            <span>
              {LANG_FLAGS[site.language] || "\u{1F310}"} {site.name}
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
            "w-full text-left px-2 py-1 rounded text-sm",
            showBookmarks && "bg-accent text-accent-foreground"
          )}
        >
          ★ Bookmarks
        </button>
      </section>

      <div className="mt-auto pt-4 border-t border-border space-y-1">
        <ThemeToggle />
        <button
          onClick={onOpenSettings}
          className="w-full text-left text-sm px-2 py-1 rounded hover:bg-accent"
        >
          ⚙ Settings
        </button>
      </div>
    </aside>
  );
}
