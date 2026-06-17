import { useEffect, useState, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { usePost, useUpdatePost } from "@/hooks/use-post";
import { useTags } from "@/hooks/use-tags";
import { useSettings } from "@/hooks/use-settings";
import { useAnnotations, useCreateAnnotation, useUpdateAnnotation, useDeleteAnnotation } from "@/hooks/use-annotations";
import { api } from "@/lib/api";
import { formatDate, sanitizeArticleText, parseDocNumber } from "@/lib/utils";
import { splitIntoParagraphs, mapAnnotationsToParagraphs, selectionToTextOffsets } from "@/lib/annotations";
import { AnnotatedText } from "./AnnotatedText";
import { SelectionToolbar } from "./SelectionToolbar";
import { AnnotationPopover } from "./AnnotationPopover";
import { Star, ExternalLink, X, Maximize2, Minimize2, Plus, Tag, Eye, EyeOff, Languages, MessageSquare, MessageSquareOff, Trash2, Copy, Highlighter } from "lucide-react";
import { useSites } from "@/hooks/use-sites";
import { useExitAnimation, useDeleteAnimation } from "@/hooks/use-exit-animation";

function renderRemarkMarkers(text: string): React.ReactNode[] {
  const parts = text.split(/(\[\d+\])/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    if (m) {
      const num = m[1];
      return (
        <sup
          key={i}
          className="text-[var(--color-link)] text-[0.65em] ml-0.5 cursor-pointer hover:opacity-70 transition-opacity"
          onClick={(e) => {
            e.stopPropagation();
            const el = document.getElementById(`remark-${num}`);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
              el.classList.add("remark-flash");
              setTimeout(() => el.classList.remove("remark-flash"), 1500);
            }
          }}
        >
          {num}
        </sup>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function parseRemarkNumber(text: string): { num: string | null; content: string } {
  const m = text.match(/^(\d+)\s+(.*)$/s);
  if (m) return { num: m[1], content: m[2] };
  return { num: null, content: text };
}

interface ArticlePanelProps {
  postId: number;
  onClose: () => void;
  focusMode?: boolean;
  onToggleFocus?: () => void;
  highlightTerms?: string[];
  scrollToAnnotation?: boolean;
}

export function ArticlePanel({ postId, onClose, focusMode, onToggleFocus, highlightTerms = [], scrollToAnnotation }: ArticlePanelProps) {
  const { data: post, isLoading } = usePost(postId);
  const updatePost = useUpdatePost();
  const { data: settings } = useSettings();
  const { data: allTags } = useTags();
  const { data: sites } = useSites();
  const { data: annotations } = useAnnotations(postId);
  const createAnnotation = useCreateAnnotation();
  const updateAnnotation = useUpdateAnnotation();
  const deleteAnnotation = useDeleteAnnotation();
  const qc = useQueryClient();
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLDivElement | null>(null);
  const paragraphRefs = useRef<HTMLParagraphElement[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectionToolbar, setSelectionToolbar] = useState<{ top: number; left: number } | null>(null);
  const [selectionData, setSelectionData] = useState<{ startOffset: number; endOffset: number; text: string; overlappingAnnotationId?: number; overlappingColor?: string } | null>(null);
  const [activePopover, setActivePopover] = useState<{ annotationId: number; position: { top: number; left: number } } | null>(null);
  const [showArticleComment, setShowArticleComment] = useState(false);
  const [articleCommentText, setArticleCommentText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [editingMarginId, setEditingMarginId] = useState<number | null>(null);
  const [editingMarginText, setEditingMarginText] = useState("");
  const [notesVisible, setNotesVisible] = useState(true);
  const [exportCopied, setExportCopied] = useState(false);
  const selectionToolbarRef = useRef<{ top: number; left: number } | null>(null);
  const selectionDataRef = useRef(selectionData);
  selectionDataRef.current = selectionData;
  const activePopoverRef = useRef<{ annotationId: number; position: { top: number; left: number } } | null>(null);
  const annotationsRef = useRef(annotations);

  const toolbarAnim = useExitAnimation(!!selectionToolbar, 120);
  const popoverAnim = useExitAnimation(!!activePopover, 120);
  const { deletingIds, startDelete } = useDeleteAnimation();

  function clampToViewport(top: number, left: number): { top: number; left: number } {
    const TOOLBAR_W = 220;
    const TOOLBAR_H = 160;
    return {
      top: Math.min(top, window.innerHeight - TOOLBAR_H),
      left: Math.max(8, Math.min(left, window.innerWidth - TOOLBAR_W - 8)),
    };
  }

  const fontMap: Record<string, string> = {
    sans: "sans-serif",
    inter: "'Inter', sans-serif",
    georgia: "Georgia, serif",
    merriweather: "'Merriweather', serif",
    crimson: "'Crimson Text', serif",
    literata: "'Literata', serif",
    "source-code": "'Source Code Pro', monospace",
    jetbrains: "'JetBrains Mono', monospace",
    serif: "Georgia, serif",
    mono: "monospace",
  };
  const baseFontSize = Number(settings?.font_size) || 16;
  const articleStyle = {
    fontFamily: fontMap[settings?.font_family || "sans"] || "sans-serif",
    fontSize: `${baseFontSize}px`,
    lineHeight: settings?.line_height || "1.8",
  };
  const commentFontSize = `${Math.max(12, baseFontSize - 3)}px`;

  useEffect(() => {
    if (post && !post.is_read) {
      updatePost.mutate({ id: post.id, data: { is_read: true } });
    }
  }, [post?.id]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setTagDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (scrollToAnnotation && annotations?.length && paragraphRefs.current.length) {
      const firstAnn = annotations[0];
      if (firstAnn.start_offset != null) {
        const paragraphs = getParagraphs();
        if (paragraphs) {
          const annMap = mapAnnotationsToParagraphs(paragraphs, annotations);
          for (const [idx] of annMap) {
            const el = paragraphRefs.current[idx];
            if (el) {
              setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
              break;
            }
          }
        }
      }
    }
  }, [scrollToAnnotation, annotations]);

  const getParagraphs = useCallback(() => {
    if (!post) return null;
    const displayText = post.text_translated || post.text;
    if (!displayText || displayText.startsWith("(error:")) return null;
    const cleaned = sanitizeArticleText(displayText);
    return splitIntoParagraphs(cleaned);
  }, [post]);

  const captureSelection = useCallback(() => {
    if (!articleRef.current || !post) return null;
    const paragraphs = getParagraphs();
    if (!paragraphs) return null;
    return selectionToTextOffsets(articleRef.current, paragraphRefs.current, paragraphs);
  }, [post, getParagraphs]);

  const showToolbar = useCallback((pos: { top: number; left: number }, data: { startOffset: number; endOffset: number; text: string; overlappingAnnotationId?: number; overlappingColor?: string }) => {
    selectionToolbarRef.current = pos;
    setSelectionToolbar(pos);
    setSelectionData(data);
    activePopoverRef.current = null;
    setActivePopover(null);
  }, []);

  const hideToolbar = useCallback(() => {
    selectionToolbarRef.current = null;
    setSelectionToolbar(null);
    setSelectionData(null);
  }, []);

  const hidePopover = useCallback(() => {
    activePopoverRef.current = null;
    setActivePopover(null);
  }, []);

  annotationsRef.current = annotations;

  const findOverlappingAnnotation = useCallback((start: number, end: number) => {
    const anns = annotationsRef.current;
    if (!anns) return undefined;
    return anns.find(a =>
      a.start_offset != null && a.end_offset != null &&
      a.start_offset < end && a.end_offset > start
    );
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) {
      const result = captureSelection();
      if (result) {
        e.preventDefault();
        const overlap = findOverlappingAnnotation(result.startOffset, result.endOffset);
        const pos = clampToViewport(e.clientY + 4, e.clientX);
        showToolbar(pos, { ...result, overlappingAnnotationId: overlap?.id, overlappingColor: overlap?.color });
      }
    }
  }, [captureSelection, showToolbar, findOverlappingAnnotation]);

  const updateToolbarFromSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) return;
    if (!articleRef.current?.contains(sel.anchorNode)) return;
    const result = captureSelection();
    if (result) {
      const overlap = findOverlappingAnnotation(result.startOffset, result.endOffset);
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      const pos = clampToViewport(rect.bottom + 8, rect.left + rect.width / 2 - 100);
      showToolbar(pos, { ...result, overlappingAnnotationId: overlap?.id, overlappingColor: overlap?.color });
    }
  }, [captureSelection, showToolbar, findOverlappingAnnotation]);

  const handleMouseUp = useCallback(() => {
    setTimeout(updateToolbarFromSelection, 150);
  }, [updateToolbarFromSelection]);

  useEffect(() => {
    function onSelectionChange() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        if (!selectionToolbarRef.current) return;
        if (!articleRef.current?.contains(document.activeElement)) {
          hideToolbar();
        }
      }
    }
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [hideToolbar]);

  useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      if (selectionToolbarRef.current) {
        const toolbar = document.querySelector("[data-selection-toolbar]");
        if (toolbar && toolbar.contains(e.target as Node)) return;
        if (articleRef.current && articleRef.current.contains(e.target as Node)) return;
        selectionToolbarRef.current = null;
        setSelectionToolbar(null);
        setSelectionData(null);
      }
      if (activePopoverRef.current) {
        const popover = document.querySelector("[data-annotation-popover]");
        if (popover && popover.contains(e.target as Node)) return;
        activePopoverRef.current = null;
        setActivePopover(null);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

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

  function toggleRead() {
    updatePost.mutate({
      id: post!.id,
      data: { is_read: !post!.is_read },
    });
  }

  const currentTagNames = post.tags ?? [];
  const currentTagObjects = (allTags ?? []).filter((t) => currentTagNames.includes(t.name));
  const currentTagIds = currentTagObjects.map((t) => t.id);

  async function removeTag(tagId: number) {
    const newIds = currentTagIds.filter((id) => id !== tagId);
    await api.setPostTags(post!.id, newIds);
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["post", post!.id] });
    qc.invalidateQueries({ queryKey: ["tags"] });
  }

  async function addTag(tagId: number) {
    if (currentTagIds.includes(tagId)) return;
    const newIds = [...currentTagIds, tagId];
    await api.setPostTags(post!.id, newIds);
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["post", post!.id] });
    qc.invalidateQueries({ queryKey: ["tags"] });
  }

  async function createAndAddTag() {
    const name = newTagName.trim();
    if (!name) return;
    try {
      const result = await api.createTag(name);
      const newIds = [...currentTagIds, result.id];
      await api.setPostTags(post!.id, newIds);
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["post", post!.id] });
      qc.invalidateQueries({ queryKey: ["tags"] });
      setNewTagName("");
    } catch { /* tag may already exist */ }
  }

  const availableToAdd = (allTags ?? []).filter((t) => {
    if (currentTagIds.includes(t.id)) return false;
    if (newTagName.trim()) {
      return t.name.toLowerCase().includes(newTagName.trim().toLowerCase());
    }
    return true;
  });

  function handleHighlight(color: string) {
    const ps = getParagraphs();
    const live = ps ? selectionToTextOffsets(articleRef.current!, paragraphRefs.current, ps) : null;
    const data = live || selectionDataRef.current;
    if (!data) return;
    createAnnotation.mutate({
      postId: post!.id,
      data: {
        text: data.text,
        start_offset: data.startOffset,
        end_offset: data.endOffset,
        color,
      },
    });
    hideToolbar();
    window.getSelection()?.removeAllRanges();
  }

  function handleComment(color: string) {
    const ps = getParagraphs();
    const live = ps ? selectionToTextOffsets(articleRef.current!, paragraphRefs.current, ps) : null;
    const data = live || selectionDataRef.current;
    if (!data) return;
    createAnnotation.mutate({
      postId: post!.id,
      data: {
        text: data.text,
        start_offset: data.startOffset,
        end_offset: data.endOffset,
        color,
        note: "",
      },
    }, {
      onSuccess: (data: { id: number }) => {
        setEditingMarginId(data.id);
        setEditingMarginText("");
      },
    });
    hideToolbar();
    window.getSelection()?.removeAllRanges();
  }

  function handleAnnotationClick(annotationId: number, rect: DOMRect) {
    const val = { annotationId, position: { top: rect.bottom, left: rect.left } };
    activePopoverRef.current = val;
    setActivePopover(val);
    hideToolbar();
  }

  const activeAnnotation = activePopover ? annotations?.find(a => a.id === activePopover.annotationId) : null;

  const paragraphs = getParagraphs();
  const annotationsByParagraph = paragraphs && annotations
    ? mapAnnotationsToParagraphs(paragraphs, annotations)
    : new Map();

  const hasAnyNotes = (annotations ?? []).some(a => a.note || a.start_offset == null);
  const hasAnnotations = (annotations ?? []).length > 0;

  function exportNotes() {
    const anns = annotations ?? [];
    if (!anns.length) return;
    const lines: string[] = [`# ${post!.title_translated || post!.title}`, ""];
    const articleNotes = anns.filter(a => a.start_offset == null);
    if (articleNotes.length) {
      lines.push("## Notes", "");
      articleNotes.forEach(a => lines.push(`- ${a.note}`));
      lines.push("");
    }
    const highlights = anns.filter(a => a.start_offset != null);
    if (highlights.length) {
      lines.push("## Highlights", "");
      highlights.forEach(a => {
        lines.push(`> ${a.text}`);
        if (a.note) lines.push(`\n${a.note}`);
        lines.push("");
      });
    }
    navigator.clipboard.writeText(lines.join("\n"));
    setExportCopied(true);
    setTimeout(() => setExportCopied(false), 1500);
  }

  return (
    <div ref={containerRef} className="overflow-y-auto h-full select-text">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm px-6 pt-6 pb-3 border-b border-transparent transition-colors [.scrolled_&]:border-border">
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0">
            {(() => {
              const rawTitle = post.title_translated || post.title;
              const { docNum, cleanTitle } = parseDocNumber(rawTitle);
              const titleWithSup = renderRemarkMarkers(cleanTitle);
              return (
                <>
                  {docNum && <div className="text-xs text-muted-foreground tracking-wide mb-0.5">Document No. {docNum}</div>}
                  <h2 className="text-xl font-bold leading-tight">{titleWithSup}</h2>
                </>
              );
            })()}
            <div className="text-sm text-muted-foreground mt-1 flex flex-wrap gap-2">
              <span>{formatDate(post.date)}</span>
              <span>{post.site_name}</span>
              {post.language && <span className="uppercase">{post.language}</span>}
            </div>
          </div>
          <div className="flex items-center gap-1 ml-2 shrink-0">
            {onToggleFocus && (
              <button
                onClick={onToggleFocus}
                className="text-muted-foreground hover:text-foreground p-1"
                title={focusMode ? "Exit focus mode" : "Focus mode"}
              >
                {focusMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            )}
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
      </div>
      <div className="px-6 pt-3 pb-6">

      <div className="flex flex-wrap gap-3 mb-4 text-sm">
        <button
          onClick={toggleBookmark}
          className="hover:text-yellow-500 transition-colors flex items-center gap-1"
        >
          <Star size={14} fill={post.is_bookmarked ? "currentColor" : "none"} className={post.is_bookmarked ? "text-yellow-500" : ""} />
          {post.is_bookmarked ? "Bookmarked" : "Bookmark"}
        </button>
        <button
          onClick={toggleRead}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          {post.is_read ? <EyeOff size={14} /> : <Eye size={14} />}
          {post.is_read ? "Mark unread" : "Mark read"}
        </button>
        <button
          onClick={() => setNotesVisible(!notesVisible)}
          className={`flex items-center gap-1 transition-colors ${hasAnyNotes ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground/40 cursor-default"}`}
          title={notesVisible ? "Hide notes" : "Show notes"}
          disabled={!hasAnyNotes}
        >
          {notesVisible ? <MessageSquareOff size={14} /> : <MessageSquare size={14} />}
          {notesVisible ? "Hide notes" : "Show notes"}
        </button>
        {hasAnnotations && (
          <button
            onClick={exportNotes}
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            title="Copy notes as markdown"
          >
            <Copy size={14} />
            {exportCopied ? "Notes copied!" : "Export notes"}
          </button>
        )}
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground flex items-center gap-1"
        >
          <ExternalLink size={14} /> Source
        </a>
        {(() => {
          const site = sites?.find(s => s.slug === post.site_slug);
          const lang = (post.language || site?.language || "").toLowerCase();
          const needsTranslate = lang && lang !== "en" && lang !== "de";
          if (!needsTranslate) return null;
          if (post.text_translated) return null;
          const translateURL = `https://translate.google.com/translate?sl=auto&tl=en&u=${encodeURIComponent(post.url)}`;
          return (
            <a
              href={translateURL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <Languages size={14} /> Translate
            </a>
          );
        })()}
      </div>

      {/* Tag management */}
      <div className="flex items-center flex-wrap gap-1.5 mb-4">
        <Tag size={13} className="text-muted-foreground shrink-0" />
        {currentTagObjects.map((tag) => (
          <span
            key={tag.id}
            className="flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full"
          >
            {tag.name}
            <button
              onClick={() => removeTag(tag.id)}
              className="hover:text-destructive transition-colors"
              title={`Remove tag "${tag.name}"`}
            >
              <X size={10} />
            </button>
          </span>
        ))}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setTagDropdownOpen((o) => !o)}
            className="flex items-center justify-center w-5 h-5 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors"
            title="Add tag"
          >
            <Plus size={12} />
          </button>
          {tagDropdownOpen && (
            <div className="absolute left-0 top-8 z-50 bg-background border border-border rounded-lg shadow-lg w-[200px] animate-in fade-in-0 slide-in-from-top-1 duration-150">
              <div className="p-1.5">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="Search or create..."
                  className="w-full text-xs px-2 py-1.5 bg-transparent border-none text-foreground placeholder:text-muted-foreground focus:outline-none"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newTagName.trim()) {
                      e.preventDefault();
                      if (availableToAdd.length > 0) {
                        addTag(availableToAdd[0].id);
                        setNewTagName("");
                      } else {
                        createAndAddTag();
                      }
                    }
                    if (e.key === "Escape") {
                      setTagDropdownOpen(false);
                      setNewTagName("");
                    }
                  }}
                />
              </div>
              <div className="max-h-36 overflow-y-auto border-t border-border">
                {availableToAdd.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => { addTag(tag.id); setNewTagName(""); }}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-accent transition-colors"
                  >
                    {tag.name}
                  </button>
                ))}
                {newTagName.trim() && !availableToAdd.some(t => t.name.toLowerCase() === newTagName.trim().toLowerCase()) && (
                  <button
                    onClick={() => createAndAddTag()}
                    className="w-full text-left px-3 py-1.5 text-xs text-primary hover:bg-accent transition-colors"
                  >
                    Create &ldquo;{newTagName.trim()}&rdquo;
                  </button>
                )}
                {!newTagName.trim() && availableToAdd.length === 0 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground">No tags yet</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Article-level notes */}
      {(() => {
        const articleComments = (annotations ?? []).filter(a => a.start_offset == null);
        return (
          <div className="mb-4">
            <div
              className={`grid transition-all duration-200 ease-in-out ${notesVisible && articleComments.length > 0 ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden">
                <div className="space-y-2 mb-2">
                  {articleComments.map(c => (
                    <div key={c.id} className={`flex items-start gap-2 bg-muted/50 rounded-lg px-3 py-2 group ${deletingIds.has(c.id) ? "animate-note-delete" : "animate-in fade-in-0"}`} style={{ fontSize: commentFontSize }}>
                      <MessageSquare size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                      {editingCommentId === c.id ? (
                        <textarea
                          value={editingCommentText}
                          onChange={(e) => setEditingCommentText(e.target.value)}
                          className="flex-1 text-sm bg-transparent border-none p-0 text-foreground focus:outline-none resize-none"
                          rows={2}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey && editingCommentText.trim()) {
                              e.preventDefault();
                              updateAnnotation.mutate({ id: c.id, postId: post!.id, data: { note: editingCommentText.trim() } });
                              setEditingCommentId(null);
                            }
                            if (e.key === "Escape") {
                              setEditingCommentId(null);
                            }
                          }}
                          onBlur={() => {
                            if (editingCommentText.trim() && editingCommentText.trim() !== c.note) {
                              updateAnnotation.mutate({ id: c.id, postId: post!.id, data: { note: editingCommentText.trim() } });
                            }
                            setEditingCommentId(null);
                          }}
                        />
                      ) : (
                        <span
                          className="flex-1 text-foreground cursor-pointer hover:text-foreground/80 transition-colors"
                          onClick={() => { setEditingCommentId(c.id); setEditingCommentText(c.note ?? ""); }}
                          title="Click to edit"
                        >
                          {c.note}
                        </span>
                      )}
                      <button
                        onClick={() => startDelete(c.id, () => deleteAnnotation.mutate({ id: c.id, postId: post!.id }))}
                        className="p-0.5 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        title="Delete note"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {notesVisible && (
              <>
                {showArticleComment ? (
                  <div className="flex gap-2 animate-in fade-in-0 slide-in-from-top-1 duration-150">
                    <textarea
                      value={articleCommentText}
                      onChange={(e) => setArticleCommentText(e.target.value)}
                      placeholder="Add a note about this article..."
                      className="flex-1 text-sm bg-muted/50 border border-border rounded-md p-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                      rows={2}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && articleCommentText.trim()) {
                          e.preventDefault();
                          createAnnotation.mutate({
                            postId: post!.id,
                            data: { text: "", color: "yellow", note: articleCommentText.trim() },
                          });
                          setArticleCommentText("");
                          setShowArticleComment(false);
                        }
                        if (e.key === "Escape") {
                          setShowArticleComment(false);
                          setArticleCommentText("");
                        }
                      }}
                    />
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => {
                          if (!articleCommentText.trim()) return;
                          createAnnotation.mutate({
                            postId: post!.id,
                            data: { text: "", color: "yellow", note: articleCommentText.trim() },
                          });
                          setArticleCommentText("");
                          setShowArticleComment(false);
                        }}
                        className="text-xs font-medium px-3 py-1.5 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => { setShowArticleComment(false); setArticleCommentText(""); }}
                        className="text-xs px-3 py-1.5 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowArticleComment(true)}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <MessageSquare size={14} />
                    <span>Add note</span>
                  </button>
                )}
              </>
            )}
          </div>
        );
      })()}

      <hr className="border-border mb-4" />

      {!hasAnnotations && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground/60 mb-3 animate-in fade-in-0 duration-300">
          <Highlighter size={12} />
          <span>Select text to highlight or add notes</span>
        </div>
      )}

      {(() => {
        const displayText = post.text_translated || post.text;
        if (!displayText || displayText.startsWith("(error:")) {
          return (
            <p className="text-muted-foreground italic">
              {displayText?.startsWith("(error:") ? "Article unavailable — source site is down." : "Article text not available."} Visit the source link.
            </p>
          );
        }

        const footnoteSepIdx = paragraphs?.findIndex(p => p.text.trim().startsWith("---")) ?? -1;
        const bodyParagraphs = footnoteSepIdx >= 0 ? paragraphs!.slice(0, footnoteSepIdx) : paragraphs;
        const afterSep = footnoteSepIdx >= 0 ? paragraphs!.slice(footnoteSepIdx) : [];
        const footnoteParagraphs = afterSep.map((p, i) => i === 0 ? { ...p, text: p.text.trim().replace(/^---\s*/, "") } : p).filter(p => p.text.trim());

        return (
          <div ref={articleRef} onMouseUp={handleMouseUp} onContextMenu={handleContextMenu} className="pr-14">
            {bodyParagraphs?.map((p, i) => {
              const pAnns = annotationsByParagraph.get(i) ?? [];
              const marginItems = (annotations ?? []).filter(a =>
                a.start_offset != null && pAnns.some((pa: { id: number }) => pa.id === a.id) &&
                (a.note || editingMarginId === a.id)
              );

              return (
                <div key={i} className="flex gap-4 items-start">
                  <p
                    ref={(el) => { if (el) paragraphRefs.current[i] = el; }}
                    style={articleStyle}
                    className="flex-1 min-w-0 mb-3 whitespace-pre-wrap leading-relaxed"
                  >
                    <AnnotatedText
                      text={p.text}
                      annotations={pAnns}
                      searchTerms={highlightTerms}
                      onAnnotationClick={handleAnnotationClick}
                    />
                  </p>
                  {notesVisible && marginItems.length > 0 && (
                    <>
                      {/* Desktop: margin column */}
                      <div className="w-56 shrink-0 space-y-2 pt-0.5 pb-4 hidden lg:block transition-opacity duration-200">
                        {marginItems.map(a => (
                          <div
                            key={a.id}
                            className={`border border-border rounded-lg px-3 py-2 bg-background dark:bg-muted shadow-sm group/margin relative ${deletingIds.has(a.id) ? "animate-out-slide-right" : "animate-in slide-in-from-right-2"}`}
                          >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                startDelete(a.id, () => deleteAnnotation.mutate({ id: a.id, postId: post!.id }));
                              }}
                              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-destructive hover:border-destructive/50 opacity-0 group-hover/margin:opacity-100 transition-all shadow-sm"
                              title="Delete"
                            >
                              <X size={10} />
                            </button>
                            {editingMarginId === a.id ? (
                              <textarea
                                value={editingMarginText}
                                ref={(el) => {
                                  if (el) {
                                    el.style.height = "auto";
                                    el.style.height = el.scrollHeight + "px";
                                    el.focus();
                                  }
                                }}
                                onChange={(e) => {
                                  setEditingMarginText(e.target.value);
                                  e.target.style.height = "auto";
                                  e.target.style.height = e.target.scrollHeight + "px";
                                }}
                                className="w-full bg-transparent border-none p-0 text-foreground placeholder:text-muted-foreground focus:outline-none resize-none leading-relaxed"
                                style={{ fontSize: commentFontSize }}
                                placeholder="Add a note..."
                                rows={1}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey && editingMarginText.trim()) {
                                    e.preventDefault();
                                    updateAnnotation.mutate({ id: a.id, postId: post!.id, data: { note: editingMarginText.trim() } });
                                    setEditingMarginId(null);
                                  }
                                  if (e.key === "Escape") {
                                    if (!editingMarginText.trim() && !a.note) {
                                      deleteAnnotation.mutate({ id: a.id, postId: post!.id });
                                    }
                                    setEditingMarginId(null);
                                  }
                                }}
                                onBlur={() => {
                                  if (editingMarginText.trim()) {
                                    updateAnnotation.mutate({ id: a.id, postId: post!.id, data: { note: editingMarginText.trim() } });
                                  } else if (!a.note) {
                                    deleteAnnotation.mutate({ id: a.id, postId: post!.id });
                                  }
                                  setEditingMarginId(null);
                                }}
                              />
                            ) : (
                              <div
                                className="text-foreground leading-relaxed cursor-pointer hover:text-foreground/80 transition-colors"
                                style={{ fontSize: commentFontSize }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingMarginId(a.id);
                                  setEditingMarginText(a.note ?? "");
                                }}
                              >
                                {a.note}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                      {/* Mobile: inline below paragraph */}
                      <div className="lg:hidden mt-1 mb-3 space-y-1.5 pl-3 border-l-2 border-primary/20">
                        {marginItems.filter(a => a.note).map(a => (
                          <div
                            key={a.id}
                            className="text-muted-foreground flex items-start gap-1.5"
                            style={{ fontSize: commentFontSize }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingMarginId(a.id);
                              setEditingMarginText(a.note ?? "");
                            }}
                          >
                            <MessageSquare size={12} className="mt-0.5 shrink-0" />
                            <span className="cursor-pointer hover:text-foreground transition-colors">{a.note}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            {footnoteParagraphs.length > 0 && (
              <div className="mt-6 pt-4 border-t border-border">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Remarks</h4>
                <div className="space-y-3">
                  {footnoteParagraphs.map((fp, fi) => {
                    const { num, content } = parseRemarkNumber(fp.text);
                    return (
                      <div
                        key={`fn-${fi}`}
                        id={num ? `remark-${num}` : undefined}
                        className="text-sm text-muted-foreground leading-relaxed flex gap-2 rounded-md px-2 py-1.5 -mx-2 transition-colors duration-300"
                      >
                        {num && <span className="text-[var(--color-link)] font-semibold shrink-0">{num}.</span>}
                        <span>{content}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      </div>{/* end content wrapper */}

      {toolbarAnim.shouldRender && selectionToolbar && (
        <div data-selection-toolbar className={toolbarAnim.isExiting ? "animate-out-zoom" : ""}>
          <SelectionToolbar
            position={selectionToolbar}
            onHighlight={handleHighlight}
            onComment={handleComment}
            existingColor={selectionDataRef.current?.overlappingColor}
            onRemoveHighlight={selectionDataRef.current?.overlappingAnnotationId ? () => {
              deleteAnnotation.mutate({ id: selectionDataRef.current!.overlappingAnnotationId!, postId: post.id });
              hideToolbar();
              window.getSelection()?.removeAllRanges();
            } : undefined}
            onDismiss={hideToolbar}
          />
        </div>
      )}

      {popoverAnim.shouldRender && activePopover && activeAnnotation && (
        <div data-annotation-popover className={popoverAnim.isExiting ? "animate-out-zoom" : ""}>
          <AnnotationPopover
            annotation={activeAnnotation}
            position={activePopover.position}
            onUpdate={(data) => {
              updateAnnotation.mutate({
                id: activeAnnotation.id,
                postId: post.id,
                data,
              });
            }}
            onDelete={() => {
              startDelete(activeAnnotation.id, () => {
                deleteAnnotation.mutate({ id: activeAnnotation.id, postId: post.id });
              });
              hidePopover();
            }}
            onClose={hidePopover}
          />
        </div>
      )}
    </div>
  );
}
