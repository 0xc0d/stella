package stellaweb

import "embed"

const Version = "2.1.0"

//go:embed web/dist/*
var StaticFS embed.FS
