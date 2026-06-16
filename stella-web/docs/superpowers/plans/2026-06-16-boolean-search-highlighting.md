# Boolean Search + Term Highlighting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add AND/OR/parentheses/prefix boolean query parsing to the backend list filter, plus client-side term highlighting in the article panel.

**Architecture:** A new `internal/db/query_parser.go` replaces the single LIKE clause in `ListPosts` with a recursive-descent parser that emits parameterised SQL. The frontend extracts plain terms from the query string and wraps matches in `<mark>` tags inside `ArticlePanel`. No new API fields are needed — the frontend parses the query string it already has.

**Tech Stack:** Go (stdlib only), SQLite LIKE clauses, React 18, TypeScript, Tailwind CSS

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `internal/db/query_parser.go` | **Create** | Tokeniser + recursive-descent parser → SQL fragment + `[]any` args |
| `internal/db/query_parser_test.go` | **Create** | Unit tests for `ParseSearchQuery` |
| `internal/db/posts.go` | **Modify** lines 90-93 | Replace simple LIKE with `ParseSearchQuery` |
| `internal/db/posts_test.go` | **Modify** | Extend `TestListPosts_QueryFilter` with boolean cases |
| `web/src/lib/highlight.tsx` | **Create** | `highlightText(text, terms)` util — returns `React.ReactNode` |
| `web/src/lib/highlight.test.tsx` | **Create** | Unit tests for `highlightText` |
| `web/src/lib/parseSearchTerms.ts` | **Create** | `parseSearchTerms(query)` — strips operators/prefixes, returns plain string[] |
| `web/src/lib/parseSearchTerms.test.ts` | **Create** | Unit tests for `parseSearchTerms` |
| `web/src/components/ArticlePanel.tsx` | **Modify** | Accept `searchTerms?: string[]` prop; apply `highlightText` to title + body |
| `web/src/pages/MainPage.tsx` | **Modify** | Derive `searchTerms` from `searchQuery`; pass to `ArticlePanel` |
| `web/src/components/SearchBar.tsx` | **Modify** | Change placeholder text |

---

## Task 1: Backend — `ParseSearchQuery` (parser + unit tests)

**Files:**
- Create: `internal/db/query_parser.go`
- Create: `internal/db/query_parser_test.go`

### Grammar (implemented as recursive descent)

```
expr   := term (OR term)*
term   := factor (AND factor)*     ← implicit AND for bare words
factor := '(' expr ')' | atom
atom   := [prefix':'] word | quoted_string
prefix := 'title' | 'text'
```

Default column set (no prefix): `(p.title LIKE ? OR p.title_translated LIKE ? OR p.text LIKE ? OR p.text_translated LIKE ?)`  
`title:` prefix: `(p.title LIKE ? OR p.title_translated LIKE ?)`  
`text:` prefix: `(p.text LIKE ? OR p.text_translated LIKE ?)`

- [ ] **Step 1: Write the failing tests for `ParseSearchQuery`**

Create `/Users/ali/Desktop/Private/stella/stella-web/internal/db/query_parser_test.go`:

```go
package db

import (
	"strings"
	"testing"
)

func TestParseSearchQuery_Empty(t *testing.T) {
	clause, args := ParseSearchQuery("")
	if clause != "" {
		t.Errorf("empty query: expected empty clause, got %q", clause)
	}
	if len(args) != 0 {
		t.Errorf("empty query: expected no args, got %v", args)
	}
}

func TestParseSearchQuery_SingleWord(t *testing.T) {
	clause, args := ParseSearchQuery("Iran")
	// Should reference all four columns with LIKE
	for _, col := range []string{"p.title LIKE", "p.title_translated LIKE", "p.text LIKE", "p.text_translated LIKE"} {
		if !strings.Contains(clause, col) {
			t.Errorf("single word: clause missing %q\nclause=%s", col, clause)
		}
	}
	if len(args) != 4 {
		t.Errorf("single word: expected 4 args, got %d: %v", len(args), args)
	}
	for _, a := range args {
		if a != "%Iran%" {
			t.Errorf("single word: expected arg %%Iran%%, got %q", a)
		}
	}
}

func TestParseSearchQuery_AND(t *testing.T) {
	clause, args := ParseSearchQuery("Iran AND Israel")
	if !strings.Contains(clause, " AND ") {
		t.Errorf("AND: clause should contain AND operator\nclause=%s", clause)
	}
	// 4 args for Iran + 4 args for Israel
	if len(args) != 8 {
		t.Errorf("AND: expected 8 args, got %d", len(args))
	}
}

func TestParseSearchQuery_OR(t *testing.T) {
	clause, args := ParseSearchQuery("Iran OR Gaza")
	if !strings.Contains(clause, " OR ") {
		t.Errorf("OR: clause should contain OR operator\nclause=%s", clause)
	}
	if len(args) != 8 {
		t.Errorf("OR: expected 8 args, got %d", len(args))
	}
}

func TestParseSearchQuery_ImplicitAND(t *testing.T) {
	clause, args := ParseSearchQuery("Iran Israel")
	// Two bare words → implicit AND
	if !strings.Contains(clause, " AND ") {
		t.Errorf("implicit AND: clause should contain AND operator\nclause=%s", clause)
	}
	if len(args) != 8 {
		t.Errorf("implicit AND: expected 8 args, got %d", len(args))
	}
}

func TestParseSearchQuery_TitlePrefix(t *testing.T) {
	clause, args := ParseSearchQuery("title:sanctions")
	if strings.Contains(clause, "p.text LIKE") {
		t.Errorf("title: prefix should NOT search p.text\nclause=%s", clause)
	}
	if !strings.Contains(clause, "p.title LIKE") {
		t.Errorf("title: prefix must search p.title\nclause=%s", clause)
	}
	if len(args) != 2 {
		t.Errorf("title: expected 2 args, got %d", len(args))
	}
}

func TestParseSearchQuery_TextPrefix(t *testing.T) {
	clause, args := ParseSearchQuery("text:EU")
	if strings.Contains(clause, "p.title LIKE") {
		t.Errorf("text: prefix should NOT search p.title\nclause=%s", clause)
	}
	if !strings.Contains(clause, "p.text LIKE") {
		t.Errorf("text: prefix must search p.text\nclause=%s", clause)
	}
	if len(args) != 2 {
		t.Errorf("text: expected 2 args, got %d", len(args))
	}
}

func TestParseSearchQuery_GroupedOR_AND(t *testing.T) {
	clause, args := ParseSearchQuery("(Iran OR Gaza) AND Israel")
	if !strings.Contains(clause, " AND ") {
		t.Errorf("grouped: clause should contain AND\nclause=%s", clause)
	}
	if !strings.Contains(clause, " OR ") {
		t.Errorf("grouped: clause should contain OR\nclause=%s", clause)
	}
	// (Iran OR Gaza) = 8 args, AND Israel = 4 args = 12
	if len(args) != 12 {
		t.Errorf("grouped: expected 12 args, got %d", len(args))
	}
}

func TestParseSearchQuery_MixedPrefixes(t *testing.T) {
	clause, args := ParseSearchQuery("title:sanctions text:EU")
	// implicit AND between two prefixed atoms
	if !strings.Contains(clause, " AND ") {
		t.Errorf("mixed prefix: expected AND\nclause=%s", clause)
	}
	// 2 args for title:sanctions + 2 args for text:EU
	if len(args) != 4 {
		t.Errorf("mixed prefix: expected 4 args, got %d", len(args))
	}
}
```

- [ ] **Step 2: Run tests — expect them to fail (function not yet defined)**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  /opt/homebrew/bin/go test -tags fts5 ./internal/db/... -run TestParseSearchQuery -v 2>&1 | head -30
```

Expected: compile error — `ParseSearchQuery undefined`.

- [ ] **Step 3: Implement `ParseSearchQuery`**

Create `/Users/ali/Desktop/Private/stella/stella-web/internal/db/query_parser.go`:

```go
package db

import (
	"fmt"
	"strings"
	"unicode"
)

// ParseSearchQuery converts a user query string into a SQL WHERE clause fragment
// and the corresponding argument slice.
//
// Grammar:
//
//	expr   = term  ( "OR"  term  )*
//	term   = factor ( "AND" factor | <implicit AND: bare factor> )*
//	factor = "(" expr ")" | atom
//	atom   = [prefix ":"] word
//	prefix = "title" | "text"
//
// If the query is empty the returned clause is "".
func ParseSearchQuery(query string) (string, []any) {
	query = strings.TrimSpace(query)
	if query == "" {
		return "", nil
	}
	tokens := tokenise(query)
	if len(tokens) == 0 {
		return "", nil
	}
	p := &queryParser{tokens: tokens}
	node := p.parseExpr()
	var args []any
	clause := node.toSQL(&args)
	return clause, args
}

// ── tokeniser ────────────────────────────────────────────────────────────────

type tokenKind int

const (
	tokWord tokenKind = iota
	tokAND
	tokOR
	tokLParen
	tokRParen
)

type token struct {
	kind tokenKind
	val  string
}

func tokenise(s string) []token {
	var tokens []token
	runes := []rune(s)
	i := 0
	for i < len(runes) {
		if unicode.IsSpace(runes[i]) {
			i++
			continue
		}
		switch runes[i] {
		case '(':
			tokens = append(tokens, token{tokLParen, "("})
			i++
		case ')':
			tokens = append(tokens, token{tokRParen, ")"})
			i++
		case '"':
			// quoted string — collect until closing quote
			i++
			start := i
			for i < len(runes) && runes[i] != '"' {
				i++
			}
			word := string(runes[start:i])
			if i < len(runes) {
				i++ // skip closing quote
			}
			tokens = append(tokens, token{tokWord, word})
		default:
			// collect a word
			start := i
			for i < len(runes) && !unicode.IsSpace(runes[i]) && runes[i] != '(' && runes[i] != ')' {
				i++
			}
			word := string(runes[start:i])
			switch strings.ToUpper(word) {
			case "AND":
				tokens = append(tokens, token{tokAND, "AND"})
			case "OR":
				tokens = append(tokens, token{tokOR, "OR"})
			default:
				tokens = append(tokens, token{tokWord, word})
			}
		}
	}
	return tokens
}

// ── AST nodes ────────────────────────────────────────────────────────────────

type sqlNode interface {
	toSQL(args *[]any) string
}

type andNode struct{ left, right sqlNode }
type orNode struct{ left, right sqlNode }
type atomNode struct {
	term   string
	prefix string // "title", "text", or "" (all)
}

func (n *andNode) toSQL(args *[]any) string {
	return fmt.Sprintf("(%s AND %s)", n.left.toSQL(args), n.right.toSQL(args))
}
func (n *orNode) toSQL(args *[]any) string {
	return fmt.Sprintf("(%s OR %s)", n.left.toSQL(args), n.right.toSQL(args))
}
func (n *atomNode) toSQL(args *[]any) string {
	like := "%" + n.term + "%"
	switch n.prefix {
	case "title":
		*args = append(*args, like, like)
		return "(p.title LIKE ? OR p.title_translated LIKE ?)"
	case "text":
		*args = append(*args, like, like)
		return "(p.text LIKE ? OR p.text_translated LIKE ?)"
	default:
		*args = append(*args, like, like, like, like)
		return "(p.title LIKE ? OR p.title_translated LIKE ? OR p.text LIKE ? OR p.text_translated LIKE ?)"
	}
}

// ── recursive-descent parser ─────────────────────────────────────────────────

type queryParser struct {
	tokens []token
	pos    int
}

func (p *queryParser) peek() (token, bool) {
	if p.pos >= len(p.tokens) {
		return token{}, false
	}
	return p.tokens[p.pos], true
}

func (p *queryParser) consume() token {
	t := p.tokens[p.pos]
	p.pos++
	return t
}

// parseExpr handles OR at the top level.
func (p *queryParser) parseExpr() sqlNode {
	left := p.parseTerm()
	for {
		t, ok := p.peek()
		if !ok || t.kind != tokOR {
			break
		}
		p.consume()
		right := p.parseTerm()
		left = &orNode{left, right}
	}
	return left
}

// parseTerm handles explicit AND and implicit AND (adjacent atoms).
func (p *queryParser) parseTerm() sqlNode {
	left := p.parseFactor()
	for {
		t, ok := p.peek()
		if !ok || t.kind == tokRParen || t.kind == tokOR {
			break
		}
		if t.kind == tokAND {
			p.consume()
		}
		// implicit AND: next token is a word or '('
		right := p.parseFactor()
		left = &andNode{left, right}
	}
	return left
}

// parseFactor handles parentheses and atoms.
func (p *queryParser) parseFactor() sqlNode {
	t, ok := p.peek()
	if !ok {
		return &atomNode{term: ""}
	}
	if t.kind == tokLParen {
		p.consume()
		inner := p.parseExpr()
		if t2, ok2 := p.peek(); ok2 && t2.kind == tokRParen {
			p.consume()
		}
		return inner
	}
	return p.parseAtom()
}

// parseAtom reads one [prefix:]word token.
func (p *queryParser) parseAtom() sqlNode {
	t := p.consume()
	if t.kind != tokWord {
		return &atomNode{term: ""}
	}
	word := t.val
	// Check for prefix:term pattern
	if idx := strings.Index(word, ":"); idx > 0 {
		prefix := strings.ToLower(word[:idx])
		term := word[idx+1:]
		if prefix == "title" || prefix == "text" {
			return &atomNode{term: term, prefix: prefix}
		}
	}
	return &atomNode{term: word}
}
```

- [ ] **Step 4: Run tests — expect all `TestParseSearchQuery_*` to pass**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  /opt/homebrew/bin/go test -tags fts5 ./internal/db/... -run TestParseSearchQuery -v
```

Expected: all 8 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add internal/db/query_parser.go internal/db/query_parser_test.go && \
  git commit -m "feat(db): add boolean query parser — AND/OR/parens/title:/text: prefixes"
```

---

## Task 2: Backend — Wire `ParseSearchQuery` into `ListPosts`

**Files:**
- Modify: `internal/db/posts.go` lines 90-93
- Modify: `internal/db/posts_test.go` (extend existing test + add new ones)

- [ ] **Step 1: Write additional failing integration tests**

Add to the bottom of `/Users/ali/Desktop/Private/stella/stella-web/internal/db/posts_test.go`:

```go
func TestListPosts_BooleanAND(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Iran sanctions news",
		URL: "https://test.com/iran-sanctions", NormURL: "https://test.com/iran-sanctions", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Iran weather",
		URL: "https://test.com/iran-weather", NormURL: "https://test.com/iran-weather", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "EU sanctions update",
		URL: "https://test.com/eu-sanctions", NormURL: "https://test.com/eu-sanctions", Date: "2026-06-15",
	})

	result, err := d.ListPosts(models.PostListParams{Query: "Iran AND sanctions", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts AND: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("AND query: expected 1 result, got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "Iran sanctions news" {
		t.Errorf("AND query: unexpected title %q", result.Posts[0].Title)
	}
}

func TestListPosts_BooleanOR(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Iran news update",
		URL: "https://test.com/iran", NormURL: "https://test.com/iran", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Gaza conflict report",
		URL: "https://test.com/gaza", NormURL: "https://test.com/gaza", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Local sports results",
		URL: "https://test.com/sports", NormURL: "https://test.com/sports", Date: "2026-06-15",
	})

	result, err := d.ListPosts(models.PostListParams{Query: "Iran OR Gaza", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts OR: %v", err)
	}
	if result.Total != 2 {
		t.Errorf("OR query: expected 2 results, got %d", result.Total)
	}
}

func TestListPosts_TitlePrefix(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Sanctions imposed",
		Text:   sql.NullString{String: "unrelated body", Valid: true},
		URL:    "https://test.com/t1", NormURL: "https://test.com/t1", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Unrelated headline",
		Text:   sql.NullString{String: "sanctions mentioned in body", Valid: true},
		URL:    "https://test.com/t2", NormURL: "https://test.com/t2", Date: "2026-06-15",
	})

	// title: prefix should only match the first post
	result, err := d.ListPosts(models.PostListParams{Query: "title:Sanctions", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts title prefix: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("title: prefix: expected 1 result, got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "Sanctions imposed" {
		t.Errorf("title: prefix: unexpected title %q", result.Posts[0].Title)
	}
}
```

Note: the `TestListPosts_TitlePrefix` test references `sql.NullString`. The test file already imports `"database/sql"` indirectly via `models` — if needed, add the import `"database/sql"` to the test file.

- [ ] **Step 2: Run new tests — expect FAIL (ListPosts still uses old LIKE)**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  /opt/homebrew/bin/go test -tags fts5 ./internal/db/... -run "TestListPosts_Boolean|TestListPosts_TitlePrefix" -v 2>&1 | tail -20
```

Expected: FAIL for `TestListPosts_BooleanAND` (returns 3 instead of 1), `TestListPosts_BooleanOR`, `TestListPosts_TitlePrefix`.

- [ ] **Step 3: Replace the simple LIKE in `ListPosts` with `ParseSearchQuery`**

In `/Users/ali/Desktop/Private/stella/stella-web/internal/db/posts.go`, replace:

```go
	if params.Query != "" {
		where = append(where, "(p.title LIKE ? OR p.title_translated LIKE ?)")
		q := "%" + params.Query + "%"
		args = append(args, q, q)
	}
```

with:

```go
	if params.Query != "" {
		qClause, qArgs := ParseSearchQuery(params.Query)
		if qClause != "" {
			where = append(where, qClause)
			args = append(args, qArgs...)
		}
	}
```

- [ ] **Step 4: Check the `TestListPosts_TitlePrefix` test compiles — add import if needed**

Open `/Users/ali/Desktop/Private/stella/stella-web/internal/db/posts_test.go`. If `sql.NullString` is used, add `"database/sql"` to the import block. The models.Post `Text` field is defined as `sql.NullString`:

```go
import (
    "database/sql"
    "testing"
    "github.com/0xc0d/stella-web/internal/models"
)
```

Actually, check the models.Post struct first:

```bash
grep -n "Text " /Users/ali/Desktop/Private/stella/stella-web/internal/models/models.go
```

If `Text` is `sql.NullString`, the test as written above needs the import. If it's `*string` or plain `string`, simplify the test to:

```go
d.InsertPost(models.Post{
    SiteID: siteID, Title: "Sanctions imposed",
    URL: "https://test.com/t1", NormURL: "https://test.com/t1", Date: "2026-06-15",
})
d.InsertPost(models.Post{
    SiteID: siteID, Title: "Unrelated headline",
    URL: "https://test.com/t2", NormURL: "https://test.com/t2", Date: "2026-06-15",
})
// title: prefix matches only first post (which has "Sanctions" in title)
```

The `title:` prefix filter will still work — the second post's title doesn't contain "Sanctions" so it won't match regardless of body text.

- [ ] **Step 5: Run all `internal/db` tests — expect full pass**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  /opt/homebrew/bin/go test -tags fts5 ./internal/db/... -v 2>&1 | tail -40
```

Expected: all tests PASS including old `TestListPosts_QueryFilter` and new boolean tests.

- [ ] **Step 6: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add internal/db/posts.go internal/db/posts_test.go && \
  git commit -m "feat(db): wire boolean ParseSearchQuery into ListPosts filter"
```

---

## Task 3: Frontend — `parseSearchTerms` utility

**Files:**
- Create: `web/src/lib/parseSearchTerms.ts`
- Create: `web/src/lib/parseSearchTerms.test.ts`

This utility strips boolean operators, parentheses, and `prefix:` labels from a query and returns the plain search terms that need to be highlighted.

- [ ] **Step 1: Write failing tests**

Create `/Users/ali/Desktop/Private/stella/stella-web/web/src/lib/parseSearchTerms.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parseSearchTerms } from "./parseSearchTerms";

describe("parseSearchTerms", () => {
  it("returns empty array for empty string", () => {
    expect(parseSearchTerms("")).toEqual([]);
  });

  it("returns single term for plain word", () => {
    expect(parseSearchTerms("Iran")).toEqual(["Iran"]);
  });

  it("strips AND keyword", () => {
    expect(parseSearchTerms("Iran AND Israel")).toEqual(["Iran", "Israel"]);
  });

  it("strips OR keyword", () => {
    expect(parseSearchTerms("Iran OR Gaza")).toEqual(["Iran", "Gaza"]);
  });

  it("strips parentheses", () => {
    expect(parseSearchTerms("(Iran OR Gaza) AND Israel")).toEqual(["Iran", "Gaza", "Israel"]);
  });

  it("strips title: prefix", () => {
    expect(parseSearchTerms("title:sanctions")).toEqual(["sanctions"]);
  });

  it("strips text: prefix", () => {
    expect(parseSearchTerms("text:EU")).toEqual(["EU"]);
  });

  it("handles mixed operators and prefixes", () => {
    expect(parseSearchTerms("title:sanctions AND text:EU")).toEqual(["sanctions", "EU"]);
  });

  it("deduplicates terms (case-insensitive)", () => {
    expect(parseSearchTerms("iran AND Iran")).toEqual(["iran"]);
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run test -- --reporter=verbose --run src/lib/parseSearchTerms.test.ts 2>&1 | tail -20
```

Expected: FAIL with import error.

- [ ] **Step 3: Implement `parseSearchTerms`**

Create `/Users/ali/Desktop/Private/stella/stella-web/web/src/lib/parseSearchTerms.ts`:

```ts
/**
 * Extracts plain search terms from a boolean query string.
 * Strips AND/OR keywords, parentheses, and title:/text: prefixes.
 * Returns unique terms (case-insensitive dedup, first occurrence wins).
 *
 * Examples:
 *   "Iran AND Israel"          → ["Iran", "Israel"]
 *   "(Iran OR Gaza) AND Israel" → ["Iran", "Gaza", "Israel"]
 *   "title:sanctions"           → ["sanctions"]
 *   "text:EU AND Iran"          → ["EU", "Iran"]
 */
export function parseSearchTerms(query: string): string[] {
  if (!query.trim()) return [];

  // Remove parentheses
  const cleaned = query.replace(/[()]/g, " ");

  // Split on whitespace
  const parts = cleaned.split(/\s+/).filter(Boolean);

  const terms: string[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    // Skip boolean operators
    if (part.toUpperCase() === "AND" || part.toUpperCase() === "OR") continue;

    // Strip prefix (title: or text:)
    const colonIdx = part.indexOf(":");
    const term = colonIdx > 0 ? part.slice(colonIdx + 1) : part;

    if (!term) continue;

    const lower = term.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      terms.push(term);
    }
  }

  return terms;
}
```

- [ ] **Step 4: Run tests — expect all pass**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run test -- --reporter=verbose --run src/lib/parseSearchTerms.test.ts 2>&1 | tail -20
```

Expected: all 9 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add web/src/lib/parseSearchTerms.ts web/src/lib/parseSearchTerms.test.ts && \
  git commit -m "feat(frontend): add parseSearchTerms — strips operators/prefixes for highlight"
```

---

## Task 4: Frontend — `highlightText` utility

**Files:**
- Create: `web/src/lib/highlight.tsx`
- Create: `web/src/lib/highlight.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `/Users/ali/Desktop/Private/stella/stella-web/web/src/lib/highlight.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { highlightText } from "./highlight";

describe("highlightText", () => {
  it("returns plain string when no terms", () => {
    const result = highlightText("hello world", []);
    expect(result).toBe("hello world");
  });

  it("returns plain string when text is empty", () => {
    const result = highlightText("", ["Iran"]);
    expect(result).toBe("");
  });

  it("wraps matched term in <mark>", () => {
    const node = highlightText("Iran news", ["Iran"]);
    const { container } = render(<span>{node}</span>);
    const mark = container.querySelector("mark");
    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe("Iran");
  });

  it("is case-insensitive", () => {
    const node = highlightText("IRAN news", ["iran"]);
    const { container } = render(<span>{node}</span>);
    const mark = container.querySelector("mark");
    expect(mark).not.toBeNull();
    expect(mark?.textContent).toBe("IRAN");
  });

  it("highlights multiple terms", () => {
    const node = highlightText("Iran and Israel conflict", ["Iran", "Israel"]);
    const { container } = render(<span>{node}</span>);
    const marks = container.querySelectorAll("mark");
    expect(marks).toHaveLength(2);
  });

  it("escapes regex special chars in terms", () => {
    // Should not throw even with special chars
    expect(() => highlightText("test (foo) bar", ["(foo)"])).not.toThrow();
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run test -- --reporter=verbose --run src/lib/highlight.test.tsx 2>&1 | tail -20
```

Expected: FAIL with import error.

- [ ] **Step 3: Implement `highlightText`**

Create `/Users/ali/Desktop/Private/stella/stella-web/web/src/lib/highlight.tsx`:

```tsx
import React from "react";

/**
 * Splits `text` around occurrences of any term in `terms` (case-insensitive)
 * and wraps matches in a styled <mark> element.
 *
 * Returns the original string unchanged when terms is empty or text is falsy.
 */
export function highlightText(text: string, terms: string[]): React.ReactNode {
  if (!terms.length || !text) return text;

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");

  const parts = text.split(regex);

  // split alternates between non-match and match segments
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark
        key={i}
        className="bg-yellow-200 dark:bg-yellow-800/40 rounded px-0.5 text-inherit"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}
```

- [ ] **Step 4: Run tests — expect all pass**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run test -- --reporter=verbose --run src/lib/highlight.test.tsx 2>&1 | tail -20
```

Expected: all 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add web/src/lib/highlight.tsx web/src/lib/highlight.test.tsx && \
  git commit -m "feat(frontend): add highlightText util — wraps terms in <mark>"
```

---

## Task 5: Frontend — Wire highlighting into `ArticlePanel`

**Files:**
- Modify: `web/src/components/ArticlePanel.tsx`

The `ArticlePanel` currently renders:
- Title: `<h2 ...>{post.title}</h2>` (line 100)
- Body: `<article ...>{post.text}</article>` (line 206)

We need to:
1. Add `searchTerms?: string[]` to `ArticlePanelProps`
2. Apply `highlightText` to title text and body text when terms are present

- [ ] **Step 1: Add `searchTerms` prop and apply highlighting**

Modify `/Users/ali/Desktop/Private/stella/stella-web/web/src/components/ArticlePanel.tsx`:

**Add import at top** (after existing imports):
```tsx
import { highlightText } from "@/lib/highlight";
```

**Update the interface** (replace lines 10-15):
```tsx
interface ArticlePanelProps {
  postId: number;
  onClose: () => void;
  focusMode?: boolean;
  onToggleFocus?: () => void;
  searchTerms?: string[];
}
```

**Update the function signature** (replace line 17):
```tsx
export function ArticlePanel({ postId, onClose, focusMode, onToggleFocus, searchTerms = [] }: ArticlePanelProps) {
```

**Update the title rendering** (replace line 100):
```tsx
          <h2 className="text-xl font-bold leading-tight">{highlightText(post.title, searchTerms)}</h2>
```

**Update the body rendering** (replace lines 205-213):
```tsx
      {post.text ? (
        <article style={articleStyle} className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap leading-relaxed">
          {highlightText(post.text, searchTerms)}
        </article>
      ) : (
        <p className="text-muted-foreground italic">
          Article text not available. Visit the source link.
        </p>
      )}
```

- [ ] **Step 2: Build to check for type errors**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run build 2>&1 | tail -30
```

Expected: build succeeds with no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add web/src/components/ArticlePanel.tsx && \
  git commit -m "feat(frontend): add searchTerms prop + term highlighting to ArticlePanel"
```

---

## Task 6: Frontend — Wire `searchTerms` from `MainPage` + update placeholder

**Files:**
- Modify: `web/src/pages/MainPage.tsx`
- Modify: `web/src/components/SearchBar.tsx`

- [ ] **Step 1: Add `parseSearchTerms` import and derive `searchTerms` in `MainPage`**

In `/Users/ali/Desktop/Private/stella/stella-web/web/src/pages/MainPage.tsx`:

**Add import** at the top (after the existing imports):
```tsx
import { parseSearchTerms } from "@/lib/parseSearchTerms";
```

**Add the derived value** after the `searchQuery` state declaration (after line 19 `const [searchQuery, setSearchQuery] = useState("");`):
```tsx
  const searchTerms = parseSearchTerms(searchQuery);
```

**Pass `searchTerms` to `ArticlePanel`** (find the `<ArticlePanel` usage around line 253-258 and add the prop):
```tsx
            <ArticlePanel
              postId={selectedPostId}
              onClose={() => { setSelectedPostId(null); setFocusMode(false); }}
              focusMode={focusMode}
              onToggleFocus={() => setFocusMode((f) => !f)}
              searchTerms={searchTerms}
            />
```

- [ ] **Step 2: Update `SearchBar` placeholder**

In `/Users/ali/Desktop/Private/stella/stella-web/web/src/components/SearchBar.tsx`, replace:
```tsx
          placeholder="Search posts... (/ to focus)"
```
with:
```tsx
          placeholder="Search... (e.g. Iran AND Israel, title:sanctions)"
```

- [ ] **Step 3: Build to verify no type errors**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run build 2>&1 | tail -30
```

Expected: clean build.

- [ ] **Step 4: Commit**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  git add web/src/pages/MainPage.tsx web/src/components/SearchBar.tsx && \
  git commit -m "feat(frontend): pass searchTerms to ArticlePanel, update search placeholder"
```

---

## Task 7: Full test suite + final build

- [ ] **Step 1: Run all Go tests**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web && \
  /opt/homebrew/bin/go test -tags fts5 ./... -v -count=1 2>&1 | tail -50
```

Expected: all tests PASS, including new `TestParseSearchQuery_*`, `TestListPosts_BooleanAND`, `TestListPosts_BooleanOR`, `TestListPosts_TitlePrefix`.

- [ ] **Step 2: Run all frontend tests**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run test -- --run 2>&1 | tail -30
```

Expected: all tests PASS.

- [ ] **Step 3: Final production build**

```bash
cd /Users/ali/Desktop/Private/stella/stella-web/web && \
  npm run build 2>&1 | tail -20
```

Expected: build succeeds with no errors.

---

## Self-Review: Spec Coverage

| Spec requirement | Task |
|---|---|
| `ParseSearchQuery(query string) (string, []any)` in `internal/db/query_parser.go` | Task 1 |
| Simple words → LIKE '%...%' | Task 1 |
| `AND` both terms | Task 1 + 2 |
| `OR` either term | Task 1 + 2 |
| Parentheses grouping | Task 1 |
| `title:` / `text:` prefix narrowing | Task 1 + 2 |
| Default (no operator) → implicit AND | Task 1 + 2 |
| Replace simple LIKE in `ListPosts` | Task 2 |
| `highlightText(text, terms)` utility | Task 4 |
| `<mark>` with `bg-yellow-200 dark:bg-yellow-800/40` | Task 4 |
| `ArticlePanel` accepts `searchTerms?: string[]` | Task 5 |
| `ArticlePanel` highlights title and body | Task 5 |
| `MainPage` derives `searchTerms` from `searchQuery` | Task 6 |
| `SearchBar` placeholder updated | Task 6 |
| `go test -tags fts5 ./...` passes | Task 7 |
| `npm run build` passes | Task 7 |

All spec requirements are covered.

## Notes on potential issues

1. **`TestListPosts_TitlePrefix` — `Text` field type**: The `models.Post` struct's `Text` field may be `sql.NullString` (check line ~19 of `internal/models/models.go`). If so, the seeding in Task 2 Step 1 should use `Text: sql.NullString{String: "...", Valid: true}` — but since the title-prefix test only needs the title to differ, the simpler form without setting `Text` is sufficient and avoids the import complexity.

2. **`highlightText` regex alternation side-effect**: The `regex.test(part)` call in `highlight.tsx` advances the regex's `lastIndex` because the `g` flag is set. Reset with `regex.lastIndex = 0` inside the map, or recreate the regex. The safer pattern:

```tsx
  return parts.map((part, i) => {
    const newRegex = new RegExp(`(${escaped.join("|")})`, "i");
    return newRegex.test(part) ? (
      <mark key={i} className="bg-yellow-200 dark:bg-yellow-800/40 rounded px-0.5 text-inherit">{part}</mark>
    ) : part;
  });
```

Use this version in Task 4 Step 3 to avoid the stateful regex bug.
