# Shardborn

Browser action RPG. `index.html` is the whole game, served as a static site on Vercel.
Online accounts, cloud saves and the leaderboard use Supabase (see `tools/online-module.html`).

## Updating the live site
1. Build: `python3 -I tools/build.py <path to main game index.html> .`
   This swaps the latest online module into the game and writes `./index.html`.
2. Commit and push to `main`. Vercel deploys it automatically.
