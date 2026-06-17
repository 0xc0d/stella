package scraper

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/PuerkitoBio/goquery"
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

// --- parseYakovlevDoc tests ---

func docFromHTML(html string) *goquery.Document {
	doc, err := goquery.NewDocumentFromReader(strings.NewReader(html))
	if err != nil {
		panic(err)
	}
	return doc
}

const yakovlevFullHTML = `<html>
<head><title>Архив Александра Н. Яковлева - Запись беседы посла СССР</title></head>
<body>
<span class="DocumentNumber">Документ № 8</span>
<h4>Title with <a href="javascript:showRemark(72448)"><sup>1</sup></a> footnote</h4>
<span class="Data">03.03.1949</span>
<div class="DocumentContentDiv">
Секретно
<p>First paragraph about diplomacy.</p>
<p>Second paragraph with a <a href="javascript:showRemark(72449)"><sup>2</sup></a> remark.</p>
<p>Посол СССР в США</p>
<p>А. ПАНЮШКИН</p>
<p>АВП РФ. Ф. 07. Оп. 22. П. 40. Д. 316. Л. 12—13. Подлинник.</p>
<br>
<a href="javascript:history.back();">Назад</a>
</div>
</body>
</html>`

func TestParseYakovlevDoc_FullPage(t *testing.T) {
	doc := docFromHTML(yakovlevFullHTML)
	result := parseYakovlevDoc(doc, "https://www.alexanderyakovlev.org/fond/issues-doc/71620")

	if result.title != "Запись беседы посла СССР" {
		t.Errorf("title = %q, want %q", result.title, "Запись беседы посла СССР")
	}
	if result.docNum != "8" {
		t.Errorf("docNum = %q, want %q", result.docNum, "8")
	}
	if result.date != "03.03.1949" {
		t.Errorf("date = %q, want %q", result.date, "03.03.1949")
	}
	if !strings.Contains(result.body, "First paragraph about diplomacy.") {
		t.Error("body missing first paragraph")
	}
	if !strings.Contains(result.body, "Second paragraph") {
		t.Error("body missing second paragraph")
	}
	if strings.Contains(result.body, "Назад") {
		t.Error("body should NOT contain 'Назад' back link")
	}
}

func TestParseYakovlevDoc_ExcludesBackLink(t *testing.T) {
	html := `<html><head><title>Архив Александра Н. Яковлева - Test</title></head><body>
<div class="DocumentContentDiv">
<p>Document text here.</p>
<br>
<a href="javascript:history.back();">Назад</a>
</div></body></html>`
	doc := docFromHTML(html)
	result := parseYakovlevDoc(doc, "https://example.com/doc/1")

	if strings.Contains(result.body, "Назад") {
		t.Error("body contains 'Назад' — back link should be excluded")
	}
	if !strings.Contains(result.body, "Document text here.") {
		t.Error("body missing actual content")
	}
}

func TestParseYakovlevDoc_ParagraphsJoinedWithDoubleNewline(t *testing.T) {
	html := `<html><head><title>Архив Александра Н. Яковлева - Test</title></head><body>
<div class="DocumentContentDiv">
<p>Paragraph one.</p>
<p>Paragraph two.</p>
<p>Paragraph three.</p>
</div></body></html>`
	doc := docFromHTML(html)
	result := parseYakovlevDoc(doc, "https://example.com/doc/1")

	if !strings.Contains(result.body, "Paragraph one.\n\nParagraph two.\n\nParagraph three.") {
		t.Errorf("paragraphs not joined properly: %q", result.body)
	}
}

func TestParseYakovlevDoc_InlineTextCollapsed(t *testing.T) {
	html := `<html><head><title>Архив Александра Н. Яковлева - Test</title></head><body>
<div class="DocumentContentDiv">
<p>
  This text has
  line breaks within
  the same paragraph.
</p>
</div></body></html>`
	doc := docFromHTML(html)
	result := parseYakovlevDoc(doc, "https://example.com/doc/1")

	if strings.Contains(result.body, "\n") {
		t.Errorf("single paragraph should not have newlines: %q", result.body)
	}
	if !strings.Contains(result.body, "This text has line breaks within the same paragraph.") {
		t.Errorf("whitespace not collapsed: %q", result.body)
	}
}

func TestParseYakovlevDoc_RemarkMarkers(t *testing.T) {
	html := `<html><head><title>Архив Александра Н. Яковлева - Test</title></head><body>
<div class="DocumentContentDiv">
<p>Text with <a href="javascript:showRemark(100)"><sup>1</sup></a> a remark.</p>
</div></body></html>`
	doc := docFromHTML(html)
	result := parseYakovlevDoc(doc, "https://example.com/doc/1")

	if !strings.Contains(result.body, "[1]") {
		t.Errorf("remark marker [1] missing from body: %q", result.body)
	}
}

func TestParseYakovlevDoc_NoContentDiv(t *testing.T) {
	html := `<html><head><title>Архив Александра Н. Яковлева - Test</title></head><body>
<div class="SomethingElse"><p>Content</p></div>
</body></html>`
	doc := docFromHTML(html)
	result := parseYakovlevDoc(doc, "https://example.com/doc/1")

	if result.body != "" {
		t.Errorf("body should be empty when no DocumentContentDiv, got %q", result.body)
	}
}

// --- cleanInlineText tests ---

func TestCleanInlineText(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  string
	}{
		{"collapses spaces", "hello    world", "hello world"},
		{"replaces newlines with space", "hello\nworld", "hello world"},
		{"replaces tabs", "hello\tworld", "hello world"},
		{"trims", "  hello  ", "hello"},
		{"mixed whitespace", "  hello\n\t  world  \n ", "hello world"},
		{"carriage return", "hello\r\nworld", "hello world"},
		{"empty string", "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := cleanInlineText(tt.input)
			if got != tt.want {
				t.Errorf("cleanInlineText(%q) = %q, want %q", tt.input, got, tt.want)
			}
		})
	}
}

// --- extractParagraphText tests ---

func TestExtractParagraphText(t *testing.T) {
	html := `<p>Normal text with <em>emphasis</em> and <b>bold</b>.</p>`
	doc := docFromHTML(html)
	p := doc.Find("p")
	got := extractParagraphText(p)
	if got != "Normal text with emphasis and bold." {
		t.Errorf("got %q", got)
	}
}

func TestExtractParagraphText_RemarkLink(t *testing.T) {
	html := `<p>Text<a href="javascript:showRemark(100)"><sup>1</sup></a> more.</p>`
	doc := docFromHTML(html)
	p := doc.Find("p")
	got := extractParagraphText(p)
	if !strings.Contains(got, "[1]") {
		t.Errorf("should contain [1] marker, got %q", got)
	}
}

func TestExtractParagraphText_CollapseWhitespace(t *testing.T) {
	html := `<p>
      Line one
      continues here
      and here.
    </p>`
	doc := docFromHTML(html)
	p := doc.Find("p")
	got := extractParagraphText(p)
	if strings.Contains(got, "\n") {
		t.Errorf("should not contain newlines, got %q", got)
	}
	if !strings.Contains(got, "Line one continues here and here.") {
		t.Errorf("whitespace not collapsed: %q", got)
	}
}

// --- collectRemarkIDs tests ---

func TestCollectRemarkIDs(t *testing.T) {
	html := `<div>
		<a href="javascript:showRemark(72448)"><sup>1</sup></a>
		<a href="javascript:showRemark(72449)"><sup>2</sup></a>
		<a href="javascript:showRemark(72448)"><sup>1</sup></a>
		<a href="/other/link">Not a remark</a>
	</div>`
	doc := docFromHTML(html)
	ids := collectRemarkIDs(doc.Find("div"))

	if len(ids) != 2 {
		t.Fatalf("expected 2 unique IDs, got %d: %v", len(ids), ids)
	}
	if ids[0] != "72448" || ids[1] != "72449" {
		t.Errorf("ids = %v, want [72448, 72449]", ids)
	}
}

func TestCollectRemarkIDs_Empty(t *testing.T) {
	html := `<div><a href="/normal">Link</a></div>`
	doc := docFromHTML(html)
	ids := collectRemarkIDs(doc.Find("div"))
	if len(ids) != 0 {
		t.Errorf("expected 0 IDs, got %v", ids)
	}
}

// --- fetchRemarks tests ---

func TestFetchRemarks(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/fond/issues-doc/remark/100":
			fmt.Fprintf(w, `<html><body><span class="Remark">First remark text.</span></body></html>`)
		case "/fond/issues-doc/remark/200":
			fmt.Fprintf(w, `<html><body><span class="Remark">Second remark text.</span></body></html>`)
		default:
			http.NotFound(w, r)
		}
	}))
	defer ts.Close()

	result := fetchRemarks([]string{"100", "200"}, ts.URL)
	if !strings.Contains(result, "First remark text.") {
		t.Error("missing first remark")
	}
	if !strings.Contains(result, "Second remark text.") {
		t.Error("missing second remark")
	}
}

func TestFetchRemarks_CleanWhitespace(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html><body><span class="Remark">  Remark with
		extra   whitespace  </span></body></html>`)
	}))
	defer ts.Close()

	result := fetchRemarks([]string{"1"}, ts.URL)
	if strings.Contains(result, "\n") || strings.Contains(result, "\t") {
		t.Errorf("remark should have collapsed whitespace: %q", result)
	}
	if result != "Remark with extra whitespace" {
		t.Errorf("got %q", result)
	}
}

func TestFetchRemarks_Empty(t *testing.T) {
	result := fetchRemarks([]string{}, "https://example.com")
	if result != "" {
		t.Errorf("expected empty, got %q", result)
	}
}

// --- parseDocDate tests ---

func TestParseDocDate(t *testing.T) {
	tests := []struct {
		input string
		want  string
	}{
		{"03.03.1949", "1949-03-03"},
		{"15.12.2001", "2001-12-15"},
		{"1.1.1917", "1917-01-01"},
		{"  03.03.1949  ", "1949-03-03"},
		{"no date here", ""},
		{"", ""},
	}
	for _, tt := range tests {
		t.Run(tt.input, func(t *testing.T) {
			got := parseDocDate(tt.input)
			if got != tt.want {
				t.Errorf("parseDocDate(%q) = %q, want %q", tt.input, got, tt.want)
			}
		})
	}
}

// --- extractDateFromDoc tests ---

func TestExtractDateFromDoc(t *testing.T) {
	tests := []struct {
		name string
		text string
		want string
	}{
		{"DD.MM.YYYY", "Document dated 03.03.1949 about events", "1949-03-03"},
		{"DD/MM/YYYY", "Dated 15/06/1953 in Moscow", "1953-06-15"},
		{"Russian spelled", "11 июня 1949 г.", "1949-06-11"},
		{"Russian January", "5 января 1920 г.", "1920-01-05"},
		{"Russian December", "25 декабря 1991 events", "1991-12-25"},
		{"year only fallback", "Events in 1953 were significant", "1953-01-01"},
		{"no date", "No date information at all", "1950-01-01"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := extractDateFromDoc(tt.text)
			if got != tt.want {
				t.Errorf("extractDateFromDoc(%q) = %q, want %q", tt.text, got, tt.want)
			}
		})
	}
}

// --- extractBaseURL tests ---

func TestExtractBaseURL(t *testing.T) {
	tests := []struct {
		input string
		want  string
	}{
		{"https://www.alexanderyakovlev.org/fond/issues-doc/71620", "https://www.alexanderyakovlev.org"},
		{"http://localhost:8080/path/to/thing", "http://localhost:8080"},
		{"https://example.com", "https://example.com"},
	}
	for _, tt := range tests {
		t.Run(tt.input, func(t *testing.T) {
			got := extractBaseURL(tt.input)
			if got != tt.want {
				t.Errorf("extractBaseURL(%q) = %q, want %q", tt.input, got, tt.want)
			}
		})
	}
}

// --- scrapeDocPageFull integration test with httptest ---

func TestScrapeDocPageFull_Integration(t *testing.T) {
	remarkServed := false
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/fond/issues-doc/123":
			fmt.Fprintf(w, `<html>
<head><title>Архив Александра Н. Яковлева - Test Document Title</title></head>
<body>
<span class="DocumentNumber">Документ № 42</span>
<span class="Data">15.06.1949</span>
<div class="DocumentContentDiv">
<p>First paragraph of the document.</p>
<p>Second paragraph with <a href="javascript:showRemark(999)"><sup>1</sup></a> a remark reference.</p>
<p>АВП РФ. Ф. 07. Оп. 22.</p>
<br>
<a href="javascript:history.back();">Назад</a>
</div>
</body></html>`)
		case "/fond/issues-doc/remark/999":
			remarkServed = true
			fmt.Fprintf(w, `<html><body><span class="Remark">This is remark number one explaining context.</span></body></html>`)
		default:
			http.NotFound(w, r)
		}
	}))
	defer ts.Close()

	title, body, date := scrapeDocPageFull(ts.URL + "/fond/issues-doc/123")

	if !strings.HasPrefix(title, "Док. №42") {
		t.Errorf("title should start with doc number, got %q", title)
	}
	if !strings.Contains(title, "Test Document Title") {
		t.Errorf("title should contain doc title, got %q", title)
	}
	if date != "1949-06-15" {
		t.Errorf("date = %q, want 1949-06-15", date)
	}
	if !strings.Contains(body, "First paragraph") {
		t.Error("body missing first paragraph")
	}
	if !strings.Contains(body, "[1]") {
		t.Error("body missing remark marker [1]")
	}
	if strings.Contains(body, "Назад") {
		t.Error("body should not contain back link")
	}
	if !strings.Contains(body, "---") {
		t.Error("body should contain --- separator for remarks")
	}
	if !remarkServed {
		t.Error("remark endpoint was never called")
	}
	if !strings.Contains(body, "This is remark number one") {
		t.Error("body should contain fetched remark text")
	}
}

func TestScrapeDocPageFull_404(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.NotFound(w, r)
	}))
	defer ts.Close()

	title, body, date := scrapeDocPageFull(ts.URL + "/doc/1")
	if title != "" || body != "" || date != "" {
		t.Errorf("expected empty for 404, got title=%q body=%q date=%q", title, body, date)
	}
}

// --- scrapeDocPage backward compat test ---

func TestScrapeDocPage_BackwardCompat(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, `<html>
<head><title>Архив Александра Н. Яковлева - Test Document</title></head>
<body>
<span class="DocumentNumber">Документ № 5</span>
<div class="DocumentContentDiv">
<p>Some document text here.</p>
</div>
</body></html>`)
	}))
	defer ts.Close()

	title, text := scrapeDocPage(ts.URL)
	if !strings.HasPrefix(title, "Док. №5") {
		t.Errorf("title = %q, want prefix 'Док. №5'", title)
	}
	if text == "" {
		t.Error("text should not be empty")
	}
}
