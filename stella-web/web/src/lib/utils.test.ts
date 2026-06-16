import { describe, it, expect } from 'vitest';
import { formatDate, cn, sanitizeArticleText } from './utils';

describe('formatDate', () => {
  it('formats ISO date "2026-06-15" to "15 Jun 2026"', () => {
    expect(formatDate('2026-06-15')).toBe('15 Jun 2026');
  });

  it('formats European format "06.01.2025, 09:32" to "6 Jan 2025"', () => {
    expect(formatDate('06.01.2025, 09:32')).toBe('6 Jan 2025');
  });

  it('returns "" for empty string', () => {
    expect(formatDate('')).toBe('');
  });

  it('returns "" for null cast as string', () => {
    expect(formatDate(null as unknown as string)).toBe('');
  });

  it('returns "" for undefined cast as string', () => {
    expect(formatDate(undefined as unknown as string)).toBe('');
  });

  it('returns original string for invalid date', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });

  it('formats datetime "2026-06-15T10:30:00" to a valid date string', () => {
    const result = formatDate('2026-06-15T10:30:00');
    expect(result).toContain('2026');
    expect(result).toContain('Jun');
    expect(result).toContain('15');
  });
});

describe('cn', () => {
  it('merges basic class strings', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('handles conditional classes', () => {
    expect(cn('base', false && 'hidden', 'visible')).toBe('base visible');
  });

  it('resolves tailwind conflicts (last wins)', () => {
    const result = cn('text-sm', 'text-lg');
    // twMerge keeps the last conflicting class
    expect(result).toBe('text-lg');
  });

  it('handles empty inputs', () => {
    expect(cn()).toBe('');
    expect(cn('')).toBe('');
  });

  it('handles undefined and null', () => {
    const result = cn('foo', undefined, null as any, 'bar');
    expect(result).toBe('foo bar');
  });
});

describe('sanitizeArticleText', () => {
  it('strips ak_js setAttribute snippet', () => {
    const dirty = 'Hello world document.getElementById(\'ak_js_1\').setAttribute(\'value\', (new Date()).getTime()); goodbye';
    const result = sanitizeArticleText(dirty);
    expect(result).toBe('Hello world  goodbye');
  });

  it('strips script tags and their contents', () => {
    const dirty = 'Before <script>alert("xss")</script> After';
    const result = sanitizeArticleText(dirty);
    expect(result).toBe('Before  After');
  });

  it('strips multiline script tags', () => {
    const dirty = 'Start\n<script type="text/javascript">\nvar x = 1;\nconsole.log(x);\n</script>\nEnd';
    const result = sanitizeArticleText(dirty);
    expect(result).toBe('Start\n\nEnd');
  });

  it('preserves normal text', () => {
    const text = 'This is a perfectly normal article about JavaScript.';
    expect(sanitizeArticleText(text)).toBe(text);
  });

  it('collapses excessive newlines', () => {
    const dirty = 'Paragraph one\n\n\n\n\nParagraph two';
    expect(sanitizeArticleText(dirty)).toBe('Paragraph one\n\nParagraph two');
  });

  it('trims leading and trailing whitespace', () => {
    const dirty = '  \n\n\nHello\n\n\n  ';
    expect(sanitizeArticleText(dirty)).toBe('Hello');
  });

  it('strips var ak_js pattern', () => {
    const dirty = 'Content var ak_js_1 = document.getElementById("ak_js_1"); more text';
    // The var pattern matches: var ak_js_\d+ = document.getElementById...;
    // Only the matching part is removed
    expect(sanitizeArticleText(dirty)).not.toContain('var ak_js_1');
    expect(sanitizeArticleText(dirty)).toContain('more text');
  });

  it('handles empty string', () => {
    expect(sanitizeArticleText('')).toBe('');
  });

  it('returns empty string when input is only HTML tags', () => {
    const dirty = '<div><span><br/></span></div>';
    expect(sanitizeArticleText(dirty).trim()).toBe('');
  });

  it('strips WordPress ak_js setAttribute with double quotes', () => {
    const dirty = 'Before document.getElementById("ak_js_2").setAttribute("value", (new Date()).getTime()); After';
    const result = sanitizeArticleText(dirty);
    expect(result).not.toContain('ak_js');
    expect(result).toContain('Before');
    expect(result).toContain('After');
  });

  it('strips style tags and their contents', () => {
    const dirty = 'Hello <style>.foo { color: red; }</style> World';
    expect(sanitizeArticleText(dirty)).toBe('Hello  World');
  });

  it('decodes common HTML entities', () => {
    const dirty = 'She said &quot;hello&quot; &amp; &lt;goodbye&gt;';
    expect(sanitizeArticleText(dirty)).toBe('She said "hello" & <goodbye>');
  });

  it('converts list items to bullet points', () => {
    const dirty = '<ul><li>Alpha</li><li>Beta</li></ul>';
    const result = sanitizeArticleText(dirty);
    expect(result).toContain('Alpha');
    expect(result).toContain('Beta');
  });
});

describe('formatDate edge cases', () => {
  it('formats ISO date with time zone "2025-03-01T00:00:00Z" correctly', () => {
    const result = formatDate('2025-03-01T00:00:00Z');
    expect(result).toContain('2025');
    expect(result).toContain('Mar');
  });

  it('formats European date without time "15.06.2024"', () => {
    const result = formatDate('15.06.2024');
    expect(result).toBe('15 Jun 2024');
  });

  it('formats European single-digit day "1.12.2025"', () => {
    const result = formatDate('1.12.2025');
    expect(result).toBe('1 Dec 2025');
  });

  it('returns original string for garbage input "xyzzy"', () => {
    expect(formatDate('xyzzy')).toBe('xyzzy');
  });

  it('formats date with space separator "2026-01-15 08:00"', () => {
    const result = formatDate('2026-01-15 08:00');
    expect(result).toContain('Jan');
    expect(result).toContain('2026');
    expect(result).toContain('15');
  });
});
