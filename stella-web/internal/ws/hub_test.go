package ws

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestNewHub(t *testing.T) {
	h := NewHub()
	if h == nil {
		t.Fatal("NewHub() returned nil")
	}
	if h.clients == nil {
		t.Fatal("clients map is nil")
	}
	if len(h.clients) != 0 {
		t.Errorf("expected 0 clients, got %d", len(h.clients))
	}
}

func TestBroadcastNoClients(t *testing.T) {
	h := NewHub()
	// Should not panic
	h.Broadcast(Event{Type: "test", Data: "hello"})
}

func TestHandleWSAndBroadcast(t *testing.T) {
	h := NewHub()

	// Start an httptest server with the hub's HandleWS
	srv := httptest.NewServer(http.HandlerFunc(h.HandleWS))
	defer srv.Close()

	// Convert http:// URL to ws://
	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/"

	// Connect a websocket client
	conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.Close()

	// Give the server goroutine time to register the client
	time.Sleep(50 * time.Millisecond)

	// Verify client is registered
	h.mu.RLock()
	clientCount := len(h.clients)
	h.mu.RUnlock()
	if clientCount != 1 {
		t.Fatalf("expected 1 client, got %d", clientCount)
	}

	// Broadcast an event
	h.Broadcast(Event{Type: "scrape_complete", Data: map[string]string{"site": "test"}})

	// Read the message from the client
	conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	_, msg, err := conn.ReadMessage()
	if err != nil {
		t.Fatalf("read: %v", err)
	}

	var evt Event
	if err := json.Unmarshal(msg, &evt); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if evt.Type != "scrape_complete" {
		t.Errorf("expected type 'scrape_complete', got %q", evt.Type)
	}

	// Close the client connection
	conn.Close()

	// Give the server time to clean up
	time.Sleep(50 * time.Millisecond)

	// Verify client is removed
	h.mu.RLock()
	clientCount = len(h.clients)
	h.mu.RUnlock()
	if clientCount != 0 {
		t.Errorf("expected 0 clients after close, got %d", clientCount)
	}
}

func TestMultipleClients(t *testing.T) {
	h := NewHub()
	srv := httptest.NewServer(http.HandlerFunc(h.HandleWS))
	defer srv.Close()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/"

	// Connect two clients
	conn1, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial conn1: %v", err)
	}
	defer conn1.Close()

	conn2, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial conn2: %v", err)
	}
	defer conn2.Close()

	time.Sleep(50 * time.Millisecond)

	h.mu.RLock()
	clientCount := len(h.clients)
	h.mu.RUnlock()
	if clientCount != 2 {
		t.Fatalf("expected 2 clients, got %d", clientCount)
	}

	// Broadcast and verify both clients receive it
	h.Broadcast(Event{Type: "new_posts", Data: map[string]int{"count": 5}})

	for i, conn := range []*websocket.Conn{conn1, conn2} {
		conn.SetReadDeadline(time.Now().Add(2 * time.Second))
		_, msg, err := conn.ReadMessage()
		if err != nil {
			t.Fatalf("client %d read: %v", i+1, err)
		}
		var evt Event
		json.Unmarshal(msg, &evt)
		if evt.Type != "new_posts" {
			t.Errorf("client %d: expected type 'new_posts', got %q", i+1, evt.Type)
		}
	}
}
