import { describe, it, expect } from 'vitest';
import { themes, getTheme } from './themes';
import type { ThemeColors } from './themes';

const REQUIRED_KEYS: (keyof ThemeColors)[] = [
  'background',
  'foreground',
  'muted',
  'muted-foreground',
  'border',
  'primary',
  'primary-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'ring',
];

describe('themes', () => {
  it('exports exactly 8 themes', () => {
    expect(themes).toHaveLength(8);
  });

  it('each theme has an id, name, and description', () => {
    for (const theme of themes) {
      expect(theme.id).toBeTruthy();
      expect(theme.name).toBeTruthy();
      expect(theme.description).toBeTruthy();
    }
  });

  it('each theme has both light and dark variants', () => {
    for (const theme of themes) {
      expect(theme.light).toBeDefined();
      expect(theme.dark).toBeDefined();
    }
  });

  it('each theme light/dark has all required color keys', () => {
    for (const theme of themes) {
      for (const key of REQUIRED_KEYS) {
        expect(theme.light[key], `${theme.id}.light.${key}`).toBeTruthy();
        expect(theme.dark[key], `${theme.id}.dark.${key}`).toBeTruthy();
      }
    }
  });

  it('all color values are non-empty strings', () => {
    for (const theme of themes) {
      for (const variant of [theme.light, theme.dark] as ThemeColors[]) {
        for (const val of Object.values(variant)) {
          expect(typeof val).toBe('string');
          expect((val as string).length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('getTheme', () => {
  it('getTheme("default") returns the default theme', () => {
    const t = getTheme('default');
    expect(t.id).toBe('default');
    expect(t.name).toBe('Default');
  });

  it('getTheme("nord") returns the nord theme with all required keys', () => {
    const t = getTheme('nord');
    expect(t.id).toBe('nord');
    for (const key of REQUIRED_KEYS) {
      expect(t.light[key]).toBeTruthy();
      expect(t.dark[key]).toBeTruthy();
    }
  });

  it('unknown theme ID falls back to default (first theme)', () => {
    const t = getTheme('does-not-exist');
    expect(t.id).toBe(themes[0].id);
  });
});
