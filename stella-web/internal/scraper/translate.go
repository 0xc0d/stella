package scraper

import (
	"encoding/json"
	"fmt"
	"io"
	"net/url"
	"strings"
	"time"
)

func TranslateText(text, srcLang, tgtLang string) (string, error) {
	if len(text) == 0 {
		return "", nil
	}

	chunks := chunkText(text, 4000)
	var results []string

	for _, chunk := range chunks {
		params := url.Values{}
		params.Set("client", "gtx")
		params.Set("sl", srcLang)
		params.Set("tl", tgtLang)
		params.Set("dt", "t")
		params.Set("q", chunk)

		reqURL := "https://translate.googleapis.com/translate_a/single?" + params.Encode()
		resp, err := httpClient.Get(reqURL)
		if err != nil {
			return "", fmt.Errorf("http get: %w", err)
		}
		body, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil {
			return "", fmt.Errorf("read body: %w", err)
		}
		if resp.StatusCode != 200 {
			limit := 200
			if len(body) < limit {
				limit = len(body)
			}
			return "", fmt.Errorf("status %d: %s", resp.StatusCode, string(body[:limit]))
		}

		var raw []any
		if err := json.Unmarshal(body, &raw); err != nil {
			return "", fmt.Errorf("json parse: %w", err)
		}

		segments, ok := raw[0].([]any)
		if !ok {
			return "", fmt.Errorf("unexpected response format")
		}

		var translated strings.Builder
		for _, seg := range segments {
			arr, ok := seg.([]any)
			if !ok || len(arr) < 1 {
				continue
			}
			if s, ok := arr[0].(string); ok {
				translated.WriteString(s)
			}
		}
		results = append(results, translated.String())
		time.Sleep(500 * time.Millisecond)
	}

	return strings.Join(results, ""), nil
}

func chunkText(text string, maxBytes int) []string {
	if len(text) <= maxBytes {
		return []string{text}
	}
	var chunks []string
	for len(text) > 0 {
		end := maxBytes
		if end > len(text) {
			end = len(text)
		}
		for end > 0 && end < len(text) && text[end]>>6 == 2 {
			end--
		}
		if end < len(text) {
			idx := strings.LastIndex(text[:end], "\n")
			if idx > end/2 {
				end = idx + 1
			}
		}
		chunks = append(chunks, text[:end])
		text = text[end:]
	}
	return chunks
}
