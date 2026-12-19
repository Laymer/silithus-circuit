# Silithus Circuit

Interactive Silithus and Mount Hyjal routes with optional in-game XP and quest tracking for level 58–60 Alliance players in WoW Forever. This static site runs on GitHub Pages or directly from `docs/index.html`. It has no build step, backend, analytics or external runtime dependencies.

[Open Silithus](https://laymer.github.io/silithus-circuit/) · [Open Mount Hyjal](https://laymer.github.io/silithus-circuit/#hyjal) · [Download HyjalProgress](https://laymer.github.io/silithus-circuit/HyjalProgress.zip) · [Download the separate RestedXP guide](https://laymer.github.io/silithus-circuit/HyjalCircuit59.zip)

## Connect WoW on your PC

1. Close WoW. Extract the **HyjalProgress** folder from the ZIP into `_forever_\Interface\AddOns`. Check that `HyjalProgress\HyjalProgress.toc` is directly under AddOns. RestedXP is optional.
2. Enable the addon and log in. Enter `/hyjalsync` in chat to request a record.
3. In desktop Chrome or Edge, open the guide. Choose **Connect WoW → Choose General.log** and select `_forever_\Logs\General.log`. Check the character and realm, then click **Sync this character** once.
4. Keep that tab open while playing. Changes are batched about every 20 seconds. File buffering or browser suspension can delay updates. Focus the tab to catch up. Use **Reconnect** if the browser asks again. Re-select the log if the game replaces it.
5. The public Pages edition saves locally. To share progress with an iPhone, connect the log in the private synced edition on the PC and open the same authenticated guide on the phone. For a local-only visit on a linked browser, use [this link](https://laymer.github.io/silithus-circuit/?local=1#hyjal).

The addon tracks levels, earned XP, remaining rested XP and 53 quests across Silithus, Winterspring and Hyjal. It reports objective counts where the game supplies them. The tracker keeps your selected stop and pace. Older records, other characters and XP decreases are ignored. If a manual XP estimate was too high, correct it once in **Update status**.

### Privacy and fallback

The browser reads a limited tail of one selected file and processes only the addon's tagged records. The file, its path, character and realm stay on the PC. The synced edition saves guide progress and the update time. Choose **Forget file** to stop watching, then revoke the site's permission in the browser if desired. Keep game logs private.

The ZIP contains readable Lua source and an optional Windows script. The script filters a local log into `%USERPROFILE%\SilithusCircuit\HyjalProgress.log` if you prefer to grant browser access only to progress records. Instructions are in the ZIP.

Live mode adds about 100 KB per changed batch to flush the game log. For a low-write alternative, type `/hyjalsync quiet`, then `/reload`. Select **Use saved file** and choose `_forever_\WTF\Account\<account>\<realm>\<character>\SavedVariables\HyjalProgress.lua`. This file updates on UI reload, logout or exit. To switch back, type `/hyjalsync live` and select General.log again.

The integration targets Forever interface 16001. Simulated events and sample files have been tested. Compatibility inside a real game session remains unverified.

## Mount Hyjal

Use **Getting there** from Cenarion Hold. The map has 15 numbered stops, 41 quest rewards and two optional travel quests. Choose **In progress** for accepted and ready quests. Select a pickup or turn-in to focus the map. The addon updates the checklist and actual XP independently so rewards are never counted twice. The Hyjal time estimate uses your overall XP per hour including quest rewards.

![Silithus route with 13 quest and grind stops](docs/maps/atlas.jpg)

## Follow the Silithus route

1. Open **Cenarion Hold**, bind at the inn and tick the quests you accept. The teal entries are the main route. Orange entries are optional.
2. On **Quest route**, pick a numbered stop to highlight its location. **Done** marks the stop complete and advances. **Skip for now** leaves it incomplete. Select a completed stop again to undo it.
3. At stop 5, accept The Twilight Lexicon before hunting the Keepers. The chapter order is 3, 1, 2. At 9, use **Solo → 11** to bypass Deathclasp.
4. Turn in the Lexicon and take A Terrible Purpose at 11 before using your Hearthstone. Allow 10 Encrypted Twilight Texts for Ortell and 10 for Bor. If you have only 10, give them to Ortell and finish Bor’s quest when grinding again.
5. At 13, open **Grind loops** for the clockwise Base Camp circuit or choose one of the three alternatives. Keepers patrol, and travel lines show approximate directions around terrain.

## Track progress

For manual tracking, choose **Update status** and enter level, XP or percentage, blue progress left, normal kill XP per hour and Well Fed. Re-enter XP after turn-ins. Checkboxes track tasks independently so the tracker never counts the same reward twice.

The bar uses gold for earned XP and teal for rested progress. The Silithus ETA represents kill time at the selected rate. It excludes upcoming quest rewards, PvP delays and extra riding. For levels 58 and 59, the bar sizes are 202,300 and 209,800 XP. The effective kill rate is the base rate multiplied by 1.05 when Well Fed. The usable blue segment counts double XP, so half of it is deducted from the normal kill XP required.

On the public guide, data stays in local browser storage on this device. Use **Update status → Export** after saving, and **Import** on another device. Reset and import both request confirmation. Export regularly if your browser clears local data. Do not commit save files. A fragment of the form `#start=level,currentXP,restedProgress` can seed a fresh browser without overwriting an existing save.

## Develop and publish

- Open `docs/index.html` in a recent browser or serve `docs/` with any static server.
- Run the calculator and data checks with `node --test tests/*.test.cjs` using Node.js 20 or newer.
- Push to GitHub. Under Settings → Pages, select **Deploy from a branch**, **main** and **/docs**. Relative paths also support project sites under a subdirectory.
- `docs/route-data.js` contains the waypoints, map registrations, pull coordinates and NPCs. Update the numbered map art and its click targets together when changing locations. `docs/app.js` handles local state and navigation. `docs/xp.js` calculates XP and estimated time.

## Sources and credits

An unofficial fan guide. World of Warcraft and its map artwork belong to Blizzard Entertainment. The route annotations and tracking interface are independent of Blizzard.

- Terrain via [wowhelm](https://wowhelm.com/).
- [Silithus quests and prerequisites](https://azeroth.wiki/forever/quests/zone/silithus) and [Keeper chapters](https://wowcampfire.com/quests/the-twilight-lexicon-8279).
- [NPC atlas](https://wowforever.gg/en/atlas/knowledge/npcs/twilight-avenger-n11880/) and [Dearest Natalia](https://www.wowhead.com/forever/quest=8304/dearest-natalia).
- [Level 58](https://www.wowhead.com/forever/experience-calculator?level=58), [level 59](https://www.wowhead.com/forever/experience-calculator?level=59) and [Well Fed](https://www.wowhead.com/forever/spell=1243969/well-fed-xp-boost).
- [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

- [Forever logging API](https://wowaddons.gg/forever-api/C_Log), [quest log API](https://wowaddons.gg/forever-api/C_QuestLog) and [ForeverLink logging approach](https://github.com/hubeiqiao/foreverlink/blob/main/docs/DATA.md).
