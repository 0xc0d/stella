import type { Post, PostListParams, PostListResult, Site, Tag, SavedFilter } from "./types";

const BASE = "/api";

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || res.statusText);
  }
  return res.json();
}

export const api = {
  login: (password: string, remember: boolean) =>
    fetchJSON<{ status: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ password, remember }),
    }),

  logout: () =>
    fetchJSON<{ status: string }>("/auth/logout", { method: "POST" }),

  getSites: () => fetchJSON<Site[]>("/sites"),

  getPosts: (params: PostListParams) => {
    const sp = new URLSearchParams();
    if (params.site) sp.set("site", params.site);
    if (params.q) sp.set("q", params.q);
    if (params.tag) sp.set("tag", params.tag);
    if (params.date_from) sp.set("date_from", params.date_from);
    if (params.date_to) sp.set("date_to", params.date_to);
    if (params.bookmarked) sp.set("bookmarked", "true");
    if (params.unread) sp.set("unread", "true");
    if (params.language) sp.set("language", params.language);
    sp.set("page", String(params.page ?? 1));
    sp.set("limit", String(params.limit ?? 50));
    return fetchJSON<PostListResult>(`/posts?${sp}`);
  },

  getPost: (id: number) => fetchJSON<Post>(`/posts/${id}`),

  updatePost: (id: number, data: { is_read?: boolean; is_bookmarked?: boolean }) =>
    fetchJSON<{ status: string }>(`/posts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  setPostTags: (id: number, tagIds: number[]) =>
    fetchJSON<{ status: string }>(`/posts/${id}/tags`, {
      method: "POST",
      body: JSON.stringify({ tag_ids: tagIds }),
    }),

  bulkUpdate: (ids: number[], data: { is_read?: boolean; is_bookmarked?: boolean; tag_ids?: number[] }) =>
    fetchJSON<{ status: string }>("/posts/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, ...data }),
    }),

  getTags: () => fetchJSON<Tag[]>("/tags"),

  createTag: (name: string) =>
    fetchJSON<{ id: number; name: string }>("/tags", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  deleteTag: (id: number) =>
    fetchJSON<{ status: string }>(`/tags/${id}`, { method: "DELETE" }),

  search: (q: string, limit = 20) =>
    fetchJSON<Post[]>(`/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  getFilters: () => fetchJSON<SavedFilter[]>("/filters"),

  saveFilter: (name: string, spec: object, isHistory = false) =>
    fetchJSON<{ id: number }>("/filters", {
      method: "POST",
      body: JSON.stringify({ name, spec, is_history: isHistory }),
    }),

  deleteFilter: (id: number) =>
    fetchJSON<{ status: string }>(`/filters/${id}`, { method: "DELETE" }),

  getSettings: () => fetchJSON<Record<string, string>>("/settings"),

  updateSettings: (settings: Record<string, string>) =>
    fetchJSON<{ status: string }>("/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
};
