# Shardborn

Browser action RPG. `index.html` is the whole game, served as a static site on Vercel.
Online accounts, cloud saves and the leaderboard use Supabase (see `tools/online-module.html`).

## Updating the live site
1. Build: `python3 -I tools/build.py <path to main game index.html> .`
   This swaps the latest online module into the game and writes `./index.html`.
2. Copy manifest.webmanifest, sw.js and icons/ from the main folder too.
3. Commit and push to the shardborn-site branch, then redeploy the Vercel project "shardborn" with a site.json that lists the new commit and file hashes.
