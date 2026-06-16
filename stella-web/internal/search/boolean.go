package search

import (
	"fmt"
	"strings"
	"unicode"
)

type NodeType int

const (
	NodeTerm NodeType = iota
	NodeAnd
	NodeOr
)

type Node struct {
	Type  NodeType
	Term  string
	Left  *Node
	Right *Node
}

func Parse(input string) (*Node, error) {
	tokens := tokenize(input)
	if len(tokens) == 0 {
		return nil, fmt.Errorf("empty query")
	}
	p := &parser{tokens: tokens}
	node, err := p.parseOr()
	if err != nil {
		return nil, err
	}
	if p.pos < len(p.tokens) {
		return nil, fmt.Errorf("unexpected token: %s", p.tokens[p.pos])
	}
	return node, nil
}

// ToSQL converts a boolean expression tree to SQL WHERE conditions.
// Returns the SQL fragment and the list of arguments.
// The `col` parameter specifies which column(s) to search, e.g. "p.title" or "p.text".
func ToSQL(node *Node, cols []string) (string, []any) {
	if node == nil {
		return "1=1", nil
	}
	return nodeToSQL(node, cols)
}

func nodeToSQL(node *Node, cols []string) (string, []any) {
	switch node.Type {
	case NodeTerm:
		if len(cols) == 1 {
			return fmt.Sprintf("%s LIKE ?", cols[0]), []any{"%" + node.Term + "%"}
		}
		parts := make([]string, len(cols))
		args := make([]any, len(cols))
		for i, col := range cols {
			parts[i] = fmt.Sprintf("%s LIKE ?", col)
			args[i] = "%" + node.Term + "%"
		}
		return "(" + strings.Join(parts, " OR ") + ")", args
	case NodeAnd:
		leftSQL, leftArgs := nodeToSQL(node.Left, cols)
		rightSQL, rightArgs := nodeToSQL(node.Right, cols)
		return fmt.Sprintf("(%s AND %s)", leftSQL, rightSQL), append(leftArgs, rightArgs...)
	case NodeOr:
		leftSQL, leftArgs := nodeToSQL(node.Left, cols)
		rightSQL, rightArgs := nodeToSQL(node.Right, cols)
		return fmt.Sprintf("(%s OR %s)", leftSQL, rightSQL), append(leftArgs, rightArgs...)
	default:
		return "1=1", nil
	}
}

// ToFTS5 converts a boolean expression tree to an FTS5 MATCH query string.
func ToFTS5(node *Node) string {
	if node == nil {
		return ""
	}
	return nodeToFTS5(node)
}

func nodeToFTS5(node *Node) string {
	switch node.Type {
	case NodeTerm:
		term := strings.TrimSpace(node.Term)
		if strings.Contains(term, " ") {
			return `"` + term + `"`
		}
		return term
	case NodeAnd:
		return "(" + nodeToFTS5(node.Left) + " AND " + nodeToFTS5(node.Right) + ")"
	case NodeOr:
		return "(" + nodeToFTS5(node.Left) + " OR " + nodeToFTS5(node.Right) + ")"
	default:
		return ""
	}
}

type parser struct {
	tokens []string
	pos    int
}

func (p *parser) peek() string {
	if p.pos >= len(p.tokens) {
		return ""
	}
	return p.tokens[p.pos]
}

func (p *parser) consume() string {
	t := p.tokens[p.pos]
	p.pos++
	return t
}

func (p *parser) parseOr() (*Node, error) {
	left, err := p.parseAnd()
	if err != nil {
		return nil, err
	}
	for strings.ToUpper(p.peek()) == "OR" {
		p.consume()
		right, err := p.parseAnd()
		if err != nil {
			return nil, err
		}
		left = &Node{Type: NodeOr, Left: left, Right: right}
	}
	return left, nil
}

func (p *parser) parseAnd() (*Node, error) {
	left, err := p.parsePrimary()
	if err != nil {
		return nil, err
	}
	for {
		next := strings.ToUpper(p.peek())
		if next == "AND" {
			p.consume()
			right, err := p.parsePrimary()
			if err != nil {
				return nil, err
			}
			left = &Node{Type: NodeAnd, Left: left, Right: right}
		} else if next != "" && next != "OR" && next != ")" {
			// implicit AND: "Iran Gaza" = "Iran AND Gaza"
			right, err := p.parsePrimary()
			if err != nil {
				return nil, err
			}
			left = &Node{Type: NodeAnd, Left: left, Right: right}
		} else {
			break
		}
	}
	return left, nil
}

func (p *parser) parsePrimary() (*Node, error) {
	if p.peek() == "(" {
		p.consume()
		node, err := p.parseOr()
		if err != nil {
			return nil, err
		}
		if p.peek() != ")" {
			return nil, fmt.Errorf("expected ')', got '%s'", p.peek())
		}
		p.consume()
		return node, nil
	}
	if p.peek() == "" {
		return nil, fmt.Errorf("unexpected end of query")
	}
	tok := p.consume()
	if strings.ToUpper(tok) == "AND" || strings.ToUpper(tok) == "OR" {
		return nil, fmt.Errorf("unexpected operator: %s", tok)
	}
	return &Node{Type: NodeTerm, Term: tok}, nil
}

func tokenize(input string) []string {
	var tokens []string
	var current strings.Builder
	inQuote := false

	for _, r := range input {
		if r == '"' {
			inQuote = !inQuote
			continue
		}
		if inQuote {
			current.WriteRune(r)
			continue
		}
		if r == '(' || r == ')' {
			if current.Len() > 0 {
				tokens = append(tokens, current.String())
				current.Reset()
			}
			tokens = append(tokens, string(r))
			continue
		}
		if unicode.IsSpace(r) {
			if current.Len() > 0 {
				tokens = append(tokens, current.String())
				current.Reset()
			}
			continue
		}
		current.WriteRune(r)
	}
	if current.Len() > 0 {
		tokens = append(tokens, current.String())
	}
	return tokens
}
