#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
tools="$sdk/build-tools/${ANDROID_BUILD_TOOLS:-35.0.0}"
platform="$sdk/platforms/android-35/android.jar"
java_bin=""
if [[ -n "${JAVA_HOME:-}" ]]; then java_bin="$JAVA_HOME/bin/"; fi
export PATH="${java_bin:+$java_bin:}$PATH"

for tool in aapt2 d8 zipalign apksigner; do
  [[ -x "$tools/$tool" ]] || { echo "Android Build Tools not found at $tools" >&2; exit 1; }
done
[[ -r "$platform" ]] || { echo "Android API 35 not found at $platform" >&2; exit 1; }
javac -version >&2

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/assets/www/data" "$stage/assets/www/src/game" "$stage/classes" "$stage/dex" "$stage/res"
cp "$root/index.html" "$root/styles.css" "$stage/assets/www/"
cp "$root/data/dat.xml" "$stage/assets/www/data/"
cp "$root/src/main.js" "$stage/assets/www/src/"
cp "$root/src/game/"*.js "$stage/assets/www/src/game/"
# Keep old audition-only tracks available to historical tests, outside the APK.
assets="$stage/assets/www/src/assets"
mkdir -p "$assets/audio/battle"
for folder in "$root/src/assets/"*; do
  if [[ "$folder" != "$root/src/assets/audio" ]]; then cp -R "$folder" "$assets/"; fi
done
cp -R "$root/src/assets/audio/music" "$assets/audio/"
cp "$root/src/assets/audio/battle/"sh-*.wav "$root/src/assets/audio/battle/Shanhe.txt" "$assets/audio/battle/"
cp -R "$root/src/jade" "$stage/assets/www/src/"
cp -R "$root/android/res/." "$stage/res/"

"$tools/aapt2" compile --dir "$stage/res" -o "$stage/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$root/android/AndroidManifest.xml" \
  --min-sdk-version 26 --target-sdk-version 35 --java "$stage/generated" \
  -A "$stage/assets" -R "$stage/resources.zip" --auto-add-overlay -o "$stage/unsigned.apk"

javac -nowarn -source 8 -target 8 -encoding UTF-8 -classpath "$platform" -d "$stage/classes" \
  "$stage/generated/com/sanguo/baye2/R.java" "$root/android/src/MainActivity.java"
jar cf "$stage/classes.jar" -C "$stage/classes" .
"$tools/d8" --release --lib "$platform" --min-api 26 --output "$stage/dex" "$stage/classes.jar"
zip -qj "$stage/unsigned.apk" "$stage/dex/classes.dex"
"$tools/zipalign" -f 4 "$stage/unsigned.apk" "$stage/aligned.apk"

# Keep signing material local so an APK rebuilt from this checkout can update a prior install.
signing_dir="$root/android/.local"
key="$signing_dir/sanguo.p12"
password="$signing_dir/sanguo.pass"
if [[ ! -f "$key" && ! -f "$password" ]]; then
  (
    umask 077
    mkdir -p "$signing_dir"
    openssl rand -hex 32 > "$password"
    keytool -genkeypair -storetype PKCS12 -keystore "$key" -storepass:file "$password" \
      -alias sanguo -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Sanguo Local Builds"
  )
fi
[[ -f "$key" && -f "$password" ]] || { echo "Incomplete signing material in $signing_dir" >&2; exit 1; }

apk="${1:-$root/dist/sanguo-2-alpha.apk}"
mkdir -p "$(dirname "$apk")"
"$tools/apksigner" sign --ks "$key" --ks-key-alias sanguo --ks-pass "file:$password" \
  --v4-signing-enabled false --out "$stage/sanguo.apk" "$stage/aligned.apk"
"$tools/apksigner" verify "$stage/sanguo.apk"
mv "$stage/sanguo.apk" "$apk"
printf '%s\n' "$apk"
