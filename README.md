# Silithus Circuit

A mobile-friendly quest map and manual progress tracker for the final two levels of a WoW Forever warrior. This static site runs on GitHub Pages or directly from `docs/index.html`. It has no build step, backend, analytics or external runtime dependencies.

![Silithus route with 13 quest and grind stops](docs/maps/atlas.jpg)

## Follow the route

1. Open **Cenarion Hold**, bind at the inn and tick the quests you accept. The teal entries are the main route. Orange entries are optional.
2. On **Quest route**, pick a numbered stop to highlight its location. **Done** marks the stop complete and advances. **Skip for now** leaves it incomplete. Select a completed stop again to undo it.
3. At stop 5, accept The Twilight Lexicon before hunting the Keepers. The chapter order is 3, 1, 2. At 9, use **Solo → 11** to bypass Deathclasp.
4. Turn in the Lexicon and take A Terrible Purpose at 11 before using your Hearthstone. Allow 10 Encrypted Twilight Texts for Ortell and 10 for Bor. If you have only 10, give them to Ortell and finish Bor’s quest when grinding again.
5. At 13, open **Grind loops** for the clockwise Base Camp circuit or choose one of the three alternatives. Keepers patrol, and travel lines show approximate directions around terrain.

## Track progress

Choose **Update status** and enter level, XP or percentage, blue progress left, normal kill XP per hour and Well Fed. Re-enter XP after turn-ins. Checkboxes track tasks independently so the tracker never counts the same reward twice. There is no live connection to the game.

The bar uses gold for earned XP and teal for rested progress. The ETA represents kill time at the selected rate. It excludes upcoming quest rewards, PvP delays and extra riding. For levels 58 and 59, the bar sizes are 202,300 and 209,800 XP. The effective kill rate is the base rate multiplied by 1.05 when Well Fed. The usable blue segment counts double XP, so half of it is deducted from the normal kill XP required.

Data stays in local browser storage on this device. Use **Update status → Export** after saving, and **Import** on another device. Reset and import both request confirmation. Export regularly if your browser clears local data. Do not commit save files. A fragment of the form `#start=level,currentXP,restedProgress` can seed a fresh browser without overwriting an existing save.

## Develop and publish

- Open `docs/index.html` in a recent browser or serve `docs/` with any static server.
- Run the calculator and data checks with `node --test tests/*.test.cjs` using Node.js 20 or newer.
- Push to GitHub. Under Settings → Pages, select **Deploy from a branch**, **main** and **/docs**. Relative paths also support project sites under a subdirectory.
- `docs/route-data.js` contains the waypoints, map registrations, pull coordinates and NPCs. Update the numbered map art and its click targets together when changing locations. `docs/app.js` handles local state and navigation. `docs/xp.js` calculates XP and estimated time.

## Sources and credits

An unofficial fan guide. World of Warcraft and its map artwork belong to Blizzard Entertainment. The route annotations and manual tracking interface are independent of Blizzard.

- Terrain via [wowhelm](https://wowhelm.com/).
- [Silithus quests and prerequisites](https://azeroth.wiki/forever/quests/zone/silithus) and [Keeper chapters](https://wowcampfire.com/quests/the-twilight-lexicon-8279).
- [NPC atlas](https://wowforever.gg/en/atlas/knowledge/npcs/twilight-avenger-n11880/) and [Dearest Natalia](https://www.wowhead.com/forever/quest=8304/dearest-natalia).
- [Level 58](https://www.wowhead.com/forever/experience-calculator?level=58), [level 59](https://www.wowhead.com/forever/experience-calculator?level=59) and [Well Fed](https://www.wowhead.com/forever/spell=1243969/well-fed-xp-boost).
- [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
