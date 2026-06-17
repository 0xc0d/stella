import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const NAV_LINES = [
  "Home", "Главная",
  "Personal archive of A. N. Yakovlev", "Личный архив А. Н. Яковлева",
  "Almanac", "Альманах",
  "A. N. Yakovlev Foundation", "Фонд А. Н. Яковлева",
  "Document Database", "База данных документов",
];

const JUNK_PATTERNS = [
  /document\.getElementById\(\s*["']ak_js_\d+["']\s*\)\.setAttribute\(\s*["']value["']\s*,\s*\(\s*new Date\(\)\s*\)\.getTime\(\)\s*\);?/g,
  /var ak_js_\d+ = document\.getElementById[^;]*;/g,
  /<script[^>]*>[\s\S]*?<\/script>/gi,
  /<style[^>]*>[\s\S]*?<\/style>/gi,
  /<!--[\s\S]*?-->/g,
  /#\w[\w.]*\s*\{[^}]*\}/g,
];

export function sanitizeArticleText(text: string): string {
  let clean = text;
  for (const pat of JUNK_PATTERNS) {
    clean = clean.replace(pat, "");
  }
  // Strip known navigation lines (Yakovlev archive and similar)
  for (const nav of NAV_LINES) {
    clean = clean.replace(new RegExp(`^\\s*${nav.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\n?`, "gm"), "");
  }
  // Strip HTML tags but keep text content
  clean = clean.replace(/<br\s*\/?>/gi, "\n");
  clean = clean.replace(/<\/p>/gi, "\n\n");
  clean = clean.replace(/<\/div>/gi, "\n");
  clean = clean.replace(/<\/h[1-6]>/gi, "\n\n");
  clean = clean.replace(/<\/li>/gi, "\n");
  clean = clean.replace(/<li[^>]*>/gi, "• ");
  clean = clean.replace(/<img[^>]*alt=["']([^"']+)["'][^>]*>/gi, "[$1]");
  clean = clean.replace(/<img[^>]*>/gi, "");
  clean = clean.replace(/<a[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, "$2");
  clean = clean.replace(/<[^>]+>/g, "");
  // Decode numeric HTML entities (&#123; and &#x1F; forms)
  clean = clean.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
  clean = clean.replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
  // Decode named HTML entities
  clean = clean.replace(/&amp;/g, "&");
  clean = clean.replace(/&lt;/g, "<");
  clean = clean.replace(/&gt;/g, ">");
  clean = clean.replace(/&nbsp;/g, " ");
  clean = clean.replace(/&quot;/g, '"');
  clean = clean.replace(/&apos;/g, "'");
  clean = clean.replace(/&mdash;/g, "—");
  clean = clean.replace(/&ndash;/g, "–");
  clean = clean.replace(/&laquo;/g, "«");
  clean = clean.replace(/&raquo;/g, "»");
  clean = clean.replace(/&hellip;/g, "…");
  clean = clean.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n").trim();
  // Collapse single newlines (mid-paragraph wraps from HTML source) to spaces
  // but preserve double newlines (paragraph breaks)
  clean = clean.replace(/([^\n])\n([^\n])/g, "$1 $2");
  clean = clean.replace(/ {2,}/g, " ");
  return clean;
}

export function formatDate(date: string): string {
  if (!date) return "";
  try {
    let d: Date;
    const euMatch = date.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (euMatch) {
      d = new Date(+euMatch[3], +euMatch[2] - 1, +euMatch[1]);
    } else {
      d = new Date(date.replace(" ", "T"));
    }
    if (isNaN(d.getTime())) return date;
    if (d.getMonth() === 0 && d.getDate() === 1) {
      return String(d.getFullYear());
    }
    return d.toLocaleDateString("en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return date;
  }
}

const DOC_NUM_RE = /^(?:Док\.\s*№|Doc\.?\s*(?:No\.?|#)\s*)(\d+)\s*[—\-–]\s*/i;

export function parseDocNumber(title: string): { docNum: string | null; cleanTitle: string } {
  const m = title.match(DOC_NUM_RE);
  if (m) return { docNum: m[1], cleanTitle: title.slice(m[0].length) };
  return { docNum: null, cleanTitle: title };
}

export function stripRemarkMarkers(text: string): string {
  return text.replace(/\[\d+\]/g, "");
}
