//go:build !windows

package main

import "fmt"

// The launcher only runs on Windows; this stub lets the shared code be built and tested elsewhere.
func main() { fmt.Println("Verbum launcher: Windows only") }
