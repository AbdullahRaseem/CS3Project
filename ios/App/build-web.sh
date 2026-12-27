#!/bin/sh
# Xcode runs this on every build, so the app always contains the latest files from src/.
set -e
[ "$ACTION" = "indexbuild" ] && exit 0

# Xcode doesn't read the shell profile, so look for Node in its usual places.
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "error: Node.js wasn't found. Install it from nodejs.org, then build again."
  exit 1
fi

cd "$SRCROOT/../.."
if [ ! -d node_modules ]; then
  echo "error: Run 'npm ci' in $PWD, then build again."
  exit 1
fi

npm run build
npx --no-install cap copy ios

# Xcode copies resources before this step, so put the new files into the app here. Signing comes after.
app="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
rsync -a --delete "$SRCROOT/App/public/" "$app/public/"
cp "$SRCROOT/App/capacitor.config.json" "$app/capacitor.config.json"
