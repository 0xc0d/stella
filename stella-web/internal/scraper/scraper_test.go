package scraper

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestNormalizeURL(t *testing.T) {
	tests := []struct {
		name string
		raw  string
		want string
	}{
		{"strips fragment", "https://example.com/page#section", "https://example.com/page"},
		{"strips query params", "https://example.com/page?utm_source=twitter&ref=1", "https://example.com/page"},
		{"strips www prefix", "https://www.example.com/page", "https://example.com/page"},
		{"lowercases entire URL", "https://Example.COM/Page", "https://example.com/page"},
		{"strips all at once", "https://www.Example.com/article?id=1#top", "https://example.com/article"},
		{"handles bare domain", "https://example.com", "https://example.com"},
		{"handles trailing slash", "https://example.com/", "https://example.com/"},
		{"handles invalid URL gracefully", "://broken", "://broken"},
		{"lowercases path too", "https://example.com/CamelCase/Path", "https://example.com/camelcase/path"},
		{"http scheme", "http://www.example.com/page?q=1#frag", "http://example.com/page"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := normalizeURL(tt.raw)
			if got != tt.want {
				t.Errorf("normalizeURL(%q) = %q, want %q", tt.raw, got, tt.want)
			}
		})
	}
}

func TestFeedURLForSite(t *testing.T) {
	tests := []struct {
		name   string
		site   models.Site
		want   string
	}{
		{
			name: "empty config returns base_url",
			site: models.Site{BaseURL: "https://example.com", Config: ""},
			want: "https://example.com",
		},
		{
			name: "curly braces config returns base_url",
			site: models.Site{BaseURL: "https://example.com", Config: "{}"},
			want: "https://example.com",
		},
		{
			name: "non-empty config returns config",
			site: models.Site{BaseURL: "https://example.com", Config: "https://example.com/feed.xml"},
			want: "https://example.com/feed.xml",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := feedURLForSite(&tt.site)
			if got != tt.want {
				t.Errorf("feedURLForSite() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestStrPtr(t *testing.T) {
	t.Run("empty string returns nil", func(t *testing.T) {
		got := strPtr("")
		if got != nil {
			t.Errorf("strPtr(\"\") = %v, want nil", got)
		}
	})

	t.Run("non-empty string returns pointer to value", func(t *testing.T) {
		got := strPtr("hello")
		if got == nil {
			t.Fatal("strPtr(\"hello\") = nil, want non-nil")
		}
		if *got != "hello" {
			t.Errorf("*strPtr(\"hello\") = %q, want %q", *got, "hello")
		}
	})

	t.Run("whitespace-only string returns pointer", func(t *testing.T) {
		got := strPtr("  ")
		if got == nil {
			t.Fatal("strPtr(\"  \") = nil, want non-nil")
		}
		if *got != "  " {
			t.Errorf("*strPtr(\"  \") = %q, want %q", *got, "  ")
		}
	})
}
