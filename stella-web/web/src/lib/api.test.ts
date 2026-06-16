import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api } from './api';
import type { PostListParams } from './types';

// Mock global fetch so we can inspect the URL params getPosts builds
const mockFetch = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ posts: [], total: 0, page: 1, limit: 50, total_pages: 0 }),
  });
  vi.stubGlobal('fetch', mockFetch);
});

function getCalledURL(): URL {
  const raw = mockFetch.mock.calls[0][0] as string;
  // fetch is called with "/api/posts?..." — make it a full URL for parsing
  return new URL(raw, 'http://localhost');
}

describe('api.getPosts URL parameter building', () => {
  it('sets page and limit defaults when not provided', async () => {
    await api.getPosts({});
    const url = getCalledURL();
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('limit')).toBe('50');
  });

  it('passes site parameter', async () => {
    await api.getPosts({ site: 'bbc' });
    const url = getCalledURL();
    expect(url.searchParams.get('site')).toBe('bbc');
  });

  it('passes q (search query) parameter', async () => {
    await api.getPosts({ q: 'breaking news' });
    const url = getCalledURL();
    expect(url.searchParams.get('q')).toBe('breaking news');
  });

  it('passes tag parameter', async () => {
    await api.getPosts({ tag: 'politics' });
    const url = getCalledURL();
    expect(url.searchParams.get('tag')).toBe('politics');
  });

  it('passes date_from and date_to parameters', async () => {
    await api.getPosts({ date_from: '2026-01-01', date_to: '2026-06-30' });
    const url = getCalledURL();
    expect(url.searchParams.get('date_from')).toBe('2026-01-01');
    expect(url.searchParams.get('date_to')).toBe('2026-06-30');
  });

  it('sets bookmarked=true when bookmarked flag is set', async () => {
    await api.getPosts({ bookmarked: true });
    const url = getCalledURL();
    expect(url.searchParams.get('bookmarked')).toBe('true');
  });

  it('does not set bookmarked param when flag is false', async () => {
    await api.getPosts({ bookmarked: false });
    const url = getCalledURL();
    expect(url.searchParams.has('bookmarked')).toBe(false);
  });

  it('sets unread=true when unread flag is set', async () => {
    await api.getPosts({ unread: true });
    const url = getCalledURL();
    expect(url.searchParams.get('unread')).toBe('true');
  });

  it('does not set unread param when flag is false', async () => {
    await api.getPosts({ unread: false });
    const url = getCalledURL();
    expect(url.searchParams.has('unread')).toBe(false);
  });

  it('passes language parameter', async () => {
    await api.getPosts({ language: 'de' });
    const url = getCalledURL();
    expect(url.searchParams.get('language')).toBe('de');
  });

  it('passes title_words and title_mode parameters', async () => {
    await api.getPosts({ title_words: 'foo bar', title_mode: 'all' });
    const url = getCalledURL();
    expect(url.searchParams.get('title_words')).toBe('foo bar');
    expect(url.searchParams.get('title_mode')).toBe('all');
  });

  it('passes text_words and text_mode parameters', async () => {
    await api.getPosts({ text_words: 'alpha beta', text_mode: 'any' });
    const url = getCalledURL();
    expect(url.searchParams.get('text_words')).toBe('alpha beta');
    expect(url.searchParams.get('text_mode')).toBe('any');
  });

  it('respects custom page and limit', async () => {
    await api.getPosts({ page: 3, limit: 25 });
    const url = getCalledURL();
    expect(url.searchParams.get('page')).toBe('3');
    expect(url.searchParams.get('limit')).toBe('25');
  });

  it('omits optional params when not provided', async () => {
    await api.getPosts({});
    const url = getCalledURL();
    expect(url.searchParams.has('site')).toBe(false);
    expect(url.searchParams.has('q')).toBe(false);
    expect(url.searchParams.has('tag')).toBe(false);
    expect(url.searchParams.has('date_from')).toBe(false);
    expect(url.searchParams.has('date_to')).toBe(false);
    expect(url.searchParams.has('bookmarked')).toBe(false);
    expect(url.searchParams.has('unread')).toBe(false);
    expect(url.searchParams.has('language')).toBe(false);
    expect(url.searchParams.has('title_words')).toBe(false);
    expect(url.searchParams.has('title_mode')).toBe(false);
    expect(url.searchParams.has('text_words')).toBe(false);
    expect(url.searchParams.has('text_mode')).toBe(false);
    // page and limit are always set
    expect(url.searchParams.has('page')).toBe(true);
    expect(url.searchParams.has('limit')).toBe(true);
  });

  it('builds correct full URL with multiple params', async () => {
    const params: PostListParams = {
      site: 'nyt',
      q: 'climate',
      tag: 'science',
      bookmarked: true,
      page: 2,
      limit: 10,
    };
    await api.getPosts(params);
    const url = getCalledURL();
    expect(url.searchParams.get('site')).toBe('nyt');
    expect(url.searchParams.get('q')).toBe('climate');
    expect(url.searchParams.get('tag')).toBe('science');
    expect(url.searchParams.get('bookmarked')).toBe('true');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('limit')).toBe('10');
  });

  it('sends GET request with JSON Content-Type header', async () => {
    await api.getPosts({});
    const init = mockFetch.mock.calls[0][1];
    expect(init.headers['Content-Type']).toBe('application/json');
  });
});

describe('api.getVersion', () => {
  it('fetches /api/version', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ version: '1.2.3' }),
    });
    const result = await api.getVersion();
    expect(result).toEqual({ version: '1.2.3' });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.pathname).toBe('/api/version');
  });

  it('sends GET request with JSON Content-Type header', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ version: '0.1.0' }),
    });
    await api.getVersion();
    const init = mockFetch.mock.calls[0][1];
    expect(init.headers['Content-Type']).toBe('application/json');
  });
});

describe('api.getTimelineCounts', () => {
  beforeEach(() => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve([
        { month: '2026-01', count: 10 },
        { month: '2026-02', count: 20 },
      ]),
    });
  });

  it('fetches /api/stats/monthly with no params', async () => {
    const result = await api.getTimelineCounts();
    expect(result).toEqual([
      { month: '2026-01', count: 10 },
      { month: '2026-02', count: 20 },
    ]);
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.pathname).toBe('/api/stats/monthly');
  });

  it('passes granularity as query parameter', async () => {
    await api.getTimelineCounts({}, 'daily');
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('granularity')).toBe('daily');
  });

  it('passes monthly granularity', async () => {
    await api.getTimelineCounts({}, 'monthly');
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('granularity')).toBe('monthly');
  });

  it('passes filter params (site, q, tag)', async () => {
    await api.getTimelineCounts({ site: 'bbc', q: 'test', tag: 'politics' }, 'monthly');
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('site')).toBe('bbc');
    expect(url.searchParams.get('q')).toBe('test');
    expect(url.searchParams.get('tag')).toBe('politics');
  });

  it('passes date_from and date_to params', async () => {
    await api.getTimelineCounts({ date_from: '2026-01-01', date_to: '2026-06-30' });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('date_from')).toBe('2026-01-01');
    expect(url.searchParams.get('date_to')).toBe('2026-06-30');
  });

  it('passes bookmarked and unread flags', async () => {
    await api.getTimelineCounts({ bookmarked: true, unread: true });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('bookmarked')).toBe('true');
    expect(url.searchParams.get('unread')).toBe('true');
  });

  it('passes language param', async () => {
    await api.getTimelineCounts({ language: 'de' });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('language')).toBe('de');
  });

  it('passes title_words, title_mode, text_words, text_mode params', async () => {
    await api.getTimelineCounts({
      title_words: 'foo',
      title_mode: 'all',
      text_words: 'bar',
      text_mode: 'any',
    });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.get('title_words')).toBe('foo');
    expect(url.searchParams.get('title_mode')).toBe('all');
    expect(url.searchParams.get('text_words')).toBe('bar');
    expect(url.searchParams.get('text_mode')).toBe('any');
  });

  it('omits falsy optional params', async () => {
    await api.getTimelineCounts({ bookmarked: false, unread: false });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.has('bookmarked')).toBe(false);
    expect(url.searchParams.has('unread')).toBe(false);
    expect(url.searchParams.has('site')).toBe(false);
    expect(url.searchParams.has('q')).toBe(false);
    expect(url.searchParams.has('tag')).toBe(false);
  });

  it('omits granularity param when not provided', async () => {
    await api.getTimelineCounts({ site: 'bbc' });
    const url = new URL(mockFetch.mock.calls[0][0] as string, 'http://localhost');
    expect(url.searchParams.has('granularity')).toBe(false);
  });
});
