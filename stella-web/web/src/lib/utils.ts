import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const JUNK_PATTERNS = [
  /document\.getElementById\(\s*["']ak_js_\d+["']\s*\)\.setAttribute\(\s*["']value["']\s*,\s*\(\s*new Date\(\)\s*\)\.getTime\(\)\s*\);?/g,
  /var ak_js_\d+ = document\.getElementById[^;]*;/g,
  /<script[^>]*>[\s\S]*?<\/script>/gi,
  /<style[^>]*>[\s\S]*?<\/style>/gi,
];

export function sanitizeArticleText(text: string): string {
  let clean = text;
  for (const pat of JUNK_PATTERNS) {
    clean = clean.replace(pat, "");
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
  return clean.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n").trim();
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
