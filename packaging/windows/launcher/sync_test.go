package main

import (
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"
)

func TestSyncApp(t *testing.T) {
	dir := t.TempDir()
	src := fstest.MapFS{"app/index.html": {Data: []byte("v1")}, "app/verbum.ico": {Data: []byte("ico")}}
	n, err := syncApp(src, dir)
	if err != nil || n != 2 {
		t.Fatalf("first sync: %d %v", n, err)
	}
	n, _ = syncApp(src, dir)
	if n != 0 {
		t.Fatalf("unchanged files must not be rewritten, got %d", n)
	}
	src["app/index.html"] = &fstest.MapFile{Data: []byte("v2")}
	n, _ = syncApp(src, dir)
	b, _ := os.ReadFile(filepath.Join(dir, "index.html"))
	if n != 1 || string(b) != "v2" {
		t.Fatalf("update: %d %q", n, b)
	}
	if _, err := os.Stat(filepath.Join(dir, "index.html.new")); !os.IsNotExist(err) {
		t.Fatal("temporary file left behind")
	}
}

func TestFileURL(t *testing.T) {
	got := fileURL(`C:\Users\Eray Y\AppData\Local\Verbum\app\index.html`)
	if filepath.Separator == '\\' && got != "file:///C:/Users/Eray%20Y/AppData/Local/Verbum/app/index.html" {
		t.Fatal(got)
	}
	if got := fileURL("/home/Yazgaç/index.html"); got != "file:///home/Yazga%C3%A7/index.html" {
		t.Fatal(got)
	}
	if got := fileURL("/tmp/a b/index.html"); got != "file:///tmp/a%20b/index.html" {
		t.Fatal(got)
	}
}

func TestBrowserArgsMatchInstaller(t *testing.T) {
	a := browserArgs("/x/app/index.html", "/x/Profile")
	if a[0] != "--app=file:///x/app/index.html" || a[1] != "--user-data-dir=/x/Profile" || len(a) != 5 {
		t.Fatal(a)
	}
}
