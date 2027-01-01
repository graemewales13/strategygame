# Art requirements

What the game needs painted next, in priority order. Every request uses the **Seven Holds Art Instruction Set** for style, negatives, angle, lighting, QA and file naming. **For people, the character guide below overrides the instruction set** (its unit table, its kit colours and its old Vikings): what each role is for, how big it is drawn, and what each people actually wore.

Written 2026-10-08 for the `grok` branch. Updated 2026-10-11: priorities 1 to 4 delivered (Grok, 8b7d6f1). Updated 2026-10-12: priorities 5 to 7 delivered; three new peoples added (priority 8); the **character guide** written after the owner found soldiers that read as feeble civilians and every serf alike; priority 9 (soldiers) delivered; the owner then asked that **the folk of every people look like what they really wore: workers, soldiers and kings**. That is the open work below. Later on 2026-10-12: the 24 priority-9 soldiers scaled down to game size (T-054); T02 waypoints need no painting. 2026-10-13: T02 formations added; **priority 14** asks for eight order icons (stances and formations), wired with glyph fallbacks. 2026-10-15: walk cycles renumbered **15** (they had been given 14 twice); **priority 16** asks for a watchman mark (T-057 watchmen); T31 selection needs no painting. 2026-10-16: the owner's new **Attack**, **Retreat** and **Repair** buttons (T-059, T-061) and the **Stop** and **Attack-move** buttons join priority 14 (now thirteen order icons); the owner's disguise mask and painted ore deposits get their own numbers (**17** and **18**, prompts below) and are wired so a drop shows at once; T03 key rebinding needs no painting.

## Paint next: new characters are needed

**The character list is done.** Delivered 2026-10-19: the ram in two parts (13), thirteen order icons (14), walk cycles for every walking role (15), the watchman mark (16), the disguise mark (17), ore deposits per mineral (18), the siege line (13b), the women among the serfs, and the Scottish recruit without a kilt. Egyptian knights and kings stay chariots, so they have no walk cycle. An armed soldier still strides in code, from the still figure of his kit.

**Checked 2027-01-01: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T84 slice 2 sends two men of an outlaw band walking out on each raid, so the **priority 51 walk frames** (`outlaw_walk1`-`outlaw_walk4`, requested 2026-12-31) are now drawn: `raiders()` in `js/render.js` shows the party in a file on the road, the first man with a sack of plunder once they have robbed, and cycles the walk frames once listed in `OUTLAW_PAINTED` (the loader in `js/art.js` now maps every `outlaw*` key to `assets/shared/units/`); until then the code-drawn hooded men walk. The Council's new *Outlaws* section is text rows (no icon needed). Nothing new to paint; priority 51 raised in visibility (the outlaw figure is now seen walking about the board, not only at a fire). Open and most visible: the outlaw figure and camp (51), the relic chest and shrine (48), the field camp (45).** **Checked 2026-12-31: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's outlaw camps (T84: three or four bands camped between the houses that fight men at their fire, rob unguarded camels, serfs, mines and villages near them, and are broken for a purse) add one new set to paint, **priority 51**: an outlaw figure (shared by every people, a still and four walk frames) and an outlaw camp (shared, two states: `camp` with the band at home and `burnt` once broken). Until delivered `outlawCamp()` in `js/render.js` draws two hide lean-tos and a rack of stolen pots round a fire, with the band as small hooded men in dun cloaks (spear or club) where your eyes are now, cold ash and fallen shelters once broken; the minimap marks a camp with a dark red cross (grey when broken). Not probed until listed in `OUTLAW_PAINTED` in `js/art.js`.** **Checked 2026-12-30: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T69 slice 2 (a rival offers the player a match by letter) puts the priority 50 wedding mark on a third place, the letter card's *Accept the match* button (`uiImg('marks', 'wedding', '💍')`); no new item to paint.** **Checked 2026-12-29: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's royal marriages (T69, slice 1: a met rival's Council card offers *Wed <heir> to their line*, and a *Kin by marriage* line once two houses are joined) add **priority 50**, the wedding mark (two clasped hands under a small gold crown, 64x64, neutral); until it is delivered the button and the line wear the 💍 glyph (`marryRow()` asks for `uiArt('marks', 'wedding')`). Open and most visible: the shrine (48), the field camps (45), the season marks (43).**

**Checked 2026-12-28: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's relics (T96, slice 2 of the sacred sites: three or four relics lie in the wild, borne home by a soldier or scout to a keep or temple, where they pay pilgrims' coin) put the **relic chest** of **priority 48** to work, already requested on 2026-12-21 and now raised within 48: it is drawn on the field where a relic lies free (about 22 px wide at zoom 1, with a warm glow under it), in a bearer's arms (about 14 px wide, beside the figure), and is wanted again at 16-24 px for the Council's *Relics* rows. Until it is delivered `relicChest()` in `js/render.js` draws an oak box with iron straps, a pitched lid with a gilt ridge and light at the seam; the minimap marks a relic with a small gold square (a borne one in the bearer's house colour). Nothing else is new to paint. The shrine T-194 fix adds nothing. Open and most visible: the relic chest and shrine (48) and the field camp (45).**

**Checked 2026-12-27: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's daily valley (T08: Skirmish > *Daily valley*, the day's line under it, and the day's result on the end card) adds one small thing to paint, **priority 49**, the daily valley mark (a small bronze sundial on a stone drum, 64x64, neutral) at the head of the end card's daily line; until it is delivered the line is plain text (`dailyEnd()` asks for `uiArt('marks', 'daily')`). The *Daily valley* button and its note are text in the menu's own style. Open and most visible: the shrine (48), the field camps (45), the season marks (43).**

**Checked 2026-12-26: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T101 (Rematch on the end card, Restart this valley in the Skirmish panel) adds nothing to paint: two text buttons in the existing end-card and setup-panel styles. Open and most visible: the shrine (48) and field camp (45).** **Checked 2026-12-25: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T74 (the Skirmish setup remembered, with a Reset setup button) adds nothing to paint: a text button in the setup panel's existing style. T101 (rematch, added, not built) is a text button on the end card: none. Open and most visible: the shrine (48) and field camp (45).** **Checked 2026-12-24: still no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T99 (allies call you to their attacks) adds nothing new to paint: the ally's call reuses the flare mark (priority 29, still drawn in code: pennant and rings in the ally's colour, its marching host dashed on the minimap), a log line and a letter. Open and most visible: the shrine (48) and field camp (45).** **Checked 2026-12-23: still no drop since 2026-10-19. Today's T98 (allies share sight) adds nothing to paint: it is fog and a Council line of text. T99 (added, not built) will reuse the flare mark (priority 29).** **Checked 2026-12-22: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T95 (allies that come unbidden to a siege, and an ally left to the siege remembering it) adds nothing to paint: it speaks through letters, the message log and the Council card's reasons, and the camp it marches on is the camp of priority 45 and the flare mark of priority 29, both still drawn in code. The sacred site tooltip now names recruits (text only). Priorities 19-48 stay open; the shrine (48) and the camp (45) remain the most visible gaps.**

**Checked 2026-12-21: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's sacred sites (T82 slice 1: three to five old shrines between the houses, held by soldiers standing on them, paying the holder pilgrims' coin) add one new set to paint, **priority 48**: a shrine (shared by every people and climate, three states: free, held, contested) and, for the relics of slice 2, a relic chest. Until delivered the shrine is drawn in code (`shrine()` in `js/render.js`: a ring of eight standing stones round an altar slab on worn ground, votive glow and the holder's pennant in the house colour, a capture bar over it where your eyes are; screenshot looked at, no pink) and the minimap shows a small diamond with a cross, stone grey when free, the holder's colour when held. The files are not probed until listed in `SHRINE_PAINTED` in `js/art.js`. Priorities 19-48 open; the shrine (48) stands on the field at every match's centre and is now among the most visible gaps, with the camp (45).**

**Checked 2026-11-28: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's seasons (T07) add one new set to paint, **priority 43**, four season marks (a green shoot for spring, a sun for summer, a sheaf for autumn, a snowflake on a bare twig for winter) at the head of the new season strip beside the clock; until delivered the strip is text in the season's colour (green, gold, russet, frost blue; red when hungry), not probed. The ground itself is not repainted for winter (DEMANDS: the look of the graphics stays); a winter ground tint or snow overlay would need the owner's word first and is listed under *Gaps*. No new character, unit or building. Priorities 19-43 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38, 40-43 that stand in as glyphs or text and the aftermath (39).**

**Checked 2026-11-29: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's work (T79, buy a foe's company) adds no new thing to paint: its *Buy the X* buttons (a foe's Council card at war, and the card of any man of that company) reuse the mercenary purse mark, **priority 42**, which now serves them too (💰 until delivered). Priorities 19-43 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38 and 40-43 that stand in as glyphs or text, and the aftermath (39).**

**Checked 2026-12-03: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's winter in the field (T81 slice 2) adds one new thing to paint, **priority 44**, a frost mark (an iron helmet rimed with frost and icicles) at the head of the *Cold* row on the card of a man worn down by winter far from home; until delivered the row carries a ❄ glyph, asked as `uiArt('orders', 'cold')` so it appears the moment it is delivered. No new character, unit or building. Priorities 19-44 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38 and 40-44 that stand in as glyphs or text, and the aftermath (39).**

**Checked 2026-12-09: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's field camps (T83 slice 1) add one new set to paint, **priority 45**: a field camp per people (a few tents round a fire ring, two states, standing and raising, 16 in all) and a *Make camp* order icon (shared). Until delivered the camp is drawn in code (`render.js` `camps`: three undyed ridge tents round a ring of stones and a fire, a pennant in the house colour) and the button and the card's *Camp* row carry a ⛺ glyph, asked as `uiArt('orders', 'camp')`. No new character or unit. Priorities 19-45 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the camp (45, it stands on the field), the marks 28-38 and 40-44, and the aftermath (39).**

**Checked 2026-12-16: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's field camps, slice 2 (T83: rivals pitch siege camps, camps are struck in spring or by order, camps on the minimap) add one icon to **priority 45**, `strikecamp` (a tent coming down), for the new *Strike camp* button, which wears the *Make camp* icon (⛺ until then); the minimap's camp mark is a small tent in the house colour drawn in code, with the painted `camp` icon laid over it once delivered (no separate picture needed). No new character, unit or building. Priorities 19-47 stay open; the most wanted remain the armed walk cycles (19), then the camp (45), then the glyph stand-ins 28-47.**

**Checked 2026-12-18: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's word of a siege camp (T91: an alarm, a minimap ping and a Council war line with a *Camp before ...* button per foe camp) needs no new painting: the alarm wears the war-horn mark in the message log (priority 7, delivered), the Council button the *Make camp* icon `uiArt('orders', 'camp')` (⛺ until priority 45 is delivered), and the ping is the minimap's red ring drawn in code. T93 (rivals break a siege, added today) will use existing figures and the camp art. No new character, unit or building. Priorities 19-47 stay open; the most wanted remain the armed walk cycles (19), then the camp (45), then the glyph stand-ins 28-47.**

**Checked 2026-12-20: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's T94 (a besieged house calls its allies: an ally's letter with a *Go there* button, a log line with a ping, the camp marked as an ally's signal, and the player's *Call allies* button on the Council's siege camp row, T-181) needs no new painting: the camp is marked with the flare mark of **priority 29** (drawn in code until delivered: rings and a pennant in the calling house's accent), so priority 29 now serves sieges too and is worth painting sooner; the letter and buttons are text; the log line wears the warning mark already wired; the allies who answer are the existing soldier figures. No new character, unit, building, item or icon. Priorities 19-47 stay open; the most wanted remain the armed walk cycles (19), then the camp set (45), then the flare mark (29) now that it marks both signals and sieges.**

**Checked 2026-12-19: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's rivals break a siege (T93: a rival sorties to burn a foe camp before its towns, or shelters its men in the keep and rings the bell) needs no new painting: the sortie is the existing soldier figures and walk cycles, the burnt camp is the existing camp art (priority 45, drawn in code until delivered), the bell is the town bell already wired, and the player hears of it through the existing *X burnt one of your camps* and *X rings the town bell* messages. No new character, unit, building, item or icon. Priorities 19-47 stay open; the most wanted remain the armed walk cycles (19), then the camp set (45) now that camps are fought over on both sides.**

**Checked 2026-12-15: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's save slots (T89: Menu > *All saves*, five slots, the autosave, *Save to file* / *Load from file*) are a text panel in the menu's own Georgia-on-dark style with brass-rimmed buttons, like the save bar it opens from: no painting needed, nothing new requested, and no new character, unit, building or item. Priorities 19-47 stay open; the most wanted remain the armed walk cycles (19), then the glyph stand-ins 28-47.**

**Checked 2026-12-14: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's message log (T88: **J** or the *Log* button) adds one small set to paint, **priority 47**: three message-kind marks (a warning bell, a good-news laurel, a news letter) for the log's lines; the alarm lines already wear the delivered war-horn mark. Until delivered the other lines have a coloured edge by kind (asked as `uiArt('marks', 'msgwarn'|'msggood'|'msgnews')`, not probed). The *Log* button is a text button like its neighbours under the minimap.**

**Checked 2026-12-13: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's work (T87, Try the best loop for the player's dry camel) adds no new thing to paint: a text button with the painted coin icon on the camel card and a small text button on the ledger row. Delivered art wired better: the three pack animals (donkey, Bactrian, dromedary, delivered 2026-10-16) now also show on the camel's card portrait, the market's Train button, the production queue and the group chips, by the house's people, as they already did on the field (T-170; the cards had always shown the dromedary). Priorities 19-46 stay open.**

**Checked 2026-12-10: no drop since 2026-10-19 (no Grok commits since 2026-11-23; nothing new under `assets/` or `assets/art-drop/`). Today's spring floods (T81, the end of slice 2) add one new set to paint, **priority 46**: three flooded-ford terrain tiles (brown meltwater running over the sunken planks, 128x78 like the other ground tiles) and a flood mark for the season strip. Until delivered the flood is drawn in code over each ford (`floodWash` in `js/render.js`: a dark river-blue wash, a brown silt core and a pale current line drifting across) and the strip adds the word *floods*. No new character, unit or building. Priorities 19-46 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the camp (45) and the flooded ford (46), which stand on the field, the marks 28-38 and 40-44, and the aftermath (39).**


**Checked 2026-11-24: no drop since 2026-10-19 (no Grok commits since; nothing new under `assets/`). Today's great works (T12) add one new set to paint, **priority 41**, three crown-work icons (a great hall, a great temple, a curtain wall), each serving as the keep's command-card button and, small, as a mark at the keep's foot on the field (drawn in code as three small dark discs with a gold hall gable, a cream flame and grey crenels; the buttons show 🏛 🕯 🧱; not probed). A keep with a Curtain Wall also gets a stone ring on its footprint, drawn in code (no painting needed). No new character, unit or building sprite. Priorities 19-41 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38, 40 and 41 that stand in as glyphs and the aftermath (39).**

**Checked 2026-11-21: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's villages that ask (T56) add one new thing to paint, **priority 40**, the request mark (a small cream pennant with a knotted cord, hung from a short staff) shown over a village of yours that asks for grain, a guard or a feast, and at the head of the *Asks* line on its card (drawn in code as a cream disc with a dark "!" until delivered, ❕ on the card; not probed). The village card's new *Feast* button reuses the feast order icon of **priority 25**. No new character, unit or building. Priorities 19-40 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38 and 40 that stand in as glyphs and the aftermath (39).**

**Checked 2026-11-19: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's battle marks (T67) add one new thing to paint, **priority 39**, three pieces of battle aftermath (a broken spear, a dropped shield, a fallen banner dyed in the house colour) left where men fell, drawn in code until delivered (not probed: `AFTER_PAINTED` in `js/art.js` is empty); and a second use for **priority 33**, the battle-report mark, at 12 px on the minimap where each of the player's battles was fought (a crossed mark drawn in code until then, ringed in the trade's colour once painted). No new character, unit or building. Priorities 19-39 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38 that stand in as glyphs and the aftermath (39).**

**Checked 2026-11-18: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's per-house difficulty (T60) adds only text: a level button under each crest in Skirmish setup (the crests are drawn, the buttons are the menu's own style) and a tier word on each Council card; nothing new to paint. No new character, unit or building. Priorities 19-38 open; the most wanted remain the walk cycles for the armed soldiers (priority 19), then the marks 28-38 that stand in as glyphs.**

Earlier, **checked 2026-11-17: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's peace terms (T72) add one new thing to paint, **priority 38**, the cede mark (a sealed charter over a small roof) on the two new *Peace, they cede X* / *Peace, you cede Y* buttons of a rival's card at war (📜 until delivered, not probed); the war overview's verdict gains a tooltip, text only. No new character, unit or building. Priorities 19-38 open.**

**Checked 2026-11-16: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's war overview (T71) adds one new thing to paint, **priority 37**, the war mark at the head of each war on the Council's new *Wars* section (⚔ until delivered, not probed); the battle reports now set an ally's men at your side, text only. Priorities 19-37 open.**

**Checked 2026-11-15: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's coalition signal (T70) reuses the flare mark of **priority 29**: a coalition leader's mark now calls its members as well as its allies, drawn in the leader's colour as before; the village card's Mood line (T-134) is text. Nothing new to paint, and no new character, unit or building. Priorities 19-36 are open.** **Checked 2026-11-14: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's coalition call (T68) puts the coalition mark of **priority 35** on a third place, the new *Call a coalition* button on a rival's house card (same 15-22 px, same ⚑ glyph until delivered); nothing new to paint, and no new character, unit or building. Priorities 19-36 are open.** **Checked 2026-11-13: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's heirs as characters (T65) put the heirs of the royal line on the king's card and the Council by name, age and trait: the heir portraits of priority 34 now have their place (18x23 px beside each heir, not probed until delivered), and **priority 36**, three heir trait marks (soldier, steward, diplomat; ⚔ ⚖ ✉ glyphs until delivered), is requested. Priorities 19-36 are open.** **Checked 2026-11-12: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's coalition wars (T66) add a *Coalition* line on the Council's house cards and a *Coalitions* list on the Council: requested **priority 35**, the coalition mark (three spear-heads bound together by one cord; ⚑ glyph until delivered, not probed). Priorities 19-35 are open.** **Checked 2026-11-11: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's battle reports (T63) add a card at the bottom right of the field and a Battles list on the Council: requested **priority 33**, the battle-report mark (a dented helm and a broken spear with a torn pennant on trampled ground; ⚔ glyph until delivered, not probed). Priorities 19-33 are open.** **Checked 2026-11-10: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's coalitions (T62) and the alliance-goodwill line (T-124) are text on the Council card and one line of news; no painting needed, nothing new requested. Priorities 19-32 are still open.** **Checked 2026-11-09: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's scouting memory (T64) is a text line on the Council card and a rival soldier's card, headed by a 👁 glyph; one small mark is requested for it (priority 32).** **Checked 2026-11-08: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`; `tools/art-lint.py` passes on all 1004 files). Today's unit counters (T59) are text on the soldier's card and the train tooltips; two small marks are requested for them (priority 31).** **Checked 2026-11-07: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`; `tools/art-lint.py` passes on all 1004 files (run with `python3.13`: the plain `python3` on this container has no numpy)). Today's king's war cry (T61) draws its rings in code (a ring spreading from the king over the ten tiles his voice carries, and a turning ring in the house's colour at the feet of every man it steadies); one order icon is requested for its button (priority 30).** **Checked 2026-11-06: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`). Today's signal to allies (T54) draws its mark in code (rings and a pennant in the house's colour, the answering bands' roads dashed); one painted mark is requested for it (priority 29).** **Checked 2026-11-05: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`); `tools/art-lint.py` passes on all 1004 files. Today's tips on first sight (T58) are text cards; one small mark is requested for their heading (priority 28).** **Checked 2026-11-04: no drop since 2026-10-19 (no Grok commits; nothing new under `assets/`); today's war lessons (the tutorial's weak rival, Declare war, Attack-move, Fall back, End his royal line; T57) use existing art only (the rival's own banner, portrait and soldiers, the Retreat and Attack-move order icons); the steward of priority 27 is still open and now coaches fifteen lessons. Checked 2026-11-03: no drop since 2026-10-19 (no Grok commits since 2026-10-19; nothing new under `assets/`); today's tutorial work (small board, the Win a village lesson, T57) needs no new art beyond the steward of priority 27, still open. Checked 2026-11-02: no drop since 2026-10-19; nothing new under `assets/` to key (all orders, portraits and marks on disk are wired); requested priority 27, the tutorial steward's portrait (T04).** (Checked 2026-11-01: no drop since 2026-10-19: nothing new under `assets/` to key; requested priority 26, the send-grain order icon (T53).** (2026-10-31: nothing new to request; T52 needs no painting.) **Open (2026-10-30): priority 25, the feast order icon** (one 128x128 order icon for the new Feast button on a keep's card; it shows 🍖 until then). **Open (2026-10-29): priority 24, ten goods icons** (128x128 each, one per good: grain, timber, coin, stone, copper, iron, coal, silver, steel, fine ware; for the new economy ledger, the stockpile bar and every market row; each shows a coloured square until then). **Open (2026-10-26): priority 23, the repeat-training icon** (one 128x128 order icon for the new Repeat button on every training building's card; it shows 🔁 until then). **Open (2026-10-24): priority 22, the explore order icon** (one 128x128 order icon for the new Explore button on a scout's card; it shows 🧭 until then). **Open (2026-10-21): priority 21, the patrol order icon** (one 128x128 order icon for the new Patrol button; it shows ⟲ until then). **Open (2026-10-20): priority 20, the town bell icon** (one 128x128 order icon for the new Bell button; the button shows 🔔 until then). **Open (2026-10-19): priority 19, walk cycles for the armed soldiers.** A soldier who carries Armoury kit (spear, sword, heavy armour, longbow, crossbow, lance) is drawn from his kit's still figure, so he is the one person in the valley who still strides in code. Four frames for each of the six kit figures, all eight peoples (192 files; 168 without the Egyptian chariot lance). See priority 19 below.

| Order | New characters | Peoples | Files | Count | Brief |
|---|---|---|---|---|---|
| 1 | **Serfs**: the people's own workers, in their real working dress, with two work frames | all 8 | `units/serf.png`, `serf_work1.png`, `serf_work2.png` | 24 | priority 10 — **delivered** 2026-10-13 |
| 2 | **Kings on the field**: each ruler mounted (Pharaoh in his chariot), matching his portrait | all 8 | `units/king.png` | 8 | priority 12 — **delivered** 2026-10-13 |
| 3 | **The rest of the new peoples' folk**: levy, scout, spy, scholar | Vikings, Byzantines, Persians | `units/recruit.png`, `scout.png`, `spy.png`, `scholar.png` | 12 | priority 8 — **delivered** 2026-10-13 |
| 4 | **The new peoples' Armoury soldiers** | Vikings, Byzantines, Persians | the six keys of priority 3 | 18 | priorities 3 and 8 — **delivered** 2026-10-13 |
| 5 | **Spies repainted dark** | Egyptians, Scots, Mongols | `units/spy.png` | 3 | priority 11 — **delivered** 2026-10-13 |
| 6 | Building sites and ruins for the new peoples | Vikings, Byzantines, Persians | `buildings/<key>_build.png`, `<key>_ruin.png` for the 18 keys | 108 | priorities 6 and 8 — **delivered** 2026-10-13 |
| 8 | **The ram as a body and a wheel**, so its wheels really turn | shared | `assets/shared/units/ram_body.png`, `ram_wheel.png` | 2 | priority 13 — **delivered** 2026-10-19 |
| 9 | Walk cycles, soldiers and the rest of the folk | all 8 | `units/<role>_walk1.png` ... `_walk4.png` | 280 | priority 15 — **delivered and wired** 2026-10-19. No cycle for the Egyptian chariot |
| 7 | Women among the serfs | all 8 | `units/serf_f.png`, `serf_f_work1.png`, `serf_f_work2.png` | 24 | **delivered and wired** 2026-10-19. A woman's given name draws `serf_f` |
| 10 | **Thirteen order icons**: four stances, four formations, attack-move, attack, retreat, stop, repair | shared | `assets/shared/ui/orders/<key>.png` | 13 | priority 14 — **delivered** 2026-10-19 |
| 11 | **The watchman mark**: an eye-and-lantern badge for the Watch row of your villages | shared | `assets/shared/ui/marks/watch.png` | 1 | priority 16 — **delivered** 2026-10-19 |
| 12 | **Disguise mark**: a plain dark leather half mask, 64x64, neutral (no house colour), drawn over a disguised spy for his owner only | shared | `assets/shared/ui/marks/disguise.png` | 1 | priority 17 — **delivered** 2026-10-19 |
| 13 | **Ore deposits painted per mineral**: stone, copper, iron, coal and silver, each full and half-dug | shared | `assets/shared/resources/<mineral>.png`, `<mineral>_half.png` | 10 | priority 18 — **delivered** 2026-10-19 |
| 14 | **Siege engines**: the **Onager** and the **Trebuchet**, plus research icons for **Siegecraft**, **Torsion engines** and **Counterweight engines** | shared | `assets/shared/units/onager.png`, `trebuchet.png`; `assets/shared/ui/tech/siegecraft.png`, `torsion.png`, `counterweight.png` | 5 | priority 13b — **delivered** 2026-10-19 |
| 15 | **Walk cycles for the armed soldiers**: four stride frames for each kit figure | all 8 | `units/<kit key>_walk1.png` ... `_walk4.png` for `footman_spear`, `footman_sword`, `footman_heavy`, `bowman_longbow`, `bowman_crossbow`, `knight_lance` | 192 (168: no Egyptian chariot) | priority 19 — **open**, requested 2026-10-19 |
| 16 | **Town bell order icon** for the new Bell button (T38) | shared | `assets/shared/ui/orders/bell.png` | 1 | priority 20 — **open**, requested 2026-10-20 |
| 17 | **Patrol order icon** for the new Patrol button (T39) | shared | `assets/shared/ui/orders/patrol.png` | 1 | priority 21 — **open**, requested 2026-10-21 |
| 18 | **Explore order icon** for the new Explore button on a scout's card (T45) | shared | `assets/shared/ui/orders/explore.png` | 1 | priority 22 — **open**, requested 2026-10-24 |
| 19 | **Repeat-training icon** for the new Repeat button on a training building's card (T47) | shared | `assets/shared/ui/orders/repeat.png` | 1 | priority 23 — **open**, requested 2026-10-26 |
| 20 | **Goods icons**: one per good, for the economy ledger (T51), the stockpile bar, market shelves and trade boards | shared | `assets/shared/ui/goods/<good>.png` for `food`, `wood`, `gold`, `stone`, `copper`, `iron`, `coal`, `silver`, `steel`, `ware` | 10 | priority 24 — **open**, requested 2026-10-29 |
| 21 | **Feast order icon** for the new Feast button on a keep's card (T33) | shared | `assets/shared/ui/orders/feast.png` | 1 | priority 25 — **open**, requested 2026-10-30 |
| 22 | **Send-grain order icon** for the new Send grain button on a held village's card (T53) | shared | `assets/shared/ui/orders/feed.png` | 1 | priority 26 — **open**, requested 2026-11-01 |
| 23 | **The steward**: the tutorial's guide, a household steward in plain good wool with a key ring and a wax tablet, as a bust beside each lesson (T04) | shared | `assets/shared/ui/portraits/steward.png` | 1 | priority 27 — **open**, requested 2026-11-02 |
| 24 | **The tip mark**: a small folded note with a red wax seal, at the head of the new tip cards (T58) | shared | `assets/shared/ui/marks/tip.png` | 1 | priority 28 — **open**, requested 2026-11-05 |
| 25 | **The flare mark**: a war banner on a planted spear, neutral cloth dyed in the house colour, stood on the spot a house signals its allies to (T54) | shared | `assets/shared/ui/marks/flare.png` | 1 | priority 29 — **open**, requested 2026-11-06 |
| 26 | **War-cry order icon** for the new War cry button on the king's card (T61) | shared | `assets/shared/ui/orders/warcry.png` | 1 | priority 30 — **open**, requested 2026-11-07 |
| 27 | **Counter marks**: a small *strong against* and *weak against* mark for the new Counters row on a soldier's card and the unit tooltips (T59) | shared | `assets/shared/ui/marks/strong.png`, `weak.png` | 2 | priority 31 — **open**, requested 2026-11-08 |
| 28 | **The scouted-army mark**: a small mark at the head of the new *Seen of their army* line on the Council card and a rival soldier's card (T64) | shared | `assets/shared/ui/marks/seen.png` | 1 | priority 32 — **open**, requested 2026-11-09 |
| 29 | **The battle-report mark**: a small mark at the head of the new battle report card and the Council's Battles list (T63) | shared | `assets/shared/ui/marks/battle.png` | 1 | priority 33 — **open**, requested 2026-11-11 |
| 30 | **Heirs of the royal line**: a younger bust for each people, the heir to the crown, matching that people's ruler portrait, for the named heirs (T65, code landed 2026-11-13: shown 18x23 px beside each heir on the king's card) | all 8 | `assets/shared/ui/portraits/heir_<people>.png` | 8 | priority 34 — **open**, requested 2026-11-11 (before the code, as T65 asks) |
| 31 | **The coalition mark**: a small mark at the head of the new *Coalition* line on a Council house card, each row of the Council's *Coalitions* list (T66) and the *Call a coalition* button on a rival's card (T68) | shared | `assets/shared/ui/marks/coalition.png` | 1 | priority 35 — **open**, requested 2026-11-12 |
| 32 | **Heir trait marks**: three small marks for an heir's or a king's trait (soldier, steward, diplomat) on the king's card *Heirs* and *Reign* rows and the Council's heir line (T65) | shared | `assets/shared/ui/marks/heir_soldier.png`, `heir_steward.png`, `heir_diplomat.png` | 3 | priority 36 — **open**, requested 2026-11-13 |
| 33 | **The war mark**: a small mark at the head of each war in the new *Wars* section of the Council (T71) | shared | `assets/shared/ui/marks/war.png` | 1 | priority 37 — **open**, requested 2026-11-16 |
| 34 | **The cede mark**: a small mark on the two peace-terms buttons of a rival's card at war, *Peace, they cede X* and *Peace, you cede Y* (T72) | shared | `assets/shared/ui/marks/cede.png` | 1 | priority 38 — **open**, requested 2026-11-17 |
| 35 | **Battle aftermath**: a broken spear, a dropped round shield and a fallen banner (neutral cloth, dyed in the house colour by the game) lying on bare earth, left on the field where men fell for five minutes (T67) | shared | `assets/shared/aftermath/spear.png`, `shield.png`, `banner.png` | 3 | priority 39 — **open**, requested 2026-11-19 |
| 36 | **Crown-work icons**: a great hall, a great temple and a curtain wall, the three great works a keep can raise (T12): the keep's command-card buttons, and small marks at the keep's foot on the field | shared | `assets/shared/ui/orders/work_hall.png`, `work_temple.png`, `work_wall.png` | 3 | priority 41 — **open**, requested 2026-11-24 |
| 37 | **The mercenary mark**: a small coin purse for the hired companies (T78): the tavern's *Mercenary companies* buttons, a hired man's *Company* row, a rival's *Mercenaries* Council line, the *Buy the X* buttons (T79, a foe's Council card and his company men's cards), and at a hired man's feet on the field | shared | `assets/shared/ui/orders/merc.png`, `assets/shared/ui/marks/merc.png` | 1 | priority 42 — **open**, requested 2026-11-26 |
| 38 | **Season marks**: four small marks for the season strip beside the clock (T07): spring, summer, autumn, winter | shared | `assets/shared/ui/marks/season_spring.png`, `season_summer.png`, `season_autumn.png`, `season_winter.png` | 4 | priority 43 — **open**, requested 2026-11-28 |
| 39 | **The frost mark**: a small mark at the head of the *Cold* row on the card of a soldier, scout or king worn down by winter far from his house's lands (T81) | shared | `assets/shared/ui/orders/cold.png` (and a copy at `assets/shared/ui/marks/cold.png`) | 1 | priority 44 — **open**, requested 2026-12-03 |
| 40 | **Field camps and the Make camp icon**: a few tents round a fire ring, raised by a band of soldiers in the field to keep out winter's cold (T83), per people in two states, and the order icon on a soldier's card | per people (camp), shared (icon) | `assets/factions/<people>/buildings/camp.png`, `camp_build.png`; `assets/shared/ui/orders/camp.png`, `strikecamp.png` | 18 | priority 45 — **open**, requested 2026-12-09 (Strike camp icon added 2026-12-16) |
| 41 | **Flooded fords and the flood mark**: brown spring meltwater over a ford's sunken planks for the first minute of each spring from the second year (T81), three tile variants, and a small mark for the season strip | shared | `assets/terrain/ford_flood_0.png`, `ford_flood_1.png`, `ford_flood_2.png`; `assets/shared/ui/marks/flood.png` | 4 | priority 46 — **open**, requested 2026-12-10 |
| 42 | **Sacred site and relic chest**: an old shrine between the houses (a ring of standing stones round an altar), held by the house whose soldiers stand on it, paying pilgrims' coin (T82), in three states; and a small iron-bound relic chest for the relics (T96, in the game since 2026-12-28, drawn in code until delivered) | shared | `assets/shared/sites/shrine_free.png`, `shrine_held.png`, `shrine_contested.png`; `assets/shared/sites/relic.png` | 4 | priority 48 — **open**, requested 2026-12-21 |
| 43 | **Daily valley mark**: a small bronze sundial on a stone drum, at the head of the end card's daily valley line (T08) | shared | `assets/shared/ui/marks/daily.png` | 1 | priority 49 — **open**, requested 2026-12-27 |
| 44 | **Wedding mark**: two clasped hands under a small gold crown, for a royal marriage (T69): the *Wed <heir> to their line* button on a rival's Council card and house panel, the *Kin by marriage* line once two houses are joined, and the *Accept the match* button on a rival's match letter (2026-12-30) | shared | `assets/shared/ui/marks/wedding.png` | 1 | priority 50 — **open**, requested 2026-12-29 |
| 45 | **Outlaw figure and outlaw camp**: a band of outlaws camped between the houses (T84), who strike men at their fire and rob the unguarded near it; a hooded man of no people (still and four walk frames), and their camp in two states | shared | `assets/shared/units/outlaw.png`, `outlaw_walk1.png`-`outlaw_walk4.png`; `assets/shared/sites/outlaw_camp.png`, `outlaw_burnt.png` | 7 | priority 51 — **open**, requested 2026-12-31; the walk frames in use for raiders on the road since 2027-01-01 (code-drawn until delivered) |

Paths are under `assets/factions/<people>/`, with `<people>` one of `egyptians`, `romans`, `scottish`, `british`, `mongols`, `vikings`, `byzantines`, `persians`. Dress for every people and tier is in **How each people really looked** in the character guide.

## Status at a glance

| Priority | What | Status |
|---|---|---|
| 1 | Armoury, complete, `_build` and `_ruin`, five peoples | **Delivered and wired** 2026-10-11 |
| 2 | Kit icons (7) and research icons (9) | **Delivered and wired** |
| 3 | Armed soldiers, six per people | **Delivered and wired** for all eight peoples (the new three on 2026-10-13) |
| 4 | Far-lander portraits (8), ruler portraits (5 plus jarl, basileus, shahanshah), captain standard, deed badges (6), fugitive mark | **Delivered and wired** |
| 5 | Plain figures per people: footman, bowman, knight, scout, recruit, spy, scholar | **Delivered** 2026-10-12. Footman, bowman and knight were replaced by priority 9 |
| 6 | Raising and ruin states for every building | **Delivered and wired** for all eight peoples (the new three on 2026-10-13) |
| 7 | War-horn alarm mark | **Delivered and wired** 2026-10-12 |
| 8 | Three new peoples: Vikings, Byzantines, Persians | **Delivered and wired** 2026-10-13: buildings in three states, armed variants, footman, bowman, knight, recruit, scout, spy, scholar, serfs, ruler portraits. Kings are priority 12 |
| 9 | Soldiers to the character guide: footman, bowman, knight (8 peoples, 24) | **Delivered and wired** 2026-10-12, scaled to 260 px on the long side (T-054) |
| 10 | **Serfs per people** (8 peoples, 24) | **Delivered and wired** 2026-10-13. `serf`, `serf_work1`, `serf_work2` are out of `REPAINT` |
| 11 | Spies easy to miss (Egyptians, Scots, Mongols) | **Delivered** 2026-10-13. Dark cloaks; the people's colour is only a cord |
| 13 | **Ram body and wheel** | **Delivered and wired** 2026-10-19. `RAM_PARTS` is true; `RAM_WHEELS` sits on the painted axles |
| 15 | Walk cycles (soldiers, then the rest of the folk) | **Delivered and wired** 2026-10-19. 280 frames. The game plays them while a figure walks, and still strides an armed kit in code. Egyptian chariots have no cycle |
| 12 | **Kings on the field** (8) | **Delivered and wired** 2026-10-13. `king` is out of `REPAINT`. The drawn crown is kept only when a people has no painted king |
| — | Waypoints and marching together (T02, 2026-10-12) | **No painting needed.** Queued legs are drawn in code |
| 14 | **Order icons**: four stances, four formations, and attack-move, attack, retreat, stop, repair | **Delivered and wired** 2026-10-19. `UI_KEYS.orders` lists all thirteen. The top-right eighth of each icon is empty for the grid key |
| 16 | **Watchman mark** | **Delivered and wired** 2026-10-19. `'watch'` is in `UI_KEYS.marks` |
| 17 | **Disguise mark** | **Delivered and wired** 2026-10-19. `'disguise'` is in `UI_KEYS.marks` |
| 18 | **Ore deposits per mineral**, full and half-dug | **Delivered and wired** 2026-10-19. `ORE_PAINTED` lists stone, copper, iron, coal, silver |
| 13b | **Onager, trebuchet, and the siege research icons** | **Delivered and wired** 2026-10-19. `SIEGE_ART` is true; `TECH_UNPAINTED` is empty |
| 19 | **Walk cycles for the armed soldiers** (six kit figures, 8 peoples) | **Requested** 2026-10-19. Until delivered the game strides the kit's still figure in code (render.js `gaitOf`); not probed until listed in `js/art.js` |
| 21 | **Patrol order icon** (1, shared) | **Requested** 2026-10-21 (T39). The Patrol button on a soldier's card shows the ⟲ glyph until delivered; not probed until `'patrol'` is added to `UI_KEYS.orders` in `js/art.js`. The patrol round on the field is drawn in code (an amber dashed loop through the posts), no painting needed |
| 22 | **Explore order icon** (1, shared) | **Requested** 2026-10-24 (T45). The Explore button on a scout's card shows the 🧭 glyph until delivered; not probed until `'explore'` is added to `UI_KEYS.orders` in `js/art.js`. The scout's next goal on the field is drawn in code (a pale blue dashed line) |
| 23 | **Repeat-training icon** (1, shared) | **Requested** 2026-10-26 (T47). The Repeat button on every training building's card shows the 🔁 glyph until delivered; not probed until `'repeat'` is added to `UI_KEYS.orders` in `js/art.js`. Shift-click training five needs no painting (the queue slots are drawn as before) |
| 20 | **Town bell order icon** (1, shared) | **Requested** 2026-10-20 (T38). The Bell button on the keep's card shows the 🔔 glyph until delivered; not probed until `'bell'` is added to `UI_KEYS.orders` in `js/art.js`. The minimap row's Bell button is text, like Home, Idle and Army |
| — | Siege engines on the command card and unit panel (T-073, 2026-10-19) | **No painting needed.** The Workshop's Ram, Onager and Trebuchet buttons, the unit panel and the control-group chips show the painted engines (`assets/shared/units/ram.png`, `onager.png`, `trebuchet.png`) in place of a card |
| — | Art lint (T30, 2026-10-19): `tools/art-lint.py` in CI | **No painting needed.** Every drop is now checked for RGBA, clear corners, the key colour and size against its kind |
| — | Selecting idle soldiers and a kind across the valley (T31, 2026-10-15) | **No painting needed.** Uses the existing Army button and keys |
| — | Pack animals per people: donkey, Bactrian camel, camel (T-063, 2026-10-16) | **No painting needed.** `assets/shared/units/donkey.png`, `bactrian.png`, `dromedary.png` were already painted; the British and Scots now use the donkey |
| — | Key rebinding (T03, 2026-10-16) | **No painting needed.** A text list in Options |
| — | Control groups on the HUD (T36, 2026-10-18): a row of chips over the minimap | **No painting needed.** Each chip shows the existing unit card of the kind most in the group (the glyph where a kind has no card), with the number and count printed over it; the fight flash is drawn in CSS |
| 24 | **Goods icons** (10, shared) | **Requested** 2026-10-29 (T51). Every good shows a coloured square (`.gd`, `GOOD_COLOR`) in the ledger, the stockpile bar, market shelves and trade boards; `dot()` in `js/ui.js` already asks for `uiArt('goods', key)` and draws the painting at 15 px when there is one. Not probed until a `goods: ALL_GOODS` group is added to `UI_KEYS` in `js/art.js` |
| 25 | **Feast order icon** (1, shared) | **Requested** 2026-10-30 (T33). The Feast button on a keep's card shows the 🍖 glyph until delivered; not probed until `'feast'` is added to `UI_KEYS.orders` in `js/art.js`. The feast itself needs no field painting: the villages' rejoicing shows on their panel (tribute x1.3, seconds left) and in the message log |
| 26 | **Send-grain order icon** (1, shared) | **Requested** 2026-11-01 (T53). The Send grain button on a held village's card shows the 🌾 glyph until delivered; not probed until `'feed'` is added to `UI_KEYS.orders` in `js/art.js`. The ledger's Hungry villages rows are text with the grain dot (priority 24) |
| 27 | **Tutorial steward portrait** (1, shared) | **Requested** 2026-11-02 (T04). The tutorial's coach panel (top left, where the objectives sit) shows each lesson as text with Show me, Skip and Leave tutorial; until delivered it has no face (nothing drawn, not probed until `'steward'` is added to the portraits in `UI_KEYS` in `js/art.js`). The lesson itself needs no field painting: Show me centres the view on the thing to click |
| 28 | **Tip mark** (1, shared) | **Requested** 2026-11-05 (T58). The tip cards (bottom left of the field) head their title with a CSS "Tip" label and show no picture until delivered; not probed until `'tip'` is added to `UI_KEYS.marks` in `js/art.js`. The card itself (parchment-dark panel, brass rim, Got it / No more tips) is CSS, no painting needed |
| 29 | **Flare mark** (1, shared) | **Requested** 2026-11-06 (T54). Until delivered the signal is drawn in code (`render.js` `flares`): two rings spreading from the spot and a pole with a pennant in the signalling house's accent, fading over 12 s (since T94, 2026-12-20, also the mark of a besieged ally's call to its camp) (since 2026-11-15, T70, also a coalition leader's signal to its members); the minimap shows a pulsing ring and each answering ally's or member's road as a dashed line in its colour (no painting needed for those). Not probed until `'flare'` is added to `UI_KEYS.marks` in `js/art.js`; `render.js` already asks `this.mark(ctx, 'flare', ...)` dyed in the house colour (34 px at zoom 1, foot on the spot) and draws the pennant only while that is missing. The horn is synthesised (`audio.js` `horn`) |
| 30 | **War-cry order icon** (1, shared) | **Requested** 2026-11-07 (T61). The War cry button on the king's card shows the 📯 glyph until delivered; not probed until `'warcry'` is added to `UI_KEYS.orders` in `js/art.js`. The cry on the field needs no painting: rings in the house's colour are drawn in code (`render.js` `cryRing`) |
| 31 | **Counter marks** (2, shared) | **Requested** 2026-11-08 (T59). A soldier's card has a new *Counters* row ("Strong against horse (+30%) · weak against bowmen") and the train buttons' tooltips the same line; both are text until delivered, not probed until `'strong'` and `'weak'` are added to `UI_KEYS.marks` in `js/art.js`. The counter triangle itself needs no field painting |
| 32 | **Scouted-army mark** (1, shared) | **Requested** 2026-11-09 (T64). The new *Seen of their army* line on the Council card and a rival soldier's card is headed by a 👁 glyph until delivered; not probed until `'seen'` is added to `UI_KEYS.marks` in `js/art.js`. Nothing new is drawn on the field |
| 33 | **Battle-report mark** (1, shared) | **Requested** 2026-11-11 (T63). When a fight the player's people were in ends, a card at the bottom right of the field (`#bcard`, CSS like the tip card) tells who fought, the dead and wounded by kind, the king's part and cry, deeds, routs, villages taken and whether the trade was good; its title is headed by a ⚔ glyph until delivered, not probed until `'battle'` is added to `UI_KEYS.marks` in `js/art.js` (`showBattle` in `js/ui.js` already asks for `uiImg('marks', 'battle', '⚔', 'tico')`, sized 22 px). The Council's Battles rows are text. Nothing new is drawn on the field |
| 34 | **Heir portraits** (8, one per people) | **Requested** 2026-11-11 for T65 (heirs as characters); the code landed 2026-11-13: the king's card lists the heirs by name, age and trait (heir-apparent first, Name heir buttons on your own) and asks `uiImg('portraits', 'heir_<people>', '', 'hport')` beside each at 18x23 px; the Council's house card names them in a line. Until delivered they show as text with no face; not probed until `heir_<people>` keys are added to the portraits in `UI_KEYS` in `js/art.js` |
| 35 | **Coalition mark** (1, shared) | **Requested** 2026-11-12 (T66). When three or more houses that fear the same far stronger house (one of them wronged by it) war on it together, the Council's house cards carry a *Coalition* line (members, the leader, the foe, the wrong) and the Council a *Coalitions* list; both are headed by a ⚑ glyph until delivered, not probed until `'coalition'` is added to `UI_KEYS.marks` in `js/art.js` (`uiImg('marks', 'coalition', '⚑', 'tico')` is already asked for in both places, sized like the scouted-army mark). Nothing new is drawn on the field |
| 36 | **Heir trait marks** (3, shared) | **Requested** 2026-11-13 (T65). Each heir and each crowned king carries one trait (Soldier, Steward, Diplomat); the king's card and the Council show it with a glyph (⚔ ⚖ ✉) until delivered; not probed until `'heir_soldier'`, `'heir_steward'`, `'heir_diplomat'` are added to `UI_KEYS.marks` in `js/art.js` |
| 37 | **War mark** (1, shared) | **Requested** 2026-11-16 (T71). The Council's new *Wars* section heads each war of the player's (both sides, battles won and lost, the dead, villages, kings, a verdict) with a ⚔ glyph until delivered; not probed until `'war'` is added to `UI_KEYS.marks` in `js/art.js`. Nothing new is drawn on the field. |
| 38 | **Cede mark** (1, shared) | **Requested** 2026-11-17 (T72). At war, a rival's card (house panel and Council) offers peace with a village ceded, theirs or yours; both buttons carry a 📜 glyph until delivered; not probed until `'cede'` is added to `UI_KEYS.marks` in `js/art.js`. Nothing new is drawn on the field (the village changes hands under the existing owner colours). |
| 39 | **Battle aftermath** (3, shared) | **Requested** 2026-11-19 (T67). Where men fell in a filed battle the field keeps a broken spear or a dropped shield (a king: his fallen banner, in his house's colour) for five minutes, fading over the last ninety seconds (`AFTERMATH` in config), drawn in code (`render.js` `aftermath`) until delivered; not probed until the keys are listed in `AFTER_PAINTED` in `js/art.js`. The minimap's battle marks use **priority 33** at 12 px once painted (a crossed mark in code until then) |
| 40 | **Request mark** (1, shared) | **Requested** 2026-11-21 (T56). A village of yours that asks for something (grain, a guard, a feast after a victory) carries a mark over its loyalty bar on the field, bobbing, quicker in its last 30 s, and its card an *Asks* line headed by the same mark; drawn in code (a cream disc with a dark "!") and ❕ on the card until delivered; not probed until `'need'` is added to `UI_KEYS.marks` in `js/art.js`. The card's *Feast* button reuses the feast icon (priority 25) |
| 41 | **Crown-work icons** (3, shared) | **Requested** 2026-11-24 (T12). Three buttons on a finished keep's card raise its great works (Great Hall, Great Temple, Curtain Wall) and the same three keys mark each work standing at a keep's foot on the field; until delivered the buttons show 🏛 🕯 🧱 and the field marks are drawn in code (`worksMarks` in `js/render.js`: small dark discs with a gold gable, a cream flame, grey crenels). Not probed until `'work_hall'`, `'work_temple'`, `'work_wall'` are added to `UI_KEYS.orders` (buttons) and `UI_KEYS.marks` (field) in `js/art.js`. The Curtain Wall's stone ring on the footprint is drawn in code: no painting needed. |
| 42 | **Mercenary mark** (1, shared) | **Requested** 2026-11-26 (T78). A finished tavern offers three mercenary companies (Free Lances, Marcher Bows, Black Band), hired whole for coin; the buttons, a hired man's *Company* row and a rival's Council line show 💰 until delivered, and on the field each hired man carries a small gold disc with a dark tie at his feet, drawn in code (`unit()` in `js/render.js`). Since 2026-11-29 the same mark heads the *Buy the X* buttons (T79: buying a foe's company over at war; `buyRow()` in `js/ui.js` asks `uiArt('orders', 'merc')`). Not probed until `'merc'` is added to `UI_KEYS.orders` (buttons) and `UI_KEYS.marks` (field) in `js/art.js`. The companies wear the paying house's soldier sprites: no new figure. |
| 43 | **Season marks** (4, shared) | **Requested** 2026-11-28 (T07). The year turns spring, summer, autumn, winter (150 s each); a strip beside the clock names the season and the time to the next, its tip what winter will eat. Until delivered the strip is text only, coloured per season (`#season.spring` etc. in `style.css`), red with *hungry* when a bare stockpile meets winter; not probed until `'season_spring'`, `'season_summer'`, `'season_autumn'`, `'season_winter'` are added to `UI_KEYS.marks` in `js/art.js`. Nothing new on the field. |
| 44 | **Frost mark** (1, shared) | **Requested** 2026-12-03 (T81). In winter a soldier, recruit, scout or king more than 18 tiles from every building and village of his house loses health to the cold, down to 40%; his card shows a *Cold* row with a ❄ glyph until delivered (`coldLine()` in `js/ui.js` already asks `uiArt('orders', 'cold')`). Nothing new on the field. |
| 45 | **Field camp** (8 peoples x 2 states) and **Make camp icon** (1, shared) | **Requested** 2026-12-09 (T83). A band of three or more soldiers makes camp in the field (40 timber); the tents shelter the house's soldiers within 6 tiles from winter's cold and mend the idle. Until delivered `render.js` `camps()` draws three undyed ridge tents round a fire ring with a pennant in the house colour (the tents low while raising), and the Make camp button and the card's *Camp* row show the ⛺ glyph; not probed until `'camp'` is added to `UI_KEYS.orders` and a `CAMP_PAINTED` list in `js/art.js` |
| 46 | **Flooded ford tiles** (3, shared) and **flood mark** (1, shared) | **Requested** 2026-12-10 (T81). From the second year the first minute of spring (30 s in the desert, 90 s in the Winter lands) floods every ford: nobody crosses, men on a ford wade to the bank, men meaning to cross halt. Until delivered `floodWash()` in `js/render.js` draws a dark river-blue wash with a brown silt core and a pale drifting current line over each ford tile, and the season strip's label adds *· floods* (its tip says how long is left). Not probed until `ford_flood_*` is loaded in `js/render.js` and `'flood'` is added to `UI_KEYS.marks` in `js/art.js`. |
| 47 | **Message-log marks** (3, shared: warning bell, good-news laurel, news letter) | **Requested** 2026-12-14 (T88). The message log (J) marks each line by kind; alarms already wear the painted war horn. Until delivered the other kinds have only a coloured edge. |
| 48 | **Sacred site** (3 states, shared) and **relic chest** (1, shared) | **Requested** 2026-12-21 (T82). Three to five shrines stand between the houses on every board but the tutorial's, a 2x2 stone ring nothing may be built against; the fighters of one house alone within 4 tiles take one in 18 s and it pays 72 coin a minute and loyalty to the holder's villages near it. Until delivered it is drawn in code (standing stones, altar, votive glow, the holder's pennant) and marked on the minimap as a diamond with a cross. The relic chest is **in use since 2026-12-28** (T96): drawn in code by `relicChest()` in `js/render.js` (a relic lying free, about 22 px wide; one in a bearer's arms, about 14 px) until delivered; the minimap marks relics with a gold square. Not probed until `'relic'` is listed in `RELIC_PAINTED` in `js/art.js`. |
| 49 | **Daily valley mark** (1, shared: a bronze sundial on a stone drum) | **Requested** 2026-12-27 (T08). The end card's daily valley line wears it (`uiArt('marks', 'daily')`); plain text until delivered. `assets/shared/ui/marks/daily.png`, 64x64 |
| 50 | **Wedding mark** (1, shared: two clasped hands under a small crown) | **Requested** 2026-12-29 (T69). A met rival's card offers a royal marriage (*Wed <heir> to their line*) and, once wed, shows *Kin by marriage*; both wear `uiArt('marks', 'wedding')`, the 💍 glyph until delivered. `assets/shared/ui/marks/wedding.png`, 64x64 |
| 51 | **Outlaw figure** (1 + 4 walk frames, shared) and **outlaw camp** (2 states, shared) | **Requested** 2026-12-31 (T84). Three or four outlaw camps stand between the houses on every board but the tutorial's; their band (3-5 men) strikes any man within 4 tiles of the fire and every 45 s robs the nearest unguarded camel, serf, mine or village within 12 tiles; soldiers who break it take 120 coin and the hoard. Until delivered `outlawCamp()` in `js/render.js` draws the camp (two hide lean-tos, a rack of stolen pots, a fire) and the band (hooded men in dun cloaks with spear or club) in code; the minimap marks a camp with a dark red cross. **Walk frames in use since 2027-01-01** (raiders on the road, T84 slice 2: `raiders()` draws them in a file; a red dot on the minimap). Not probed until listed in `OUTLAW_PAINTED` in `js/art.js` |
| — | Route books (T80, 2026-12-11): each camel loop's last three laps and a *dry* mark, on the camel card and a *Routes* section in the ledger | **No painting needed.** Text rows in the ledger's existing style; each row leads with the coin dot already used for goods (priority 24 will replace it), the camel card keeps its painted portrait; *dry* is the ledger's red idle text |
| — | Rivals re-route dry loops (T86, 2026-12-12): a rival camel whose loop is marked dry is sent round the loop that quotes best | **No painting needed.** No new element on screen: the same camel sprite and route line, walking a different circuit. |
| — | Try the best loop (T87, 2026-12-13): a dry camel's card and ledger row offer the loop that quotes best | **No painting needed.** A text button on the card wearing the painted coin icon (delivered), and a small text *best* button on the ledger row. If an order icon is ever wanted, it joins priority 14's order icons (a camel's halter over a looping arrow). |
| — | Laptop screens (T34, 2026-11-23): letters folded to one line each, a serf's card that fits the HUD at 1366x768 | **No painting needed.** The folded letters are text rows in the house's colour; the serf's new Stop button in the jobs row reuses the painted Stop order icon (priority 14) at 16 px, the ■ glyph only if it fails to load |
| — | Coalitions (T62, 2026-11-10): rivals ally against a house far stronger than both; the Council's *Allied with* row gives each alliance's reason and a line under the treaty buttons the goodwill an alliance with you needs | **No painting needed.** Text on the existing Council card and one quiet line of news; the war-and-peace reading's new tie (*we both fear X*) is text too. A coalition banner mark may be requested later with T66 (coalition wars) |
| — | Idle serf count and chime (T52, 2026-10-31): a red count on the Idle button and a chime when a serf runs out of work | **No painting needed.** The count is the same CSS badge as Prod's (red disc, brass rim); the chime is synthesised in `js/audio.js`. |
| — | Economy ledger (T51, 2026-10-29): a Ledger button under the minimap and a panel of serfs by work, mine crews, goods a minute and stores | **No painting needed beyond priority 24.** Rows are text; the Ledger button is text like Home, Idle, Army, Bell and Prod (the six now sit in two rows of three); the up and down rates are coloured in CSS |
| — | Production overview and idle production count (T40, T50, 2026-10-28): a Prod button under the minimap and a panel of every queue | **No painting needed.** The panel's rows are text with the existing unit cards and kit icons (`uiArt('gear', ...)`, `uiArt('tech', ...)`, glyphs where none is painted); the Prod button is text like Home, Idle, Army and Bell; its red idle count is drawn in CSS |
| — | Several training buildings at once (T49, 2026-10-27): double-click a barracks selects every one on screen | **No painting needed.** Each building in the set wears the existing dashed selection outline; the panel's Selected row and its queue chips are text; the Repeat button keeps priority 23's icon request |
| — | Villages remembered under fog (T46, 2026-10-25): lord, folk and loyalty as last seen | **No painting needed.** Each village's own painting with the remembered lord's footing and banners, dimmed as before; the panel note is text |
| — | Fog memory (T44, 2026-10-23): rival buildings out of sight drawn as last seen | **No painting needed.** Each building's own painting, greyed in code (`render.js` `remembered`); the panel note is text |
| — | Keep arrows (T43, 2026-10-22): a garrisoned keep shoots back | **No painting needed.** The volleys are drawn as the tower's arrows are; the keep panel's Arrows row is text |
| — | Grid keys (T03, 2026-10-17): the command card pressed by place (Q W E R / A S D F / Z X C V) | **No painting needed.** The key is printed in each button's top-right corner; painted button icons must leave that corner clear (priority 14) |

## How the game uses delivered art

| What | Drop it at | Picked up |
|---|---|---|
| A faction building | `assets/factions/<faction>/buildings/<key>.png` | Automatically, on the next load (the key must be in `FACTION_BUILDINGS` in `js/config.js`; `armoury` already is) |
| A building's raising or ruined state | `assets/factions/<faction>/buildings/<key>_build.png`, `<key>_ruin.png` | Automatically for the armoury; other buildings need their key added to `STATED` in `js/art.js` |
| An armed soldier | `assets/factions/<faction>/units/<role>_<kit>.png` (the six keys in priority 3) | Automatically |
| A plain soldier in the new style | `assets/factions/<faction>/units/<role>.png` for `footman`, `bowman`, `knight`, `scout`, `recruit`, `spy`, `scholar` | Automatically (priority 5). `footman`, `bowman`, `knight` only once removed from `REPAINT` in `js/art.js` (priority 9) |
| A serf of one people | `assets/factions/<faction>/units/serf.png` (idle and walking), `serf_work1.png`, `serf_work2.png` (the two halves of a work swing) | Automatically (priority 10) |
| Icons (kit, research) | `assets/shared/ui/gear/<key>.png`, `assets/shared/ui/tech/<key>.png` | Automatically (keys are `GEAR` and `TECH` in `js/config.js`) |
| Order icons (stances, formations, orders) | `assets/shared/ui/orders/<key>.png` (keys are `STANCES` and `FORMATIONS` in `js/config.js`, plus `amove`, `charge`, `retreat`, `stop`, `repair`) | Automatically (all thirteen are listed in `UI_KEYS.orders` in `js/art.js`; a new order's key must be added there) |
| Ore deposits | `assets/shared/resources/<mineral>.png` and `<mineral>_half.png` for `stone`, `copper`, `iron`, `coal`, `silver` | Automatically for the five listed in `ORE_PAINTED` in `js/art.js`; the half-dug picture shows once a deposit is below half |
| Marks (deeds, captain, fugitive, alarm, watch, disguise) | `assets/shared/ui/marks/<key>.png` (deed keys are `DEEDS` in `js/config.js`) | Automatically |
| Portraits | `assets/shared/ui/portraits/<key>.png` (far-land keys are `FARLANDS`; rulers are `pharaoh`, `imperator`, `king`, `khan`, `highking`, `jarl`, `basileus`, `shahanshah`) | Automatically |

Until a file exists the game falls back to a stand-in: the forge sprite for the armoury, the old shared figure for a soldier, a text glyph for icons, no mark. Missing files never break the game.

### Preparing a drop (Claude does this; listed so anyone can)

Art painted on a flat #FF00FF ground is turned into game sprites with:

```text
python3 tools/chromakey.py --max 480 assets/factions/*/buildings/<new>.png    # buildings: key, trim, cap the longest side
python3 tools/chromakey.py <unit, icon, mark and portrait files>               # key and trim with a 4 px margin
python3 tools/defringe.py <the same files>                                      # any pink fringe left on edges
python3 tools/art-lint.py <the same files>                                      # RGBA, clear corners, no key colour, sized like its kind (CI runs it on all art)
node tools/art-smoke.cjs logs/art-smoke.png                                     # with the repo served on :8123: a screenshot of it all in game
```

Check that every corner pixel is transparent. Units must look right or straight out (the game mirrors them to walk left).

**Size on delivery.** Paint at any size, but deliver people at about 256 px on the long side (kings 320) and buildings at 480: the game draws a footman 50 px high, so a 1200 px figure only makes the download twenty times bigger. Oversized files are scaled down on arrival (`--max` on `tools/chromakey.py`, or a Lanczos resize in premultiplied alpha for files already keyed).

**Rose and violet are paint, not key.** The Byzantine rose (#A8366E) and the Mongol violet sit in the same hue band as the magenta key. Since T-054 `tools/defringe.py` only removes an opaque pixel that is close to #FF00FF itself, so it no longer eats rose cloth; still, check a Byzantine or Mongol drop by eye after defringing.

`<faction>` in this game is one of `egyptians`, `romans`, `scottish`, `british`, `mongols`, `vikings`, `byzantines`, `persians`.

## Character guide (read before painting any person)

The player must tell **what a figure is for** at a glance, at the size the game draws it, before reading any name or colour. A fighter must look able to fight. A worker must look like a worker. A spy should be easy to miss. Every people dresses each role its own way. This guide overrides any older brief in this file or the instruction set where they disagree.

### Size: the game sets it, the painting must earn it

Every person is painted at the same real-world scale and framed the same way: feet on the bottom margin, the top of the head, helmet or raised weapon on the top margin, 4 px each side. The game then draws each role at its height on the ladder below (`USCALE` in `js/render.js`, pixels at zoom 1). Do not make a role look bigger by padding the canvas.

| Role | Drawn height | How it should stand |
|---|---|---|
| `serf` | 34 | slight, a little stooped, busy with a tool; never squarer or heavier than a soldier |
| `recruit` | 40 | an ordinary man, upright but unready |
| `scholar` | 42 | robed, still, upright |
| `spy` | 43 | hunched into a cloak, narrow |
| `scout` | 46 | lean, leaning forward, light |
| `bowman` | 49 | upright, bow clear of the body |
| `footman` | 50 | the broadest person on foot: shield forward, weapon up, square shoulders |
| `knight` | 66 | horse and rider; the horse is half the picture |
| `king` | 68 | the house's best kit, unmistakable |

### Colour and contrast

- **Soldiers** (`footman`, `bowman`, `knight`, `king`) wear the people's colour (table below) on at least a quarter of the figure: shield face, tunic or surcoat, cloak, horse cloth. Their darkest third is near-black iron, leather or lacquer. Strong contrast between dark metal and bright cloth is what makes them read as armed men.
- **Serfs and recruits**: undyed working cloth (cream, brown, grey) with only a small touch of the people's colour (a hood, a sash, a patch).
- **Spies**: dark, muted cloak; the colour only as a hidden lining or a thin cord.
- **Scholars**: the people's own scholarly dress; the colour on a stole, sash or book cover.
- **The ghost rule**: no figure may be pale all over. If a figure squinted at on the grass is lighter overall than the ground, it fails.

| People | Colour | Hex |
|---|---|---|
| Egyptians | yellow | #C9A42E |
| Romans | red | #A83A3A |
| Scots | blue | #3A6EA8 |
| British | green | #37753F |
| Mongols | violet | #7A4A98 |
| Vikings | orange | #C0662A |
| Byzantines | rose | #A8366E |
| Persians | teal | #24857E |

Per-people figures are drawn as painted, **not re-dyed**, so the colour must be painted in. These colours replace the "banner/trim accent" lines in the instruction set's kits (which still show the Vikings blue and have no Scots).

### Every role: purpose, silhouette, never

| Role | What it does in the game | Must show (silhouette first) | Never |
|---|---|---|---|
| `serf` | gathers, builds, mines, carries | a working tool in use (axe, pick, hoe, basket, sack); bare head, hood or straw hat; work clothes | helmet, armour, shield, a weapon held as a weapon, a broader stance than a soldier |
| `recruit` | a levy or hired wanderer who barely fights until drilled | everyday clothes, an improvised weapon (club, wood-axe, hay fork), no armour | a shield, helmet or mail; anything that looks drilled |
| `footman` | holds the line, takes the hits | helmet; body armour in the people's style (mail, lamellar, scale, quilted coat, segmented plate); a shield in house colour facing the viewer; spear or sword held out from the body | a bare head; a plain tunic as the only garment; a club |
| `bowman` | shoots from behind the line | the bow drawn or held clear of the body so stave and string read against the ground; quiver; cap or light helmet; padded or light armour | the bow hidden behind the body; the same silhouette as a serf |
| `knight` | the charge | horse and rider; rider in the people's heaviest armour with lance or sword; shield or horse cloth in house colour; a proud, forward horse | a pony with a man in a tunic; an unarmoured rider |
| `scout` | runs or rides far and fast to see | light travelling clothes, a javelin or short bow, a forward lean | heavy armour, a shield |
| `spy` | goes unseen into rival villages | hooded cloak, face in shadow, small knife or satchel | bright colour, a big weapon, a pale all-over cloak |
| `scholar` | studies at the Academy | robes of the people's learned class (scribe, magistrate, monk, rune-carver, shaman, mobad, logothete), book, scroll or instrument | a weapon; armour |
| `king` | the house: when the line ends, the house falls | crown or mark of rule, the richest armour, house colour boldest, on foot or mounted as the people's kings were | the same figure as a knight |

### How each people really looked: workers, soldiers, kings

The owner wants each house's folk to look like the people they are: what they **actually wore**, in their own period. Not a costume-film idea of them. Each people is fixed to one period. Paint every tier from it, and keep the same people recognisable from the field hand to the king. Where an old brief or a delivered figure disagrees with this table, this table wins.

| People (period) | Workers (`serf`, also `recruit` in his own clothes with a tool or club) | Soldiers (`footman`, `bowman`, `knight`: see priority 9 for each) | King (`king`, field figure; the portrait is already painted) |
|---|---|---|---|
| **Egyptians** (New Kingdom, about 1300 BC) | men bare-chested in a short white linen kilt (shendyt) or loincloth, shaven or close-cropped head, barefoot; women in a plain linen sheath dress; wooden hoe, copper sickle, reed baskets on a shoulder yoke | linen-and-leather caps, quilted linen or bronze-scale corselets, tall round-topped hide shields, khopesh and spear; archers with composite bows; chariots for the horse | Pharaoh in the blue war crown (khepresh), broad bead collar, pleated gold-edged kilt, standing in a gilded two-horse chariot with a drawn bow |
| **Romans** (late Republic and early Empire, 1st century) | slaves and coloni in a coarse undyed wool tunic belted at the knee, or an exomis leaving one shoulder bare; straw petasus hat or felt cap; bare feet or hobnailed sandals; iron mattock, pruning hook, wicker basket | legionaries in mail or segmented plate, Imperial-Gallic helmets, red curved scuta, gladius; auxiliary archers in mail; cavalry with oval shields | Imperator in a muscled bronze cuirass with leather strips (pteruges), a crimson general's cloak (paludamentum), laurel wreath, on a white horse |
| **Scots** (Gaelic kingdom, 12th to 13th century) | a long saffron or undyed linen shirt (léine) to the knee, a wool mantle (brat) pinned with a brooch, bare legs, bare feet or rawhide shoes, long hair; foot plough (cas-chrom), peat spade, creel basket. **No kilts or belted plaids**: they come four centuries later | conical helmets, mail shirts or quilted coats over the léine, round targes, long spears and axes; short-bow archers; knights in mail | High King with a gold circlet over a mail coif, fur-lined blue mantle, broadsword, on a dark horse with a blue cloth |
| **British** (English, 13th to 14th century) | villeins in a knee-length wool tunic (cote) belted at the waist, wool hose, linen coif or straw hat, a hood with a short tail, leather turnshoes; billhook, flail, scythe, wooden spade shod with iron | kettle hats, gambesons and mail, heater shields, swords and spears; longbowmen in hoods; knights in mail and great helms with surcoats | King in mail under a green surcoat with gold, a crown over the mail coif, on a barded charger |
| **Mongols** (Mongol Empire, 13th century) | herders in a wool or felt deel wrapped right over left and tied with a sash, a felt hat with an upturned brim, felt boots with turned-up toes, braided hair loops; lasso pole (uurga), felt bundles, milk pail, hand axe | lamellar of lacquered leather and iron, conical helmets with neck guards, recurve bows in cases, sabres; heavy lancers on armoured horses | Khan in a gold-woven silk deel (nasij) with fur trim, a fur hat with a peak, bow case and quiver, on a steppe horse with a saddle cloth |
| **Vikings** (Norse, 9th to 10th century) | thralls in coarse undyed wool with cropped hair; free farmers (karls) in a wool tunic and trousers with wrapped leg bindings, a cloak pinned at the right shoulder; wooden spade, sickle, wood axe | spangenhelms, mail for the rich and padded coats for the rest, painted round shields, bearded axes and spears; hunting bows | Jarl in a mail byrnie with gold arm-rings, a fur-trimmed cloak, a helmet with gilt fittings, sword, an orange round shield, on a stocky northern horse |
| **Byzantines** (Komnenian empire, 11th to 12th century) | tenant farmers (paroikoi) in a long belted wool tunic, trousers and leggings, felt or straw cap, leather boots; ox and wooden plough, mattock, pruning hook, amphora | lamellar klivanion over a quilted coat, helmets with mail aventails, kite shields, spathion; cataphracts in scale on scale-barded horses | Basileus in a gilded lamellar klivanion with a rose and gold cloak, the jewelled crown with hanging pendilia, the imperial **red boots**, on a white horse |
| **Persians** (Sasanian, 3rd to 7th century) | farmers in a knee-length long-sleeved belted tunic over loose trousers tucked into soft boots or bare feet, a round felt cap or headcloth; spade, sickle, water jar for the channels (qanats) | ridge helmets, mail and quilted coats, wicker shields, swords; composite-bow archers; clibanarii in full mail on mailed horses | Shahanshah in the winged crown topped by a globe, with flowing ribbons at the diadem and shoulders, a pearl-edged tunic, a long sword, on a horse with tasselled harness, as on the rock reliefs |

**Women.** About a third of the names the game gives its folk are women's. A serf whose given name is one of those is drawn as `serf_f`, `serf_f_work1` and `serf_f_work2`, in the dress of the Workers column. Delivered and wired 2026-10-19.

### Before delivering: the lineup test

Make one picture per people of `serf`, `recruit`, `footman`, `bowman`, `knight`, `spy`, `scholar` and the king. Scale each to its height on the ladder and stand them on grass in a row. Pass only if:

1. Someone who has never played can point to the three soldiers and the serf without being told.
2. The serf is the smallest and lightest-built figure; the footman is the broadest on foot.
3. Every soldier's people colour can be named from across the room.
4. Nobody is a ghost (see the ghost rule).
5. Set beside another people's lineup, no two serfs or soldiers could be swapped unnoticed.

## Priority 1: the Armoury (new building)

The Armoury makes weapons and armour. It is unlocked by the Metallurgy research and sits beside the forge in a town. One per faction, five in all, each in three states: complete, `_build` and `_ruin`.

- **Size class:** 2x2 tiles since 2026-10-20 (T-080; it was 3x3). The delivered 768 px art is scaled to the footprint, so it needs no repaint. New paintings: 512 px wide, 400-500 px tall at 4x, like the tavern.
- **Must read as at a glance:** an armourer's workshop, *not* the forge. Show:
  - racks of spears and swords under an open-fronted roof
  - shields hung on the wall
  - a mail shirt on a wooden stand
  - a grindstone
  - one small chimney (much smaller than the forge's)
  - a few stacked bow staves

Prompt (Building template, filled):

```text
{FACTION_NAME} ARMOURY, 2x2 footprint, {STATE}. An armourer's workshop: an open-fronted bay with racks of spears and swords, shields hung on the wall, a mail shirt on a wooden stand, a grindstone, stacked bow staves, one small chimney. Faction details: {see below}. Banner in {ACCENT_COLOUR}. Show the south-east face door. Transparent background, small contact shadow, 4x resolution, image size 768x640.
```

| Faction | Faction details to paste | Accent |
|---|---|---|
| Egyptians | mudbrick walls with palm-log beams, khopesh blades and tall wicker-and-hide shields on the racks, linen awning | gold yellow #D9A520 |
| Romans | red-ochre plaster and terracotta tile roof, racks of pila and gladii, curved rectangular scuta stacked against the wall, a lorica segmentata on a stand | crimson #A32A24 |
| Scottish | grey drystone walls and heather thatch, racks of long spears and broadswords, round targe shields studded with brass, a mail shirt on a post | blue #3A6EA8 |
| British | half-timbered walls with a stone base, racks of spears and swords, heater shields, a mail hauberk on a stand, yew bow staves | green #2F6B3A |
| Mongols | a large ger workshop with the felt rolled up on one side, racks of sabres and lances, lacquered lamellar armour on a frame, bow cases | purple #5C3A7A |

Deliver: `assets/factions/<faction>/buildings/armoury.png`, `armoury_build.png` and `armoury_ruin.png`.

## Priority 2: kit and research icons (shared)

These go on the Armoury and Academy buttons and on the stockpile bar. Use the **Goods icon** template, 128x128 px, readable at 32 px.

### Kit (7)

| Key | Subject to paint |
|---|---|
| `spear` | three ash-shafted spears with iron heads, bound together |
| `sword` | a straight steel sword in a leather scabbard, crossguard showing |
| `longbow` | an unstrung yew longbow with a bundle of arrows |
| `crossbow` | a wooden crossbow with steel prod and a few bolts |
| `lance` | a long cavalry lance with a small pennon (plain, no faction colour) |
| `mail` | a folded mail shirt, iron rings visible |
| `plate` | a steel breastplate with shoulder plates, on its side |

Deliver: `assets/shared/ui/gear/<key>.png`.

### Research (9)

One object that stands for each technology, painted like a goods icon:

| Key | Technology | Subject to paint |
|---|---|---|
| `husbandry` | Husbandry | a sheaf of wheat with a wooden sickle |
| `masonry` | Masonry | a dressed stone block with mallet and chisel |
| `drill` | Drill | a wooden practice sword and a straw-stuffed target |
| `metallurgy` | Metallurgy | a clay crucible pouring glowing metal into a mould |
| `fletching` | Fletching | arrows with grey goose feathers and a knife |
| `medicine` | Medicine | a mortar and pestle with herbs and a linen bandage roll |
| `steelcraft` | Steelcraft | a sword blade being quenched, steam rising |
| `mechanics` | Mechanics | a wooden gear wheel and a crossbow trigger nut |
| `engineering` | Engineering | a set square, plumb line and a rolled plan |

Deliver: `assets/shared/ui/tech/<key>.png`.

## Priority 3: soldiers who look armed

Kit changes how a soldier fights. Without art, a soldier with plate looks the same as one without. Paint variant walk frames per faction (Human unit template, 256x256). The game will pick the variant for each soldier's best kit.

| Role and kit | File key | What changes from the plain unit |
|---|---|---|
| footman with spear | `footman_spear` | carries a spear instead of the default weapon |
| footman with sword | `footman_sword` | carries a drawn sword |
| footman in mail or plate | `footman_heavy` | mail coat or plate harness over the tunic, helmet with cheek pieces |
| bowman with longbow | `bowman_longbow` | bow nearly his own height |
| bowman with crossbow | `bowman_crossbow` | holds a crossbow at the hip |
| knight with lance | `knight_lance` | lance couched, small pennon |

This makes 6 variants for each of the 5 factions, 30 in all. Deliver: `assets/factions/<faction>/units/<file key>.png`.

## Priority 4: characters added this week

| Asset | Count | Notes |
|---|---|---|
| **Far-lander portraits** (tavern) | 8 | One each: Norse sea-wolf, Parthian rider, Greek physician, Han drillmaster, Rus bear-hunter, Moorish caravaneer, Aksumite envoy, wandering swordsman of the Eastern Isles. Each as a bust, 300x380, same painted style. Clothing must match the people: no fantasy dress, and none of the "do not" items in the kits. These fill the instruction set's "tavern hero portraits" slot. |
| **Leader portraits** | 5 | One king per house in faction dress: Pharaoh, Imperator, High King, King, Khan. Bust, 300x380, crowned or with his house's mark of rule. Shown in the Council. |
| **Captain marker** | 1 | Small standard or pennon on a pole, 64x64, neutral cloth (the game tints it per house). Drawn above captains. |
| **Deed badges** | 6 | 64x64 badges, painted, no text: Blooded (a red-dipped blade), the Slayer (crossed blades), Kingslayer (a broken crown), Giant-killer (a fallen helm), Death-cheater (a bandaged hand), Wall-breaker (a cracked stone). |
| **Fugitive marker** | 1 | 64x64: a hooded crown, for a king whose house has lost its seat. |

Deliver portraits to `assets/shared/ui/portraits/<key>.png` and markers and badges to `assets/shared/ui/marks/<key>.png`.

## Priority 5: plain soldiers in the same style (new 2026-10-11)

The armed soldiers of priority 3 are painted full length, lit and in each people's dress. The plain soldiers they stand beside are older, darker three-quarter figures shared by every house and recoloured, so an army mixes two looks. Paint the plain soldiers per people to match priority 3 exactly (Human unit template, 256x256 on #FF00FF, full length, feet at the bottom, looking right or straight out, same scale as the armed poses):

| File key | Subject |
|---|---|
| `footman` | the people's ordinary foot soldier with the plain issue weapon (no spear or sword from the Armoury), shield, no armour beyond a cap |
| `bowman` | a short-bow archer in plain dress, quiver at the hip |
| `knight` | the people's horseman with a plain sword, mail-less, small shield |
| `scout` | a light rider or runner in travelling clothes, no armour |
| `recruit` | a hired wanderer or levied villager: work clothes, a club or a farm tool |
| `spy` | a hooded figure in a plain cloak, face shadowed, a small knife |
| `scholar` | a robed scholar with a book or scroll and satchel |

Prompt (Human unit template, filled):

```text
{FACTION_NAME} {ROLE}, full length, standing, three-quarter view looking right. {SUBJECT}. Faction details: {people line from the faction kit}. Trim in {ACCENT_COLOUR}. Flat #FF00FF background, no shadow, 256x256, feet at the bottom edge less 8 px.
```

Deliver: `assets/factions/<faction>/units/<file key>.png` (7 per people, 35 in all). Accent colours and faction details as in the Armoury table above.

> **Superseded for `footman`, `bowman` and `knight`** (owner, 2026-10-12): this brief asked for soldiers with no armour beyond a cap and a mail-less knight, and the result read as civilians. Those three are repainted under priority 9 and the character guide. `recruit`, `scout`, `spy` and `scholar` stand.

## Priority 6: raising and ruined states for every building

The renderer now shows a painted building site while a building is raised and leaves its painted ruin for 30 s where it fell. Only the armoury has them. Paint `_build` and `_ruin` for the rest, most-built first: `barracks`, `keep`, `market`, `mine`, `cottage`, `farm`, `forge`, `foundry`, `tower`, `academy`, `tavern`, `temple`, `archery`, `stable`, `mill`, `warehouse`, `workshop`. Same framing and size as the complete building, Building template with `{STATE}` set to "under construction: timber scaffolding, half-raised walls, a stack of materials" or "ruined: fallen roof, broken walls, scattered goods, no fire".

## Priority 7: the alarm mark (new 2026-10-11, combat feedback T06)

T06 added combat feedback: a pulsing red ring on the minimap where you are being hit, your fighting folk blinking red there, **Space** to jump to the fight, lines from selected soldiers to where they are going, and optional damage numbers. All of that is drawn in code (rings, lines and numbers in the game's own colours) and needs **no painting**. One small painted mark finishes it:

| Key | Size | Subject to paint |
|---|---|---|
| `alarm` | 64x64 | a curved ox-horn war horn with a brass mouthpiece and a leather strap, tilted up as if being blown; no faction colour, no text |

Prompt (Goods icon template, filled):

```text
ALARM MARK, a curved ox-horn war horn with a brass mouthpiece and bands and a plain leather strap, tilted up as if being blown, painted in the same style as the deed badges. Neutral colours only, no faction colour, no text. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 22-64 px).
```

Deliver: `assets/shared/ui/marks/alarm.png` (it is shown in the "...is under attack!" warning at 22 px; it must read on a dark red-bordered panel).

## Priority 35: the coalition mark (1, new 2026-11-12)

Coalition wars (T66, like Crusader Kings III's coalitions and Total War's confederations against the runaway power): when three or more houses fear the same far stronger house and it has wronged one of them (a village taken, a king slain, a war declared), they war on it together under one leader, make no peace of their own and make peace with their leader. The Council shows it on each member's and the foe's house card and in a *Coalitions* list. The line wants a mark in the same set as the watchman, alarm, disguise, tip, counter, scouted-army and battle marks: same **Goods icon** template, neutral colours (no faction colour: any house can join), no text or letters, readable at 15-22 px on the dark Council card. It must not look like the flare mark (one banner on a planted spear: a call to a spot) or the battle mark (a fight over): this one is several houses bound to one cause.

| Key | Size | Subject to paint |
|---|---|---|
| `coalition` | 64x64 | three spear-heads of different make (a leaf blade, a long bodkin, a broad winged head) on short shafts, crossed and bound together at the middle by one twisted cord with a knot |

```text
COALITION MARK, three short spears of different make (a leaf-shaped blade, a long narrow bodkin point and a broad winged head) crossed in a sheaf and bound together at the middle by a single twisted hemp cord tied in a knot, several houses sworn to one cause, painted in the same style as the deed badges, the watchman mark and the battle-report mark: dull iron with worn edges catching the light, ash shafts, rough cord, light from the upper left, soft shadow. Neutral colours only (no banner, no faction colour or emblem), no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 15-22 px).
```

Deliver: `assets/shared/ui/marks/coalition.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'coalition'` to `UI_KEYS.marks` in `js/art.js`; `js/ui.js` already asks for `uiImg('marks', 'coalition', '⚑', 'tico')` on the house card's Coalition line, the Council's Coalitions rows and the *Call a coalition* button (T68, 2026-11-14) and shows the glyph until then (the file is not probed).

## Priority 36: heir trait marks (3, new 2026-11-13)

Heirs as characters (T65, like CK3's traits and Bannerlord's clan members): every heir of a royal line is now a named person with an age and one trait that tells on his reign once crowned: a **soldier** (hardier, strikes harder), a **steward** (his villages pay more tribute) or a **diplomat** (every house that knows his warms to him, and he sways villages further). The trait shows beside each heir on the king's card, on the *Reign* row of a crowned heir and in the heir line of the Council's house card, at 14-18 px. Three marks in the same set as the deed badges, the watchman, counter and coalition marks: same **Goods icon** template, neutral colours (no faction colour: any house's heirs carry them), no text or letters. They must not look like the counter marks (an arrow up or down) or the battle-report mark (a fight over).

| Key | Size | Subject to paint |
|---|---|---|
| `heir_soldier` | 64x64 | a short sword laid across a small round shield, plain iron and leather |
| `heir_steward` | 64x64 | a ring of three iron keys hanging over a small sheaf of wheat |
| `heir_diplomat` | 64x64 | a folded letter sealed with a blob of red-brown wax, a short ribbon trailing |

```text
HEIR TRAIT MARK, SOLDIER: a short broad-bladed sword laid diagonally across a small round wooden shield with an iron boss and a leather rim, painted in the same style as the deed badges, the watchman mark and the coalition mark: dull iron with worn edges catching the light, wood grain, light from the upper left, soft shadow. Neutral colours only (no faction colour or emblem), no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 14-18 px).
HEIR TRAIT MARK, STEWARD: a ring of three heavy iron keys hanging over a small tied sheaf of golden wheat, the same style and light as the soldier mark. Neutral colours, no text. Flat #FF00FF background, centred, 4 px margin, 256x256.
HEIR TRAIT MARK, DIPLOMAT: a folded parchment letter sealed with a round blob of red-brown wax and a short trailing ribbon, the same style and light as the soldier mark. No letters or writing visible on it. Flat #FF00FF background, centred, 4 px margin, 256x256.
```

Deliver: `assets/shared/ui/marks/heir_soldier.png`, `heir_steward.png`, `heir_diplomat.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add the three keys to `UI_KEYS.marks` in `js/art.js`; `js/ui.js` already asks for `uiImg('marks', 'heir_<trait>', glyph)` on the king's card and the Council and shows the glyph until then (the files are not probed).

## Priority 37: the war mark (1, new 2026-11-16)

The war overview (T71, like CK3's war score and Total War's war summary): the Council's new *Wars* section gives one block per war of the player's, with both sides (allies and a coalition's members), battles won and lost, the dead and their worth, villages taken and lost, kings slain, how long it has run and a verdict (*Going your way*, *In the balance*, *Going against you*). Each block is headed by a mark in the same set as the deed badges, the watchman, counter, coalition and battle-report marks: same **Goods icon** template, neutral colours (no faction colour: it heads anyone's war), no text or letters, readable at 15-22 px on the dark Council. It must not look like the battle-report mark (one fight over: a helm on churned earth), the alarm mark (a war horn) or the coalition mark (spear-heads bound by a cord): this one is a whole war, two sides facing each other.

| Key | Size | Subject to paint |
|---|---|---|
| `war` | 64x64 | two plain war banners on tall poles leaning toward each other so the poles cross low, one pale and one dark cloth (no emblem), over a strip of bare earth |

```text
WAR MARK, two plain cloth war banners on tall ash poles leaning toward each other so that the poles cross near the bottom, one banner pale undyed linen and the other dark undyed wool, both a little ragged at the edges, no emblem or device on either, over a narrow strip of bare trodden earth, painted in the same style as the deed badges, the battle-report mark and the coalition mark: worn cloth with soft folds, wood grain, light from the upper left, soft shadow. Neutral colours only (no faction colour), no weapons, no blood, no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 15-22 px).
```

Deliver: `assets/shared/ui/marks/war.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'war'` to `UI_KEYS.marks` in `js/art.js`; `warsHtml()` in `js/ui.js` already asks for `uiImg('marks', 'war', '⚔', 'tico')` and shows the glyph until then (the file is not probed).

## Priority 38: the cede mark (1, new 2026-11-17)

Peace terms (T72, like CK3's war goals and Total War's peace for a province): at war, a rival's card offers *Peace, they cede X* (their village nearest your seat) and *Peace, you cede Y* (yours nearest theirs); rivals ask and offer the same by letter. Both buttons carry a mark in the same set as the deed badges, the coalition, battle-report and war marks: same **Goods icon** template, neutral colours (no faction colour: either side may give), no text or letters, readable at 15-22 px on the dark Council. It must not look like the war mark (two banners), the coalition mark (bound spear-heads) or a letter: this one is land handed over, a deed with a seal.

| Key | Size | Subject to paint |
|---|---|---|
| `cede` | 64x64 | a rolled parchment charter, half open, with a round wax seal on a cord, laid across the low thatched roof of a small cottage seen from the front |

```text
CEDE MARK, a rolled parchment charter half unrolled, plain cream vellum with no visible writing, a round dark red wax seal hanging from it on a short plaited cord, the charter laid diagonally across the low thatched roof of a small whitewashed cottage seen from the front, painted in the same style as the deed badges, the coalition mark and the war mark: soft vellum folds, straw texture, light from the upper left, soft shadow. Neutral colours only (no faction colour, the seal plain with no emblem), no text or letters, no weapons. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 15-22 px).
```

Deliver: `assets/shared/ui/marks/cede.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'cede'` to `UI_KEYS.marks` in `js/art.js`; `houseCard()` in `js/ui.js` already asks for `uiImg('marks', 'cede', '📜', 'tico')` on both buttons and shows the glyph until then (the file is not probed).

## Priority 39: battle aftermath (3, new 2026-11-19)

The battle afterwards (T67, like Total War's battle markers and the bodies and broken arms its fields keep): where men fell in a battle, the field keeps something of them for five minutes, fading over the last ninety seconds, so a valley shows where it was fought over. A king who falls leaves his banner; every other man a broken spear or a dropped shield (the game picks one per spot). Ground objects in the board's style, like the ore deposits (priority 18) and the props in `assets/world/`: lying flat on bare earth, three-quarter top-down view, small (drawn about 24 px wide at normal zoom, so one clear silhouette, no fine detail that matters). No bodies, no blood, no people (the battle-report mark keeps the same rule). The banner's cloth is **neutral** (pale undyed linen): the game dyes it in the fallen king's house colour, like the captain's standard (gap 5 below). Units walk over them, so keep them low and quiet in colour: they must never be mistaken for a resource, a deposit or a unit.

| Key | Size | Subject to paint |
|---|---|---|
| `spear` | 128x64 | an ash spear shaft snapped in two, both pieces lying on the trodden earth, the leaf-shaped iron head on the longer piece, a little scuffed dirt around |
| `shield` | 96x64 | a round wooden shield lying face up, iron boss and rim, planks split along one edge, plain unpainted wood (no device) |
| `banner` | 128x64 | a banner pole lying aslant on the ground, its pale undyed linen cloth crumpled and half folded under it, a short broken crossbar |

```text
BATTLE AFTERMATH, {SUBJECT FROM THE TABLE}, lying flat on bare trampled earth after a battle, hand-painted in the same style as the board's ore deposits and rocks: three-quarter top-down view, warm low sun from the upper left, soft contact shadow painted in, muted natural colours (weathered wood, dull iron, undyed linen). Neutral colours only (no faction colour or emblem), no bodies, no blood, no people, no text or letters. Flat #FF00FF background, centred, 4 px margin, {SIZE} (shown about 24 px wide).
```

Deliver: `assets/shared/aftermath/spear.png`, `shield.png`, `banner.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and list the keys in `AFTER_PAINTED` in `js/art.js`; `aftermath()` in `js/render.js` already draws `AFTER_ART[kind]` at 24 px wide (the banner dyed in the house colour, each piece mirrored at random) over a smudge of trampled earth, and the drawn pieces until then. Check in game at zoom 1 and 2 that nothing reads as pink, a resource or a unit.

## Priority 40: the request mark (1, new 2026-11-21)

Villages that ask (T56, like Against the Storm's resolve and CK3's vassal requests): now and then a village you hold asks for what it lacks: grain when its store runs low, a guard when foe soldiers come near, a feast after a victory nearby. Met in time it gains loyalty, left unanswered it loses some. One mark serves all three requests: over the village on the field (about 20 px tall at normal zoom, above its loyalty bar) and at the head of the *Asks* line on its card (15-22 px). Same set as the tip, watchman and coalition marks: **Goods icon** template, neutral colours (no faction colour: every people's villages ask), no text or letters. It must not read as the alarm mark (a war horn: danger), the tip mark or a letter: this is a small plea from common folk, not a lord's letter or an alarm.

| Key | Size | Subject to paint |
|---|---|---|
| `need` | 64x64 | a small cream linen pennant, swallow-tailed, hung from a short rough wooden staff with a knotted hemp cord tied round it, the cloth lifting a little in the wind, seen from the front |

```text
REQUEST MARK, a small swallow-tailed pennant of plain cream linen hung from a short rough wooden staff, a knotted hemp cord tied round the staff below the cloth, the cloth lifting a little in the wind, seen from the front, painted in the same style as the tip mark, the watchman mark and the coalition mark: soft linen folds, wood grain, light from the upper left, soft shadow. Neutral colours only (no faction colour, no emblem on the cloth), no text or letters, no weapons, no horn. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 15-22 px).
```

Deliver: `assets/shared/ui/marks/need.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'need'` to `UI_KEYS.marks` in `js/art.js`; `village()` in `js/render.js` already asks `this.mark(ctx, 'need', ...)` over the village and `needRow()` in `js/ui.js` asks `uiImg('marks', 'need', '❕', 'tico')` on the card, each drawing its stand-in until then. Check in game at zoom 1 and 2 that it sits clear of the bars and the garrison badge and never reads as pink.

## Priority 41: crown-work icons (3, new 2026-11-24)

Great works (T12, like AoE II's wonders, AoE IV's landmarks and CK3's great buildings): a house that has piled up grain, timber and coin raises up to three great works at a keep: a **Great Hall** (the keep sways villages harder and feasts cost half), a **Great Temple** (every house thinks better of it) and a **Curtain Wall** (more health and arrows). Each icon is used twice: as the keep's command-card button (shown at 24-32 px) and as a small mark at the keep's foot on the field (about 14 px at zoom 1). Same set as the order icons (priority 14, 20-23, 25-26, 30): **Goods icon** template, neutral colours (no faction colour: every people raises them), no text or letters, subject weighted to the lower left with the top-right eighth empty (gap 6, the hotkey corner), one bold silhouette that still reads at 14 px (gap 9). Generic and timeless across the eight peoples: no cross, crescent, fire altar or other single faith's sign on the temple, no single people's roof shape.

| Key | Size | Subject to paint |
|---|---|---|
| `work_hall` | 64x64 | a long timber-and-stone feasting hall seen three-quarter on: a steep gabled roof, a wide double door with warm light inside, a little smoke from a roof vent |
| `work_temple` | 64x64 | a small domed-and-columned stone shrine with a tall flame burning in a bronze bowl before its door, warm candlelight in the doorway |
| `work_wall` | 64x64 | a short run of grey ashlar curtain wall with three crenels and a squat round corner tower, a dark arrow slit, ivy at its foot |

```text
CROWN-WORK ICONS, three separate icons in one style: (1) a long timber-and-stone feasting hall with a steep gabled roof and a wide double door glowing with warm light, a little smoke from the roof vent; (2) a small domed stone shrine with two columns and a tall flame burning in a bronze bowl before its door; (3) a short run of grey ashlar curtain wall with three crenels and a squat round corner tower with a dark arrow slit, ivy at its foot. Each seen three-quarter from the upper left, painted in the same style as the order icons (feast, bell, repeat): soft painted stone and timber, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no banner, no religious symbol of any one faith), no text or letters, no people. Flat #FF00FF background, 4 px margin, 256x256 each (shown at 14-32 px).
```

Deliver: `assets/shared/ui/orders/work_hall.png`, `work_temple.png`, `work_wall.png`, and the same three under `assets/shared/ui/marks/` (copies are fine). Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, add the keys to `UI_KEYS.orders` and `UI_KEYS.marks` in `js/art.js`; `workBtn()` in `js/ui.js` already asks `uiArt('orders', 'work_' + k)` and `worksMarks()` in `js/render.js` asks `this.mark(ctx, 'work_' + k, ...)`, each drawing its stand-in until then. Check in game (`node tools/works-smoke.cjs shot.png`) that the marks sit at the keep's foot clear of its garrison badge and health bar, and never read as pink.

## Priority 42: mercenary mark (1, new 2026-11-26)

Mercenary companies (T78, like AoE II's and Northgard's mercenaries, Bannerlord's hired troops): a tavern hires out a whole company of Trained soldiers for coin, paid dear by the minute and gone when the coin runs out. One mark marks them everywhere: the tavern's three *Mercenary companies* buttons (24-32 px), the *Company* row on a hired man's card and a rival's *Mercenaries* line in the Council (15-18 px), and a tiny mark at a hired man's feet on the field (about 11 px at zoom 1, so it must read as a purse from its silhouette alone). Same set as the order icons (priority 14, 20-23, 25-26, 30) and the coin of the goods icons: **Goods icon** template, neutral colours (no faction colour: any house hires them), no text or letters, subject weighted to the lower left with the top-right eighth empty (gap 6), one bold silhouette (gap 9).

| Key | Size | Subject to paint |
|---|---|---|
| `merc` | 64x64 | a round leather coin purse tied at the neck with a cord, fat with coin, two or three gold coins spilled beside it, a short plain sword hilt leaning behind it |

```text
MERCENARY MARK, a round brown leather coin purse tied at the neck with a knotted cord, fat with coin, two or three worn gold coins spilled on the ground beside it, the plain iron hilt of a short sword leaning behind it, seen three-quarter from the upper left, painted in the same style as the order icons (feast, bell, repeat) and the coin goods icon: soft painted leather and metal, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem, no banner), no text or letters, no people. Flat #FF00FF background, 4 px margin, 256x256 (shown at 11-32 px).
```

Deliver: `assets/shared/ui/orders/merc.png` and the same under `assets/shared/ui/marks/merc.png` (a copy is fine). Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, add `'merc'` to `UI_KEYS.orders` and `UI_KEYS.marks` in `js/art.js`; `companyPanel()` in `js/ui.js` already asks `uiArt('orders', 'merc')` and `unit()` in `js/render.js` asks `this.mark(ctx, 'merc', ...)`, each drawing its stand-in until then (`mercLine()` and `companyLine()` keep the 💰 glyph; swap them to `uiImg('marks', 'merc', '💰', 'tico')` on delivery). Check in game at zoom 1 and 2 that the field mark sits at the man's feet clear of the selection ring and never reads as pink.

## Priority 43: season marks (4, new 2026-11-28)

Seasons (T07, like Manor Lords' and Northgard's winters): the year turns every 150 s a season; in winter farms lie still and every soul eats from the stockpile. A strip beside the HUD clock names the season; each season wants a tiny mark at its head (14-16 px, so each must read from its silhouette alone). Same set as the order icons (priority 14, 20-23, 25-26, 30) and the goods icons: **Goods icon** template, neutral colours (no faction colour: the season is the same for every house), no text or letters, subject weighted to the lower left with the top-right eighth empty (gap 6), one bold silhouette (gap 9). Painted, never cartoony: no faces on the sun, no smiling flowers.

| Key | Size | Subject to paint |
|---|---|---|
| `season_spring` | 64x64 | a young green shoot of barley with two leaves rising from a small clod of dark ploughed earth |
| `season_summer` | 64x64 | a low warm sun disc with short soft rays over a thin line of ripe green field |
| `season_autumn` | 64x64 | a bound golden sheaf of wheat, tied at the waist with a twist of straw |
| `season_winter` | 64x64 | a bare dark twig with a crust of snow along it and a single pale frost-blue snowflake beside it |

```text
SEASON MARK - <SEASON>, <subject from the table>, seen three-quarter from the upper left, painted in the same style as the order icons (feast, bell, repeat) and the grain goods icon: soft painted forms, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Natural colours only (no faction colour, no emblem, no banner), no text or letters, no people, no faces. Flat #FF00FF background, 4 px margin, 256x256 (shown at 14-16 px).
```

Deliver: `assets/shared/ui/marks/season_spring.png`, `season_summer.png`, `season_autumn.png`, `season_winter.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, add the four keys to `UI_KEYS.marks` in `js/art.js`, and in `renderSeason()` in `js/ui.js` put `uiImg('marks', 'season_' + key, '', 'tico')` before the strip's text (the strip is text only until then). Check at 1366x768 that the strip still fits the top bar beside the clock.

## Priority 44: frost mark (1, new 2026-12-03)

Winter in the field (T81, like Total War's winter attrition and CK3's campaigning season): in winter a host camped far from its own lands wears down in the cold, to 40% of its health, never further. One mark heads the *Cold* row on the card of a man who feels it (15-18 px, so it must read from its silhouette alone). Same set as the order icons (priority 14, 20-23, 25-26, 30) and the season marks (43): **Goods icon** template, neutral colours (no faction colour: the cold bites every house alike), no text or letters, subject weighted to the lower left with the top-right eighth empty (gap 6), one bold silhouette (gap 9). Painted, never cartoony: no face, no shivering figure.

| Key | Size | Subject to paint |
|---|---|---|
| `cold` | 64x64 | a plain iron nasal helmet resting on a drift of snow, its rim rimed with frost and three short icicles hanging from it, a pale frost-blue glint on the steel |

```text
FROST MARK, a plain iron nasal helmet lying on a small drift of snow, its rim white with hoar frost and three short icicles hanging from the brow, a pale frost-blue glint on the cold steel, seen three-quarter from the upper left, painted in the same style as the order icons (feast, bell, repeat) and the season marks: soft painted metal and snow, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem, no banner), no text or letters, no people, no faces. Flat #FF00FF background, 4 px margin, 256x256 (shown at 15-18 px).
```

Deliver: `assets/shared/ui/orders/cold.png` and the same under `assets/shared/ui/marks/cold.png` (a copy is fine). Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, add `'cold'` to `UI_KEYS.orders` (and `UI_KEYS.marks`) in `js/art.js`; `coldLine()` in `js/ui.js` already asks `uiImg('orders', 'cold', '❄', 'tico')`. Check at 1366x768 that the row still fits the card and the mark never reads as pink.

## Priority 45: field camps and the Make camp icon (17, new 2026-12-09)

Field camps (T83, like Total War's encamp stance and Bannerlord's and Manor Lords' camps): a band of three or more soldiers out in the field may make camp where it stands. The camp keeps the house's soldiers within 6 tiles from winter's cold (T81) and mends the idle; it is struck when its men march off and burnt by a foe who finds it empty. It is **not a building**: it has no footprint and stands on open ground among the men, so paint it low and loose, like a ground object that people walk round, never a walled enclosure. Drawn about 64-72 px wide at normal zoom (2x2 tiles' width), centred on the fire. Two states: `camp` (standing: three or four tents, the fire lit, a few packs and a spear stack) and `camp_build` (raising: one tent up, the others still bundles of canvas and poles on the ground, no fire yet). The tents are of the people's own making, the cloth **mostly undyed**; one small pennant on a pole is **neutral pale cloth** that the game dyes in the house colour (gap 5). No people in the picture (the soldiers stand round it in the game).

| People | Camp details to paste |
|---|---|
| Egyptians | low linen awnings on palm-wood poles, reed mats, water jars, a cooking fire in a ring of mudbrick |
| Romans | rows of square leather contubernium tents (papilio), a stack of pila and curved scuta, a turf-ringed hearth |
| Scottish | low ridge tents of brown wool over hazel poles, heather bedding, a peat fire in a ring of fieldstones |
| British | ridge tents of undyed canvas with guy ropes, a spear stack, a cauldron on a tripod over the fire |
| Mongols | two small travelling gers of grey felt, saddles and bow cases on the ground, a dung fire in a stone ring |
| Vikings | A-frame tents of striped wool over carved poles, round shields leaning on a sea chest, a long fire pit |
| Byzantines | round pavilion tents of pale linen with a red border, a rack of kontaria, a bronze brazier |
| Persians | a domed pavilion of patterned felt with a carpet before the door, wicker shields, a fire in a copper basin |

```text
{PEOPLE} FIELD CAMP, {STATE}: {CAMP DETAILS FROM THE TABLE}, three or four tents round a small campfire on open trampled grass, a few packs and a spear stack, one small pennant on a pole in pale undyed cloth. Hand-painted in the same style as the board's buildings and ore deposits: three-quarter top-down view, warm low sun from the upper left, soft contact shadow painted in, muted natural colours. No walls, no palisade, no people, no text or letters. Transparent background (or flat #FF00FF), 4 px margin, 512x400 (shown about 70 px wide).
```

`{STATE}`: "standing: the tents pitched, the fire lit, smoke rising thinly" for `camp`; "being raised: one tent up, the rest still bundles of canvas and poles on the ground, the fire laid but not lit" for `camp_build`.

The order icon, in the same set as the order icons (priority 14, 20-23, 25-26, 30): **Goods icon** template, neutral colours, subject weighted to the lower left with the top-right eighth empty (gap 6), one bold silhouette (gap 9):

| Key | Size | Subject to paint |
|---|---|---|
| `camp` | 64x64 | a single ridge tent of undyed canvas with its door flap open and a small campfire before it, seen three-quarter from the upper left |
| `strikecamp` | 64x64 | (added 2026-12-16, T83 slice 2) the same ridge tent half down: one pole leaning, the canvas sagging and being rolled, the fire out with a thin wisp of smoke |

```text
MAKE CAMP ORDER ICON, a single small ridge tent of undyed canvas on two poles with its door flap tied open, a small campfire with three logs before it, painted in the same style as the order icons (feast, bell, repeat, war cry): soft painted cloth and wood, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem), no text or letters, no people. Flat #FF00FF background, 4 px margin, 256x256 (shown at 15-32 px).
```

```text
STRIKE CAMP ORDER ICON, the same small ridge tent of undyed canvas coming down: one pole leaning, the canvas sagging and half rolled, the campfire before it out with a thin wisp of smoke, painted in the same style as the order icons (feast, bell, repeat, war cry): soft painted cloth and wood, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem), no text or letters, no people. Flat #FF00FF background, 4 px margin, 256x256 (shown at 15-32 px).
```

Deliver: `assets/factions/<people>/buildings/camp.png` and `camp_build.png` for all eight peoples, and `assets/shared/ui/orders/camp.png` and `strikecamp.png`. The *Strike camp* button (T83 slice 2) asks `uiArt('orders', 'camp')` today: on delivery add `'strikecamp'` to `UI_KEYS.orders` and point the button at it. The minimap draws each camp as a small tent in the house colour and lays the painted `camp` icon over it once delivered. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`; add `'camp'` to `UI_KEYS.orders` in `js/art.js` (the button and the *Camp* row already ask `uiArt('orders', 'camp')`), load the camp pictures per people and draw them in `camps()` in `js/render.js` centred on the camp at about 70 px wide (dyeing the pennant as the captain standard is dyed), keeping the drawn tents as the fallback. Check at zoom 1 and 2 that soldiers standing round it read in front of it and nothing shows pink.

## Priority 46: flooded fords and the flood mark (4, new 2026-12-10)

Spring floods (T81, like Total War's and CK3's campaigning seasons and Manor Lords' river crossings): from the second year, for the first minute of spring (the climate sets how long: 45 s on the steppe, 30 s in the desert, 75 s in the highlands, 90 s in the Winter lands) the river runs over every ford and nobody crosses until the waters fall. Each ford tile then wants a flooded look laid **over** the painted ground in place of the code's wash, and the season strip a tiny mark while it lasts.

**Ford tiles.** Same set as the ground tiles in `assets/terrain/` (128x78, an isometric diamond 2:1 with transparent corners outside it): **Terrain tile** template from the instruction set. Brown-grey meltwater, fast and silty, running across the diamond from upper left to lower right; the ford's plank walkway and stepping stones just visible as darker shapes under the water at one or two points; a line or two of pale foam where the current breaks on a plank. It must join the painted river (`T_WATER`) on either side without a seam: keep the edges a slightly muddier version of the river's colour. Three variants (`ford_flood_0`, `_1`, `_2`) differing only in where the foam and the drowned planks fall. Natural colours, no faction colour, no people, no text.

```text
FLOODED FORD TILE, variant {N}: an isometric diamond of fast brown-grey spring meltwater running over a drowned wooden ford, the planks and stepping stones just visible as darker shapes beneath, a thin line of pale foam where the current breaks over one plank, silt swirling, painted in the same style as the valley's ground tiles and river: soft painted water, light from the upper left, muted natural colours. Fills the diamond exactly, transparent outside it (or flat #FF00FF), seamless with plain river water on two opposite edges. No people, no boats, no text or letters. 512x312 (shown 128x78).
```

**Flood mark.** Same set as the season marks (priority 43): **Goods icon** template, neutral colours, subject weighted to the lower left with the top-right eighth empty (gap 6), one bold silhouette (gap 9).

| Key | Size | Subject to paint |
|---|---|---|
| `flood` | 64x64 | the end of a wooden ford plank with a mooring post, brown water washing over it in a curl of pale foam |

```text
FLOOD MARK, the end of a wooden ford plank and its mooring post half under fast brown spring water, a curl of pale foam breaking over the plank, seen three-quarter from the upper left, painted in the same style as the season marks and the order icons: soft painted wood and water, light from the upper left, soft shadow, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem), no text or letters, no people, no faces. Flat #FF00FF background, 4 px margin, 256x256 (shown at 14-16 px).
```

Deliver: `assets/terrain/ford_flood_0.png`, `ford_flood_1.png`, `ford_flood_2.png` and `assets/shared/ui/marks/flood.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), check the tiles' corners are transparent and run `tools/art-lint.py`; load the three tiles in `js/render.js` and draw one per ford tile (variant by `hash(x, y)`) in `floodWash()` while `g.fordShut`, keeping the code's wash as the fallback; add `'flood'` to `UI_KEYS.marks` in `js/art.js` and put `uiImg('marks', 'flood', '', 'tico')` before *floods* in `renderSeason()` in `js/ui.js`. Check at zoom 1 and 2 that the flooded fords meet the river without a seam, that men halted at the bank read in front of the water, and that nothing shows pink.

## Priority 47: message-log marks (3, new 2026-12-14)

The message log (T88, like AoE IV's and Total War's event log and CK3's notification list): **J** or the *Log* button under the minimap opens the house's last 60 messages, newest first, each line marked down its left edge by kind. Alarms and wars already wear the painted war-horn mark (`alarm`, priority 7); the other three kinds want a small mark in front of the line, in the same set as the watchman, alarm, tip, counter and season marks: **Goods icon** template, neutral colours (no faction colour), no text or letters, one bold silhouette readable at 16 px on the dark panel (gap 9), subject weighted to the lower left with the top-right eighth empty (gap 6). None may look like the alarm horn, the tip mark or the request mark.

| Key | Size | Subject to paint |
|---|---|---|
| `msgwarn` | 64x64 | a small bronze hand bell on a short iron bracket, tilted as it swings, a dark clapper showing: a warning, quieter than the war horn |
| `msggood` | 64x64 | a small green laurel sprig tied with a pale linen ribbon: good news |
| `msgnews` | 64x64 | a short rolled letter of pale parchment, loosely tied with brown cord, a plain blob of undyed wax on the cord: news of the valley |

```text
MESSAGE MARK ({KEY}): {SUBJECT FROM THE TABLE}, painted in the same style as the alarm mark, the watchman mark and the season marks: soft painted bronze, leaf, parchment and cord, light from the upper left, soft shadow, one bold silhouette, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem, no seal device), no text, letters or numbers, no people, no faces. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 16 px).
```

Deliver: `assets/shared/ui/marks/msgwarn.png`, `msggood.png`, `msgnews.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), check the corner pixels are transparent and run `tools/art-lint.py`, then add `'msgwarn'`, `'msggood'`, `'msgnews'` to `UI_KEYS.marks` in `js/art.js`; `logHtml()` in `js/ui.js` already asks for `uiArt('marks', 'msgwarn'|'msggood'|'msgnews')` in front of each line of that kind (16 px, `#logPanel .lrow img.ico`) and shows only the coloured edge until then (the files are not probed). Check at 1366x768 with `node tools/log-smoke.cjs shot.png` that the marks read at 16 px and nothing shows pink.

## Priority 48: sacred sites and the relic chest (4, new 2026-12-21)

Sacred sites (T82, like AoE II's relics and monasteries, AoE IV's sacred sites and Northgard's lore stones): three to five old shrines stand on open ground between the houses (three on the small board, four on the standard, five on the huge; none in the tutorial). Each is a **2x2 footprint** that blocks the ground like a village, drawn about **112 px wide** at zoom 1 and centred on the footprint, its foot about 26 px below the centre. It belongs to no people: paint it **older than every house**, weathered and mossy, so it sits as well on steppe, sand, snow or grass (the climate is the board's, not the shrine's). The house holding it is shown by the game with a pennant in its colour beside the altar, so **no house colour and no emblem** in the painting; a small pole socket of stone beside the altar (front right) is where the game plants it.

| State | Key | What to paint |
|---|---|---|
| free | `shrine_free` | a ring of eight weathered standing stones (waist to head height, grey, lichen and moss at their feet) round a flat altar slab on a low plinth, a worn earth path round it, a few wild flowers, no lights |
| held | `shrine_held` | the same, with small clay votive lamps burning on the altar, a garland of greenery laid on it, and pilgrims' offerings (a bowl, ribbons of undyed cloth tied to one stone) |
| contested | `shrine_contested` | the same as held, the lamps knocked over and one guttering, trampled ground, a broken spear shaft lying by the altar |

```text
ANCIENT SACRED SITE, {STATE}: {WHAT TO PAINT FROM THE TABLE}, an isometric 2x2-tile ground object on open grass, three-quarter top-down view matching the board's buildings, warm low sun from the upper left, soft contact shadow painted in, muted natural stone, moss and earth colours. Older than any kingdom, belonging to no people: no faction colour, no banner, no cross or crescent or other modern religious symbol, no people, no text or letters. A small empty stone socket beside the altar at front right (the game plants a pennant there). Transparent background (or flat #FF00FF), 4 px margin, 512x440 (shown about 112 px wide).
```

The relic chest (T96, in the game since 2026-12-28: three or four relics lie in the wild, a soldier or scout takes one up and bears it slowly home to a keep or temple, where it pays pilgrims' coin; drawn on the ground where it lies, in the bearer's arms, and wanted at 16-24 px for the Council's *Relics* rows), in the same set as the goods icons and marks: **Goods icon** template, neutral colours, one bold silhouette readable at 16-24 px (gap 9), subject weighted to the lower left with the top-right eighth empty (gap 6).

| Key | Size | Subject to paint |
|---|---|---|
| `relic` | 64x64 | a small oak reliquary chest bound with dark iron straps, a pitched lid with a plain gilt ridge, a faint warm glow at the seam of the lid |

```text
RELIC CHEST MARK, a small oak reliquary chest bound with dark iron straps and studs, a pitched lid with a plain gilt ridge, a faint warm glow escaping at the seam of the lid, seen three-quarter from the upper left, painted in the same style as the goods icons and the season marks: soft painted wood, iron and gilt, light from the upper left, soft shadow, one bold silhouette, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem, no religious symbol), no text or letters, no people. Flat #FF00FF background, 4 px margin, 256x256 (shown at 16-24 px).
```

Deliver: `assets/shared/sites/shrine_free.png`, `shrine_held.png`, `shrine_contested.png` and `assets/shared/sites/relic.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), check the corner pixels are transparent and run `tools/art-lint.py`; list the three states in `SHRINE_PAINTED` in `js/art.js` (`shrine()` in `js/render.js` already draws `SHRINE_ART[state]` at 112 px wide, falling back to the free state, then to the stones drawn in code, and plants the holder's pennant and the capture bar over it); move the pennant's foot to the painted socket if it does not sit there. Check at zoom 1 and 2 that soldiers standing round the site read in front of it on its south and east sides and behind it on the north and west, and that nothing shows pink. The relic: key it the same way, then list `'relic'` in `RELIC_PAINTED` in `js/art.js`; `relicChest()` in `js/render.js` already draws `RELIC_ART.relic` with its foot at the chest's foot (22 px wide on the ground, 14 px in a bearer's arms) and keeps the warm glow under it. Check at zoom 1 and 2 that a bearer's chest sits against his body, not floating, and reads at 14 px.

## Priority 49: the daily valley mark (1, new 2026-12-27)

The daily valley (T08, like AoE IV's and Against the Storm's daily challenges and every roguelike's daily seed): Skirmish > *Daily valley* deals the same valley to every player for a UTC day, and the end card books the try and names the day's best time to conquest. The end card's daily line wants a small mark in front of it (and later the menu button and a Feats shelf, T102), in the same set as the watchman mark, the season marks and the message marks.

| Key | Size | Subject to paint |
|---|---|---|
| `daily` | 64x64 | a small round sundial of weathered bronze on a low grey stone drum, the gnomon's shadow falling across worn hour lines, one sprig of green at the foot of the stone: today's valley |

```text
DAILY VALLEY MARK, a small round sundial of weathered bronze set on a low grey stone drum, the gnomon's crisp shadow falling across worn engraved hour lines (no numerals), one small sprig of green at the foot of the stone, seen three-quarter from the upper left, painted in the same style as the watchman mark, the season marks and the message marks: soft painted bronze and stone, light from the upper left, soft shadow, one bold silhouette readable at 16-24 px, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem), no text, letters or numerals. Transparent background (or a flat #FF00FF key with nothing magenta in the subject), centred, a small margin.
Negative: cartoon, flat vector, glossy mobile-game icon, clock face with numbers, modern watch, 3D render, text, watermark, frame, drop shadow box.
```

Deliver: `assets/shared/ui/marks/daily.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), check the corner pixels are transparent and run `tools/art-lint.py`, then add `'daily'` to `UI_KEYS.marks` in `js/art.js`; `dailyEnd()` in `js/ui.js` already asks for `uiArt('marks', 'daily')` and shows plain text until it is listed.

## Priority 50: the wedding mark (1, new 2026-12-29)

Royal marriages (T69, like Crusader Kings III's marriage alliances and Bannerlord's clan marriages): a house gives an heir of its line in marriage to another, losing a life of its royal line but binding the two houses as kin. The Council card's *Wed <heir> to their line* button and the *Kin by marriage* line want a small mark in front of them, in the same set as the coalition mark, the daily mark and the message marks. Since 2026-12-30 (T69 slice 2) the same mark also stands on the *Accept the match* button of a rival's letter offering a match; one icon, read at 16-20 px in all three places.

| Key | Size | Subject to paint |
|---|---|---|
| `wedding` | 64x64 | two hands clasped at the wrist, one in a dark wool sleeve, one in a pale linen sleeve with a thin gold cuff, under a small plain gold circlet crown: two houses joined |

```text
WEDDING MARK, two hands clasped at the wrist in a handfast, one in a dark undyed wool sleeve, one in a pale linen sleeve edged with a thin gold cuff, a small plain gold circlet crown resting just above the clasp, seen three-quarter from the upper left, painted in the same style as the coalition mark, the watchman mark and the season marks: soft painted cloth, skin and gold, light from the upper left, soft shadow, one bold silhouette readable at 16-24 px, subject weighted to the lower left with the top-right corner empty. Neutral colours only (no faction colour, no emblem, no heraldry), no text. Transparent background (or a flat #FF00FF key with nothing magenta in the subject), centred, a small margin.
Negative: cartoon, flat vector, glossy mobile-game icon, modern wedding rings, hearts, roses, cupid, 3D render, text, watermark, frame, drop shadow box.
```

Deliver: `assets/shared/ui/marks/wedding.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), check the corner pixels are transparent and run `tools/art-lint.py`, then add `'wedding'` to `UI_KEYS.marks` in `js/art.js`; `marryRow()` in `js/ui.js` already asks for `uiArt('marks', 'wedding')` and shows 💍 until it is listed.

## Priority 51: outlaws and their camp (7, new 2026-12-31)

Outlaw camps (T84, like Manor Lords' bandit camps, Northgard's wild dens and AoE's gaia threats): three or four bands of outlaws camp in the wild between the houses (three on the small board, four on the standard and huge; none in the tutorial). They belong to **no people** and serve no lord: masterless men, runaway serfs and broken soldiers of every land. A band of three to five strikes any man who comes within 4 tiles of its fire and every 45 s goes out to rob the nearest camel, serf, mine or village within 12 tiles that has no soldier of its own house near; soldiers who break it take its hoard. Since slice 2 (2027-01-01) two men of a band walk out on every raid, so **the walk frames are now in use**: `raiders()` in `js/render.js` draws the party in a file on the road (30 px tall at zoom 1, mirrored to face the way they walk, the first man with a sack of plunder once they have robbed), taking `OUTLAW_ART.outlaw_walk1`-`4` in turn while they walk and the still while they stand and fight; until painted they are the code-drawn hooded men. Today's band round the fire uses the still.

**The outlaw** (one figure for every outlaw, shared): Human unit template, 256x256, full length, feet at the bottom edge less 8 px, three-quarter view **looking right** (gap 4), drawn about 30 px tall at zoom 1, the size of a serf (character guide: a man of the people, not a soldier). He must read at a glance as *not of any house*: **no house colour, no emblem, no uniform kit**. Dun, moss and mud colours, a deep hood that shadows the face, mismatched scraps of gear (a dented kettle-hat on one, a stolen mail sleeve on another is fine for a still but keep this one plain), and a weapon that tells him from a serf: a long knife and a hunting spear, or a cudgel and a short bow on his back. Thin and hard, never cartoon-villainous, no mask, no skull motifs.

```text
OUTLAW, full length, standing, three-quarter view looking right. A masterless man of the wild woods who belongs to no kingdom: a deep hood of undyed dun wool shadowing a lean, unshaven face, a patched moss-green and brown cloak over a stained linen shirt, leather leggings bound with cord, worn turnshoes, a hunting spear in his right hand and a long knife at his belt, a small sack of plunder over his shoulder. Muted earth colours only: dun, moss, mud brown, faded green; no faction colour, no emblem, no heraldry, no armour of any people. Hand-painted in the same style as the board's serfs and recruits (soft painted cloth and leather, light from the upper left), not cartoony. Flat #FF00FF background, no shadow, 256x256, feet at the bottom edge less 8 px.
Negative: Robin Hood costume, feathered cap, bright green tights, skull mask, fantasy rogue, cartoon, 3D render, text, watermark.
```

Walk frames `outlaw_walk1`-`outlaw_walk4`: the same man in a four-frame walk cycle (gap 7), contact, down, passing, up, the spear held upright, at the same size and foot line as the still.

**The camp** (shared, two states), a ground object like the field camp (priority 45) and the sacred site (priority 48, gap 11): no footprint, men walk round it, drawn about **96 px wide** at zoom 1, centred on the fire, its foot about 20 px below the centre. Low and squalid, hidden-in-the-woods, never a fort.

| State | Key | What to paint |
|---|---|---|
| a band at home | `outlaw_camp` | two lean-tos of poles and patched, mismatched hides and stolen sailcloth round a small smoky fire in a ring of stones, a pole rack hung with stolen pots, a sack and a plucked fowl, a heap of firewood, bedding of bracken; no people |
| broken | `outlaw_burnt` | the same ground after soldiers came: the lean-tos pulled down flat and half burnt, the fire cold grey ash, the pot rack knocked over, a broken spear shaft, trampled bracken; no smoke, no people |

```text
OUTLAW CAMP, {STATE}: {WHAT TO PAINT FROM THE TABLE}, an isometric ground object about two tiles across on open trampled grass at the edge of a wood, three-quarter top-down view matching the board's buildings and the field camps, warm low sun from the upper left, soft contact shadow painted in, muted natural colours (dun hide, grey ash, brown wood, green bracken). Belonging to no people: no faction colour, no banner, no emblem, no walls or palisade, no people, no text or letters. Transparent background (or flat #FF00FF), 4 px margin, 512x400 (shown about 96 px wide).
```

Deliver: `assets/shared/units/outlaw.png` and `outlaw_walk1.png`-`outlaw_walk4.png`; `assets/shared/sites/outlaw_camp.png` and `outlaw_burnt.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), trim with a small margin, check the corner pixels are transparent and run `tools/art-lint.py`; list `'camp'`, `'burnt'`, `'outlaw'` and `'outlaw_walk1'`-`'outlaw_walk4'` in `OUTLAW_PAINTED` in `js/art.js` (the loader already maps the `outlaw*` keys to `assets/shared/units/`) (`outlawCamp()` in `js/render.js` already draws `OUTLAW_ART.camp` or `.burnt` at 96 px wide and stands `OUTLAW_ART.outlaw` 30 px tall round the fire, mirrored for the men on the right). Check at zoom 1 and 2 that the men read in front of the camp on its south side, that an outlaw is told from a serf of every people at a glance, and that nothing shows pink.

## Gaps in the instruction set itself

1. **No Scottish kit.** The game's houses are Egyptians, Romans, **Scots**, British and Mongols. The instruction set has Vikings in the Scots' place. Paste this kit for the Scots:

```text
FACTION KIT - SCOTS (Gaelic kingdom, 12th-13th century)
Banner/trim accent: blue #3A6EA8 with white.
Palette: grey granite and fieldstone, heather purple and brown, peat brown, moss and bracken green, undyed wool cream, sheep-grey, cold grey-blue shadows with low warm sun.
Architecture: square stone tower houses with crow-stepped gables and slate or heather-thatch roofs, drystone walls, round-ended blackhouses with low thatch roped and weighted with stones, small stone kirks, timber palisades on mottes, standing stones.
People: long linen shirts (leine) to the knee under a wool mantle (brat) pinned with a brooch, simple coloured checks, no kilts or belted plaids (they are four centuries later), rawhide shoes or bare feet; spearmen with long spear and round targe; swordsmen with broadsword and mail shirt; archers with short bows in plain wool; mounted knights in mail with a heater shield; monks in undyed robes.
Pack animal: Highland garron pony with panniers, or a donkey.
Do not: full Victorian kilts and tartan everywhere, Braveheart face paint, horned helmets, bagpipes on soldiers, fantasy claymores taller than the man.
```

2. **The game's sizes differ.** The game currently draws:
   - 3x3 buildings at about 365x420 px (2x2 ones, now including the market, forge and armoury, at about two-thirds of that)
   - units at about 145x195 px
   - UI unit portraits at 300x380 px

   The 4x sizes in the instruction set are fine as source: the game scales on load. Keep the aspect ratios and the 4 px margin.
3. **Not yet delivered from the original manifest.** The art-drop README already notes these:
   - construction and ruin states for every building
   - individual unit frames for every faction
   - spy, scholar and ram singles
   - action button icons

   These still count; the construction and ruin states are now priority 6 (delivered), and the stance, formation and order buttons are priority 14.
4. **Facing.** The old shared unit art looks left; the new per-people figures look right. The game handles both (it mirrors), but keep every new figure looking right or straight out.
5. **Captain standard** is painted with neutral cloth and the game dyes it per house. Keep any future marks that carry house colour neutral (white or pale grey cloth).
6. **Command-card icons need a clear corner** (2026-10-17). The instruction set's Goods icon template centres the subject with a 4 px margin; the game now prints a hotkey letter in the top-right corner of every command-card button when Grid keys are on. Paint button icons (orders, stances, formations, any future train or build button art) with the subject weighted to the lower left and the top-right eighth empty.
7. **Every figure that walks needs its own stride** (2026-10-19). The instruction set asks for one still per unit. The game now plays four walk frames per figure, and any figure without them (today the six Armoury kit figures, priority 19) strides in code and looks like a cut-out beside the rest. Any future person or mount (a new unit, a unique unit per people, T10) is delivered as a still plus `_walk1`-`_walk4`.
8. **Drops are linted** (2026-10-19). `tools/art-lint.py` (CI) fails a file that is not RGBA, has a corner a quarter opaque or more (cards and portraits excepted), shows the key colour or a magenta rim on its soft edges, or is over twice the size of its kind. Run it before committing art.
9. **Inline icons must read at 15 px** (2026-10-29). The instruction set sizes icons for buttons (shown at 24-32 px). Goods icons (priority 24) sit inside text rows of the ledger and the stockpile bar at about 15 px: paint one bold object with a clear silhouette and no fine detail that matters, and check it shrunk to 15 px before delivery.
10. **No winter ground** (2026-11-28). The seasons (T07) change the rules but the valley is painted for one season only. A snow-dusted variant of each ground tile, or a light frost overlay, would show winter on the field, but DEMANDS says the look of the graphics stays: ask the owner before requesting winter tiles. Until then the season shows only in the HUD strip (priority 43) and the slower march.
11. **Ground objects that belong to no people** (2026-12-21). The instruction set's templates are per faction (buildings, units) or icons. The sacred site (priority 48) is neither: a shared ground object of the board's own age, drawn at a building's scale on every climate. Use the building template's view, light and margins with the faction kit left out, natural stone and earth colours, and no modern religious symbol (the eight peoples worship differently; the stones predate them all).
12. **One icon, three sizes** (2026-12-28). The instruction set paints an icon for one size (a button, or an inline row). The relic chest (priority 48) is shown at three: on the ground at about 22 px, in a bearer's arms at about 14 px, and in Council rows at 16-24 px, over grass, sand, snow and a soldier's coat. Paint one bold silhouette with a dark outline and a light top edge so it reads at 14 px on any ground; the game scales one 64x64 file, so do not add fine detail that vanishes below 20 px.
13. **Figures that belong to no house** (2026-12-31). The Human unit template asks for a faction's people with its accent colour; the outlaws (priority 51) serve no lord and must never be read as any house's man. Use the template's view, size and margins with the faction line replaced by plain earth colours, and test the figure beside the serfs of all eight peoples (it must not pass for one) and beside the spy (it must not pass for a disguised one: the spy is cloaked but clean, the outlaw ragged and armed).

## Priority 8: three new peoples (Vikings, Byzantines, Persians)

Matches now seat up to eight houses. Three new peoples sit beside the first five. Each needs the same kit the others have. Until it arrives, their buildings and soldiers are the shared art tinted in their colour.

**Once a people's remaining files are in, take it out of `PARTIAL` in `js/art.js`** (one line). Until then the game asks only for its buildings and its three soldiers, so the missing files make no 404 noise. (The older `kit: false` flag in `FACTIONS` is no longer set for any people.)

| People (folder) | House | Colour (cloth hue) | Look: paste into the Building and Human unit templates | Do not |
| --- | --- | --- | --- | --- |
| Vikings (`vikings`) | House Ynglings | orange #C0662A (hue 24) | turf-roofed longhouses with carved dragon gables, stave timber, round shields hung along the walls; soldiers in wool tunics and mail, round painted shields, Dane axes, spangenhelm helmets | no horned helmets, no fur bikinis |
| Byzantines (`byzantines`) | House Komnenos | rose #A8366E (hue 330) | brick-and-stone banding, lead domes, gold mosaic over the doors, marble columns; soldiers in lamellar and klivanion, kite shields, cataphracts in scale on armoured horses, Varangian guards with axes | no Gothic spires, no Ottoman minarets |
| Persians (`persians`) | House Sassan | teal #24857E (hue 174) | iwan arches, glazed blue-green tile, walled gardens with water channels, fire temples; soldiers in quilted coats and mail, tall felt caps, composite bows, clibanarii in full mail on mailed horses | no turbans of later centuries, no flying carpets, no scimitar-and-genie fantasy |

For each people, deliver what the first five have:

- **Buildings**: all 18 keys in `FACTION_BUILDINGS`, complete state, in `assets/factions/<folder>/buildings/<key>.png`. The Vikings' `hall.png` is already there. The armoury needs `_build` and `_ruin` too.
- **People**: the six armed keys (priority 3); `footman`, `bowman`, `knight` to priority 9; `serf` and its two work frames to priority 10; `king` to priority 12; `recruit`, `scout`, `spy`, `scholar` as priority 5 describes. All to the **character guide** and its lineup test, in `assets/factions/<folder>/units/`. Paint the people's colour in: these figures are drawn as painted, not re-dyed.
- **Ruler portraits** (bust, 300x380) in `assets/shared/ui/portraits/`: `jarl.png` (a Jarl with a gold arm-ring and a fur cloak), `basileus.png` (the Basileus in a jewelled loros and crown with pendilia), `shahanshah.png` (the Shahanshah with the winged crown and a beard tied with ribbons).
- **Pack animals**: none new. Vikings and Byzantines use the donkey and Persians the dromedary.

Crests are drawn in code (a longship, an imperial crown, the winged sun), so no art is needed for them.

## Priority 9: soldiers who look like soldiers (repaint, 24)

Repaint `footman`, `bowman` and `knight` for all eight peoples (the first five replace the set-aside priority 5 figures; the three new peoples need them anyway). Follow the **character guide**: helmet, armour in the people's style, shield or bow clearly shown, people colour on a quarter of the figure, darkest third near-black. They are the **unequipped** soldier: the Armoury's kit (spear, sword, longbow, crossbow, lance, heavy armour) is shown by the priority 3 variants. So give the plain footman the people's standard sidearm (axe, short sword, khopesh, sabre), the plain bowman a short or composite bow, and the plain knight a sword. Then set the priority 3 variants beside them and check the man is recognisably the same before and after the Armoury.

| People | Footman | Bowman | Knight |
|---|---|---|---|
| Egyptians | leather-and-linen cap, scale or quilted linen corselet, tall wicker-and-hide shield painted yellow, khopesh | linen helmet, quilted corselet, composite bow drawn | chariot (two horses, a driver) with an archer in scale, yellow cloth |
| Romans | Imperial-Gallic helmet, mail or segmented plate, red curved scutum, gladius | auxiliary in mail and conical helmet, composite bow | cavalryman in mail on a saddled horse, oval red shield, spatha |
| Scots | conical helmet, mail shirt over a blue leine, round blue targe, axe | quilted aketon, steel cap, short bow, blue plaid | knight in mail and great helm, blue heater shield, blue horse cloth |
| British | kettle helm, gambeson and mail, green heater shield, sword | kettle helm, gambeson, short bow, green hood | mail, great helm, green surcoat and heater shield, barded horse |
| Mongols | conical helmet with aventail, lamellar in black lacquer, violet sash and small round shield, sabre | lamellar, recurve bow and case, violet coat | heavy lancer in lamellar on an armoured horse, violet cloth |
| Vikings | spangenhelm, mail, orange-and-black painted round shield, bearded axe | leather cap, quilted coat, hunting bow | mounted jarl's man in mail, orange round shield |
| Byzantines | helmet with aventail, lamellar klivanion, rose kite shield, spathion | quilted kavadion, helmet, composite bow | cataphract in scale on a scale-barded horse, rose cloth |
| Persians | ridge helmet, mail and quilted coat, teal wicker shield, sword | quilted coat, cap, composite bow | clibanarius in full mail on a mailed horse, teal cloth |

Prompt (Human unit template, filled):

```text
{PEOPLE} {ROLE}, a trained soldier, full length, three-quarter view looking right, realistic proportions, standing ready. {FOOTMAN/BOWMAN/KNIGHT cell from the table}. Strong value contrast: dark iron and leather against {COLOUR NAME} cloth that covers shield and tunic. Not a peasant, not a civilian, not pale. Flat #FF00FF background, no shadow, 256x256, feet at the bottom edge less 8 px, head or helmet at the top less 4 px.
```

Deliver: `assets/factions/<faction>/units/{footman,bowman,knight}.png`. After the lineup test passes for a people, remove the three keys from `REPAINT` in `js/art.js` (one line); they then replace the stand-ins for every people that has them.

## Priority 10: serfs of each people (24)

Every house's serfs were one shared figure. Since 2026-10-12 each of the first five peoples shows its painted villager (the `recruit` figure) as a stand-in, swaying at his task. That is better, but it has no work frames, and the Vikings, Byzantines and Persians still have the shared serf. Paint three frames per people from the **Workers** column of the dress table in the character guide:

| File key | Pose |
|---|---|
| `serf` | walking or standing, tool over the shoulder |
| `serf_work1` | the tool raised (top of a swing, or lifting a load) |
| `serf_work2` | the tool down (striking the ground or wood, or setting the load down) |

The game alternates `serf_work1` and `serf_work2` while a serf gathers, builds or mines, so the two must line up (same feet, same framing).

```text
{PEOPLE} SERF, a working labourer, full length, three-quarter view looking right, slight build, a little stooped. {WORKERS cell from the dress table}. Undyed working cloth with one small touch of {COLOUR NAME}. {POSE}. No helmet, no armour, no shield, no weapon. Flat #FF00FF background, no shadow, 256x256, feet at the bottom edge less 8 px.
```

Deliver: `assets/factions/<faction>/units/serf.png`, `serf_work1.png`, `serf_work2.png`. Then take `serf`, `serf_work1` and `serf_work2` out of `REPAINT` in `js/art.js` (they wait there so the game does not ask for files that are not painted yet). For the three new peoples also take them out of the `PARTIAL` unit list.

## Priority 11: spies who are easy to miss (3)

The lineup test on 2026-10-12 passed every new soldier, but the Egyptian, Scottish and Mongol spies are cream or pale grey from hood to hem. A spy is the one figure meant to vanish against the ground (character guide: "dark, muted cloak; the colour only as a hidden lining or a thin cord"). Repaint those three to match the Roman and British spies: a dark, dull cloak (umber, charcoal, deep olive), face in shadow, a small knife or satchel, the people's colour only as a lining or cord. Same framing as the delivered spies.

```text
{PEOPLE} SPY, hooded, full length, three-quarter view looking right, hunched slightly into a dark dull {umber/charcoal/olive} cloak, face in shadow, a small knife at the belt. {People line from the faction kit}. Only a thin cord or lining of {COLOUR NAME}. Not pale, not bright. Flat #FF00FF background, no shadow, 256x256, feet at the bottom edge less 8 px.
```

Deliver: `assets/factions/{egyptians,scottish,mongols}/units/spy.png`. The scholars' pale robes are true to their people and may stay, but a stole or book cover in the people's colour would help them read as part of the house.

## Priority 12: kings on the field (8)

A house falls when its last king dies, so the king is the most important figure on the field. Today he is drawn as his people's knight with a small crown drawn over him: he looks like any other rider. Paint one field figure per people from the **King** column of the dress table. He must match his Council portrait (same face, same crown, same colours) and be told apart from his own knights at a glance: crown or mark of rule, the richest kit, the people's colour boldest. Mounted (or in the Pharaoh's chariot), drawn at 68 px, the tallest figure on the field.

```text
{PEOPLE} KING on campaign, mounted, full length, three-quarter view looking right, realistic proportions. {KING cell from the dress table}. The same man as the portrait {pharaoh/imperator/highking/king/khan/jarl/basileus/shahanshah}.png. Richest kit of his house; {COLOUR NAME} cloth boldest. Flat #FF00FF background, no shadow, 320x320, feet or hooves at the bottom edge less 8 px.
```

Deliver: `assets/factions/<faction>/units/king.png`. Then take `king` out of `REPAINT` in `js/art.js` (and add it to the `PARTIAL` unit list for the three new peoples); the game draws `king` before falling back to the knight.

## Priority 14: order icons, stances, formations and orders (13; 8 on 2026-10-13, 5 more on 2026-10-16)

The command card has a **Stance** row (since T01) and, for a group, a **Formation** row (T02, 2026-10-13): Mass, Line, Box, Loose. All eight buttons show a text glyph today (⚔ ⛨ ⚓ ☮ and ◉ ☰ ▣ ⁘). Formations themselves need no painting: the soldiers stand in ranks and face the way they marched, using the figures already painted. Since 2026-10-16 the command card also has **Attack** (G, T-059), **Retreat** (R, T-059) and **Repair** (T-061) beside **Stop** and **Attack-move**, all with glyphs (■ ⚔ ⚑ ↩ 🔨). Only the thirteen button icons are wanted. Use the **Goods icon** template: 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house uses the same buttons), no text or letters.

| Key | Order | Subject to paint |
|---|---|---|
| `aggressive` | Stance: engage and chase | two crossed swords, blades up, a little motion in the hilts |
| `defensive` | Stance: engage but come back | a round shield face-on with a sword lowered behind it |
| `hold` | Stance: never step off the spot | a spear planted upright in the ground, a heavy iron stake beside it |
| `passive` | Stance: never start a fight | a sword sheathed and bound to its scabbard with a cord (a peace-tie) |
| `mass` | Formation: a tight knot | seven small dark helmets seen from above, packed in a round cluster |
| `line` | Formation: ranks across the march | small helmets from above in two straight rows, shields along the front row, an arrow mark pointing forward |
| `box` | Formation: a square, bowmen inside | small helmets from above round the edge of a square, shields facing out, two bows in the middle |
| `loose` | Formation: spread wide | small helmets from above scattered widely with wide gaps between them |
| `amove` | Order: march and fight whatever is met | a sword laid along a forward arrow drawn on parchment, point leading |
| `charge` | Order: fall on the nearest foe | a war banner on a lance, dipped forward as in a charge, cloth streaming back (pale cloth: no house colour) |
| `retreat` | Order: off the field to the nearest keep | a round shield slung on the back of a small walking figure's silhouette, or a curved arrow turning back towards a tiny keep tower |
| `stop` | Order: halt where you stand | a spear butt planted in the ground and an open palm raised before it |
| `repair` | Order: serfs mend a damaged building | a carpenter's mallet and a peg over a split timber beam bound with fresh rope |

Prompt (Goods icon template, filled; one per key):

```text
ORDER ICON, {SUBJECT}, painted in the same hand-painted medieval style as the kit and research icons: iron, leather and wood, warm low sun from the upper left, soft shadow. Neutral colours only (iron grey, brown leather, natural wood), no faction colour, no text or letters. For formations: a top-down view of small round helmets and shields, like tokens on a war table, so the shape of the formation reads at 32 px. Flat #FF00FF background, centred, 4 px margin, 128x128 (shown at 24-32 px).
```

**Keep the top-right corner clear** (about the top-right eighth of the square): since 2026-10-17 Grid keys print the button's key there (Q, W, ⇧A...), so nothing important may sit under it. The same goes for any future command-card icon.

Deliver: `assets/shared/ui/orders/<key>.png` for the thirteen keys. Then add `...STANCES, ...FORMATIONS, 'amove', 'charge', 'retreat', 'stop', 'repair'` to `UI_KEYS.orders` in `js/art.js` (one line; the buttons already ask for `uiArt('orders', key)` and fall back to the glyph).

## Priority 13: a ram whose wheels turn (2)

The owner asked for the ram's wheels to turn. The ram is one painting, so the game can only rumble it. Paint it in two parts:

| File | Subject |
|---|---|
| `ram_body.png` | the same roofed ram as `ram.png`, same view, size and framing, but **with no wheels**: the axle ends and hubs' mounting showing where the wheels go |
| `ram_wheel.png` | one heavy wooden wheel seen **face-on** (a true circle, not an ellipse): plank face, iron tyre and studs, a hub, 128x128, centred, 4 px margin |

The game turns the wheel and squashes it into the three-quarter view itself, so paint it flat-on. It draws the two far wheels behind the body and the two near wheels in front.

```text
SIEGE RAM BODY: the roofed timber battering ram as in the current ram.png, same three-quarter view facing right, same size and framing, with the four wheels removed so the axle ends show. Flat #FF00FF background, no shadow, 420x392.
RAM WHEEL: a single heavy wooden cart wheel of thick planks with an iron tyre and iron studs, seen exactly face-on as a perfect circle, centred. Flat #FF00FF background, no shadow, 128x128, 4 px margin.
```

Deliver both to `assets/shared/units/`. Then set `RAM_PARTS = true` in `js/art.js`, and fit the four hub positions (`RAM_WHEELS` in `js/render.js`, fractions of the body picture) to the painted axles.

## Priority 15: walk cycles (later, soldiers first)

(Numbered 14 on 2026-10-14 by mistake, the same number as the order icons; renumbered 15 on 2026-10-15.)

Since 2026-10-14 the game makes still figures walk in code: it cuts each figure at the hip and swings the legs (scissoring for people, forelegs against hind legs for horses). That reads well at play zoom; close up it can look like a paper cut-out. Real walk cycles are the proper finish. Paint four frames of one stride per role, in the same framing as the role's still figure, starting with `footman`, `bowman` and `knight` for all eight peoples (96 files), then the rest.

| File | Pose |
|---|---|
| `<role>_walk1.png` | right foot forward, contact |
| `<role>_walk2.png` | passing, body highest |
| `<role>_walk3.png` | left foot forward, contact |
| `<role>_walk4.png` | passing, body highest |

Same feet line and head height in every frame so the figure does not jump. **Delivered and wired** 2026-10-19 for `footman`, `bowman`, `knight`, `scout`, `recruit`, `spy`, `scholar`, `serf` and `king` (not the Egyptian chariot, and not the six armed-kit stills).

## Priority 16: the watchman mark (1, new 2026-10-15)

Since T-057 a spy right-clicked onto a village you hold is posted inside as a **watchman**, and rival spies are far likelier to be caught there. The watchman himself is hidden inside (no figure to paint: he uses the people's dark `spy.png` when he comes out). The village panel now has a **Watch** row: how many watchmen are posted and whether someone is at work turning the village. It shows a 👁 glyph until a small mark is painted. Use the **Goods icon** template, as for the alarm mark.

| Key | Size | Subject to paint |
|---|---|---|
| `watch` | 64x64 | a hooded lantern with a half-open shutter throwing a narrow beam, a single watchful eye worked into the iron of the hood; neutral colours, no faction colour, no text |

```text
WATCHMAN MARK, a small iron hooded lantern with a half-open shutter throwing a narrow warm beam, a single watchful eye worked into the iron hood, painted in the same style as the deed badges and the alarm mark: iron, horn and warm candlelight, light from the upper left. Neutral colours only, no faction colour, no text. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 16-24 px).
```

Deliver: `assets/shared/ui/marks/watch.png`. Then add `'watch'` to `UI_KEYS.marks` in `js/art.js` (one word; the panel already asks for `uiArt('marks', 'watch')` and falls back to the glyph, and nothing probes for the file before then).

## Priority 17: the disguise mark (1, new 2026-10-16)

Since T-060 a spy can wear a met house's colours. His figure is drawn in that house's colours for everyone, and only his owner sees a small mask over his head, so the player can tell his own disguised spy from a real rival. It shows a 🎭 glyph until painted. Use the **Goods icon** template, as for the watchman mark.

| Key | Size | Subject to paint |
|---|---|---|
| `disguise` | 64x64 | a plain half mask of dark leather with two eye holes, tied with a cord, a fold of a hooded cloak behind it; neutral colours, no faction colour, no text |

```text
DISGUISE MARK, a plain dark leather half mask with two eye holes and a thin tie cord, a fold of a muted grey hooded cloak behind it, painted in the same style as the deed badges and the watchman mark: leather and wool, light from the upper left, soft shadow. Neutral colours only, no faction colour, no text, not a carnival or theatre mask. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 16-22 px over a figure's head).
```

Deliver: `assets/shared/ui/marks/disguise.png`. Then add `'disguise'` to `UI_KEYS.marks` in `js/art.js` (one word; the renderer already asks for the `disguise` mark and draws the glyph when it is missing).

## Priority 18: ore deposits per mineral (10, new 2026-10-16)

The owner could not tell iron from stone (T-062). Every deposit except gold is drawn from the gold pile or the rock recoloured. Paint each mineral as its own deposit, full and half-dug, in the board's style (the props and gold pile in `assets/world/`): a low heap of broken rock on bare ground, three-quarter view, no tools, no people, no buildings. Each must be told apart from the others at 25% zoom by shape and colour together, not colour alone.

| Mineral | Full (`<mineral>.png`) | Half-dug (`<mineral>_half.png`) |
|---|---|---|
| `stone` | grey dressed blocks and rubble, a few squared stones | a lower heap, a cut face, loose chips |
| `copper` | orange-brown rock stained bright green (malachite) | lower, the green showing on fresh faces |
| `iron` | dark red-brown haematite boulders with rust streaks on the ground | lower, rust-red earth around |
| `coal` | black glossy seams in grey shale, black dust on the ground | lower, more black dust than rock |
| `silver` | dark grey rock with pale silvery veins catching the light | lower, a few bright fragments |

```text
ORE DEPOSIT, {MINERAL DESCRIPTION}, a low heap of broken rock on bare ground, hand-painted in the same style as the board's gold pile and rocks: three-quarter top-down view, warm low sun from the upper left, soft contact shadow painted in. No tools, people, carts or buildings, no text. Flat #FF00FF background, centred, 4 px margin, 256x192 (shown about 50 px wide). Half-dug variant: the same deposit lower and smaller, with a fresh cut face.
```

Deliver: `assets/shared/resources/<mineral>.png` and `<mineral>_half.png` for the five minerals (ten files). Then list the minerals in `ORE_PAINTED` in `js/art.js` (the renderer already draws `ORE_ART`, half-dug below half, and falls back to the recoloured pile).

## Acceptance

Use the QA checklist from the instruction set, and the **lineup test** in the character guide for every person. Also:

- **The Armoury:** it must not be mistaken for the forge at 25% zoom. The forge has a big chimney and glow; the armoury has racks and shields.
- **Icons:** each must read at 32 px on a dark wood button.
- **Variant soldiers:** they must stand at the same height and foot position as the plain unit, so they can be swapped in place.

- **Plain soldiers (priority 5):** set beside the armed pose of the same role, the two must read as the same man before and after the Armoury.
- **Ram and other wheeled engines:** the game grounds the ram with a shadow spanning the lower 30% of the picture (its wheelbase in three-quarter view) and does not bob it like a walker. A repainted or new engine (a future siege tower or catapult) must keep that framing: three-quarter view, the front wheel touching the bottom edge, all wheels within the lower third, and no empty margin under the wheels. Otherwise it floats above its shadow.

## Priority 19: walk cycles for the armed soldiers (192, new 2026-10-19)

Priority 15 gave every plain figure four stride frames, and the game plays them. A soldier the Armoury has equipped is drawn from his kit's still figure (`footman_spear`, `footman_sword`, `footman_heavy`, `bowman_longbow`, `bowman_crossbow`, `knight_lance`), which has no frames, so the game still cuts him at the hip and swings his legs. In a mixed army the kitted men are the veterans the player looks at most, and they are the ones who walk like paper cut-outs.

Paint four frames for each kit figure of each people, exactly as priority 15: the same framing, height and foot line as that kit's still figure (`units/<kit key>.png`), so the game can swap them in place, the weapon carried at the march (spear upright on the shoulder, sword sheathed or held low, bow in the off hand, crossbow on the shoulder, lance upright). The Egyptian `knight_lance` is a chariot: no cycle.

| File | Pose |
|---|---|
| `units/<kit key>_walk1.png` | right foot forward, contact (a horse: near fore and off hind forward) |
| `units/<kit key>_walk2.png` | passing, body highest |
| `units/<kit key>_walk3.png` | left foot forward, contact |
| `units/<kit key>_walk4.png` | passing, body highest |

Deliver at the still figure's size (about 260 px on the long side; knights about 300). Dress, kit and colour as in **How each people really looked** in the character guide and priority 3; the people's colour on cloth only.

```text
UNIT WALK FRAME: {PEOPLE} {ROLE} carrying {KIT: spear / sword and mail / heavy plate or lamellar / longbow / crossbow / lance on horseback}, frame {1-4} of a four-frame walk cycle ({POSE from the table}), same costume, kit, proportions and scale as the still figure, three-quarter view facing right, painted AoE II style, realistic, weathered, no cartoon proportions. {FACTION KIT from the Seven Holds instruction set, or the Scots kit in Gaps 1}. Feet line and head height identical across the four frames. Flat #FF00FF background, no shadow, no ground, 4 px margin.
```

Wiring (Claude, on delivery): add the six kit keys to the walk-cycle loop in `js/art.js` `loadArt` and let render.js `gaitOf` prefer `<kit key>_walk<n>` over the hip-cut; run `tools/art-lint.py` on the drop.

## Priority 13b: the siege line (onager, trebuchet) and its research icons (5)

The academy now has a siege line (owner, 2026-10-19): **Siegecraft** unlocks the Ram, **Torsion engines** the Onager, **Counterweight engines** the Trebuchet. Each engine does more to walls than the one before. Paint the two new engines as the ram is painted: shared (all peoples use them), three-quarter view looking right, timber and iron, a small pennant or cloth that is plain (the game adds no colour to shared engines), no crew. Same framing rules as the ram: the front wheel on the bottom edge, all wheels in the lower third.

| File | Subject | Size |
|---|---|---|
| `units/onager.png` | a Roman-style onager: a low heavy timber bed on four wheels, a single upright throwing arm with a sling cup, a thick twisted-rope torsion skein at its foot, a padded buffer beam | 420x300 |
| `units/trebuchet.png` | a counterweight trebuchet on a wheeled base: tall A-frame, a long throwing beam with a boxed counterweight of stones at the short end and a sling at the long end, the sling lying in its trough | 420x520 |
| `ui/tech/siegecraft.png` | a battering ram's iron-capped head and a coil of rope | 256x256, icon style as the other research icons |
| `ui/tech/torsion.png` | a twisted rope skein in a timber frame with a sling cup | 256x256 |
| `ui/tech/counterweight.png` | a counterweight box of stones hanging from a beam | 256x256 |

```text
SIEGE ENGINE: {ONAGER or TREBUCHET as above}, three-quarter view facing right, realistic timber, rope and iron, weathered, on its wheels, no crew, plain undyed cloth only. Flat #FF00FF background, no shadow, {SIZE}, the front wheel on the bottom edge less 8 px.
```

The stones they throw are drawn by the game (no art needed).

## Priority 20: the town bell order icon (1, new 2026-10-20)

The town bell (T38, as in AoE II) sends every serf and scholar near a keep, tower, barracks or held village inside, and a second ring sends them back to work. It is a button on the keep's command card (key **B** by default) and on the minimap row. The keep's button wants an icon in the same set as the thirteen order icons of priority 14: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house rings the same bell), no text or letters, top-right corner kept clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `bell` | Order: everyone into shelter; again for the all-clear | a bronze hand-bell or a small bell hung in a timber frame, swinging, with two short curved strokes beside it for its ring; a rope pull hanging below |

```text
ORDER ICON, a bronze town bell hung in a small timber frame, caught mid-swing, two short curved ring strokes beside it, a rope pull hanging below, painted in the same hand-painted medieval style as the kit and research icons: bronze, iron and weathered wood, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no text or letters, top-right eighth of the square left clear. Flat #FF00FF background, centred, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/bell.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'bell'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'bell')`.

## Priority 21: the patrol order icon (1, new 2026-10-21)

Patrol (T39, as in AoE II and IV) sends soldiers walking a round between where they stand and the posts the player clicks, fighting whatever they meet and walking on. It is a button on every fighting card, beside Attack-move (key **Z** by default). The button wants an icon in the same set as the thirteen order icons of priority 14 and the bell of priority 20: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `patrol` | Order: walk this round for ever, fighting what you meet | two worn boot prints on a short loop of trodden path that curls back on itself, with a planted spear standing at the far turn as the post; or a spear and a lantern on a pole at the near turn |

```text
ORDER ICON, a short loop of trodden earth path curling back on itself, two worn leather boot prints on it, a single spear planted upright at the far turn of the loop as a marker post, painted in the same hand-painted medieval style as the kit and research icons: packed earth, leather, iron and ash wood, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no text or letters, no arrows drawn as UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/patrol.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'patrol'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'patrol')`.

## Priority 22: the explore order icon (1, new 2026-10-24)

Explore (T45, as AoE IV's auto-scout) sends a scout riding off on his own to the nearest ground the house has not seen, then the next, keeping clear of foes, until nothing is left. It is a button on a scout's command card (key **O** by default). The button wants an icon in the same set as the order icons of priority 14, the bell of priority 20 and the patrol of priority 21: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house's scouts explore alike), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `explore` | Order: ride out and map unseen ground on your own | a rolled-out parchment map with its edge still blank, a brass hand compass resting on it; or a horseman's spyglass lying across a half-drawn map |

```text
ORDER ICON, a curling sheet of old parchment map with hills and a river inked on one half and the other half still blank, a small brass hand compass resting on the blank half, painted in the same hand-painted medieval style as the kit and research icons: parchment, brown ink, brass and leather, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no text or letters or legible writing on the map, no arrows drawn as UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/explore.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'explore'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'explore')`.

## Priority 23: the repeat-training icon (1, new 2026-10-26)

Repeat training (T47, as in AoE IV) keeps one soldier of a kind queued at a barracks, stable, archery range, keep, workshop or market, one after another, while the house can pay and has room. It is a toggle button after the unit buttons on every training building's card (it lights up and reads "Repeating" while on). The button wants an icon in the same set as the order icons of priority 14 and the bell, patrol and explore icons of priorities 20-22: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house's buildings repeat alike), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `repeat` | Order: keep training this kind, one after another | a row of three identical iron-shod spears leaning in a wooden rack, the last one just being set in place; or a sand hourglass beside a short stack of identical round shields |

```text
ORDER ICON, a small wooden weapon rack holding three identical ash-wood spears with iron heads standing side by side, a fourth identical spear leaning against the rack's end as if just added, painted in the same hand-painted medieval style as the kit and research icons: ash wood, iron, leather binding, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no text or letters or numbers, no arrows or circular UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/repeat.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'repeat'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'repeat')`.

## Priority 24: goods icons (10, new 2026-10-29)

The new economy ledger (T51, key **L**) lists every good the house holds with how it moved a minute, and what each market and warehouse holds; the stockpile bar at the top, every market's shelf and every trade board list the same goods. Today each good is a small coloured square (grain crimson, timber brown, coin gold, and so on), which a new player cannot read without hovering. One icon per good, in the same set as the kit and research icons of priority 2: the **Goods icon** template, 128x128 px, readable at **15 px** (they sit inline in text rows, so the silhouette must carry it), neutral colours (no faction colour: goods are the same for every house), no text or letters. These are not command-card buttons, so the subject is centred with a 4 px margin (no clear corner needed). Keep each one's main colour close to its square today (`GOOD_COLOR` in `js/config.js`), so the ledger reads the same before and after.

| Key | Good | Subject to paint |
|---|---|---|
| `food` | Grain | a tied sheaf of golden wheat, or a small open sack of grain with a few ears on top |
| `wood` | Timber | three split logs stacked, bark on, pale cut ends showing rings |
| `gold` | Coin | a small heap of worn gold coins, one standing on its edge |
| `stone` | Stone | two rough-dressed grey building blocks, one on the other |
| `copper` | Copper | a lump of green-streaked copper ore beside one small reddish ingot |
| `iron` | Iron | a lump of dark rust-brown iron ore beside a short iron bloom |
| `coal` | Coal | a small black heap of coal with a dull sheen |
| `silver` | Silver | a lump of pale silver ore with one bright cast bar |
| `steel` | Steel | two blue-grey bars of forged steel, crossed, with a hammer's mark |
| `ware` | Fine ware | a glazed jug and a small painted bowl, warm earthenware with a coloured band |

```text
GOODS ICON, {SUBJECT from the table}, painted in the same hand-painted medieval style as the kit and research icons: natural materials, worn and used, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no text or letters or numbers, no frame or border, a strong simple silhouette that still reads at 15 px. Flat #FF00FF background, centred, 4 px margin, 128x128.
```

Deliver: `assets/shared/ui/goods/<key>.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `goods: ALL_GOODS` to `UI_KEYS` in `js/art.js` (import `ALL_GOODS` from config); `dot()` in `js/ui.js` already asks for `uiArt('goods', key)`, so the ledger, the stockpile bar, market shelves and trade boards all pick them up at once. Check the stockpile bar at 1366x768 in a screenshot afterwards.

## Priority 25: the feast order icon (1, new 2026-10-30)

A feast (T33, like Crusader Kings III's feasts and Manor Lords' festivals) spends surplus grain at a finished keep: every village of the house within 24 tiles gains loyalty, rejoices for 90 seconds and gets grain in its store. It is a button on the keep's card after the Town bell (it greys out with the reason in its tooltip, and shows the seconds left while the hall recovers). The button wants an icon in the same set as the order icons of priority 14 and the bell, patrol, explore and repeat icons of priorities 20-23: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house feasts alike), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `feast` | Order: hold a feast for the villages around this keep | a plain trestle-table end with a round loaf, a roast fowl on a wooden platter and a wooden cup; or a large round loaf beside a filled drinking horn |

```text
ORDER ICON, the end of a rough wooden trestle table seen from slightly above, on it a round brown loaf of bread, a roast fowl on a plain wooden platter and a turned wooden cup, painted in the same hand-painted medieval style as the kit and research icons: oak, crust, browned skin, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no people, no text or letters or numbers, no circular UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/feast.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'feast'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'feast')`.

## Priority 26: the send-grain order icon (1, new 2026-11-01)

Sending grain (T53, like Manor Lords' supply to settlements) carts 60 grain from the house's stockpile into a held village's store, so a village running dry eats again. It is a button on a held village's card after the Serf buttons (it greys out with the reason in its tooltip, and wears a red rim while the village is hungry). The button wants an icon in the same set as the order icons of priority 14 and the bell, patrol, explore, repeat and feast icons of priorities 20-25: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every house sends grain alike), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label. It must not be confused with the feast icon (no table, no food served) nor with the grain goods icon of priority 24 (that is a bare sheaf or heap; this one is grain on the move).

| Key | Order | Subject to paint |
|---|---|---|
| `feed` | Order: cart grain from your stockpile into this village's store | a small two-wheeled handcart, three tied hessian grain sacks stacked on it, a wheat ear tucked under the rope |

```text
ORDER ICON, a small rough wooden two-wheeled handcart seen from the side and slightly above, loaded with three tied hessian sacks of grain, a few ears of wheat tucked under the rope, painted in the same hand-painted medieval style as the kit and research icons: weathered oak, coarse sacking, straw gold, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no people, no animals, no text or letters or numbers, no circular UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/feed.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'feed'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'feed')` and shows the 🌾 glyph until then (not probed). The ledger's Hungry villages rows need no painting (text with the grain dot of priority 24).

## Priority 27: the tutorial steward (1, new 2026-11-02)

The tutorial (T04, Skirmish > Learn to play) teaches a first match in eleven short lessons (ten until 2026-11-03) in a coach panel at the top left of the field. Strategy games give their tutorial a voice (AoE IV's narrator, Northgard's skald, Manor Lords' steward): here it is the house's **steward**, who speaks the lessons. One bust, the same set and hand as the far-lander and ruler portraits of priority 4 (300x380, painted, warm low light from the upper left, dark neutral ground cut out), shown small (44x56 px) at the left of each lesson's title, so the face and the key ring must read at that size.

He belongs to no one people: every house's learner sees him, so no faction colour, no crown, no arms. Of the eight peoples' worlds he could stand in any hall: a man of middle years, clean-shaven or a short greying beard, a plain dark wool coat with a good linen collar, a leather belt with a large iron key ring, a wax tablet and stylus held at the chest. Calm, patient, a little wry. Never cartoony, no fantasy dress, no jewels.

| Key | Who | Notes |
|---|---|---|
| `steward` | the house steward who speaks the tutorial's lessons | bust, 300x380, neutral colours, key ring and wax tablet visible, face lit, readable at 44x56 |

```text
PORTRAIT, head-and-shoulders bust of a medieval household steward of middle years, short greying beard, calm patient face with a faint wry smile, plain dark brown wool coat over a good linen collar, a leather belt with a large ring of iron keys, holding a wooden wax tablet and a bronze stylus at his chest, painted in the same hand-painted style as the far-lander and ruler portraits: oil-paint texture, warm low sun from the upper left, soft shadow, realistic proportions, historical dress, not cartoony, no crown, no weapons, no faction colour, no text or letters. Flat #FF00FF background, 300x380.
```

Deliver: `assets/shared/ui/portraits/steward.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'steward'` to the portraits in `UI_KEYS` in `js/art.js`; the coach panel already asks for `uiArt('portraits', 'steward')` (class `tport`) and shows nothing until then.

## Priority 28: the tip mark (1, new 2026-11-05)

Tips on first sight (T58, like AoE IV's and Against the Storm's contextual hints): the first time a player meets a rule that can cost him the match (a tribute demand, a war, a mine nobody digs, a hungry or wavering village, a village lost, a rout, his king fallen, his seat lost, unpaid soldiers, a full house) a short card at the bottom left of the field explains it, once. The card heads its title with a small "Tip" label and wants a mark beside it, in the same set as the watchman, alarm and disguise marks. Use the **Goods icon** template, as for the alarm mark.

| Key | Size | Subject to paint |
|---|---|---|
| `tip` | 64x64 | a small folded parchment note tied with a twist of cord, a round red wax seal on its face, the corner of a quill behind it; neutral colours, no faction colour, no text, no letters on the note |

```text
TIP MARK, a small folded parchment note tied with a twist of brown cord, a round red wax seal pressed on its face with a plain ring (no letters), the feathered end of a goose quill showing behind it, painted in the same style as the deed badges, the alarm mark and the watchman mark: parchment, wax and feather, light from the upper left, soft shadow. Neutral colours only, no faction colour, no text, no writing. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 22 px).
```

Deliver: `assets/shared/ui/marks/tip.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'tip'` to `UI_KEYS.marks` in `js/art.js`; the card already asks for `uiArt('marks', 'tip')` (class `tico`) and shows only the text label until then (not probed).

## Priority 29: the flare mark (1, new 2026-11-06)

Signal your allies (T54, like AoE II's flare and AoE IV's map pings): Alt-click (or N then a click) on the field or the minimap marks a spot; every allied house at war with whoever stands there (and, since T70, every member of a coalition the signaller leads, when the mark is on the coalition's foe) sends the soldiers it can spare, and the mark stands on the field for 12 seconds while rings spread from it (since T94 it also marks a besieged ally's camp, and since T99, 2026-12-24, an AI ally's war host marching on a foe of yours: the mark stays while that host marches). It is drawn in code today as a thin pole with a triangular pennant. The mark wants painting in the same set as the captain's standard and the watchman, alarm and disguise marks: **neutral cloth** (off-white linen, a plain border) that the game dyes in the signalling house's colour by multiply, as it does the captain's standard, so one picture serves all eight houses. Use the **Goods icon** template, as for the alarm mark.

| Key | Size | Subject to paint |
|---|---|---|
| `flare` | 64x64 shown at about 34 px | a short war banner on an ash spear planted upright in the ground, the spear's foot at the bottom centre of the square; a long swallow-tailed pennant of off-white linen with a plain darker hem, streaming to the right as if in wind; a small tuft of grass and a few clods at the foot; no emblem, no letters |

```text
FLARE MARK, a short ash-wood spear planted upright in the earth with a long swallow-tailed pennant of plain off-white linen with a darker hem streaming to the right in the wind, a tuft of grass and a few clods of earth at its foot, painted in the same style as the captain's standard, the alarm mark and the watchman mark: wood grain, linen folds, light from the upper left, soft shadow. The cloth must be neutral off-white (it is dyed in the house colour in game), no emblem, no faction colour, no text or letters. The spear's foot sits at the bottom centre of the square. Flat #FF00FF background, 4 px margin, 256x256 (shown at 34 px).
```

Deliver: `assets/shared/ui/marks/flare.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'flare'` to `UI_KEYS.marks` in `js/art.js`; `flares()` in `js/render.js` already asks `this.mark(ctx, 'flare', ..., house colour)`, the same dyeing the captain's standard gets, and draws the pennant in code until then (the file is not probed).

## Priority 30: the war-cry order icon (1, new 2026-11-07)

The king's war cry (T61, like Northgard's warchief abilities and Bannerlord's battle orders): a king standing on the field rallies every soldier of his within 10 tiles for 20 seconds (15% harder blows, and a Retreat from that fight is no rout), once every three minutes. It is a button on the king's card after Retreat (greyed with the reason in its tooltip, showing the seconds left while it lasts or while his voice recovers), and the V key. The button wants an icon in the same set as the order icons of priority 14 and the bell, patrol, explore, repeat, feast and send-grain icons: same **Goods icon** template, 128x128 px, readable at 32 px on a dark wood button, neutral colours (no faction colour: every people's king cries alike), no text or letters, subject weighted to the lower left with the top-right eighth clear for the Grid key label.

| Key | Order | Subject to paint |
|---|---|---|
| `warcry` | Order: the king's war cry, rallying the soldiers round him | a curved war horn of pale ox horn bound with two dark bronze bands and a leather baldric, mouthpiece to the lower left, bell to the upper right, with a few faint curved sound strokes beside the bell painted as air, not as UI lines; or a plain raised sword hilt crossed with the same horn |

```text
ORDER ICON, a curved war horn of pale cream ox horn bound with two dark bronze bands and hung on a worn brown leather baldric, mouthpiece at the lower left and the open bell turned up toward the middle right, painted in the same hand-painted medieval style as the kit and research icons: horn grain, bronze patina, worn leather, warm low sun from the upper left, soft shadow. Neutral colours only, no faction colour, no people, no text or letters or numbers, no circular UI symbols, subject weighted to the lower left, top-right eighth of the square left clear. Flat #FF00FF background, 4 px margin, 128x128 (shown at 24-32 px).
```

Deliver: `assets/shared/ui/orders/warcry.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'warcry'` to `UI_KEYS.orders` in `js/art.js`; the button already asks for `uiArt('orders', 'warcry')`.

## Priority 31: the counter marks (2, new 2026-11-08)

Unit counters (T59, like AoE II/IV's bonus damage): footmen's spears hit horse 30% harder, knights ride down bowmen (+30%) and siege crews (+50%), and bowmen's arrows hit foot 160% harder. A soldier's card now has a *Counters* row ("Strong against horse (+30%) · weak against bowmen") and each train button's tooltip carries the same line. Each half of the row wants a small mark in front of it, in the same set as the watchman, alarm, disguise and tip marks: same **Goods icon** template, neutral colours (no faction colour), no text or letters, readable at 18 px on the dark card.

| Key | Size | Subject to paint |
|---|---|---|
| `strong` | 64x64 | a short bright steel sword blade point-up over a small round wooden shield, the blade catching the light: the soldier has the upper hand |
| `weak` | 64x64 | the same small round wooden shield split by a crack across its face, a broken arrow shaft lodged in it: the soldier is at a disadvantage |

```text
COUNTER MARK (STRONG), a short bright steel sword blade pointing straight up in front of a small round wooden shield with an iron rim and boss, the blade catching the light, painted in the same style as the deed badges, the alarm mark and the watchman mark: steel, wood grain, iron, light from the upper left, soft shadow. Neutral colours only, no faction colour or emblem on the shield, no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 18 px).
```

```text
COUNTER MARK (WEAK), a small round wooden shield with an iron rim and boss, split by a jagged crack across its face with a broken arrow shaft lodged in the wood, painted in the same style as the deed badges, the alarm mark and the watchman mark: wood grain, splinters, iron, light from the upper left, soft shadow. Neutral colours only, no faction colour or emblem, no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 18 px).
```

Deliver: `assets/shared/ui/marks/strong.png`, `assets/shared/ui/marks/weak.png`. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, add `'strong'` and `'weak'` to `UI_KEYS.marks` in `js/art.js`, and put `uiArt('marks', 'strong'|'weak')` in front of each half of the Counters row (`counterWords` in `js/config.js` would then return the two halves apart). Until then the row is text only (not probed).

## Priority 32: the scouted-army mark (1, new 2026-11-09)

What your scouts saw of a rival's army (T64, like AoE IV's scouting and Northgard's lore of a clan): the Council card of every rival house and the card shown when the player clicks one of their soldiers now carry a line *Seen of their army (2 min ago): 8 foot, 3 bowmen, 1 siege engine · mostly foot: answer with bowmen*, the most of each kind the player's eyes have had in sight at once, fading over about four minutes. The line is headed by a 👁 glyph today and wants a mark in the same set as the watchman, alarm, disguise, tip and counter marks: same **Goods icon** template, neutral colours (no faction colour), no text or letters, readable at 18 px on the dark card. It must not look like the watchman mark (an eye and a lantern): this one is about counting a foe, not keeping watch.

| Key | Size | Subject to paint |
|---|---|---|
| `seen` | 64x64 | a short hazel tally stick cut with a row of notches, laid diagonally across a scout's folded leather riding glove, a single small arrowhead and a horseshoe nail beside the notches as tokens of what was counted; plain wood and leather, no faction colour |

```text
SCOUTED-ARMY MARK, a short pale hazel tally stick cut with a neat row of deep notches, laid diagonally across a folded brown leather riding glove, with a small iron arrowhead and a bent horseshoe nail lying beside the notches, painted in the same style as the deed badges, the alarm mark and the watchman mark: wood grain, worn leather, dull iron, light from the upper left, soft shadow. Neutral colours only, no faction colour, no eye, no lantern, no text, letters or numbers. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 18 px).
```

Deliver: `assets/shared/ui/marks/seen.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'seen'` to `UI_KEYS.marks` in `js/art.js`; `seenArmyLine()` in `js/ui.js` already asks for `uiImg('marks', 'seen', '👁', 'tico')` (sized 18 px by `.seenarmy img.tico` in `style.css`) and shows the glyph until then (the file is not probed).

## Priority 33: the battle-report mark (1, new 2026-11-11)

Battle reports (T63, like Total War's and Bannerlord's post-battle screens and AoE IV's combat summary): when a fight the player's people were in ends, a card at the bottom right of the field says where it was, who fought on each side, the dead and wounded by kind, the king's part and his war cry, deeds earned, a rout, a fallen king or a village taken, and whether the trade of men was good; the Council lists the last eight. The card's title wants a mark in the same set as the watchman, alarm, disguise, tip, counter and scouted-army marks: same **Goods icon** template, neutral colours (no faction colour), no text or letters, readable at 22 px on the dark card. It must not look like the alarm mark (a war horn: a fight *starting*) or the counter marks (a sword and shield): this one is a fight *over*, its aftermath.

| Key | Size | Subject to paint |
|---|---|---|
| `battle` | 64x64 | a dented iron helm lying on trampled, churned earth beside a broken spear shaft stuck upright, a small torn pale pennant hanging from it; dusk light, no blood, no bodies |

```text
BATTLE-REPORT MARK, a dented round iron helm lying on its side on trampled churned earth, beside a broken ash spear shaft stuck upright in the ground with a small torn pale linen pennant hanging limp from it, the aftermath of a fight, painted in the same style as the deed badges, the alarm mark and the watchman mark: dull iron with a dent catching the light, splintered wood, worn linen, light from the upper left, soft shadow. Neutral colours only (the pennant pale grey or white, no faction colour or emblem), no blood, no bodies, no horn, no text or letters. Flat #FF00FF background, centred, 4 px margin, 256x256 (shown at 22 px).
```

Deliver: `assets/shared/ui/marks/battle.png`. Wiring (Claude, on delivery): key it (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py`, and add `'battle'` to `UI_KEYS.marks` in `js/art.js`; `showBattle()` in `js/ui.js` already asks for `uiImg('marks', 'battle', '⚔', 'tico')` and shows the glyph until then (the file is not probed). The Council's Battles rows could take the same mark at 15 px once it exists. Since 2026-11-19 (T67) the minimap also draws it at 12 px where each of the player's battles was fought for four minutes, ringed in gold, red or pale by the trade of men; until then a crossed mark in code. Check it reads at 12 px on the dark minimap.

## Priority 34: heirs of the royal line (8, new 2026-11-11)

Heirs as characters (T65, like CK3's succession and Bannerlord's clan members; the code landed 2026-11-13 and shows each heir's bust at 18x23 px on the king's card once delivered): a house falls when the last of its royal line dies, and today the heirs are only a number on the king's card. They will become named people with a trait each (a soldier, a steward, a diplomat), listed on the king's card and the Council, one of them chosen as heir-apparent. Each people wants one **heir** bust in the same set and hand as the ruler portraits of priority 4 (`pharaoh`, `imperator`, `king`, `khan`, `highking`, `jarl`, `basileus`, `shahanshah`): the same people's court dress, **younger** (late teens to twenties), **no crown** (the heir has not been crowned), a lesser circlet, fillet or headdress at most, so heir and ruler never read as the same person at 44x56 px. One bust per people serves every heir of that house (the game will tint nothing; names and traits are text).

| Key | People | Who and dress (from *How each people really looked*) |
|---|---|---|
| `heir_egyptians` | Egyptians | a young prince with the side-lock of youth, white pleated linen, a broad beaded collar, a plain gold fillet, no double crown, no nemes |
| `heir_romans` | Romans | a young man in a white tunic and a toga with a narrow purple stripe (not the emperor's all-purple), short hair, no laurel |
| `heir_british` | British | a young English prince in a blue-and-gold surcoat over mail, a thin gold circlet, short hair, clean-shaven or a first beard |
| `heir_mongols` | Mongols | a young noble in a silk deel with a fur-trimmed hat (not the khan's), a quiver strap across the chest |
| `heir_scottish` | Scots | a young Gaelic lord in a saffron leine and a wool brat in a muted check pinned with a silver brooch, no crown, no kilt |
| `heir_vikings` | Vikings | a young Norse jarl's son in a wool tunic with tablet-woven trim, a fur-lined cloak with a ring pin, braided hair, no horned helmet |
| `heir_byzantines` | Byzantines | a young porphyrogennetos in a silk divetesion with a jewelled collar band, no stemma crown, a small cross pendant |
| `heir_persians` | Persians | a young Sasanian prince in a long patterned silk kaftan, pearl ear-drops, a small cap with ribbons (no winged crown) |

```text
PORTRAIT, head-and-shoulders bust of the young heir to the throne of [PEOPLE], [AGE AND LOOK], wearing [DRESS FROM THE TABLE], a lesser headdress at most and never the ruler's crown, calm and watchful, painted in the same hand-painted style as the ruler portraits of the same people (`[RULER KEY].png`): oil-paint texture, warm low light from the upper left, soft shadow, realistic proportions, historically grounded dress, not cartoony, no weapons in hand, no text or letters. Flat #FF00FF background, 300x380 (shown at 44x56).
```

Deliver: `assets/shared/ui/portraits/heir_<people>.png` for the eight people keys. Wiring (Claude, on delivery): key them (`tools/chromakey.py`, `tools/defringe.py`), run `tools/art-lint.py` (portraits are exempt from the corner check), and add the eight `heir_*` keys to the portraits in `UI_KEYS` in `js/art.js` (T65's heir rows on the king's card already ask for them, since 2026-11-13). Lineup test: lay each heir beside its ruler; the two must look like kin of one house but plainly not the same man.

