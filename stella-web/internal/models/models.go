package models

import "time"

type Site struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Slug        string `json:"slug"`
	BaseURL     string `json:"base_url"`
	Type        string `json:"type"`
	Config      string `json:"config"`
	Language    string `json:"language"`
	Enabled     bool   `json:"enabled"`
	LastError   string `json:"last_error,omitempty"`
	LastScraped string `json:"last_scraped,omitempty"`
	CreatedAt   string `json:"created_at"`
	PostCount   int    `json:"post_count,omitempty"`
	UnreadCount int    `json:"unread_count,omitempty"`
}

type Post struct {
	ID              int64    `json:"id"`
	SiteID          int64    `json:"site_id"`
	Title           string   `json:"title"`
	TitleTranslated *string  `json:"title_translated,omitempty"`
	URL             string   `json:"url"`
	NormURL         string   `json:"-"`
	Date            string   `json:"date"`
	Text            *string  `json:"text,omitempty"`
	TextTranslated  *string  `json:"text_translated,omitempty"`
	Language        *string  `json:"language,omitempty"`
	IsRead          bool     `json:"is_read"`
	IsBookmarked    bool     `json:"is_bookmarked"`
	CreatedAt       string   `json:"created_at"`
	SiteName        string   `json:"site_name,omitempty"`
	SiteSlug        string   `json:"site_slug,omitempty"`
	Tags            []string `json:"tags,omitempty"`
	AnnotationCount int      `json:"annotation_count,omitempty"`
}

type Tag struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	PostCount int    `json:"post_count,omitempty"`
}

type FilterSpec struct {
	TitleWords []string `json:"title_words,omitempty"`
	TitleMode  string   `json:"title_mode,omitempty"`
	TextWords  []string `json:"text_words,omitempty"`
	TextMode   string   `json:"text_mode,omitempty"`
	DateFrom   *string  `json:"date_from,omitempty"`
	DateTo     *string  `json:"date_to,omitempty"`
	SiteSlugs  []string `json:"site_slugs,omitempty"`
	Tags       []string `json:"tags,omitempty"`
}

type SavedFilter struct {
	ID        int64      `json:"id"`
	Name      string     `json:"name"`
	Spec      FilterSpec `json:"spec"`
	IsHistory bool       `json:"is_history"`
	CreatedAt string     `json:"created_at"`
}

type Annotation struct {
	ID          int64   `json:"id"`
	PostID      int64   `json:"post_id"`
	Text        string  `json:"text"`
	Note        *string `json:"note,omitempty"`
	StartOffset *int    `json:"start_offset,omitempty"`
	EndOffset   *int    `json:"end_offset,omitempty"`
	Color       string  `json:"color"`
	CreatedAt   string  `json:"created_at"`
}

type Clipping struct {
	ID        int64   `json:"id"`
	PostID    *int64  `json:"post_id,omitempty"`
	Topic     string  `json:"topic"`
	Text      string  `json:"text"`
	Note      *string `json:"note,omitempty"`
	CreatedAt string  `json:"created_at"`
}

type AnnotatedPostSummary struct {
	ID              int64   `json:"id"`
	Title           string  `json:"title"`
	TitleTranslated *string `json:"title_translated,omitempty"`
	Date            string  `json:"date"`
	SiteName        string  `json:"site_name"`
	SiteSlug        string  `json:"site_slug"`
	AnnotationCount int     `json:"annotation_count"`
	LastAnnotated   string  `json:"last_annotated"`
}

type PostListParams struct {
	SiteSlug   string
	Query      string
	TagName    string
	DateFrom   string
	DateTo     string
	Bookmarked *bool
	Unread     *bool
	Language   string
	Annotated  *bool
	TitleWords string
	TitleMode  string // "any" or "all"
	TextWords  string
	TextMode   string // "any" or "all"
	Page       int
	Limit      int
}

func (p *PostListParams) SetDefaults() {
	if p.Page < 1 {
		p.Page = 1
	}
	if p.Limit < 1 || p.Limit > 100 {
		p.Limit = 50
	}
}

type PostListResult struct {
	Posts      []Post `json:"posts"`
	Total      int    `json:"total"`
	Page       int    `json:"page"`
	Limit      int    `json:"limit"`
	TotalPages int    `json:"total_pages"`
}

type LoginRequest struct {
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

type Session struct {
	Token     string
	ExpiresAt time.Time
}
