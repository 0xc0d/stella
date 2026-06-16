.PHONY: build dev dev-frontend import clean test

build: web/dist
	cd web && npm run build
	go build -o stella-web ./cmd/stella-web

dev:
	go run ./cmd/stella-web --db stella.db --port 8080

dev-frontend:
	cd web && npm run dev

import:
	go run ./cmd/import --source ../

test:
	go test ./...

clean:
	rm -f stella-web
	rm -rf web/dist web/node_modules

web/dist:
	cd web && npm install && npm run build
