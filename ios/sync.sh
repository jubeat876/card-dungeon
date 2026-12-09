#!/bin/sh
# Copy the latest game into the iPhone app before building.
cd "$(dirname "$0")" && cp ../card-dungeon.html GokaiApp/index.html && echo "copied game into ios/GokaiApp/index.html"
