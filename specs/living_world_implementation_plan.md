# Living World — Implementation Plan & Progress Tracker

> Built from: **Main GDD** (`isometric_village_kingdom_game_spec.md`), **UI / Simulation / Procedural World spec** (`isometric_game_ui_simulation_procedural_world_spec.md`) and the **reference screenshot** (`iso1.jpg`).
> Tick a box only when the task's **Done when** line is true _in the running game_.

---

## How to use this file

- Every task is **one complete, playable/testable functionality** (a vertical slice: logic + data + UI + save support), not a "write the data model" chore.
- Work **top to bottom**. Later tasks assume earlier ones are done.
- **Spec** tags point to the source section (`GDD §x` = main GDD, `UI §x` = supplementary spec).
- Update the counts in the tracker below as you go.

### Definition of Done (applies to EVERY task)

- [ ] Works in the running game (no debug-only hacks needed to see it work)
- [ ] Content defined as **data** (JSON/config), not hard-coded (GDD §25.1)
- [ ] State is included in **save/load** (GDD §25.7)
- [ ] When something is blocked/waiting/invalid, the UI says **why** (GDD §26 rule 20)
- [ ] Uses game-time, never frame count (UI §6.4) and doesn't regress frame time

### Assumptions (change if you disagree)

- **Stack:** TypeScript, browser, Canvas/PixiJS-style 2D renderer. The plan is engine-agnostic — only Phase 1–2 wording changes if you use Godot/Unity/Flutter.
- **Tile:** 2:1 isometric diamond (e.g. 64×32 px), pixel-art, bright grass tiles with visible grid lines — as in the screenshot.
- **Open decisions from GDD §27, proposed defaults** (so nothing blocks you):
  | Question | Proposed default |
  |---|---|
  | Camera | Fixed isometric angle, pan + zoom only |
  | World | One continuous map for MVP → regions/chunks in Milestone 6 |
  | Control | One directly-controlled character at a time |
  | Money | Settlement treasury + simple wages; food has a configurable price + minimum free ration |
  | Potential visibility | Hidden at first, revealed by inspection/skill level |
  | Death | Permanent death for non-essential villagers; rare "Resurrect" divine power later |
  | Setting | Low fantasy (monsters, divine powers, no heavy magic) |

### Visual target from the reference image

| In the screenshot                        | Becomes                           |
| ---------------------------------------- | --------------------------------- |
| Windmill + wheat field with wooden fence | Farm plot (6.1), Windmill (9.8)   |
| Brick path                               | Roads (7.4)                       |
| Pond with wooden dock                    | Water (2.3), Dock + fishing (6.3) |
| Pine clusters, rocks, grass tufts        | Vegetation (2.4)                  |
| Campfire                                 | Starting camp (2.5)               |
| White crates                             | Storage (4.2)                     |
| Workbench / anvil / furnace-kiln         | Workstations (9.x)                |
| White outline on hovered building        | Selection highlight (2.0, 3.4)    |
| Rain streaks + lighting                  | Weather & lighting (8.1–8.2)      |
| Heart "5" HUD pill                       | Health/lives readout in HUD (2.6) |

---

## Progress Tracker

| Milestone                                           | Tasks   | Done  |
| --------------------------------------------------- | ------- | ----- |
| 1. Foundation & World                               | 13      | 13    |
| 2. People & Interface                               | 9       | 9     |
| 3. Core Economy Loop (Resources → Jobs → Food)      | 16      | 16    |
| 4. Build, Craft & Weather                           | 18      | 18    |
| 5. Prophecy, God & Character Modes                  | 10      | 10    |
| 6. Economy, Population & Threats (**Phase 13 complete**) | 12   | 12    |
| 7. Scale, LOD & Persistence                         | 8       | 0     |
| 8. Procedural World & Settlements                   | 9       | 0     |
| 9. Caves & Dungeons                                 | 6       | 0     |
| 10. Advanced / Post-launch                          | 10      | 0     |
| 11. Disasters, Death & Population Dynamics          | 16      | 0     |
| **Total**                                           | **127** | **78** |

> 🎯 **First playable (GDD §24.1)** = Milestones 1 → 6.
>
> **Current status:** Phase 13 complete (78/127 tasks); Phase 14 — Simulation architecture — is next.

---

# Milestone 1 — Foundation & World

_Goal: a seeded, saveable, isometric map you can look around, running on a deterministic clock._

## Phase 1 — Engine foundations

- [x] **1.1 Project scaffold + game loop**
      Fixed-timestep simulation loop, pause and speed controls (1× / 2× / 4×), debug overlay (FPS, tick, entity counts).
      **Done when:** sim speed changes without affecting rendering smoothness; pausing freezes the simulation but not the camera.
      _Spec: GDD §25.5, UI §16.9_

- [x] **1.2 Seeded random streams**
      One world seed that derives separate RNG streams per system (terrain, trees, resources, characters, wildlife, dungeons…).
      **Done when:** same seed → identical output per stream; changing one stream's code doesn't alter the others.
      _Spec: UI §10.2, §15.3_

- [x] **1.3 Data registry**
      JSON definitions + schema validation for resources, items, jobs, buildings, recipes, animals, skills, attributes.
      **Done when:** adding a new resource/recipe = editing JSON only; a malformed definition fails loudly at load with a clear message.
      _Spec: GDD §25.1_

- [x] **1.4 Game clock & calendar**
      Minutes/hours/days/seasons/years, day-night phases, "elapsed game time" API for all systems.
      **Done when:** HUD shows day/time/season; clock runs at all three speeds; a test proves progress depends on game-time, not frames.
      _Spec: GDD §17, UI §6.4_

- [x] **1.5 Event scheduler**
      Time-ordered priority queue: schedule, cancel, reschedule, fire-in-order, follow-up events.
      **Done when:** events fire in the right order at any sim speed; cancelled events never fire; queue survives save/load.
      _Spec: UI §6.7, §16.8_

- [x] **1.6 Save / Load v1**
      Versioned save format with a serializer registry (each system registers its own), autosave, manual save slots.
      **Done when:** save → quit → load restores seed, clock, scheduler and (as added) every later system identically.
      _Spec: GDD §25.7, UI §15.2_

## Phase 2 — Isometric world & rendering

- [x] **2.0 Sprite atlas & art style kit**
      Atlas loader, placeholder pixel sprites in the screenshot's style (grass tile with grid, pine, rock, campfire, crate, brick path, fence), outline-on-hover shader/effect.
      **Done when:** all placeholder sprites render crisp at every zoom level; swapping an atlas PNG changes visuals without code changes.

- [x] **2.1 Isometric renderer + camera**
      2:1 tile grid, correct depth sorting, pan (drag / edge / WASD), zoom, screen↔tile picking, hover highlight.
      **Done when:** tall objects (trees, windmill) sort correctly against characters; hovering any tile highlights exactly that tile.

- [x] **2.2 Terrain generation from seed**
      Multi-octave noise → elevation, grass / dirt / sand / water / cliff tiles, step-style elevation rendering.
      **Done when:** same seed gives same map; a new-game screen lets you enter/re-roll a seed.
      _Spec: UI §10.3_

- [x] **2.3 Water & shorelines**
      Ponds, lakes, rivers; shore edge tiles; animated water; unwalkable-water flag.
      **Done when:** water has clean shoreline transitions and animates cheaply; fishing-eligible tiles are marked in data.
      _Spec: UI §10.7_

- [x] **2.4 Trees, rocks & vegetation**
      Clustered placement by density noise (dense forest vs scattered trees), tree species/growth stages, rock clusters, grass tufts, clearings.
      **Done when:** forests look like the screenshot (dense clumps with open meadows); nothing spawns on water or over the start area.
      _Spec: UI §10.5, §10.6_

- [x] **2.5 Starting camp + generation validation**
      Cleared start area with campfire, starting stock, reachable-spawn validator that regenerates/corrects bad seeds.
      **Done when:** 100 random seeds all produce a reachable, buildable start area (automated test).
      _Spec: UI §15.4_

- [x] **2.6 HUD shell**
      Layout from UI §2.1: top bar, collapsible left quick-access, empty right panel container, bottom context bar, responsive scaling.
      **Done when:** panels collapse/expand, never cover the map centre, and adapt to window resize.
      _Spec: UI §2_

---

# Milestone 2 — People & Interface

_Goal: a small population of unique individuals you can see, select and inspect._

## Phase 3 — Characters & navigation

- [x] **3.1 Navigation grid + pathfinding**
      Walkability from terrain/buildings, move-cost per terrain, A*, path cache, "recalculate only when blocked".
      **Done when:** debug right-click moves a test unit around trees/water; blocked paths are reported, not silently ignored.
      *Spec: GDD §25.6, UI §16.5\*

- [x] **3.2 Character generator + roster**
      Name pools (unique within scope), appearance variation, age, 8 attributes, ~19 skills, **potential** (separate from skill), traits; spawn the starting 12 villagers; roster list panel.
      **Done when:** every villager has a distinct name/stats; potential ≥ current skill; distributions look sensible over 1,000 generated samples.
      _Spec: GDD §4, UI §14_

- [x] **3.3 Villager rendering & movement**
      Sprites with idle/walk animations (directional), smooth path following, camp idle behaviour.
      **Done when:** villagers walk around camp without clipping through objects and sort correctly with the world.

- [x] **3.4 Selection & input map**
      Click = select, **Ctrl+Click** = inspect, **Shift+Click** = add Prophecy recipient (stub), priority rules, outlined selection highlight, build-tool override.
      **Done when:** every modifier combo behaves per the priority list in UI §5.3 and never triggers two actions at once.
      _Spec: UI §5.1–5.3, §19_

- [x] **3.5 Character details panel**
      Name, portrait, attributes, skills + XP, potential (per visibility setting), job, task, needs, equipment, inventory, home, workplace, order list.
      **Done when:** Ctrl+Click any villager opens the correct panel and it updates live.
      _Spec: GDD §21.3, UI §5.2_

- [x] **3.6 Needs & personal state**
      Hunger, energy, health, morale decay over game-time; sleep at night; work-efficiency modifier from needs; status icons.
      **Done when:** an exhausted/hungry villager visibly works slower and the panel shows the reason.
      _Spec: GDD §4.5_

- [x] **3.7 Notifications & alerts**
      Alert feed with severity, click-to-locate, dismiss, de-duplication.
      **Done when:** a test alert appears, clicking it centres the camera, repeats don't spam.
      _Spec: GDD §21.4_

- [x] **3.8 Context bar**
      Bottom bar swaps actions by selection (villager / building / resource node / animal).
      **Done when:** each selection type shows its own correct action set.
      _Spec: UI §2.2_

- [x] **3.9 Population & jobs overview panel**
      Sortable/filterable list of all villagers (job, status, needs), click to focus.
      **Done when:** can find "all idle villagers" in two clicks.

---

# Milestone 3 — Core Economy Loop

_Goal: villagers autonomously gather, haul, farm and eat. The settlement feeds itself._

## Phase 4 — Inventory, storage & resources

- [x] **4.1 Inventory & item ledger**
      Every unit has exactly one state: stored / carried / reserved (construction or production) / in transit / awaiting storage / consumed. Reservations. Cached totals.
      **Done when:** unit tests prove nothing is double-counted or lost while moving between buildings.
      _Spec: UI §3.5, §16.7_

- [x] **4.2 Storage buildings + rules**
      Stockpile/wood yard/crates with capacity, accepted categories, min/max/priority rules, overflow order (granary → public → household).
      **Done when:** storing past capacity routes overflow correctly and shows "waiting for storage" instead of deleting goods.
      _Spec: UI §3.3, §3.4_

- [x] **4.3 Resource bar & resource panel**
      Pinned resources in top bar; full panel with Total / Stored / Reserved / Available, categories, search, "locate where stored".
      **Done when:** numbers match the ledger exactly and update instantly via cached totals.
      _Spec: UI §3.1, §3.2_

- [x] **4.4 Resource nodes + designation**
      Trees, stone, clay, berries, ore veins: quantity, quality, regeneration, depletion; click/drag to **designate** for gathering.
      **Done when:** designated nodes show markers, deplete, and regrow per data rules.
      _Spec: GDD §9_

## Phase 5 — Activities, tasks & jobs (the heart of the game)

- [x] **5.1 Shared activity system**
      One activity definition per action (chop, mine, gather, fish, hunt, craft, haul) with requirements, time formula (skill + attributes + tool + needs), outputs, XP.
      **Done when:** a debug command makes any selected villager perform any activity through the exact same code path the player will later use.
      _Spec: GDD §25.2_

- [x] **5.2 Task engine**
      Task state machine: find → check tools/materials → travel → perform → deliver → repeat; interruption by hunger/rest/danger; every wait stores a human-readable reason.
      **Done when:** a villager on a looping task recovers from a blocked path, a missing tool and a full storage, and says why.
      _Spec: GDD §6.4, §25.3_

- [x] **5.3 Job system + assignment UI**
      Job defs, assign/remove/reassign/unemploy, priority, pause, eligibility check **with explanation**, skills kept on reassignment.
      **Done when:** an ineligible assignment is refused with a specific reason; reassigning keeps all XP.
      _Spec: GDD §6.1–6.5_

- [x] **5.4 Skill progression**
      XP from work → skill increases, capped by potential, learn-speed from Intelligence/potential, visible gains.
      **Done when:** a miner's Mining rises with work and cannot exceed potential.
      _Spec: GDD §4.3, §4.4, §4.6_

- [x] **5.5 Woodcutter job (first full vertical slice)**
      Designate trees → villager chops → carries logs → stockpile.
      **Done when:** assigning a woodcutter produces a steady log supply with zero player micromanagement.

- [x] **5.6 Hauler job + logistics**
      Haul-request queue, carry capacity from Strength, nearest-source/destination selection, no teleporting goods.
      **Done when:** loose/produced goods always end up in correct storage by hauler action alone.
      _Spec: GDD §25.6_

- [x] **5.7 Gatherer job**
      Berries, herbs, clay/mud, surface stone, fibres.
      **Done when:** gatherer works designated nodes and delivers to the correct storage category.

## Phase 6 — Food chain

- [x] **6.1 Farming**
      Mark farm plots (fenced wheat field like the screenshot), plant → grow (game-time) → harvest; farmer job; crop growth visuals.
      **Done when:** a farmer runs a full cycle and wheat reaches storage.
      _Spec: GDD §6.2, §9.2_

- [x] **6.2 Basic granary + eating**
      Basic Granary with capacity bar UI, category breakdown, incoming/reserved counts; villagers fetch food when hungry; emergency-ration policy.
      **Done when:** villagers eat from the granary unprompted; hunger drops; an empty granary raises an alert.
      _Spec: GDD §8, UI §3.3_

- [x] **6.3 Fisherman + dock**
      Place dock/fishing spot on shoreline; fishing activity with Luck/skill effects; fish → granary.
      **Done when:** a fisherman catches fish from the pond dock (as in the screenshot) and delivers them.

- [x] **6.4 Wildlife basics + Hunter**
      Roaming deer/rabbit/boar (habitat, flee behaviour), hunter job, meat + hides.
      **Done when:** hunters track and kill wildlife, animals flee/respond, meat reaches storage.
      _Spec: GDD §10.1_

- [x] **6.5 Miner job + deposits**
      Surface mine/quarry on ore & stone deposits, tool requirement (pickaxe), Luck-based rare finds, deposit quality/depletion.
      **Done when:** miner extracts iron/stone/coal and delivers; rare finds occur occasionally and are logged.
      _Spec: GDD §9.3, §6.2_

---

# Milestone 4 — Build, Craft & Weather

_Goal: the settlement can grow, process materials, and the sky affects work._

## Phase 7 — Construction

- [x] **7.1 Build menu + blueprint placement**
      Category menu, footprint ghost, rotate, valid/invalid tile colouring, cost display, unlock gating.
      **Done when:** invalid placement shows a precise reason (water, slope, blocked, locked).
      _Spec: GDD §13.1–13.2_

- [x] **7.2 Construction workflow**
      Material reservation → delivery to site → builder job → staged build visuals → pause / cancel / prioritise / relocate.
      **Done when:** a hut gets built from raw logs with missing-material and no-builder states clearly shown.
      _Spec: GDD §13.3_

- [x] **7.3 Housing**
      Houses with capacity, residents assigned a home, sleeping at home, overcrowding and "homeless" alerts, house tiers.
      **Done when:** villagers walk home at night and housing shortage is flagged.
      _Spec: GDD §14_

- [x] **7.4 Roads, paths & bridges**
      Paint dirt/brick paths (as in the screenshot), movement-speed bonus, haul efficiency, bridge over water.
      **Done when:** villagers measurably prefer roads and cross rivers via bridges.
      _Spec: GDD §13.4_

- [x] **7.5 Workplace management panel**
      Worker slots, assign/remove, priority, input/output buffers, production targets, active/paused/disabled.
      **Done when:** one panel fully controls any workplace and shows why it isn't producing.
      _Spec: GDD §6.1, §11.2_

- [x] **7.6 Granary tiers**
      Improved / Stone / Advanced granaries with different capacity, protection, materials, upgrade path.
      **Done when:** upgrading changes capacity and cost per data without code edits.
      _Spec: GDD §8.2_

## Phase 8 — Time, light & weather

- [x] **8.1 Day/night cycle + schedules**
      Lighting tint, lit windows/campfire glow, villager schedules (wake → work → home → sleep), per-job shifts.
      **Done when:** the village visibly wakes, works, returns and sleeps; guards-on-night hook exists.
      _Spec: GDD §17.1_

- [x] **8.2 Weather system**
      Sunny, cloudy, rain, storm, fog (snow later); rain particles like the screenshot; effects on crops, movement, outdoor work.
      **Done when:** rain visibly falls, slows outdoor work and waters crops; weather changes by probability, not at random per frame.
      _Spec: GDD §17.2_

- [x] **8.3 Seasons (visual + calendar hooks)**
      Season tint and tree/grass variants; crop-season flags (full effects come in Milestone 10).
      **Done when:** season changes alter visuals and expose hooks for farming rules.
      _Spec: GDD §17.3_

## Phase 9 — Recipes & production chains

- [x] **9.1 Recipe + workstation validation engine**
      One validator for villagers _and_ the player: inputs, outputs, workstation, skill/profession, min skill, tools, time, quality, by-products.
      **Done when:** invalid crafts return exact reasons ("needs forge", "Blacksmithing 12/20", "missing iron ingot").
      _Spec: GDD §25.4, §12.1_

- [x] **9.2 Sawmill / Carpenter**
      Logs → planks/timber components; carpenter job.
      **Done when:** planks flow automatically from logs and are consumable by construction.

- [x] **9.3 Brickworks + sun-drying**
      Clay + water → bricks → drying area; rain delays drying, sunshine speeds it.
      **Done when:** bricks only dry in suitable weather and builders can use finished bricks.
      _Spec: GDD §11.3_

- [x] **9.4 Stonecutter + Charcoal kiln**
      Stone → cut stone; wood → charcoal fuel.
      **Done when:** both chains run end-to-end with workers and storage.

- [x] **9.5 Smeltery**
      Ore + fuel → ingots (furnace like the screenshot); smelter job.
      **Done when:** miner → hauler → smelter → ingot storage works untouched.
      _Spec: GDD §11.4_

- [x] **9.6 Blacksmith forge + item quality**
      Weapons/tools only craftable by qualified blacksmith at the forge; quality from material, skill, attributes, workstation, tool, Luck variance; material tiers.
      **Done when:** a novice and a master produce measurably different quality from the same iron; an unqualified villager is blocked.
      _Spec: GDD §12_

- [x] **9.7 Tools, equipment & durability**
      Equip slots, tool quality affecting gather speed/yield, durability, wear and repair.
      **Done when:** a better pickaxe visibly speeds mining; broken tools halt work with a clear reason.
      _Spec: GDD §12.5_

- [x] **9.8 Windmill, Bakery & Kitchen**
      Wheat → flour (windmill from the screenshot) → bread; prepared meals with better food value.
      **Done when:** the full farm → mill → bakery → granary chain works.

- [x] **9.9 Production overview + bottleneck viewer**
      Chain diagram showing each building's input/output status and the exact blocker.
      **Done when:** you can find _why_ bricks aren't being made in under 10 seconds.
      _Spec: GDD §11.4 (end), §26 rule 20_

---

# Milestone 5 — Prophecy, God & Character Modes

_Goal: the signature interface — command your people by prophecy, or become one of them._

## Phase 10 — Prophecy Window

- [x] **10.1 Prophecy panel + recipient tags**
      Right-side window; Shift+Click villagers → tags with portrait & ×; tags persist when villager is off-screen.
      **Done when:** selection survives camera moves and removing a tag removes only that recipient.
      _Spec: UI §4.2, §4.12_

- [x] **10.2 Command grammar + autocomplete**
      Structured command definitions (Build, Gather, Mine, Fish, Hunt, Farm, Transport, Craft, Guard, Patrol, Explore, Follow, Stop, Return home…), live suggestions, ↑/↓, **Tab inserts but never sends**, click-to-pick.
      **Done when:** typing `Build br` lists valid brick buildings; Tab completes without sending.
      _Spec: UI §4.3, §4.4_

- [x] **10.3 Strict validation + per-recipient eligibility**
      Invalid text highlighted red with reason, Send disabled; each recipient labelled **Valid / Valid-but-waiting / Invalid**.
      **Done when:** `Build a flying castle` can't be sent; a non-blacksmith is flagged for a forge order.
      _Spec: UI §4.5, §4.8_

- [x] **10.4 Parameter pickers**
      Guided parameters (building type, map location, resource, amount, source, destination) with map-click selection.
      **Done when:** `Transport 20 logs` walks the player through source and destination and rejects incomplete orders.
      _Spec: UI §4.6, §4.7_

- [x] **10.5 Order submission → jobs/tasks (incl. group orders)**
      Sending creates orders that drive the task engine; multi-recipient orders share work and quantity; eligible-only / cancel choice.
      **Done when:** `Fish at the northern river` to 3 villagers creates one group order and all three act on it.
      _Spec: UI §4.9_

- [x] **10.6 Order history & management**
      Per-villager / active / completed / failed history with status, progress, reason; cancel, pause, re-prioritise, replace, locate on map.
      **Done when:** completed orders stay in history; moving a villager off-screen never drops their order.
      _Spec: UI §4.10, §4.11, §19_

_Phase 10 progress note: all six task-specific acceptance criteria are implemented. Tame, Trade, and Train remain unsupported because their domain systems are not part of this phase. The game has no integrated save/load flow yet, so prophecy recipients and order history are currently session-memory only; cross-cutting persistence remains outstanding._

## Phase 11 — God Mode powers & Character Mode

- [x] **11.1 Character Mode (take control)**
      "Take control" from the panel; click/WASD movement, camera follow, return to God Mode at any time; AI resumes on release; world never pauses.
      **Done when:** switching modes mid-task leaves the villager's job intact and the simulation uninterrupted.
      _Spec: GDD §2.2_

- [x] **11.2 Manual activities in Character Mode**
      Chop, mine, fish, hunt, gather, craft at workstations, haul — through the _same_ activity + recipe validation as villagers.
      **Done when:** the player is blocked from forging a sword anywhere except a forge with the right skill, with the same message a villager would get.
      _Spec: GDD §2.3, §25.2_

- [x] **11.3 Divine energy + villager upgrades**
      Divine currency source/regen; spend to raise attributes/skills/learn-speed; capped by potential.
      **Done when:** upgrades persist, respect potential caps, and show cost before confirming.
      _Implementation note: divine energy and per-seed villager upgrades persist in browser storage.
      Full-world save/load remains a later cross-cutting task._
      _Spec: GDD §5.1_

- [x] **11.4 Divine powers v1**
      Blessing, Healing, Rain, Sunshine — with cost, cooldown, and visible effects.
      **Done when:** Rain boosts crops/delays brick-drying; Healing treats an injured villager; cooldowns enforced.
      _Spec: GDD §5.2_

---

# Milestone 6 — Economy, Population & Threats (**MVP complete**)

_Goal: money, trade, recruitment, animals and danger — finishing GDD §24.1._

## Phase 12 — Economy & population

- [x] **12.1 Treasury, ledger & economy panel**
      Every transaction records amount/source/destination/reason/time; coin display with floating `+25 / −40` indicators; income/expense breakdown.
      **Done when:** no coins ever appear or vanish without a ledger entry.
      _Spec: UI §3.1, §8.3, GDD §18_

- [x] **12.2 Food pricing, wages & welfare**
      Configurable granary price, wages, subsidies, minimum free ration — no unavoidable starvation loop.
      **Done when:** broke villagers still get minimum food under the chosen policy.
      _Spec: GDD §8.3, §18_

- [x] **12.3 Neighbouring settlements (abstract)**
      2–3 neighbours with population, stock, treasury, specialty, relationship; world-map panel.
      **Done when:** neighbours' stock/treasury change over time and show on the map panel.
      _Spec: GDD §3.2, §16.3_

- [x] **12.4 Recruitment**
      Pick settlement → requirements (min attributes/skills/profession) → budget → request → wait → chance-based result → recruit **walks in**.
      **Done when:** UI shows cost, wait time and a likelihood band; higher requirements raise cost/time/failure; Luck influences odds.
      _Spec: GDD §7_

- [x] **12.5 Arrival events**
      Nomads, refugees, travelling craftsmen — each with source, destination, travel time, reason; accept/reject vs housing and food.
      **Done when:** visitors walk in from the map edge for a reason and cannot be accepted without capacity.
      _Spec: GDD §7.4, UI §7.3_

- [x] **12.6 Merchant caravans & trade**
      Caravan event, buy/sell UI, supply/demand pricing, ledger integration.
      **Done when:** surplus can be sold and materials bought; prices respond to stock.
      _Spec: GDD §16.1_

## Phase 13 — Animals, combat & defence

- [x] **13.1 Domestic animals & Animal Handler**
      Pens/coops/stables, chickens/cows/sheep/goats, feeding, products over time (eggs/milk/wool).
      **Done when:** products accumulate gradually and animals starve if neglected.
      _Spec: GDD §10.3_

- [x] **13.2 Capture & taming**
      Traps/cages, tracking, capture, taming checks with skill/time/food, transport to pens.
      **Done when:** a wild animal can be captured and tamed by a villager _or_ the player.
      _Spec: GDD §10.2_

- [x] **13.3 Combat engine**
      Attributes + skill + weapon + armour + fatigue → damage/dodge; injuries; works for NPCs and Character Mode.
      **Done when:** equipment and skill visibly change fight outcomes in repeatable tests.
      _Spec: GDD §15.3_

- [x] **13.4 Military: Barracks, Soldier & Guard jobs**
      Barracks, training grounds, soldier training raising combat skills, guard posts/patrol orders, equip from storage.
      **Done when:** trained soldiers measurably beat untrained villagers; guards patrol at night.
      _Spec: GDD §15.1, §15.2_

- [x] **13.5 Threats & raids**
      Wolf packs and bandit raids as world events, watchtowers, defensive response.
      **Done when:** a raid triggers alerts, soldiers respond automatically and losses/injuries are recorded.
      _Spec: GDD §15.4, §20_

- [x] **13.6 Healthcare & injuries**
      Doctor/Healer job, clinic, injury & illness handling.
      **Done when:** injured villagers get treated and recover; untreated injuries worsen.
      _Spec: GDD §4.5, §6.2_

---

# Milestone 7 — Scale, LOD & Persistence

_Goal: hundreds of entities at stable frame rate; the world remembers everything._

## Phase 14 — Simulation architecture

- [ ] **14.1 Spatial partitioning**
      Uniform grid / spatial hash; viewport + buffer queries instead of scanning all entities.
      **Done when:** finding visible entities is O(visible), proven by benchmark.
      _Spec: UI §16.2_

- [ ] **14.2 Simulation LOD manager (3 levels)**
      Level 1 visible+buffer (full), Level 2 nearby off-screen (simplified), Level 3 distant (abstract batches); gradual promotion/demotion.
      **Done when:** entities change level based on camera distance with debug overlay colouring.
      _Spec: UI §6.2, §6.6_

- [ ] **14.3 Abstract time-based progression**
      Off-screen workers, crops, households, needs, XP progress from `elapsed = now − last_sim_time`.
      **Done when:** an off-screen miner's output matches an on-screen miner's within tolerance.
      _Spec: UI §6.4, §8.1_

- [ ] **14.4 Level-change reconciliation**
      Entities saved with last-sim-time; promoted without double-processing or teleporting; arrivals only with a valid reason.
      **Done when:** automated test: no duplicate production/needs when toggling levels; no entity pops into view without cause.
      _Spec: UI §6.5, §7_

- [ ] **14.5 Regions, chunks & streaming**
      World → region → chunk structure, load/unload, persistent modified state, generation version stored.
      **Done when:** unloaded regions keep every change; re-loading never regenerates altered areas.
      _Spec: UI §9, §15.1, §15.2_

- [ ] **14.6 Return-to-region catch-up**
      On return: process elapsed events, production, construction, needs, wildlife regen, then render.
      **Done when:** leaving for 3 game days and returning shows believable accumulated results.
      _Spec: UI §9.2, §9.3_

## Phase 15 — Optimisation

- [ ] **15.1 Rendering & animation culling**
      Camera culling, sprite batching, animation LOD, object pooling.
      **Done when:** off-screen entities run zero animation; draw calls stay flat as the map grows.
      _Spec: UI §16.3, §16.4_

- [ ] **15.2 Stress & profiling harness**
      Hierarchical/cached pathfinding, path-request budget per tick, scripted 500 / 1,000 / 2,000 entity scenarios, frame-time graph.
      **Done when:** target frame pacing holds in the worst-case scene and the budgets are documented.
      _Spec: UI §16.5, §16.9, §19_

---

# Milestone 8 — Procedural World & Settlements

_Goal: varied, coherent worlds and living neighbouring towns._

## Phase 16 — Procedural environment

- [ ] **16.1 World generation pipeline (layered)**
      Layers: geography → elevation → climate/biome → water → vegetation → resources → wildlife habitats → roads/POIs → settlements → decoration; versioned + seeded.
      **Done when:** same seed + version reproduces major geography; different seeds clearly differ.
      _Spec: UI §10.1, §10.2_

- [ ] **16.2 Biomes & climate**
      Temperate forest, dense forest, grassland, mountain, snow, desert, swamp, coastal — each affecting resources, wildlife, farming, speed.
      **Done when:** walking between biomes visibly changes vegetation, resources and animals.
      _Spec: UI §11_

- [ ] **16.3 Rivers & lakes from drainage**
      Flow-accumulation rivers to lakes/sea, believable widths, fishing & fertility effects.
      **Done when:** rivers always flow downhill and end at water.
      _Spec: UI §10.7_

- [ ] **16.4 Biome-aware resources, trees, rocks & wildlife**
      Rules from §10.5–10.6 and §11.2 replace the simple placement of Phase 2.
      **Done when:** mountains hold ore, swamps clay/herbs, forests wood — measurable in a distribution report.

- [ ] **16.5 Regional character variation**
      Region-specific names, skills, professions, clothing, equipment (probabilistic, never uniform).
      **Done when:** a mining town's recruits skew to Mining but still include exceptions.
      _Spec: UI §11.3, §14_

- [ ] **16.6 Generation validation suite**
      Reachability, no blocked roads, no ore inside solid terrain, safe spawns, auto-correct on failure.
      **Done when:** 1,000-seed automated run passes.
      _Spec: UI §15.4_

## Phase 17 — Procedural settlements & world map

- [ ] **17.1 Settlement generator**
      Layout rules (houses near roads, farms on flat land, mines near ore, docks by water, walls/gates), cultural/wealth visual identity.
      **Done when:** a rich trade city and a poor mining village are visually distinct and fully reachable.
      _Spec: UI §12_

- [ ] **17.2 Living neighbour towns**
      Replace abstract neighbours with generated towns that progress off-screen, grow and persist their changes.
      **Done when:** revisiting a town shows consistent growth, not a regenerated layout.
      _Spec: UI §8.5, §12.3_

- [ ] **17.3 World map & travel**
      Region map, explore/discover, travel between regions (character, caravans, recruits).
      **Done when:** the player can travel to a neighbour in Character Mode and return, with time passing everywhere.

---

# Milestone 9 — Caves & Dungeons

- [ ] **18.1 Cave entrances & discovery**
      Visible entrances, miner/explorer/Luck discoveries, rumours/maps.
      **Done when:** entrances spawn by terrain rules and discovery sources work.
      _Spec: UI §13.1_

- [ ] **18.2 Natural cave generation + underground view**
      Cellular-automata caves, layer transition, reachability validation.
      **Done when:** entering/exiting works and every generated cave is traversable.
      _Spec: UI §13.3_

- [ ] **18.3 Room-and-corridor dungeons**
      Graph-connected rooms, depth levels, types (mine, ruins, den, crystal cavern…), difficulty by depth + type + biome.
      **Done when:** deeper levels are measurably harder with better rewards.
      _Spec: UI §13.2, §13.4_

- [ ] **18.4 Underground resources & hazards**
      Ores, gems, crystals, artefacts; traps, safety-equipment requirements.
      **Done when:** deposits have quantity/quality and mining rules match surface rules.
      _Spec: UI §13.5_

- [ ] **18.5 Monsters & underground ecology**
      Patrol/guard/nest behaviours, noise reaction, peaceful caves exist.
      **Done when:** monsters follow habitat rules; some caves contain none.
      _Spec: UI §13.6_

- [ ] **18.6 Dungeon persistence + expeditions**
      Cleared monsters/opened doors/depleted ore persist; villagers can be sent on expeditions.
      **Done when:** leaving and returning leaves the dungeon exactly as it was.
      _Spec: UI §13.7_

---

# Milestone 10 — Advanced / Post-launch

_Spec items the GDD explicitly defers (GDD §24.2). Reorder freely._

- [ ] **19.1 Research & technology tree** — research building, scholars, unlocks for buildings/recipes/tools _(GDD §19)_
- [ ] **19.2 Diplomacy & war** — alliances, tribute, trade agreements, war declarations, sieges _(GDD §16.2)_
- [ ] **19.3 Families, relationships & births** — households, succession, family storage _(GDD §14)_
- [ ] **19.4 Animal breeding & genetics** _(GDD §24.2)_
- [ ] **19.5 Full seasonal simulation** — winter supply pressure, spoilage, seasonal farming windows _(GDD §17.3, §8.4)_
- [ ] **19.6 Natural disasters & crop disease** _(GDD §20)_ — see Milestone 11 below for full breakdown
- [ ] **19.7 Textile & leather chain** — Weaver, Tanner, Armourer, armour crafting _(GDD §11.1)_
- [ ] **19.8 Walls, gates & advanced fortifications** _(GDD §15.1)_
- [ ] **19.9 Advanced divine powers** — Fertility, Protection, Divine Vision, Empowerment _(GDD §5.2)_
- [ ] **19.10 Multi-settlement kingdom management** — town → city → kingdom stages _(GDD §23)_

---

## Final acceptance checklist (from UI §19)

**UI & Prophecy**

- [ ] Shift-click adds the intended visible villager to recipients
- [ ] Ctrl-click opens the correct profile
- [ ] Invalid commands are highlighted and can't be sent
- [ ] Tab inserts a suggestion without sending
- [ ] Every command is checked against every selected recipient
- [ ] Orders stay in the correct villager's history
- [ ] Moving a recipient off-screen keeps their pending order

**Storage**

- [ ] Granary capacity displays accurately
- [ ] Overflow is never lost
- [ ] Compatible household storage receives overflow when enabled
- [ ] Goods in transit are never double-counted
- [ ] Player can locate where goods are held

**Simulation**

- [ ] Visible characters move and animate correctly
- [ ] Off-screen characters keep progressing
- [ ] Returning to an area never duplicates production or needs
- [ ] No character teleports into view without a valid reason
- [ ] Distant settlements progress while unloaded
- [ ] Frame rate holds as population grows

**Procedural generation**

- [ ] Same seed → reproducible major geography; different seeds vary meaningfully
- [ ] Biomes drive vegetation, resources and wildlife
- [ ] Settlements have reachable roads and buildings
- [ ] Caves/dungeons are traversable
- [ ] Previously visited regions preserve player changes
- [ ] Dungeon resources and cleared monsters follow persistence rules

---

# Milestone 11 — Disasters, Death & Population Dynamics

_Goal: the world feels dangerous and mortal. Settlements can decline and fall. Recovery is meaningful._

> These were stub **19.6** and implied by the death/injury design in GDD §4.5 and §20. Split into a full milestone here.

## Phase 20 — Death & permanent loss

- [ ] **20.1 Villager death system**
      Death conditions: health reaching 0 (starvation, injury, illness, combat); permanent removal from roster; death notification with cause; gravestone object placed on map.
      **Done when:** a starved or fatally injured villager is removed, a gravestone appears on their last tile, and the population count drops.

- [ ] **20.2 Emigration & fleeing**
      Villagers leave when: morale < 15 for 3+ days, no housing for 5+ days, or repeated starvation. They walk to the map edge with a "leaving" status and are removed. Trigger a notification with the reason.
      **Done when:** a deliberately neglected settlement sees villagers walk away with a visible reason displayed.

- [ ] **20.3 Death & emigration records panel**
      "Chronicle" tab in the population panel showing departed/deceased villagers, cause, date, age. Sorted newest first. Never purged.
      **Done when:** every death and departure has a record visible in the UI.

- [ ] **20.4 Morale recovery & grief**
      Death of a villager reduces nearby villagers' morale by 5–10 (proximity-based). Morale recovers over time. A well-fed, housed settlement with a healer recovers faster.
      **Done when:** a death event creates a visible morale dip in the village with recovery over days.

## Phase 21 — Natural disasters

- [ ] **21.1 Disaster event engine**
      Seeded, probability-based world events on a cooldown schedule. Each disaster has: type, severity (minor/major/catastrophic), duration (ticks), affected-area radius, warning phase (0–2 days advance notice for some), active phase, aftermath phase.
      **Done when:** disasters fire at plausible intervals, never two catastrophic events within 10 game days, and always have a log entry.

- [ ] **21.2 Thunderstorm**
      Heavy rain + lightning strikes. Lightning can hit trees (fire spreads to adjacent trees, extinguished by rain after a few ticks), or structures (damages buildings by 10–30%). Visual: dark sky, heavy rain particles, flash effect on strike tiles.
      **Done when:** a lightning strike visibly hits a tree, fire spreads one tile, rain stops it; struck buildings show damage state.

- [ ] **21.3 Tornado**
      Rare, catastrophic. A visible funnel moves across the map on a randomised path for 30–60 ticks. Destroys buildings and vegetation in a 2-tile radius. Throws objects (visual debris particles). 1-day warning via ominous sky darkening. Villagers flee to nearest building automatically.
      **Done when:** a tornado path visibly destroys tiles and objects; villagers run indoors; aftermath shows cleared terrain.

- [ ] **21.4 Flood**
      Triggered after 3+ consecutive rain days or a major storm. Water tiles expand to adjacent low-elevation shore tiles for 1–3 game days. Flooded tiles are unwalkable, damage stored goods on ground-level storage. Recedes after duration.
      **Done when:** water edge tiles expand during flood, stored goods show damage, water recedes with shore tiles restored.

- [ ] **21.5 Drought**
      Extended dry period: crops stop growing, water tiles shrink (ponds lose 1-tile shore), farm output drops 60%. Lasts 5–15 game days. Visual: grass tiles shift to a drier, yellowed variant. Ends naturally or via divine Rainfall power.
      **Done when:** crop growth pauses, grass tint shifts visibly, and an alert fires on day 1 and day 5.

- [ ] **21.6 Wildfire**
      Triggered by lightning, drought, or campfire near dry vegetation. Spreads to adjacent tree tiles each tick (faster in drought). Villagers with buckets can fight it (reduces spread). Leaves charred-ground tiles. Regrowth begins after 10+ days.
      **Done when:** fire spreads tile by tile, can be fought by villagers, and leaves lasting terrain change.

## Phase 22 — Disease & plague

- [ ] **22.1 Illness system**
      Individual villagers can contract illnesses. Each illness has: name, transmission (airborne radius / contact / water / no transmission), severity, duration, symptoms (needs debuffs), and lethality chance per day if untreated.
      Illnesses defined in data (`src/game/data/illnesses.js`).
      **Done when:** a villager contracts an illness, their needs degrade per illness data, and the panel shows the illness name and symptoms.

- [ ] **22.2 Illness data definitions**
      `src/game/data/illnesses.js` — define at minimum:
      | ID | Name | Transmission | Lethality/day | Duration | Symptoms |
      |---|---|---|---|---|---|
      | `common_cold` | Common Cold | airborne r=2 | 0% | 3–5 days | energy −20% |
      | `fever` | Fever | contact | 1% | 4–7 days | energy −40%, morale −20 |
      | `plague` | Plague | airborne r=4 | 5% | 7–14 days | all needs −40%, spreading |
      | `food_poisoning` | Food Poisoning | water/food | 0.5% | 2–3 days | hunger −50%, energy −30% |
      | `infected_wound` | Infected Wound | contact | 2% | 5–10 days | health −5%/day |
      **Done when:** all five illnesses are data-driven; changing a value in the JSON changes in-game behaviour.

- [ ] **22.3 Transmission & containment**
      Airborne illnesses spread to nearby villagers each tick with probability based on radius and population density. Contact illnesses spread when villagers share a building. Quarantine order: designate a building as a clinic — reduces spread from occupants.
      **Done when:** an introduced plague spreads visibly through the population; isolating sick villagers slows spread measurably.

- [ ] **22.4 Treatment & healer**
      Healer job (from 13.6) treats illness at the clinic: reduces duration, lowers lethality to 0 while in treatment. Medicine resource speeds recovery. Without treatment, lethality applies each day.
      **Done when:** treated villagers recover faster than untreated; a village without a healer during plague loses people.

- [ ] **22.5 Epidemic alert & population impact**
      When 3+ villagers share the same illness: "Epidemic of [name] spreading!" alert (danger severity). Efficiency of all sick villagers drops. If plague kills 20%+ of population: "Settlement in crisis" state — morale collapse, emigration risk triples.
      **Done when:** epidemic alert fires at the right threshold; crisis state triggers visible morale collapse.

## Phase 23 — Recovery & resilience

- [ ] **23.1 Disaster aftermath & repair**
      Damaged buildings enter a "damaged" state (reduced function, visual crack overlay). Builders can repair them using materials. Tornado/fire aftermath tiles (rubble, charred ground) can be cleared by workers.
      **Done when:** a damaged building shows a visual state, reduced output, and a builder repairs it back to full.

- [ ] **23.2 Memorial & legacy system**
      Gravestones accumulate. A memorial building can be constructed — increases nearby morale passively. The chronicle panel (20.3) tracks the settlement's full history: disasters, deaths, great events.
      **Done when:** a memorial visibly boosts morale in a radius; the chronicle shows a readable history of the settlement.

- [ ] **23.3 Disaster preparedness**
      Watchtower (from 13.4) extends warning time for raids _and_ tornadoes. Food stockpile > 30 days' supply reduces starvation deaths during disasters. A well (new building) provides clean water during drought/flood, preventing food poisoning.
      **Done when:** a watchtower demonstrably extends the tornado warning window; a well prevents food-poisoning illness.
