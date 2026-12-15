#!/bin/sh
# Builds MDExplorer and installs it:
#   • the app in /Applications (or ~/Applications)
#   • the `mdeditor` terminal command
#   • the Finder Quick Action "Open in MDExplorer"
# Usage: ./scripts/install.sh [--skip-build]
set -e
cd "$(dirname "$0")/.."

if [ "$1" != "--skip-build" ]; then
  echo "→ Building MDExplorer (release)…"
  pnpm install --silent
  pnpm tauri build --bundles app
fi

BUNDLE="src-tauri/target/release/bundle/macos/MDExplorer.app"
[ -d "$BUNDLE" ] || { echo "Build output not found: $BUNDLE" >&2; exit 1; }

if [ -w /Applications ]; then APPS=/Applications; else APPS="$HOME/Applications"; mkdir -p "$APPS"; fi
echo "→ Installing app into $APPS"
osascript -e 'quit app id "com.mdexplorer.app"' >/dev/null 2>&1 || true
rm -rf "$APPS/MDExplorer.app"
cp -R "$BUNDLE" "$APPS/"
# Locally built apps are not notarized; clear quarantine so Gatekeeper lets it open.
xattr -dr com.apple.quarantine "$APPS/MDExplorer.app" 2>/dev/null || true
LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
# Forget the build-folder copy so `open -b` and Finder launch the installed app.
"$LSREGISTER" -u "$PWD/$BUNDLE" >/dev/null 2>&1 || true
"$LSREGISTER" -f "$APPS/MDExplorer.app"

echo "→ Installing the mdeditor command"
for dir in /opt/homebrew/bin /usr/local/bin "$HOME/.local/bin"; do
  if [ "$dir" = "$HOME/.local/bin" ]; then mkdir -p "$dir"; fi
  if [ -d "$dir" ] && [ -w "$dir" ]; then
    install -m 755 scripts/mdeditor "$dir/mdeditor"
    echo "  installed $dir/mdeditor"
    case ":$PATH:" in *":$dir:"*) ;; *) echo "  note: add $dir to your PATH";; esac
    break
  fi
done

echo "→ Installing the Finder Quick Action"
SERVICE="$HOME/Library/Services/Open in MDExplorer.workflow/Contents"
mkdir -p "$SERVICE"
cp src-tauri/src/quick_action/Info.plist "$SERVICE/Info.plist"
cp src-tauri/src/quick_action/document.wflow "$SERVICE/document.wflow"
# New workflows start hidden from Finder's "Quick Actions" submenu: turn this one on.
KEY='"(null) - Open in MDExplorer - runWorkflowAsService"'
defaults write pbs FinderActive -dict-add "$KEY" -bool true
defaults write pbs NSServicesStatus -dict-add "$KEY" \
  '{ enabled_context_menu = 1; enabled_services_menu = 1; presentation_modes = { ContextMenu = 1; ServicesMenu = 1; FinderPreview = 1; }; }'
/System/Library/CoreServices/pbs -flush 2>/dev/null || true
/System/Library/CoreServices/pbs -update 2>/dev/null || true

echo "✓ Done. Try: mdeditor .   or right-click a folder → Quick Actions (or Services) → Open in MDExplorer"
