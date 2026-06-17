package stellaweb

import "embed"

const Version = "2.4.0"

//go:embed web/dist/*
var StaticFS embed.FS
