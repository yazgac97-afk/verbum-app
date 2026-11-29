// Verbum.exe — Windows launcher.
// Double-click: installs/updates Verbum for the current user (no admin rights), creates Desktop and
// Start Menu shortcuts, and opens Verbum in its own app window (Microsoft Edge or Google Chrome app
// mode) with the same profile folder the earlier ZIP installer used, so existing data is kept.
package main

import (
	"embed"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed app
var appFS embed.FS

const createNoWindow = 0x08000000

var (
	user32     = syscall.NewLazyDLL("user32.dll")
	messageBox = user32.NewProc("MessageBoxW")
)

func msg(text string, icon uintptr) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString("Verbum")
	messageBox.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), icon)
}
func fail(text string) { msg(text, 0x10); os.Exit(1) }

func findBrowser() string {
	pf, pf86, local := os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), os.Getenv("LOCALAPPDATA")
	for _, p := range []string{
		filepath.Join(pf86, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(local, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(pf86, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(local, `Google\Chrome\Application\chrome.exe`),
	} {
		if st, err := os.Stat(p); err == nil && !st.IsDir() {
			return p
		}
	}
	return ""
}

// Shortcuts are created with the Windows Script Host through a hidden PowerShell; the paths travel in
// environment variables so no quoting of user paths is needed.
const shortcutPS = `$ErrorActionPreference='Stop'; $sh = New-Object -ComObject WScript.Shell;
foreach ($d in @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))) {
  $l = $sh.CreateShortcut((Join-Path $d 'Verbum.lnk')); $l.TargetPath = $env:VERBUM_EXE; $l.WorkingDirectory = $env:VERBUM_DIR;
  $l.IconLocation = $env:VERBUM_EXE + ',0'; $l.Description = 'Verbum - Language. Thought. Influence.'; $l.Save() }`

func makeShortcuts(exe, dir string) {
	cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", shortcutPS)
	cmd.Env = append(os.Environ(), "VERBUM_EXE="+exe, "VERBUM_DIR="+dir)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: createNoWindow}
	_ = cmd.Run()
}

func main() {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		fail("LOCALAPPDATA klasörü bulunamadı.")
	}
	root := filepath.Join(local, "Verbum")
	appDir, profileDir := filepath.Join(root, "app"), filepath.Join(root, "Profile")
	if err := os.MkdirAll(profileDir, 0o755); err != nil {
		fail("Verbum klasörü oluşturulamadı: " + err.Error())
	}
	if _, err := syncApp(appFS, appDir); err != nil {
		fail("Uygulama dosyaları yazılamadı: " + err.Error())
	}

	// Copy this exe next to the app so the shortcuts keep working after the download is deleted.
	installed := filepath.Join(root, "Verbum.exe")
	if self, err := os.Executable(); err == nil && !samePath(self, installed) {
		if data, err := os.ReadFile(self); err == nil {
			if _, err := syncFile(installed, data); err == nil {
				makeShortcuts(installed, root)
			}
		}
	} else if _, err := os.Stat(filepath.Join(os.Getenv("APPDATA"), `Microsoft\Windows\Start Menu\Programs\Verbum.lnk`)); err != nil {
		makeShortcuts(installed, root)
	}

	browser := findBrowser()
	if browser == "" {
		fail("Microsoft Edge ya da Google Chrome bulunamadı. Verbum bunlardan biriyle kendi penceresinde çalışır.")
	}
	cmd := exec.Command(browser, browserArgs(filepath.Join(appDir, "index.html"), profileDir)...)
	cmd.Dir = appDir
	if err := cmd.Start(); err != nil {
		fail("Tarayıcı başlatılamadı: " + err.Error())
	}
}
