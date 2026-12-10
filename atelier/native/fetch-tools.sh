#!/bin/bash
# Downloads the Android build tools used by build.sh (needs access to dl.google.com).
set -e
TC="${TC:-/tmp/atelier-tc}"; mkdir -p "$TC"; cd "$TC"
G=https://dl.google.com/dl/android/maven2/com/android/tools
[ -f aapt2.jar ] || curl -sfL -o aapt2.jar $G/build/aapt2/8.7.3-12006047/aapt2-8.7.3-12006047-linux.jar
[ -f r8.jar ] || curl -sfL -o r8.jar $G/r8/8.7.18/r8-8.7.18.jar
[ -f apksig.jar ] || curl -sfL -o apksig.jar $G/build/apksig/8.7.3/apksig-8.7.3.jar
[ -f android-35/android.jar ] || { curl -sfL -o platform.zip https://dl.google.com/android/repository/platform-35_r02.zip && unzip -qo platform.zip && rm platform.zip; }
echo "tools ready in $TC  →  TC=$TC ./build.sh"
