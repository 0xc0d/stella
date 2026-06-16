package stellaweb

import "embed"

const Version = "2.0.0"

//go:embed web/dist/*
var StaticFS embed.FS
