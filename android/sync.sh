#!/bin/sh
# Copy the latest game into the Android app before building.
# fx/ = code-drawn battle effects and cut-ins (the game still runs without it, just with no effects).
cd "$(dirname "$0")" && mkdir -p app/src/main/assets && cp ../card-dungeon.html app/src/main/assets/index.html && rm -rf app/src/main/assets/fx && cp -R ../fx app/src/main/assets/fx && echo "copied game into android/app/src/main/assets/index.html (+ fx/)"
