# Living World --- Interface, Simulation, and Procedural World Specification

**Document type:** Supplementary Game Design Specification\
**Scope:** User interface, command-based villager interaction,
simulation performance, off-screen progression, procedural generation,
and underground exploration\
**Relationship to the main GDD:** This document expands the presentation
and world-simulation architecture. It does not repeat the general
crafting, building, combat, or settlement feature lists from the main
specification.

------------------------------------------------------------------------

# 1. Design Goals

This specification defines how the game should present information,
accept orders, simulate characters efficiently, and generate a world
that feels varied and believable.

The main goals are:

1.  Give the player a clear overview of the settlement without covering
    the isometric world with UI.
2.  Let the player issue orders to villagers through a command-style
    chat interface called the **Prophecy Window**.
3.  Make it easy to inspect individual villagers and understand what
    they are doing.
4.  Simulate nearby characters and objects in detail while using
    efficient abstract simulation for distant areas.
5.  Make the world, terrain, settlements, caves, dungeons, resources,
    and inhabitants procedurally varied.
6.  Ensure that visiting a place reveals a coherent world rather than an
    unrelated random layout every time.
7.  Avoid expensive calculations, excessive animation, and unnecessary
    updates that cause frame drops.

The game should feel active and populated, but it should not attempt to
animate and fully simulate every entity in the entire world at once.

------------------------------------------------------------------------

# 2. Main Gameplay Screen and UI Layout

The main screen should prioritise the isometric world. UI panels should
sit around the edges and avoid obscuring the settlement.

## 2.1 Suggested Layout

``` text
┌─────────────────────────────────────────────────────────────────────────────┐
│ Population │ Coins │ Food │ Materials │ Storage │ Day / Time │ Weather     │
├─────────────┬───────────────────────────────────────────────┬───────────────┤
│             │                                               │               │
│  Quick      │                                               │  PROPHECY     │
│  Controls   │                                               │  WINDOW       │
│             │                                               │               │
│  Build      │              ISOMETRIC WORLD                  │  Selected     │
│  Jobs       │                                               │  villagers    │
│  People     │       Villagers, animals, buildings,         │  and orders   │
│  Map        │       terrain, resources, effects             │               │
│             │                                               │  Command      │
│             │                                               │  input        │
├─────────────┴───────────────────────────────────────────────┴───────────────┤
│ Build categories │ Selected entity actions │ Camera / time controls        │
└─────────────────────────────────────────────────────────────────────────────┘
```

This is a layout guide, not a fixed resolution. The interface should
adapt to different screen sizes.

## 2.2 Screen Regions

### Top Resource Bar

A compact bar displays the settlement's most important values:

-   Coins.
-   Population.
-   Food.
-   Current day and time.
-   Season.
-   Weather.
-   Storage status.
-   Important resource quantities.

The resource bar should be configurable. The player can pin frequently
used resources and hide less important ones.

### Left Quick-Access Panel

Possible sections:

-   Construction.
-   Villagers.
-   Jobs and workplaces.
-   Storage.
-   Military.
-   World map.
-   Research.
-   Notifications.

The panel should be collapsible to provide more space for the world.

### Right Prophecy Window

The Prophecy Window is the primary interface for issuing orders to
villagers. It is described in detail in Section 4.

### Bottom Context Bar

The bottom bar changes according to the selected object or character.

Examples:

-   Selected villager: inspect, follow, assign job, open profile.
-   Selected building: inspect, manage workers, production, storage.
-   Selected resource node: mark for gathering, inspect quantity.
-   Selected animal: inspect, track, capture options where appropriate.

------------------------------------------------------------------------

# 3. Resource and Storage UI

The player needs to understand how much of each resource exists, where
it is stored, and whether storage is close to capacity.

## 3.1 Coin Display

Coins should always be visible in the top bar.

The coin display should show:

-   Current settlement treasury.
-   Recent income or expense when the value changes.
-   A way to open a detailed economy panel.
-   Optional personal money totals if the game uses individual villager
    wallets.

A short floating indicator can appear after a transaction, for example:

-   `+25 Coins`
-   `-40 Coins`
-   `+120 Coins from food sales`

The economy panel should explain the source of income and expenses
instead of only showing a changing total.

## 3.2 Material Counts

The resource UI should support a large number of materials without
permanently displaying every icon.

Recommended behaviour:

-   Show a small set of pinned resources in the top bar.
-   Clicking the resource area opens a full resource panel.
-   Group materials by category.
-   Show total quantity, stored quantity, reserved quantity, and
    available quantity.
-   Allow the player to search for a material.
-   Show where a resource is stored.
-   Indicate whether a material is being transported or used by a
    production order.

Suggested categories:

-   Food.
-   Wood and timber.
-   Stone and soil.
-   Ores and metals.
-   Fuel.
-   Animal products.
-   Crafted goods.
-   Weapons and armour.
-   Special resources.

### Example Resource Panel

  Resource        Total   Stored   Reserved   Available
  ------------- ------- -------- ---------- -----------
  Wheat             240      200         20         220
  Logs              130      110         15         115
  Bricks             85       85         30          55
  Iron ingots        42       42         12          30

The values above are illustrative. The important distinction is that
**total**, **stored**, **reserved**, and **available** are not
necessarily the same.

## 3.3 Granary Capacity

The granary display should clearly show:

-   Total food stored.
-   Maximum capacity.
-   Percentage full.
-   Food categories.
-   Food reserved for a task or policy.
-   Food currently being delivered.
-   Food spoilage or quality where applicable.

Example:

``` text
GRANARY — BASIC
Capacity: 180 / 200
██████████████████░░ 90%

Wheat          80
Vegetables     45
Meat           25
Fish           30

Incoming: 20
Status: Almost full
```

The player should be able to set storage rules, such as:

-   Keep at least 30 wheat.
-   Accept vegetables until capacity is reached.
-   Prioritise food over non-food items.
-   Reserve a quantity for winter.
-   Stop accepting a resource when its target is met.

## 3.4 Storage Overflow

A full granary should not necessarily cause all additional food to
disappear or become impossible to store.

The game can support secondary storage in houses and other buildings.

Suggested storage priority:

1.  Designated granary.
2.  Other suitable public storage.
3.  Household storage in houses with available capacity.
4.  Temporary delivery or overflow storage, if enabled.

Not every item should be storable in every building. Storage
compatibility matters.

For example:

-   Food can be stored in granaries and suitable household storage.
-   Logs can be stored in wood yards or designated outdoor storage.
-   Weapons can be stored in an armoury or suitable household storage.
-   Ore can be stored in ore storage or a warehouse.

### Household Storage Rules

Each house can have:

-   A storage capacity.
-   Accepted item categories.
-   Household-owned food.
-   Personal belongings.
-   A storage priority.

The player can choose whether household storage is:

-   Automatically used for overflow.
-   Reserved for residents' personal items.
-   Available only for selected goods.
-   Disabled for certain materials.

### Overflow UI

When a granary becomes full, show a warning such as:

`Granary full — 24 food waiting for storage.`

If household storage is enabled:

`12 food stored in nearby houses. 12 still awaiting storage.`

The storage panel should allow the player to locate buildings holding a
particular resource.

## 3.5 Preventing Storage Confusion

The game must maintain a reliable inventory model.

Every resource unit should have a known location or a known state, such
as:

-   Stored in a building.
-   Carried by a character.
-   Reserved for construction.
-   Reserved for production.
-   Being transported.
-   Awaiting storage.
-   Consumed or sold.

A resource must never be counted twice simply because it is being moved
between buildings.

------------------------------------------------------------------------

# 4. The Prophecy Window --- Command-Based Villager Orders

## 4.1 Concept

The right side of the screen contains a chat-like panel called the
**Prophecy Window**.

This is not an AI chatbot. It is a structured command interface through
which the player sends instructions to villagers.

The player can select one or more villagers in the world and issue a
command in natural-looking text. The system validates the command
against available actions and suggestions before allowing it to be sent.

The villagers interpret the instruction as a task or order from their
god.

The intended feeling is that the player is communicating directly with
the people through divine messages or prophecies.

## 4.2 Selecting Villagers with Shift + Click

Interaction:

1.  Hold `Shift`.
2.  Click a villager visible on the screen.
3.  That villager is added as a recipient in the Prophecy Window.
4.  Their name and portrait appear as a selected recipient tag.
5.  Repeat to add more villagers.
6.  Click the tag's remove control to remove a recipient.

Example recipient area:

``` text
TO:
[ Arin × ] [ Mira × ] [ Dalen × ]
```

Only villagers selected by the player should receive the command.

The selected recipients should remain visible while the player writes
the instruction.

If a selected villager moves off-screen, their recipient tag should
remain. The player should not lose the selection merely because the
character is no longer visible.

## 4.3 Command Entry

The player types an instruction into the chat input.

Example:

``` text
Build a brick house
```

As the player types, the game displays valid command suggestions.

Possible command categories:

-   Build.
-   Gather.
-   Mine.
-   Fish.
-   Hunt.
-   Farm.
-   Tame.
-   Transport.
-   Craft.
-   Repair.
-   Guard.
-   Patrol.
-   Explore.
-   Trade.
-   Train.
-   Follow.
-   Stop.
-   Return home.

The command system should use structured actions and data. It should not
depend on an AI model interpreting arbitrary text.

## 4.4 Autocomplete and Suggestions

Suggestions should appear directly above or beside the input field.

Example:

``` text
Player input:
Build br...

Suggestions:
> Build brick house
  Build brick warehouse
  Build brick granary
  Build brick wall
```

The player can:

-   Use arrow keys to navigate suggestions.
-   Press `Tab` to insert the currently highlighted suggestion.
-   Press `Enter` to send only after the command is valid.
-   Click a suggestion to select it.

`Tab` should complete or insert a suggestion. It should not send the
command.

The suggestion list should update as the player types.

## 4.5 Strict Validation

Only commands generated by the game's valid suggestion system can be
sent.

If the player types an unsupported instruction, the input should be
marked invalid.

Example:

``` text
Build a flying castle
```

If that building is not available:

-   Highlight the invalid part in red.
-   Show a short explanation.
-   Disable the Send button.
-   Do not allow the order to be submitted.

If the player types a partial valid command, show the available
completions.

The system should validate:

-   Whether the action exists.
-   Whether the target exists.
-   Whether the target is unlocked.
-   Whether the selected character can perform it.
-   Whether the selected character meets skill requirements.
-   Whether the required workstation or location exists.
-   Whether the command parameters are complete.
-   Whether the target is reachable or available.

A command can be syntactically valid but still impossible for a
particular recipient. The UI should explain that difference.

## 4.6 Command Parameters

Many actions require additional details.

Examples:

**Build** - Building type. - Optional location or placement. - Number of
units, where relevant.

**Fish** - Fishing location. - Target fish or general fishing. -
Optional quantity or duration.

**Mine** - Resource deposit. - Mining location. - Optional resource
target.

**Hunt** - Target animal or permitted hunting area. - Optional quantity
or priority.

**Transport** - Resource. - Amount. - Source. - Destination.

The suggestion system should guide the player through the required
parameters rather than accepting ambiguous instructions.

## 4.7 Example Command Flow

``` text
1. Hold Shift and click Arin.
2. Arin appears in the recipient list.
3. Type: Build br...
4. Suggestions appear:
   - Build brick house
   - Build brick granary
   - Build brick warehouse
5. Press Tab to insert "Build brick granary".
6. Select the construction location if required.
7. The UI checks Arin's eligibility and the available resources.
8. If valid, Send becomes enabled.
9. Click Send.
10. Arin receives the order and the order appears in the history.
```

## 4.8 Recipient Eligibility

The same command may be valid for one villager and invalid for another.

For example:

-   A qualified blacksmith can receive a specialised weapon-crafting
    order.
-   A villager without blacksmithing skill cannot.
-   A miner can receive a mining order.
-   A character without the necessary tool may be eligible but unable to
    start until the tool is supplied.

The interface should distinguish:

-   **Valid:** The character can begin the order.
-   **Valid but waiting:** The character can perform it after a
    resource, tool, or workstation becomes available.
-   **Invalid:** The character cannot perform the action or does not
    meet a required condition.

If multiple villagers are selected, show eligibility for each recipient.
The player can either send to all eligible recipients or cancel the
order.

## 4.9 Sending Orders to Multiple Villagers

When multiple recipients are selected:

-   A shared order can be sent to all eligible villagers.
-   The game can distribute work among them.
-   The player can set a shared target or quantity.
-   The UI should identify any recipient who cannot perform the task.
-   The order should not silently fail for some recipients.

For example, sending `Fish at the northern river` to three villagers can
create one group order with three assigned workers.

## 4.10 Order History

The Prophecy Window should maintain a history of orders sent to each
villager.

The player can switch between:

-   All orders.
-   Selected villager's orders.
-   Active orders.
-   Completed orders.
-   Failed or cancelled orders.

Example:

``` text
ARIN — ORDER HISTORY

[09:10] Mine iron at North Mine
Status: Working

[08:25] Transport 20 logs to Lumber Mill
Status: Completed

[Yesterday] Build a wooden house
Status: Completed
```

Each order should show:

-   Time issued.
-   Command.
-   Target or destination.
-   Current status.
-   Progress where appropriate.
-   Reason for waiting or failure.
-   Completion time.

Possible statuses:

-   Queued.
-   Travelling.
-   Working.
-   Waiting for materials.
-   Waiting for tools.
-   Waiting for workstation.
-   Paused.
-   Completed.
-   Failed.
-   Cancelled.

## 4.11 Order Management

The player should be able to:

-   Cancel an order.
-   Pause an order.
-   Change its priority.
-   Replace it with another order.
-   Inspect the character performing it.
-   Locate the task or destination on the map.

An order should not disappear from history when completed.

## 4.12 Prophecy Window Layout

``` text
┌───────────────────────────────────┐
│ PROPHECY                           │
├───────────────────────────────────┤
│ Recipients                         │
│ [Arin ×] [Mira ×]                  │
├───────────────────────────────────┤
│ Order History                      │
│                                    │
│ Arin                                │
│ Mine iron — Working                │
│                                    │
│ Mira                                │
│ Fish at river — Travelling         │
│                                    │
├───────────────────────────────────┤
│ Suggestions                        │
│ > Fish at the northern river       │
│   Fish at the southern lake        │
│                                    │
├───────────────────────────────────┤
│ Type a prophecy...                 │
│                                    │
│                       [SEND]       │
└───────────────────────────────────┘
```

The actual panel should support scrolling, resizing, and collapsing.

------------------------------------------------------------------------

# 5. Character Selection and Inspection

## 5.1 Shift + Click

`Shift + Click` on a villager adds that villager to the Prophecy
Window's recipient list.

It should not open the full character profile.

## 5.2 Ctrl + Click

`Ctrl + Click` on a villager opens their character inspection panel.

The panel should show:

-   Name.
-   Portrait or model preview.
-   Attributes.
-   Skills and experience.
-   Potential, if discoverable.
-   Current job.
-   Current task.
-   Health and needs.
-   Equipment.
-   Inventory.
-   Home.
-   Workplace.
-   Current orders.
-   Recent history.

The panel should allow the player to:

-   Assign or remove a job.
-   Inspect skill progression.
-   Use available divine upgrades.
-   View the character's location.
-   Open the character's order history.
-   Take direct control of the character.

## 5.3 Input Priority

The game must handle modifier combinations consistently.

Recommended interaction priority:

1.  `Ctrl + Click`: Inspect character.
2.  `Shift + Click`: Add character to Prophecy recipients.
3.  Normal click: Select the character or open the normal context
    interaction.

If the player is using a different tool, such as building placement, the
tool's interaction rules should take priority or clearly explain the
required modifier.

## 5.4 Character Visibility

Only characters currently rendered on screen should display full world
animations and detailed visual updates.

However, characters outside the screen must continue to exist and
progress through the simulation. Their state is updated using the
off-screen simulation system described below.

------------------------------------------------------------------------

# 6. Simulation Detail and Performance Architecture

## 6.1 Core Principle

The game should not run full movement, decision-making, animation, and
interaction logic for every character and animal in the world at all
times.

Instead, entities should be simulated at different levels of detail
based on:

-   Distance from the camera.
-   Visibility.
-   Relevance to the player's current activities.
-   Whether they have an active task.
-   Whether they are involved in an event.
-   Time since their last detailed update.

This is a simulation level-of-detail system.

**Important distinction:** Only visible entities need full visual
animation. Off-screen entities still need logical progression.

## 6.2 Three Simulation Levels

### Level 1 --- Visible and Nearby

Entities inside or near the active camera area receive detailed
simulation.

Examples:

-   Full movement and path following.
-   Animation.
-   Immediate decisions.
-   Nearby interactions.
-   Combat.
-   Resource gathering actions.
-   Workstation interactions.
-   Collision and avoidance where needed.

This level should cover the screen and a small buffer area around it.

### Level 2 --- Nearby but Off-Screen

Entities close to the active area but not visible receive simplified
simulation.

Examples:

-   Update current task progress.
-   Move along a simplified path or update progress toward a
    destination.
-   Update hunger, energy, and other needs.
-   Complete simple production actions.
-   Check whether a task has become blocked.
-   Schedule an event to become detailed when the entity enters the
    visible area.

No skeletal animation or expensive per-frame movement is required.

### Level 3 --- Distant or Unloaded

Entities far from the player should use abstract, time-based simulation.

Examples:

-   A miner produces an estimated amount of ore over elapsed time.
-   A farmer progresses crop growth.
-   A household consumes food.
-   A character gains experience from completed work.
-   A neighbouring settlement changes its stock and treasury.
-   A recruitment request advances.
-   An animal population changes according to ecological rules.

These updates should occur in batches at defined intervals or when the
region is loaded again.

## 6.3 Simulation State

Each entity should store enough information to resume correctly.

For a villager:

-   Unique ID.
-   Current region and position.
-   Current job.
-   Current order.
-   Current task.
-   Task progress.
-   Last simulation time.
-   Needs and health.
-   Skills and attributes.
-   Inventory.
-   Destination or work location.
-   Simulation level.

For an animal:

-   Species.
-   Region and approximate location.
-   Habitat.
-   Current behaviour.
-   Health and needs where relevant.
-   Population group or individual identity.
-   Last simulation time.

For a building:

-   Construction state.
-   Production state.
-   Input inventory.
-   Output inventory.
-   Assigned workers.
-   Last production update.
-   Storage capacity and accepted resources.

## 6.4 Time-Based Progression

Off-screen progress should be calculated from elapsed game time, not
from the number of rendered frames.

For example:

``` text
elapsed_time = current_game_time - last_simulation_time

work_progress += production_rate * elapsed_time

if work_progress >= required_work:
    complete_work_unit()
    carry_remaining_progress_forward()
```

The same principle applies to crop growth, food consumption,
recruitment, healing, and other time-based systems.

This makes simulation independent of frame rate.

## 6.5 Avoiding Double Simulation

When an entity changes simulation level:

1.  Complete or reconcile its elapsed off-screen update.
2.  Transfer it to the new simulation level.
3.  Continue from the saved state.
4.  Ensure the same time interval is not processed twice.

For example, a miner who has been abstractly mining outside the camera
should not receive the same mining progress again when they enter the
visible area.

## 6.6 Active Camera Region and Buffer

The game should define:

-   A visible camera rectangle or frustum.
-   A nearby simulation buffer around it.
-   A wider region for abstract simulation.

The buffer prevents characters from suddenly appearing at the screen
edge with no prior movement.

Characters approaching the camera can be promoted gradually:

`Abstract → Simplified nearby → Full visible`

When they leave the area, they are downgraded in reverse.

## 6.7 Event-Based Updates

Not every entity needs to be checked every frame.

Use scheduled events for actions such as:

-   A villager finishes a task.
-   A crop reaches maturity.
-   A production batch completes.
-   Food spoils.
-   A recruitment request returns.
-   A caravan reaches a destination.
-   An animal gives birth.
-   An attack begins.
-   A building finishes construction.

An event scheduler processes only events whose time has arrived.

This reduces repeated checks across large populations.

------------------------------------------------------------------------

# 7. Who Can Enter the Visible Area?

The world should not populate the screen by randomly teleporting
arbitrary entities into view.

Entities should appear because they have a plausible reason to be there.

## 7.1 Nearby Villagers

Villagers who live or work near the camera are the most likely to enter
the visible area.

Possible reasons:

-   Their home is nearby.
-   Their workplace is nearby.
-   Their task destination is nearby.
-   They are travelling along a road that crosses the area.
-   They are delivering resources.
-   They are responding to an event.
-   They are following another character.

## 7.2 Distant Villagers

A distant villager may enter the screen if their task requires them to
travel through the area.

Examples:

-   Delivering goods to a nearby warehouse.
-   Travelling to a mine.
-   Going to a neighbouring settlement.
-   Escorting a caravan.
-   Returning home from work.

The system should not pull distant villagers into the visible area
without a valid world reason.

## 7.3 Random Arrivals

Some arrivals can be driven by scheduled world events:

-   Nomads approaching the settlement.
-   Merchants arriving with a caravan.
-   Visitors from neighbouring villages.
-   Refugees.
-   Recruitable workers.
-   Diplomats.
-   Invading soldiers.
-   Patrols.
-   Travelling hunters or explorers.

Each arrival should be represented by an event with a source,
destination, travel time, and reason.

## 7.4 Wildlife Arrivals

Animals can enter the visible area because:

-   Their habitat overlaps the camera area.
-   They are searching for food or water.
-   They are migrating.
-   They are escaping a predator.
-   They are hunting prey.
-   They are approaching a settlement or farm.
-   They are moving between habitat patches.

Animal placement should respect terrain, habitat, and ecological rules.

## 7.5 Spawn and Despawn Rules

Entities should not simply disappear when they leave the screen.

Instead:

-   Save their state.
-   Downgrade their simulation level.
-   Continue abstract progression.
-   Reconstruct their visual representation when they return.

If an entity is removed from active memory for performance, its
persistent data must remain available in the region or world state.

------------------------------------------------------------------------

# 8. Off-Screen Settlement Progression

The player's settlement must continue developing even when the camera is
looking elsewhere.

## 8.1 Villager Work

For each off-screen worker, the simulation should estimate progress
based on:

-   Current skill.
-   Relevant attributes.
-   Potential where appropriate.
-   Tool quality.
-   Workplace level.
-   Available inputs.
-   Fatigue and health.
-   Work schedule.
-   Task interruptions.
-   Storage availability.

Example:

A miner with high Mining skill and a good pickaxe produces more ore over
an elapsed period than a beginner with a poor tool.

The system should not need to animate each swing of the pickaxe to
calculate this result.

## 8.2 Background Character Decisions

Off-screen characters can make limited decisions at intervals.

Examples:

-   Select the next task in their job.
-   Return home when work ends.
-   Seek food.
-   Rest.
-   Move to a new workplace.
-   Respond to an order.
-   Recover from fatigue.
-   Continue a journey.

Use a decision interval rather than running complex AI every frame.

## 8.3 Settlement Economy

The settlement's money should be updated through explicit economic
transactions.

Possible sources of income:

-   Food purchases by villagers.
-   Sales at markets.
-   Trade with visiting merchants.
-   Completed contracts.
-   Taxes or settlement contributions, if enabled.
-   Services provided to visitors.

Possible expenses:

-   Recruitment.
-   Purchases from merchants.
-   Wages, if the wage system is used.
-   Maintenance.
-   Construction costs.
-   Military expenses.

Each transaction should record:

-   Amount.
-   Source.
-   Destination.
-   Reason.
-   Game time.
-   Related character, building, or settlement.

The economy should not simply generate random coins without a defined
source.

## 8.4 Household-Level Background Simulation

For distant households, the game can use aggregate updates.

For example:

-   Food consumption is calculated for the household.
-   Personal income or wages are added.
-   Household storage changes.
-   Needs are updated.
-   Family events are processed if included.

The game should preserve important individual events, but can simplify
routine activity when the household is far away.

## 8.5 Neighbouring Settlement Simulation

Distant settlements can use abstract simulation.

Possible calculations:

-   Resource production.
-   Food consumption.
-   Market stock.
-   Treasury changes.
-   Population growth.
-   Recruitment availability.
-   Military readiness.
-   Diplomatic relationships.
-   Building construction progress.
-   Current events.

A distant settlement does not need every villager's exact movement path.
It needs enough state to produce believable results when the player
visits.

------------------------------------------------------------------------

# 9. Returning to a Previously Visited Area

The game should remember what happened in a location while the player
was away.

## 9.1 Persistent Region State

When a region is unloaded, preserve:

-   Buildings and their condition.
-   Resource deposits.
-   Tree state.
-   Character positions and tasks.
-   Animal populations.
-   Storage and inventories.
-   Construction progress.
-   Active events.
-   Production state.
-   Time of last update.

## 9.2 Time Since Last Visit

When the player returns:

1.  Calculate elapsed game time.
2.  Process scheduled events.
3.  Advance production and construction.
4.  Update character needs and experience.
5.  Update wildlife and resource regeneration.
6.  Resolve relevant world events.
7.  Prepare nearby entities for detailed simulation.
8.  Render the current state.

The location should look like it has genuinely continued to exist.

## 9.3 Example

The player visits a neighbouring mining village and leaves.

During the absence:

-   Miners continue extracting ore.
-   The blacksmith produces equipment.
-   The village consumes food.
-   A merchant caravan arrives.
-   A recruitment candidate becomes available.
-   A nearby animal population changes.

When the player returns, the game shows the results of those elapsed
events.

The system should calculate these changes from saved state and elapsed
time, not generate an entirely new village.

------------------------------------------------------------------------

# 10. Procedural World Generation

The world should be procedurally generated using a combination of
deterministic seeds, terrain algorithms, biome rules, and handcrafted
constraints.

The goal is to create variety while maintaining coherent geography.

## 10.1 World Generation Layers

Generate the world in layers:

1.  World seed and large-scale geography.
2.  Elevation and terrain.
3.  Climate and biome distribution.
4.  Water systems.
5.  Terrain features and vegetation.
6.  Resource deposits.
7.  Wildlife habitats.
8.  Roads and points of interest.
9.  Settlements.
10. Local details and decoration.

Each layer should use the output of earlier layers.

## 10.2 Deterministic Generation

Every world and region should have a persistent seed.

Given the same seed and generation version, the same terrain and major
placements should be reproducible.

This is important for:

-   Saving and loading.
-   Returning to previously visited regions.
-   Generating neighbouring areas.
-   Multiplayer compatibility if added later.
-   Debugging procedural generation.

Store generated region data when it changes. Do not regenerate an
altered village from scratch each time it is loaded.

## 10.3 Terrain Generation

Use noise-based terrain generation to create natural variation.

Possible methods:

-   Fractal or multi-octave noise for elevation.
-   Domain warping for less uniform shapes.
-   Voronoi or region partitioning for large geographical areas.
-   Slope and elevation analysis for cliffs and mountain placement.
-   Flow accumulation for river paths.
-   Rule-based smoothing and erosion-inspired passes.

The exact algorithm should be selected based on the desired art style
and map scale.

## 10.4 Terrain Types

Possible terrain types:

-   Flat grassland.
-   Rolling hills.
-   Dense forest.
-   Sparse woodland.
-   Rocky terrain.
-   Mountain ranges.
-   Snow-covered mountains.
-   Desert.
-   Marshland.
-   Swamp.
-   Riverbanks.
-   Lakeshores.
-   Coastal areas.
-   Underground entrances.

Terrain should affect:

-   Building placement.
-   Movement speed.
-   Resource availability.
-   Animal habitats.
-   Farming suitability.
-   Visibility.
-   Weather and local climate.

## 10.5 Rock and Boulder Placement

Rock placement should follow terrain rules rather than pure random
scattering.

Consider:

-   Elevation.
-   Slope.
-   Geological region.
-   Distance from water.
-   Nearby rock clusters.
-   Resource deposit locations.
-   Walkable space.
-   Building zones.

Use clustered placement for natural rock formations. Large boulders
should be less frequent than small stones.

Avoid blocking every useful path or creating visually uniform spacing.

## 10.6 Tree Placement

Tree placement should depend on biome, moisture, elevation, and local
density.

Examples:

-   Dense forests contain clusters of trees.
-   Grasslands contain scattered trees.
-   Mountain slopes contain suitable hardy trees.
-   Wetlands contain vegetation adapted to wet ground.
-   Riverbanks may contain denser vegetation.

Tree generation should consider:

-   Species.
-   Age or growth stage.
-   Size variation.
-   Density.
-   Spacing.
-   Resource value.
-   Regrowth rules.
-   Clearings and paths.

Trees should not overlap buildings, major roads, or inaccessible
terrain.

The player should be able to harvest trees, and the world should
preserve the resulting cleared area. Regrowth should occur gradually
where the biome supports it.

## 10.7 Rivers and Lakes

Water should be generated from the terrain and drainage model rather
than placed as unrelated decoration.

Rivers should:

-   Flow downhill.
-   Connect to lakes, seas, or other drainage destinations.
-   Have plausible widths and bends.
-   Create suitable fishing areas.
-   Influence nearby vegetation.
-   Affect bridges and travel routes.

Lakes should form in suitable low areas and vary in shape and size.

------------------------------------------------------------------------

# 11. Biomes and Regional Variation

Biomes should influence the appearance, resources, wildlife, climate,
and inhabitants of each region.

## 11.1 Example Biomes

  -----------------------------------------------------------------------
  Biome             Environment       Possible          Wildlife examples
                                      resources         
  ----------------- ----------------- ----------------- -----------------
  Temperate Forest  Mixed woodland    Wood, herbs, game Deer, foxes,
                    and grass                           boars

  Dense Forest      Thick vegetation  Rare wood, herbs  Wolves, bears,
                                                        deer

  Grassland         Open plains       Crops, grazing    Rabbits, deer,
                                      land              wild horses

  Mountain          Rocky slopes      Stone, iron,      Goats, mountain
                                      copper            predators

  Snow Region       Cold terrain      Special timber,   Wolves, bears
                                      minerals          

  Desert            Dry sand and rock Sand, rare        Desert-adapted
                                      minerals          animals

  Swamp             Wet and muddy     Herbs, clay,      Reptiles,
                                      special resources amphibians

  Coastal           Shoreline and     Fish, salt,       Seabirds and
                    cliffs            coastal resources marine life
  -----------------------------------------------------------------------

The table is a starting point. The final biome list should match the
game's art direction and setting.

## 11.2 Regional Resource Variation

Different regions should have different resource distributions.

For example:

-   Mountain regions are more likely to contain metal ores.
-   Forests contain more wood and woodland resources.
-   River regions support fishing and fertile farmland.
-   Deserts may contain special minerals and limited water.
-   Swamps may contain clay and rare herbs.

This encourages exploration and trade between regions.

## 11.3 Regional Character Variation

People generated in different regions should have different backgrounds
and distributions of skills.

Examples:

-   Mining settlements produce more people with mining experience.
-   Fishing villages produce more experienced fishermen.
-   Military cities have more trained soldiers.
-   Trading cities have more merchants.
-   Farming villages have more agricultural workers.

This should be a probability distribution, not a guarantee.

A person from a mining town can still be a farmer, and a person from a
farming village can still become a skilled fighter.

Regional culture may also influence:

-   Name pools.
-   Clothing.
-   Appearance variation.
-   Starting equipment.
-   Profession probabilities.
-   Attributes and skill distributions.

Avoid making every person from a region identical.

------------------------------------------------------------------------

# 12. Procedural Settlement Generation

Neighbouring villages and cities should be generated from their
location, population, resources, economy, culture, and history.

## 12.1 Settlement Generation Inputs

A settlement generator should consider:

-   Settlement type.
-   Population size.
-   Terrain.
-   Water access.
-   Nearby resources.
-   Climate and biome.
-   Trade routes.
-   Defensive needs.
-   Wealth.
-   Technology level.
-   Cultural style.
-   Historical development.

## 12.2 Settlement Layout

The layout should follow practical placement rules.

Examples:

-   Houses near roads and public services.
-   Farms on suitable flat land.
-   Mines close to resource deposits.
-   Smelteries near fuel and transport routes.
-   Markets near central roads.
-   Docks beside suitable water.
-   Walls and gates around defensible areas.
-   Barracks near important entrances or defensive locations.

Use a combination of procedural layout rules and controlled randomness.

## 12.3 Settlement Growth

A settlement's layout should be able to change as it develops.

Possible changes:

-   New houses appear as population increases.
-   New production buildings appear as the economy develops.
-   Roads extend toward new workplaces.
-   Walls expand around growing settlements.
-   Markets become larger.
-   Old buildings are upgraded or replaced.
-   New districts form around resource and trade centres.

The game should save these changes. It should not regenerate the whole
layout when the player returns.

## 12.4 Visual Identity

Settlements should have visual differences based on:

-   Region.
-   Culture.
-   Wealth.
-   Building materials.
-   Technology.
-   Climate.
-   Settlement type.

A wealthy trading city should not look like a poor mining village with
only a different name.

------------------------------------------------------------------------

# 13. Procedural Underground Caves and Dungeons

Underground exploration should be a major discovery system.

Caves and dungeons can appear naturally in mountains, forests, cliffs,
hills, swamps, and other suitable terrain.

They may contain valuable minerals, underground ecosystems, monsters,
abandoned structures, traps, and hidden areas.

## 13.1 Cave Discovery

Possible discovery methods:

-   A visible cave entrance.
-   A miner discovers an underground opening.
-   An explorer finds a hidden passage.
-   An animal trail leads to a cave.
-   A random event reveals an entrance.
-   A map or rumour points toward a location.

Not every cave needs to be a dungeon. Some can be small natural caves or
resource deposits.

## 13.2 Cave Types

  Cave type          Main contents
  ------------------ ---------------------------------------------
  Natural Cave       Stone, minerals, underground wildlife
  Mineral Cavern     Concentrated ore and rare deposits
  Monster Den        Hostile creatures and valuable materials
  Abandoned Mine     Old mining structures, ore, hazards
  Ancient Ruins      Forgotten rooms, relics, traps
  Underground Lake   Water, fish, aquatic creatures
  Crystal Cavern     Rare crystals and unusual materials
  Deep Dungeon       Multiple levels, powerful monsters, rewards

## 13.3 Dungeon Layout Generation

A dungeon can be generated using a combination of:

-   Room-and-corridor generation.
-   Cellular automata for natural cave shapes.
-   Graph-based room connectivity.
-   Voronoi regions for irregular chambers.
-   Rule-based placement of obstacles and resources.
-   Depth-based difficulty rules.

A practical generation process:

1.  Select a dungeon seed.
2.  Select a dungeon type and depth.
3.  Generate the main cave or room layout.
4.  Ensure that the entrance connects to the traversable area.
5.  Create branches and optional chambers.
6.  Place resources and points of interest.
7.  Place monsters according to habitat and difficulty.
8.  Add hazards, traps, and environmental features.
9.  Validate paths and reachable areas.
10. Save the generated layout.

## 13.4 Dungeon Depth and Difficulty

Deeper areas can contain:

-   More dangerous monsters.
-   Rarer resources.
-   Better equipment materials.
-   More complex layouts.
-   Environmental hazards.
-   Stronger dungeon guardians.
-   Hidden rooms and rewards.

Difficulty should depend on more than depth. Dungeon type, biome, world
seed, and local threat level should also matter.

## 13.5 Underground Resources

Possible discoveries:

-   Iron.
-   Copper.
-   Tin.
-   Gold.
-   Coal.
-   Silver.
-   Gemstones.
-   Rare crystals.
-   Unusual underground materials.
-   Ancient artefacts.

Deposits should have quantities and quality. Mining them should require
suitable tools, skills, and sometimes safety equipment.

## 13.6 Monsters and Underground Ecology

Underground creatures should have habitats and behaviours.

Possible types:

-   Cave spiders.
-   Bats.
-   Underground predators.
-   Burrowing creatures.
-   Armoured monsters.
-   Rare dungeon guardians.

Monsters may:

-   Patrol areas.
-   Defend nests.
-   Hunt other creatures.
-   Guard resources.
-   React to noise.
-   Retreat or pursue intruders.
-   Reproduce or establish colonies, if suitable for the setting.

Not every cave should be full of monsters. Some should be peaceful,
abandoned, or primarily resource-focused.

## 13.7 Persistent Dungeons

Once discovered, a cave or dungeon should retain its state.

If the player leaves:

-   Killed monsters should not immediately respawn without a defined
    rule.
-   Mined resources should remain depleted.
-   Opened doors and triggered traps should stay changed.
-   Dropped items should remain according to persistence rules.
-   New creatures may arrive only through believable ecology or explicit
    respawn mechanics.

This makes exploration and clearing meaningful.

------------------------------------------------------------------------

# 14. Procedural Generation of Characters and Regional Skills

Procedural generation should create variety without producing
implausible or unbalanced characters.

## 14.1 Character Generation Inputs

A character's generation can consider:

-   Region of origin.
-   Settlement type.
-   Family or cultural background.
-   Age.
-   Profession.
-   Training history.
-   Random seed.
-   Local events.

## 14.2 Attribute Distributions

Attributes should use controlled distributions rather than completely
independent random values.

For example:

-   A trained soldier is more likely to have higher combat-related
    skills.
-   A miner may have mining experience and suitable physical attributes.
-   A merchant may have trading skill.
-   A young untrained character may have lower experience but higher
    room for growth.

The generator should still allow exceptions.

## 14.3 Potential Generation

Potential should be generated separately from current skill.

A character may be:

-   A natural talent with little experience.
-   An experienced worker with moderate future growth.
-   An average individual who can become competent.
-   A rare specialist with unusually high potential.

Potential distributions can vary by character background, but should
retain meaningful randomness.

## 14.4 Luck

Luck should be a character attribute with clearly defined applications.

Possible applications:

-   Rare resource discovery.
-   Finding hidden cave entrances.
-   Finding unusual items while exploring.
-   Recruitment outcomes.
-   Certain random crafting outcomes.
-   Some hunting or fishing bonus outcomes.

Luck should not guarantee success or replace the skill and preparation
needed for an activity.

------------------------------------------------------------------------

# 15. Procedural Generation and Persistence Architecture

## 15.1 World, Region, and Chunk Structure

Divide the world into manageable regions and chunks.

-   **World:** The complete generated world and its global seed.
-   **Region:** A large area with a biome, geography, settlement data,
    and local events.
-   **Chunk:** A smaller area loaded for terrain, objects, and nearby
    simulation.
-   **Entity:** A character, animal, building, resource deposit, or
    other persistent object.

This supports streaming and selective loading.

## 15.2 Separate Generation from Simulation

Procedural generation creates the initial world state.

Simulation changes that state over time.

Do not regenerate a region simply because it is unloaded and loaded
again.

Store:

-   Generation seed.
-   Generation version.
-   Modified terrain.
-   Removed or added objects.
-   Buildings.
-   Entity state.
-   Resource depletion.
-   Dungeon changes.
-   Events and timestamps.

## 15.3 Deterministic Randomness

Use separate random streams or seed derivation for different systems.

For example:

-   Terrain seed.
-   Tree placement seed.
-   Resource seed.
-   Settlement layout seed.
-   Character generation seed.
-   Dungeon seed.
-   Wildlife seed.

This prevents a change in one generator from unexpectedly changing
unrelated world features.

## 15.4 Generation Validation

Every procedural generator should run validation checks.

Examples:

-   Settlements must have reachable entrances.
-   Important buildings must be accessible.
-   Dungeons must have a valid path from entrance to required areas.
-   Resource deposits must not spawn inside inaccessible solid terrain.
-   Trees and rocks must not block critical roads.
-   Water should not create impossible terrain transitions.
-   Spawn points should be safe and reachable.
-   Required services should exist in settlements that need them.

Use controlled regeneration or correction when validation fails.

------------------------------------------------------------------------

# 16. Performance and Optimisation Strategy

The game may contain hundreds or thousands of characters, animals,
buildings, and world objects. Performance must be designed into the
architecture.

## 16.1 Do Not Update Everything Every Frame

Avoid:

-   Running full AI for every villager each frame.
-   Running full pathfinding for every entity continuously.
-   Animating off-screen characters.
-   Recalculating all resource totals every frame.
-   Rebuilding procedural terrain whenever the camera moves.
-   Checking every event against every entity every update.

Instead, use scheduled updates, cached values, spatial queries, and
simulation levels.

## 16.2 Spatial Partitioning

Use a spatial data structure to find nearby entities efficiently.

Possible choices:

-   Uniform grid.
-   Spatial hash.
-   Quadtree.
-   Chunk-based entity lookup.

A uniform grid or spatial hash is often a practical starting point for a
game with many moving entities.

When the camera moves, query only the cells intersecting the visible
region and its buffer.

This avoids checking every entity in the world to find those that should
be rendered.

## 16.3 Visibility and Rendering

Only render visible objects and nearby objects needed for smooth
transitions.

Use:

-   Frustum or camera-bound culling.
-   Occlusion culling where appropriate.
-   Level of detail for distant models.
-   Animation culling.
-   Sprite or mesh batching.
-   Object pooling for frequently created effects.
-   Instancing for repeated environmental objects where supported.

Off-screen entities should not run visual animation.

## 16.4 Animation Budget

Prioritise animation for:

1.  Characters close to the camera.
2.  Characters currently selected.
3.  Characters performing visible interactions.
4.  Important animals and events.
5.  Background entities that contribute to the scene.

Distant decorative entities can use simpler animation or no animation.

## 16.5 Pathfinding

Do not calculate a new full path every frame.

Recommended approach:

-   Calculate a path when a destination changes.
-   Cache paths when many characters share common routes.
-   Use a navigation grid or graph.
-   Use hierarchical pathfinding for large worlds.
-   Recalculate only when a path is blocked or invalid.
-   Use local avoidance for nearby moving entities.

For distant characters, store route progress or destination progress
rather than simulating every movement step.

## 16.6 Decision Scheduling

Different systems can use different update frequencies.

Illustrative starting ranges:

  System                          Suggested update approach
  ------------------------------- -------------------------------------------
  Visible character movement      Per frame or fixed simulation tick
  Nearby character decisions      Several times per game second
  Needs                           Periodic or time-based
  Off-screen job progress         Event-based or batched
  Distant household consumption   Periodic aggregate update
  Distant settlement economy      Scheduled simulation interval
  Wildlife population             Longer interval
  Seasonal changes                Event at season boundary
  Procedural generation           Only when a new region is first generated

These are starting guidelines, not fixed performance guarantees. Profile
and tune them during development.

## 16.7 Cached Resource Totals

Do not scan every storage building whenever the player opens the
resource bar.

Maintain cached totals that update when:

-   Items are added.
-   Items are removed.
-   Items are reserved.
-   Items are consumed.
-   Items are transferred.
-   Storage rules change.

The resource UI reads from the cached inventory summary.

## 16.8 Event Queue

Use a priority queue or time-ordered event scheduler for future events.

Each event contains:

-   Event type.
-   Scheduled game time.
-   Relevant entity or region.
-   Required data.
-   Event priority.

When the game clock reaches the event time, process it and schedule any
follow-up event.

This is suitable for construction completion, production batches,
arrivals, crop growth, recruitment, and many other time-based systems.

## 16.9 Avoiding Frame Spikes

Expensive work should be spread across frames or processed in controlled
batches.

Examples:

-   Generate a new region in stages.
-   Load terrain and props asynchronously where the engine permits.
-   Process distant simulation in batches.
-   Limit the number of new path requests per tick.
-   Pool temporary objects.
-   Avoid large memory allocations during normal gameplay.
-   Profile worst-case scenes with many visible characters.

The target is stable frame pacing, not just a high average frame rate.

------------------------------------------------------------------------

# 17. Recommended System Architecture

A modular architecture makes the simulation easier to develop and
optimise.

Suggested logical systems:

  -----------------------------------------------------------------------
  System                              Responsibility
  ----------------------------------- -----------------------------------
  UI Controller                       Panels, resource displays,
                                      selection, input

  Prophecy Command System             Suggestions, validation, recipient
                                      selection, order submission

  Character System                    Identity, attributes, skills,
                                      potential, needs

  Job System                          Professions, job assignment, work
                                      priorities

  Task System                         Individual activities and task
                                      progression

  Activity System                     Shared rules for mining, fishing,
                                      hunting, crafting, and other
                                      actions

  Inventory System                    Item ownership, storage,
                                      reservations, and transfers

  Production System                   Workstations, recipes, inputs,
                                      outputs, and quality

  Economy System                      Coins, transactions, prices, and
                                      recruitment costs

  Simulation Scheduler                Timed updates and event processing

  Simulation LOD Manager              Visible, nearby, and distant
                                      simulation levels

  World Streaming System              Region and chunk loading and
                                      unloading

  Procedural World Generator          Terrain, biomes, water, resources,
                                      and vegetation

  Settlement Generator                Procedural town and village layouts

  Dungeon Generator                   Underground layouts, rooms,
                                      resources, and monsters

  Navigation System                   Pathfinding and local movement

  Wildlife System                     Animal behaviour, habitats, and
                                      population changes

  Persistence System                  Save/load and modified world state
  -----------------------------------------------------------------------

Systems should communicate through defined data and events rather than
tightly depending on each other's internal implementation.

------------------------------------------------------------------------

# 18. Recommended Development Order

Build and test these systems in a sequence that reduces risk.

## Phase 1 --- Main UI Foundation

-   Isometric screen layout.
-   Top resource bar.
-   Material overview.
-   Storage and granary capacity panel.
-   Character selection.
-   Character profile panel.
-   Basic notifications.

## Phase 2 --- Prophecy Window

-   Shift-click recipient selection.
-   Recipient tags.
-   Command suggestions.
-   Tab completion.
-   Strict validation.
-   Disabled Send button for invalid commands.
-   Order submission.
-   Per-character order history.
-   Order statuses and cancellation.

## Phase 3 --- Simulation Levels

-   Visible full simulation.
-   Nearby simplified simulation.
-   Distant abstract simulation.
-   Time-based progression.
-   Entity promotion and demotion.
-   No double-processing when changing simulation levels.

## Phase 4 --- Persistent Regions

-   Region and chunk structure.
-   Save and load region state.
-   Off-screen progress.
-   Return-to-region updates.
-   Event scheduler.

## Phase 5 --- Procedural Environment

-   World seed.
-   Terrain and elevation.
-   Biomes.
-   Rivers and lakes.
-   Trees, rocks, and vegetation.
-   Resource placement.
-   Wildlife habitat rules.

## Phase 6 --- Procedural Settlements

-   Village layout generator.
-   Building placement rules.
-   Roads and access.
-   Regional architecture.
-   Population and profession distributions.
-   Persistent settlement changes.

## Phase 7 --- Caves and Dungeons

-   Cave entrances.
-   Natural cave generation.
-   Room and corridor layouts.
-   Underground resources.
-   Monster placement.
-   Dungeon persistence.
-   Depth and difficulty variation.

## Phase 8 --- Optimisation

-   Spatial partitioning.
-   Animation culling.
-   Pathfinding optimisation.
-   Cached resource summaries.
-   Batched background simulation.
-   Profiling with large populations and complex regions.

------------------------------------------------------------------------

# 19. Acceptance Criteria

The following tests should be passed before considering these systems
reliable.

## UI and Prophecy

-   Shift-click adds the intended visible villager to the recipient
    list.
-   Ctrl-click opens the correct character profile.
-   Invalid commands are highlighted and cannot be sent.
-   Tab inserts a valid suggestion without sending it.
-   A valid command is checked against every selected recipient.
-   Orders remain in the correct villager's history.
-   Moving a recipient off-screen does not remove their pending order.

## Storage

-   Granary capacity is displayed accurately.
-   Overflow is not lost.
-   Compatible household storage can receive overflow when enabled.
-   Resource totals do not double-count goods in transit.
-   The player can locate where stored goods are held.

## Simulation

-   Visible characters move and animate correctly.
-   Off-screen characters continue making time-based progress.
-   Returning to an area does not duplicate production or needs updates.
-   A character does not teleport into view without a valid reason.
-   Distant settlements progress while unloaded.
-   Frame rate does not collapse as population increases.

## Procedural Generation

-   The same seed produces reproducible major geography.
-   Different seeds create meaningful variation.
-   Biomes influence vegetation, resources, and wildlife.
-   Settlements have reachable roads and buildings.
-   Generated caves have valid traversable layouts.
-   Previously visited regions preserve player changes.
-   Dungeon resources and cleared monsters remain consistent with
    persistence rules.

------------------------------------------------------------------------

# 20. Final Design Direction

The interface should make the player feel like a god communicating with
a living population, not like someone typing into an AI chatbot.

The Prophecy Window provides a deliberate, validated way to issue
orders. Character inspection gives the player a deeper understanding of
each person. The resource interface makes the settlement's economy and
storage visible.

Behind the interface, the simulation should use different levels of
detail. Nearby characters are animated and behave individually; distant
characters, households, settlements, and wildlife progress through
efficient time-based calculations. When the player returns, the world
reflects what happened during their absence.

Procedural generation should create coherent geography, regional
identity, settlements, and underground discoveries. Persistent seeds and
saved changes ensure that the world feels continuous rather than
regenerated every time it is visited.

The defining experience is a world that is visually active where the
player is looking, logically alive where they are not, and consistently
remembered wherever they travel.
