export interface Site {
  id: number;
  name: string;
  slug: string;
  base_url: string;
  type: string;
  language: string;
  enabled: boolean;
  last_error?: string;
  last_scraped?: string;
  post_count: number;
  unread_count: number;
}

export interface Post {
  id: number;
  site_id: number;
  title: string;
  title_translated?: string;
  url: string;
  date: string;
  text?: string;
  text_translated?: string;
  language?: string;
  is_read: boolean;
  is_bookmarked: boolean;
  site_name: string;
  site_slug: string;
  tags?: string[];
  annotation_count?: number;
}

export interface PostListResult {
  posts: Post[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface Tag {
  id: number;
  name: string;
  post_count: number;
}

export interface FilterSpec {
  title_words?: string[];
  title_mode?: "any" | "all";
  text_words?: string[];
  text_mode?: "any" | "all";
  date_from?: string;
  date_to?: string;
  site_slugs?: string[];
  tags?: string[];
}

export interface SavedFilter {
  id: number;
  name: string;
  spec: FilterSpec;
  is_history: boolean;
  created_at: string;
}

export interface Annotation {
  id: number;
  post_id: number;
  text: string;
  note?: string;
  start_offset?: number;
  end_offset?: number;
  color: string;
  created_at: string;
}

export interface AnnotatedPostSummary {
  id: number;
  title: string;
  title_translated?: string;
  date: string;
  site_name: string;
  site_slug: string;
  annotation_count: number;
  last_annotated: string;
}

export interface PostListParams {
  site?: string;
  q?: string;
  tag?: string;
  date_from?: string;
  date_to?: string;
  bookmarked?: boolean;
  unread?: boolean;
  language?: string;
  annotated?: boolean;
  title_words?: string;
  title_mode?: "any" | "all";
  text_words?: string;
  text_mode?: "any" | "all";
  page?: number;
  limit?: number;
}
