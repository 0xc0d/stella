import type { Annotation } from "./types";

export interface LocalAnnotation {
  id: number;
  localStart: number;
  localEnd: number;
  color: string;
  note?: string;
}

export interface ParagraphInfo {
  text: string;
  fullTextStart: number;
  fullTextEnd: number;
}

export function splitIntoParagraphs(fullText: string): ParagraphInfo[] {
  const result: ParagraphInfo[] = [];
  const regex = /\n{2,}/g;
  let lastEnd = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(fullText)) !== null) {
    const text = fullText.slice(lastEnd, match.index);
    if (text.trim()) {
      result.push({ text: text.trim(), fullTextStart: lastEnd, fullTextEnd: match.index });
    }
    lastEnd = match.index + match[0].length;
  }

  const remaining = fullText.slice(lastEnd);
  if (remaining.trim()) {
    result.push({ text: remaining.trim(), fullTextStart: lastEnd, fullTextEnd: fullText.length });
  }

  return result;
}

export function mapAnnotationsToParagraphs(
  paragraphs: ParagraphInfo[],
  annotations: Annotation[],
): Map<number, LocalAnnotation[]> {
  const result = new Map<number, LocalAnnotation[]>();

  for (const ann of annotations) {
    if (ann.start_offset == null || ann.end_offset == null) continue;

    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      const pTextInFull = p.fullTextStart;
      const pEndInFull = p.fullTextStart + p.text.length;

      if (ann.end_offset <= pTextInFull || ann.start_offset >= pEndInFull) continue;

      const localStart = Math.max(0, ann.start_offset - pTextInFull);
      const localEnd = Math.min(p.text.length, ann.end_offset - pTextInFull);

      if (localStart >= localEnd) continue;

      const existing = result.get(i) ?? [];
      existing.push({
        id: ann.id,
        localStart,
        localEnd,
        color: ann.color,
        note: ann.note ?? undefined,
      });
      result.set(i, existing);
    }
  }

  return result;
}

export interface TextSegment {
  start: number;
  end: number;
  annotations: LocalAnnotation[];
}

export function buildSegments(text: string, annotations: LocalAnnotation[]): TextSegment[] {
  if (!annotations.length) {
    return [{ start: 0, end: text.length, annotations: [] }];
  }

  const points = new Set<number>();
  points.add(0);
  points.add(text.length);
  for (const a of annotations) {
    points.add(a.localStart);
    points.add(a.localEnd);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  const segments: TextSegment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;
    const overlapping = annotations.filter(a => a.localStart < end && a.localEnd > start);
    segments.push({ start, end, annotations: overlapping });
  }

  return segments;
}

export function selectionToTextOffsets(
  _articleEl: HTMLElement,
  paragraphEls: HTMLElement[],
  paragraphs: ParagraphInfo[],
): { paragraphIndex: number; startOffset: number; endOffset: number; text: string } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;

  const range = sel.getRangeAt(0);
  const selectedText = sel.toString().trim();
  if (!selectedText) return null;

  let startPIndex = -1;
  let endPIndex = -1;
  for (let i = 0; i < paragraphEls.length; i++) {
    if (paragraphEls[i].contains(range.startContainer)) startPIndex = i;
    if (paragraphEls[i].contains(range.endContainer)) endPIndex = i;
  }
  if (startPIndex < 0) return null;

  // End container outside any paragraph (e.g. triple-click extends into parent div)
  // Find the last paragraph that intersects the range
  if (endPIndex < 0) {
    for (let i = paragraphEls.length - 1; i >= startPIndex; i--) {
      if (range.intersectsNode(paragraphEls[i])) {
        endPIndex = i;
        break;
      }
    }
    if (endPIndex < 0) endPIndex = startPIndex;
  }

  const startCharOffset = getCharOffset(paragraphEls[startPIndex], range.startContainer, range.startOffset);
  if (startCharOffset < 0) return null;

  const fullStart = paragraphs[startPIndex].fullTextStart + startCharOffset;
  let fullEnd: number;

  if (paragraphEls[endPIndex].contains(range.endContainer)) {
    const endCharOffset = getCharOffset(paragraphEls[endPIndex], range.endContainer, range.endOffset);
    // If end lands at offset 0 of a later paragraph, the real end is the previous paragraph's end
    // (browser triple-click selects "start of P0" to "start of P1")
    if (endPIndex > startPIndex && (endCharOffset <= 0 || endCharOffset < 0)) {
      fullEnd = paragraphs[endPIndex - 1].fullTextStart + paragraphs[endPIndex - 1].text.length;
      endPIndex = endPIndex - 1;
    } else if (endCharOffset < 0) {
      return null;
    } else {
      fullEnd = paragraphs[endPIndex].fullTextStart + endCharOffset;
    }
  } else {
    fullEnd = paragraphs[endPIndex].fullTextStart + paragraphs[endPIndex].text.length;
  }

  if (fullStart >= fullEnd) return null;

  return {
    paragraphIndex: startPIndex,
    startOffset: fullStart,
    endOffset: fullEnd,
    text: selectedText,
  };
}

function getCharOffset(container: HTMLElement, node: Node, offset: number): number {
  if (node.nodeType === Node.ELEMENT_NODE) {
    const children = node.childNodes;
    if (offset < children.length) {
      return getCharOffset(container, children[offset], 0);
    }
    if (children.length > 0) {
      const last = children[children.length - 1];
      return getCharOffset(container, last, last.textContent?.length ?? 0);
    }
    return getCharOffset(container, node, 0);
  }

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let charCount = 0;
  let current: Node | null;

  while ((current = walker.nextNode())) {
    if (current === node) {
      return charCount + offset;
    }
    charCount += (current.textContent?.length ?? 0);
  }
  return -1;
}

export const ANNOTATION_COLORS = [
  { name: "yellow", bg: "bg-yellow-200/40 dark:bg-yellow-400/25", dot: "bg-yellow-400" },
  { name: "green", bg: "bg-green-200/40 dark:bg-green-400/25", dot: "bg-green-400" },
  { name: "blue", bg: "bg-blue-200/40 dark:bg-blue-400/25", dot: "bg-blue-400" },
  { name: "pink", bg: "bg-pink-200/40 dark:bg-pink-400/25", dot: "bg-pink-400" },
  { name: "purple", bg: "bg-purple-200/40 dark:bg-purple-400/25", dot: "bg-purple-400" },
] as const;

export function getColorClasses(colorName: string) {
  return ANNOTATION_COLORS.find(c => c.name === colorName) ?? ANNOTATION_COLORS[0];
}
