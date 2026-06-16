.PHONY: build dev dev-frontend import clean test

build: web/dist
	cd web && npm run build
	go build -tags fts5 -o stella-web ./cmd/stella-web

dev:
	go run -tags fts5 ./cmd/stella-web --db stella.db --port 8080

dev-frontend:
	cd web && npm run dev

import:
	go run -tags fts5 ./cmd/import --source ../

test:
	go test -tags fts5 ./...

clean:
	rm -f stella-web
	rm -rf web/dist web/node_modules

web/dist:
	cd web && npm install && npm run build
