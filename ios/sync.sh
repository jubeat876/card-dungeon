#!/bin/sh
# Copy the latest game into the iPhone app before building.
# fx/ = code-drawn battle effects and cut-ins (the game still runs without it, just with no effects).
# meta/ = home / gear / training / dungeon / shop screens (meta/hub.js). Without it the game runs with the old menus.
cd "$(dirname "$0")" && cp ../card-dungeon.html GokaiApp/index.html && rm -rf GokaiApp/fx && cp -R ../fx GokaiApp/fx && rm -rf GokaiApp/meta && cp -R ../meta GokaiApp/meta && echo "copied game into ios/GokaiApp/index.html (+ fx/, meta/)"
