#!/bin/sh
# Copy the latest game into the Android app before building.
cd "$(dirname "$0")" && cp ../card-dungeon.html app/src/main/assets/index.html && echo "copied game into android/app/src/main/assets/index.html"
