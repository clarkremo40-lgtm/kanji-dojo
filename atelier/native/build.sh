#!/bin/bash
# Builds Atelier.apk without the full Android SDK.
# Needs: TC dir with aapt2.jar, r8.jar, apksig.jar, android-35/android.jar  (see README)
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
TC="${TC:-/tmp/atelier-tc}"
OUT="$HERE/build"; rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/tools"
ANDROID_JAR="$TC/android-35/android.jar"
unzip -qo "$TC/aapt2.jar" aapt2 -d "$OUT/tools"; chmod +x "$OUT/tools/aapt2"
A2="$OUT/tools/aapt2"
"$A2" compile --dir "$HERE/res" -o "$OUT/res.zip"
"$A2" link -I "$ANDROID_JAR" --manifest "$HERE/AndroidManifest.xml" --min-sdk-version 24 --target-sdk-version 33 \
   --version-code "${NATIVE_CODE:-1}" --version-name "${NATIVE_NAME:-1.0}" --replace-version -o "$OUT/base.apk" "$OUT/res.zip"
javac --release 8 -Xlint:-options -cp "$ANDROID_JAR" -d "$OUT/classes" $(find "$HERE/src" -name '*.java')
java -cp "$TC/r8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$ANDROID_JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
mkdir -p "$OUT/stage/assets"; cp "$HERE/../app.html" "$OUT/stage/assets/index.html"
cp "$OUT/dex/classes.dex" "$OUT/stage/"
cp "$OUT/base.apk" "$OUT/unaligned.apk"
(cd "$OUT/stage" && zip -qr "$OUT/unaligned.apk" classes.dex assets)
python3 "$HERE/align.py" "$OUT/unaligned.apk" "$OUT/aligned.apk"
KS="$HERE/atelier.jks"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass atelier123 -keypass atelier123 -alias atelier -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=Atelier Studio, O=Atelier" 2>/dev/null
javac -cp "$TC/apksig.jar" -d "$OUT/tools" "$HERE/Sign.java"
java -cp "$TC/apksig.jar:$OUT/tools" Sign "$KS" atelier123 atelier "$OUT/aligned.apk" "$HERE/../Atelier.apk"
echo "built $HERE/../Atelier.apk"; ls -la "$HERE/../Atelier.apk"
