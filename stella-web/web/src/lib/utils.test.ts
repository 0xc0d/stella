import { describe, it, expect } from 'vitest';
import { formatDate, cn } from './utils';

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
