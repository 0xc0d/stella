package scraper

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDocIDRegex(t *testing.T) {
	tests := []struct {
		input string
		match bool
	}{
		{"/fond/issues-doc/69577", true},
		{"/fond/issues-doc/1234", true},
		{"https://www.alexanderyakovlev.org/fond/issues-doc/69577", true},
		{"/fond/issues/12", false},
		{"/fond/issues-doc/", false},
		{"/other/path", false},
	}
	for _, tt := range tests {
		t.Run(tt.input, func(t *testing.T) {
			got := docIDRegex.MatchString(tt.input)
			if got != tt.match {
				t.Errorf("docIDRegex.MatchString(%q) = %v, want %v", tt.input, got, tt.match)
			}
		})
	}
}

func TestExtractYearFromDoc(t *testing.T) {
	tests := []struct {
		name string
		text string
		want string
	}{
		{"finds 4-digit year", "Документ от 1953 года", "1953-01-01"},
		{"finds 2000s year", "Published in 2003 by archive", "2003-01-01"},
		{"finds first year", "In 1917 and also 1920 events occurred", "1917-01-01"},
		{"no year returns default", "No year here at all", "1950-01-01"},
		{"ignores non-year numbers", "Page 42 of report section 100", "1950-01-01"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := extractYearFromDoc(tt.text)
			if got != tt.want {
				t.Errorf("extractYearFromDoc() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestExtractDocLinks(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html><body>
			<a href="/fond/issues-doc/100">Doc 100</a>
			<a href="/fond/issues-doc/200">Doc 200</a>
			<a href="/other/page">Not a doc</a>
		</body></html>`)
	}))
	defer ts.Close()

	links := extractDocLinks(ts.URL, ts.URL)
	if len(links) != 2 {
		t.Fatalf("expected 2 doc links, got %d", len(links))
	}
	if links[0] != ts.URL+"/fond/issues-doc/100" {
		t.Errorf("link[0] = %q, want %q", links[0], ts.URL+"/fond/issues-doc/100")
	}
	if links[1] != ts.URL+"/fond/issues-doc/200" {
		t.Errorf("link[1] = %q, want %q", links[1], ts.URL+"/fond/issues-doc/200")
	}
}

func TestExtractDocLinksEmpty(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html><body><p>No doc links here</p></body></html>`)
	}))
	defer ts.Close()

	links := extractDocLinks(ts.URL, ts.URL)
	if len(links) != 0 {
		t.Fatalf("expected 0 doc links, got %d", len(links))
	}
}

func TestExtractDocLinks404(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.NotFound(w, r)
	}))
	defer ts.Close()

	links := extractDocLinks(ts.URL, ts.URL)
	if links != nil {
		t.Fatalf("expected nil for 404, got %v", links)
	}
}

func TestScrapeDocPage(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html>
			<head><title>Архив Александра Н. Яковлева - Test Document</title></head>
			<body>
				<div class="ContentRightDivSp">
					This is a historical document from 1953 about important events.
					It contains multiple paragraphs of archival text that describe
					what happened during that period in great detail.
				</div>
			</body>
		</html>`)
	}))
	defer ts.Close()

	title, text := scrapeDocPage(ts.URL)
	if title != "Test Document" {
		t.Errorf("title = %q, want %q", title, "Test Document")
	}
	if text == "" {
		t.Error("text should not be empty")
	}
	if len(text) < 50 {
		t.Errorf("text too short: %d chars", len(text))
	}
}

func TestScrapeDocPageNoTitle(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html>
			<head><title></title></head>
			<body>
				<div class="ContentRightDivSp">
					This is a document without a proper title but has significant content about 1945 events.
					It should use the first line of text as the title instead.
				</div>
			</body>
		</html>`)
	}))
	defer ts.Close()

	title, text := scrapeDocPage(ts.URL)
	if title == "" {
		t.Error("should derive title from text when <title> is empty")
	}
	if text == "" {
		t.Error("text should not be empty")
	}
}

func TestScrapeDocPage404(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.NotFound(w, r)
	}))
	defer ts.Close()

	title, text := scrapeDocPage(ts.URL)
	if title != "" || text != "" {
		t.Errorf("expected empty for 404, got title=%q text=%q", title, text)
	}
}

func TestGatherIssuePages(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/fond/issues/pages/1" {
			fmt.Fprintf(w, `<html><body>
				<a href="/fond/issues/123">Issue 1</a>
				<a href="/fond/issues/456">Issue 2</a>
			</body></html>`)
		} else if r.URL.Path == "/fond/issues/pages/2" {
			http.NotFound(w, r)
		}
	}))
	defer ts.Close()

	urls := gatherIssuePages(ts.URL)
	if len(urls) != 2 {
		t.Fatalf("expected 2 issue URLs, got %d: %v", len(urls), urls)
	}
}

func TestGatherIssuePagesIgnoresPagination(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/fond/issues/pages/1" {
			fmt.Fprintf(w, `<html><body>
				<a href="/fond/issues/123">Issue 1</a>
				<a href="/fond/issues/pages/2">Next page</a>
			</body></html>`)
		} else {
			http.NotFound(w, r)
		}
	}))
	defer ts.Close()

	urls := gatherIssuePages(ts.URL)
	if len(urls) != 1 {
		t.Fatalf("expected 1 issue URL (skip pagination links), got %d: %v", len(urls), urls)
	}
}
