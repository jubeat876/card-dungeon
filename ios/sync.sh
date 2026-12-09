#!/bin/sh
# Copy the latest game into the iPhone app before building.
# fx/ = code-drawn battle effects and cut-ins (the game still runs without it, just with no effects).
cd "$(dirname "$0")" && cp ../card-dungeon.html GokaiApp/index.html && rm -rf GokaiApp/fx && cp -R ../fx GokaiApp/fx && echo "copied game into ios/GokaiApp/index.html (+ fx/)"
