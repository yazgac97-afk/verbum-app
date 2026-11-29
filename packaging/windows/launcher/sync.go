// Verbum Windows launcher — platform-independent part (unit-tested on any OS).
package main

import (
	"bytes"
	"io/fs"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// syncFile writes data to path only when the file is missing or different. It writes to a temporary
// file first and renames it, so an interrupted update never leaves a half-written app behind.
// Returns true when the file was (re)written.
func syncFile(path string, data []byte) (bool, error) {
	if cur, err := os.ReadFile(path); err == nil && bytes.Equal(cur, data) {
		return false, nil
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return false, err
	}
	tmp := path + ".new"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return false, err
	}
	_ = os.Remove(path)
	return true, os.Rename(tmp, path)
}

// syncApp copies every embedded file under "app/" into dir.
func syncApp(src fs.FS, dir string) (changed int, err error) {
	err = fs.WalkDir(src, "app", func(p string, d fs.DirEntry, werr error) error {
		if werr != nil || d.IsDir() {
			return werr
		}
		data, rerr := fs.ReadFile(src, p)
		if rerr != nil {
			return rerr
		}
		ok, serr := syncFile(filepath.Join(dir, filepath.FromSlash(strings.TrimPrefix(p, "app/"))), data)
		if ok {
			changed++
		}
		return serr
	})
	return
}

// fileURL turns a Windows (or POSIX) path into a file:// URL the way install.ps1 did
// ([System.Uri]::AbsoluteUri), so the browser profile keeps seeing the same origin and data.
func fileURL(p string) string {
	p = filepath.ToSlash(p)
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	var b strings.Builder
	for _, r := range p {
		switch {
		case r == ' ':
			b.WriteString("%20")
		case r == '%':
			b.WriteString("%25")
		case r == '#':
			b.WriteString("%23")
		case r > 127:
			for _, c := range []byte(string(r)) {
				b.WriteString("%" + strings.ToUpper(strconv.FormatInt(int64(c), 16)))
			}
		default:
			b.WriteRune(r)
		}
	}
	return "file://" + b.String()
}

// browserArgs are identical to the shortcut arguments created by install.ps1 (same profile folder),
// so cards, books and progress from the earlier Windows package are used as they are.
func browserArgs(indexPath, profileDir string) []string {
	return []string{
		"--app=" + fileURL(indexPath),
		"--user-data-dir=" + profileDir,
		"--no-first-run",
		"--no-default-browser-check",
		"--window-size=1320,880",
	}
}

func samePath(a, b string) bool {
	ca, _ := filepath.Abs(a)
	cb, _ := filepath.Abs(b)
	return strings.EqualFold(filepath.Clean(ca), filepath.Clean(cb))
}
