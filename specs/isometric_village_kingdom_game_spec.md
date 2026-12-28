# Living World: Isometric Village & Kingdom Simulation

## Game Design Specification (GDD)

**Document status:** Consolidated concept specification\
**Genre:** Isometric settlement simulation, colony management, survival,
crafting, and character adventure\
**Core fantasy:** The player is a god who guides a living population.
They can manage the settlement from above or take direct control of an
individual character and experience the world first-hand.

------------------------------------------------------------------------

# 1. High-Level Vision

The game takes place in a persistent world containing wilderness,
wildlife, resources, villages, towns, and powerful neighbouring cities.
The player begins with a small group of people and a modest settlement.
Over time, they establish a functioning economy, develop production
chains, recruit new residents, defend their territory, and expand into a
town or kingdom.

The central design principle is:

> **Anything a player-controlled character can do directly should also
> be possible for an eligible villager to do when assigned the
> appropriate job.**

For example, the player can personally hunt, fish, mine, gather, craft,
fight, tame animals, explore, and trade. Villagers can perform those
same activities through their autonomous job and task systems. Character
Mode is not a separate progression system that makes villagers
incapable; it is a way for the player to personally participate in the
same simulated world.

The game has two complementary control styles:

-   **God Mode:** Observe and manage the settlement, assign jobs, issue
    orders, build, recruit, manage the economy, and use divine powers.
-   **Character Mode:** Select and directly control a character to
    travel, gather, fight, craft, trade, hunt, fish, mine, tame, and
    explore.

The player can switch between these modes without the world stopping.

## 1.1 Design Pillars

1.  **Living simulation:** Villagers, animals, production sites, and
    neighbouring settlements continue operating over time.
2.  **Shared capabilities:** Villagers and the player-controlled
    character use the same world activities and rules.
3.  **Meaningful individuals:** Every person has a name, attributes,
    skills, potential, needs, and a personal history.
4.  **Interconnected production:** Raw resources must be gathered,
    transported, processed, stored, and turned into useful goods.
5.  **Player-directed growth:** The player decides what the settlement
    prioritises and how it develops.
6.  **Consequential world:** Weather, seasons, wildlife, recruitment,
    trade, and neighbouring settlements create changing opportunities
    and threats.
7.  **Godly influence:** The player can improve people and influence the
    settlement through powers, without removing the value of ordinary
    management.

------------------------------------------------------------------------

# 2. Game Modes and Control

## 2.1 God Mode

God Mode is the settlement-management view. The player can:

-   Select individual villagers or groups.
-   Assign, change, pause, or remove jobs.
-   Set work priorities and production targets.
-   Mark areas for farming, mining, logging, hunting, and construction.
-   Place buildings, roads, walls, and other infrastructure.
-   Manage inventories, storage, food distribution, and trade.
-   Recruit people and manage the population.
-   Organise soldiers, guards, and patrols.
-   Inspect character attributes, skills, potential, health, and needs.
-   Use divine powers to influence or improve villagers.
-   View settlement alerts, production chains, and the world map.

God Mode should provide clear information without requiring the player
to micromanage every action.

## 2.2 Character Mode

The player can take direct control of an existing character. That
character can:

-   Walk and travel around the world.
-   Hunt wild animals.
-   Fish in rivers, lakes, and other suitable waters.
-   Gather plants, wood, stone, and other resources.
-   Mine ores.
-   Craft items when they have the required skill, materials, and access
    to a suitable workstation.
-   Fight enemies and dangerous wildlife.
-   Capture and tame eligible animals.
-   Explore forests, mountains, caves, ruins, and settlements.
-   Trade with merchants and other people.
-   Carry, transport, and deliver goods.
-   Perform their assigned profession manually.

The player should be able to return to God Mode at any time. The
selected character continues to exist in the simulation and can resume
autonomous behaviour when not directly controlled.

## 2.3 Shared Simulation Rules

God Mode and Character Mode must use the same underlying rules:

-   The same resources and inventories.
-   The same crafting recipes and workstation requirements.
-   The same skill and attribute calculations.
-   The same time, weather, and production rules.
-   The same combat, animal, and trading systems.
-   The same world events and consequences.

Direct control should provide agency and convenience, not exclusive
access to basic game systems.

------------------------------------------------------------------------

# 3. World and Map

The game uses an isometric world containing a player settlement and
surrounding wilderness. The wider world contains independent villages,
towns, cities, roads, resource locations, and hostile or friendly
territories.

## 3.1 World Features

-   Forests and different tree types.
-   Grasslands and plains.
-   Rivers, lakes, ponds, and coastlines where appropriate.
-   Hills, cliffs, and mountains.
-   Surface resource deposits.
-   Mines and underground areas.
-   Animal habitats and migration areas.
-   Ruins, caves, camps, and points of interest.
-   Roads, bridges, trade routes, and settlement borders.

Terrain should affect movement, building placement, resource
availability, visibility, and travel time.

## 3.2 Settlements in the Wider World

Neighbouring settlements operate independently. Each can have:

-   A population and leadership.
-   Its own jobs and professions.
-   Food, resources, buildings, and production.
-   A military and defensive capability.
-   Recruitment opportunities.
-   Trade preferences and available goods.
-   Relationships with the player and other settlements.

Settlement types may include small villages, farming towns, mining
towns, trading cities, military settlements, and capitals.

The world should be able to change over time. Settlements may prosper,
struggle, trade, recruit, expand, form alliances, or become hostile.

------------------------------------------------------------------------

# 4. Characters and Population

Every human in the world is an individual simulated character, not an
interchangeable worker unit.

## 4.1 Character Identity

When a character is generated, the game assigns:

-   A randomly selected name from suitable name pools.
-   Appearance and visual variation.
-   Age and other basic identity details.
-   Starting attributes.
-   Skills and experience.
-   Potential values.
-   Personality or behavioural traits, if enabled.
-   A starting profession or background, where appropriate.

Names should be generated from culturally appropriate pools based on the
character's origin or settlement. Names should be unique within a
practical scope, with safeguards against excessive duplicates.

## 4.2 Core Attributes

Each character has attributes that influence performance. The initial
attribute set can include:

  -----------------------------------------------------------------------
  Attribute                           Main effects
  ----------------------------------- -----------------------------------
  Strength                            Physical power, carrying capacity,
                                      melee damage, heavy work

  Defense                             Resistance to incoming damage and
                                      ability to withstand attacks

  Agility                             Movement, attack speed, dodging,
                                      and certain precision tasks

  Endurance                           Stamina, work duration, fatigue
                                      resistance, and recovery

  Intelligence                        Learning speed, research, complex
                                      work, and some crafting tasks

  Perception                          Detection, tracking, hunting
                                      awareness, and finding hidden
                                      resources

  Luck                                Chance-based outcomes, rare finds,
                                      recruitment opportunities, and
                                      other defined random events

  Vitality                            Health capacity, resilience, and
                                      recovery
  -----------------------------------------------------------------------

Attributes should have clear effects. Avoid adding attributes that do
not influence a meaningful gameplay calculation.

## 4.3 Skills and Experience

Attributes are not the same as skills.

-   **Attributes** describe a character's underlying capabilities.
-   **Skills** describe learned proficiency in particular activities.
-   **Potential** describes how far a character may develop in an
    attribute or skill.

Possible skills include:

-   Mining
-   Woodcutting
-   Farming
-   Fishing
-   Hunting
-   Animal handling
-   Building
-   Masonry
-   Carpentry
-   Smelting
-   Blacksmithing
-   Cooking
-   Trading
-   Medicine
-   Swordsmanship
-   Spear combat
-   Archery
-   Defense
-   Exploration

A character with high Mining skill should mine more efficiently than a
beginner. Strength, tools, stamina, resource type, and working
conditions may also affect mining performance.

A character with high combat skill should use weapons more effectively.
Strength, agility, equipment, and combat experience can further
influence the result.

Skills improve through relevant work and training. Repeatedly performing
an activity should gradually make a character better at it.

## 4.4 Potential

Each character has an individual potential for development. Potential is
separate from current skill.

For example:

-   Character A has Mining skill 20 and Mining potential 90.
-   Character B has Mining skill 45 and Mining potential 55.

Character A has more room to grow, while Character B is currently more
experienced.

Potential can determine:

-   Maximum attainable skill or attribute.
-   How quickly a character learns.
-   How effectively training improves them.
-   Whether they can become exceptional in a profession.

Potential should be hidden, partially revealed, or fully visible
according to the chosen game difficulty and interface design. It should
not be confused with current performance.

## 4.5 Needs and Personal State

Characters may have:

-   Health
-   Hunger
-   Thirst, if included in the survival model
-   Energy and fatigue
-   Morale or happiness
-   Injuries and illnesses
-   Equipment condition
-   Current task and job
-   Home and workplace

These needs influence work quality and availability. A hungry,
exhausted, or injured worker should not perform as efficiently as a
healthy and rested one.

## 4.6 Character Progression

Characters improve through work, training, combat, and other relevant
experiences.

Examples:

-   Miners gain Mining experience by mining.
-   Blacksmiths gain Blacksmithing experience by crafting.
-   Soldiers gain combat experience through training and battles.
-   Farmers gain Farming experience through agricultural work.
-   Traders gain Trading experience through successful transactions.

Characters can also learn through apprenticeship, instruction, and
specialised buildings.

------------------------------------------------------------------------

# 5. God Powers and Character Development

The player is a god-like overseer with the ability to influence the
population.

## 5.1 Improving Villagers

The player can spend a suitable resource, divine energy, points, or
another progression currency to improve selected villagers.

Possible upgrades:

-   Increase Strength.
-   Increase Defense.
-   Increase Agility.
-   Increase Endurance.
-   Increase Intelligence.
-   Increase Perception.
-   Increase Vitality.
-   Improve a specific skill.
-   Increase learning speed or training efficiency.
-   Unlock or improve a character trait.

The system should respect character potential unless a rare power or
special progression mechanic explicitly allows it to be exceeded.

## 5.2 Other Divine Powers

Possible powers include:

-   Blessing: temporarily improves work or morale.
-   Healing: restores health or treats injuries.
-   Rain: influences crop growth.
-   Sunshine: helps drying and certain production tasks.
-   Fertility: improves crop or animal reproduction.
-   Protection: shields an area or character.
-   Divine Vision: reveals information or unexplored areas.
-   Empowerment: temporarily boosts a character's attributes.

Powers should have costs, cooldowns, limits, or consequences so that
normal settlement systems remain important.

------------------------------------------------------------------------

# 6. Jobs, Orders, and Autonomous Villager AI

All major activities available in Character Mode should also be
available to villagers through jobs and orders, provided the character
meets the requirements.

## 6.1 Job Assignment

The player can assign jobs in two ways:

**Individual assignment:** Select a person and give them a profession or
task.

**Workplace assignment:** Build a workplace, set the number of worker
slots, and assign eligible villagers. The workplace manages its own
production tasks.

The player can also set:

-   Job priority.
-   Work area.
-   Resource targets.
-   Maximum storage or production limits.
-   Allowed working hours, if supported.
-   Whether the job is active, paused, or disabled.

## 6.2 Job List

  Job                          Activities
  ---------------------------- --------------------------------------------------
  Farmer                       Prepare fields, plant, water, tend, harvest
  Woodcutter                   Cut designated trees and deliver logs
  Miner                        Extract ores and stone from assigned deposits
  Fisherman                    Fish at assigned water locations
  Hunter                       Track and hunt selected wildlife
  Gatherer                     Collect plants and surface resources
  Animal Handler               Capture, tame, feed, breed, and care for animals
  Builder                      Construct and repair buildings
  Carpenter                    Process wood and craft wooden components
  Brickmaker                   Make and dry bricks
  Mason                        Cut stone and work with masonry
  Smelter                      Process ore into metal
  Blacksmith                   Craft weapons, tools, and metal components
  Armourer                     Craft and repair armour
  Weaver                       Produce cloth and textile goods
  Tanner                       Process hides into leather
  Cook                         Prepare meals
  Merchant / Trader            Buy, sell, and manage trade
  Hauler                       Transport materials between locations
  Soldier                      Train, patrol, and fight
  Guard                        Protect designated people or locations
  Doctor / Healer              Treat injuries and illness
  Researcher                   Work on technology and knowledge
  Innkeeper / Service Worker   Operate public services where included

Some jobs may be combined in the early game, but specialised professions
should become valuable as the settlement grows.

## 6.3 Job Eligibility

A villager should not automatically be able to perform every specialised
task.

Eligibility may depend on:

-   Required skill level.
-   Required attributes.
-   Required tools.
-   Required materials.
-   Access to a suitable workplace.
-   Training or a learned recipe.
-   Available job slots.

If a villager does not meet a requirement, the interface should explain
why they cannot perform that task.

## 6.4 Autonomous Task Behaviour

After assignment, villagers should:

1.  Find or receive an appropriate task.
2.  Check whether the required tools and materials are available.
3.  Travel to the work location.
4.  Perform the activity.
5.  Move or deliver the resulting resources.
6.  Repeat until the target is met, the job is interrupted, or they need
    food, rest, or safety.

Villagers should respond to danger, resource shortages, blocked paths,
and changing priorities.

## 6.5 Removing and Reassigning Villagers

The player can:

-   Remove a villager from their current job.
-   Assign them to another job.
-   Mark them as unemployed or available.
-   Move them to another workplace.
-   Assign them to military service.
-   Dismiss them from the settlement, where the game's population rules
    allow it.

Removing a worker from a job should not erase their skills or
experience.

------------------------------------------------------------------------

# 7. Recruitment System

Population growth should come from several sources, including
recruitment from neighbouring settlements and random visitors.

## 7.1 Recruitment from Neighbouring Cities

The player can open a recruitment interface and request people from a
neighbouring settlement.

Recruitment is not guaranteed. It is a chance-based process influenced
by:

-   Luck.
-   The source settlement's population and willingness.
-   Relationship or reputation.
-   Recruitment cost.
-   Character availability.
-   The requested profession or skill.
-   Any minimum attribute or skill requirements.
-   Travel distance and time.

The player pays a recruitment fee. The amount may depend on the person's
skills, attributes, profession, rarity, and the source settlement.

## 7.2 Recruitment Requirements

The player can specify requirements such as:

-   Minimum Strength.
-   Minimum Defense.
-   Minimum Agility.
-   Minimum Luck.
-   Minimum Mining skill.
-   Minimum Blacksmithing skill.
-   Desired profession.
-   Maximum recruitment budget.

The recruitment system searches for eligible candidates, but finding and
successfully recruiting one may take time.

A higher requirement should generally make recruitment harder, slower,
or more expensive.

## 7.3 Recruitment Process

1.  Select a neighbouring settlement.
2.  Open its recruitment options.
3.  Select a profession or define character requirements.
4.  Set the amount the player is willing to pay.
5.  Send the recruitment request.
6.  Wait for the recruitment process.
7.  Receive a result based on the recruitment rules.
8.  If successful, the recruited character travels to the player's
    settlement.
9.  The character joins the population and can be assigned a job.

The interface should show the expected cost, possible waiting time, and
a chance estimate or qualitative likelihood where appropriate. It should
not promise a guaranteed result if the system is random.

## 7.4 Other Population Sources

-   Nomads arriving at random.
-   Refugees escaping conflict.
-   Travelling craftsmen.
-   Families seeking a new home.
-   Prisoners or rescued people, if such systems are included.
-   Births within the settlement.

The player can accept or reject arrivals, subject to available housing,
food, and population capacity.

------------------------------------------------------------------------

# 8. Food, Granaries, and the Village Economy

Food should be a central part of settlement survival and economic
management.

## 8.1 Granaries

A granary is a key public building. It stores food and acts as a
distribution point for residents.

Villagers obtain food from an available granary according to the
settlement's food-access rules. The system can charge villagers for
food, with payments contributing to the settlement's treasury.

The player must build and maintain granaries rather than assuming that
food is automatically available to everyone.

## 8.2 Granary Tiers

The settlement begins with basic and inexpensive options. More advanced
granaries become available as the economy develops.

  -----------------------------------------------------------------------
  Granary type            Example construction    Role
                          materials               
  ----------------------- ----------------------- -----------------------
  Basic Granary           Logs, thatch, simple    Cheap early-game
                          supports                storage and food access

  Improved Granary        Planks, bricks, roofing Greater capacity and
                          materials               better protection

  Stone Granary           Cut stone, timber,      Larger and more durable
                          bricks                  storage

  Advanced Granary        Refined materials and   High capacity and
                          specialised components  improved management
  -----------------------------------------------------------------------

Exact recipes and capacities should be balanced during development.

## 8.3 Food Distribution and Payment

The intended economic model is:

1.  Farmers, hunters, fishermen, and animal keepers produce food.
2.  Haulers or workers transport food to granaries.
3.  Granaries store the food.
4.  Villagers access food from the granary.
5.  The food price is deducted from the villager's available money or
    recorded through the chosen settlement economy.
6.  Payments go to the settlement treasury or an explicitly defined
    account.

The game must define what happens if a villager cannot afford food.
Possible policies include:

-   The settlement provides basic food as welfare.
-   The villager receives food on credit.
-   The player sets a subsidy.
-   The villager goes hungry if no support is available.

For a survival-focused settlement, avoid allowing the economy to create
an unavoidable starvation loop. The player should have tools to
establish a minimum food allowance or emergency ration policy.

## 8.4 Storage and Food Quality

Food can spoil over time unless stored appropriately.

Possible mechanics:

-   Granary capacity.
-   Food freshness.
-   Storage conditions.
-   Different food categories.
-   Emergency reserves.
-   Seasonal food shortages.
-   Priority distribution during scarcity.

------------------------------------------------------------------------

# 9. Resource Gathering

Resources are collected by the player directly or by villagers assigned
to the relevant jobs.

## 9.1 Resource Categories

  Category            Examples
  ------------------- -------------------------------------------
  Wood                Logs, branches, timber
  Stone               Basic stone, limestone, granite
  Soil                Mud, clay, sand
  Ores                Copper, tin, iron, gold
  Fuel                Firewood, charcoal, coal
  Crops               Wheat, vegetables, fruits, fibres
  Food                Meat, fish, eggs, milk
  Animal products     Wool, hide, leather, feathers
  Special resources   Rare minerals, crystals, unique materials

## 9.2 Gathering Activities

-   Woodcutting: cut trees and deliver logs.
-   Mining: extract ores, coal, and stone.
-   Fishing: catch fish at suitable water locations.
-   Hunting: track and hunt wild animals.
-   Gathering: collect plants, berries, herbs, and surface resources.
-   Farming: plant, tend, and harvest crops.
-   Animal husbandry: collect eggs, milk, wool, and other products.

Resource deposits should have locations, quantities, regeneration rules
where appropriate, and quality variations.

## 9.3 Luck and Resource Quality

Luck should influence selected chance-based outcomes without replacing
the relevant skill.

Possible effects:

-   Chance to discover a rare mineral while mining.
-   Chance to find additional resources.
-   Chance to obtain a higher-quality resource batch.
-   Chance to find valuable items while exploring.
-   Chance of a favourable hunting or fishing outcome.

Mining skill should primarily influence mining performance. Luck can
influence rare discoveries. This distinction keeps attributes and skills
meaningful.

Resource quality can also depend on the deposit, tool quality, skill,
and production method.

------------------------------------------------------------------------

# 10. Animals and Wildlife

Animals are part of the living world and should have their own
behaviours.

## 10.1 Wild Animal Behaviour

Animals can:

-   Roam through suitable habitats.
-   Search for food and water.
-   Sleep and rest.
-   Reproduce.
-   Flee from threats.
-   Hunt prey if they are predators.
-   Defend themselves.
-   Migrate or change territory.
-   React to humans and settlement activity.

Possible wildlife includes deer, rabbits, boars, wolves, foxes, bears,
birds, and fish.

## 10.2 Capture and Taming

The player or an eligible villager can:

-   Build traps and cages.
-   Track and capture selected animals.
-   Transport captured animals.
-   Tame eligible species.
-   Build pens, coops, stables, and shelters.
-   Feed and care for animals.
-   Breed domesticated animals.

Taming should require suitable skills, time, tools, and sometimes food
or special conditions.

## 10.3 Domestic Animal Uses

  Animal    Possible uses
  --------- ----------------------------------------
  Chicken   Eggs, meat, feathers
  Cow       Milk, meat, hide
  Sheep     Wool, meat
  Goat      Milk, meat
  Pig       Meat
  Horse     Riding and transport
  Donkey    Carrying loads
  Dog       Guarding, tracking, hunting assistance

Domestic animals need food, water, shelter, care, and space. Animal
products should be produced over time rather than appearing instantly.

------------------------------------------------------------------------

# 11. Processing and Production Chains

Raw resources should not be sufficient for every building or item. The
settlement must establish production facilities and assign appropriately
skilled workers.

## 11.1 Production Buildings

  -----------------------------------------------------------------------
  Building                Inputs                  Outputs
  ----------------------- ----------------------- -----------------------
  Lumber Mill / Sawmill   Logs                    Planks and timber
                                                  components

  Brickworks              Mud or clay, water      Shaped and dried bricks

  Stonecutter             Raw stone               Cut stone

  Charcoal Kiln           Wood                    Charcoal

  Smeltery                Ore and fuel            Metal ingots

  Foundry                 Suitable metals and     Metal components or
                          fuel                    alloys

  Blacksmith's Forge      Ingots and components   Weapons, tools, metal
                                                  goods

  Armour Workshop         Metal, leather, other   Armour and shields
                          components              

  Carpenter's Workshop    Planks and logs         Furniture and wooden
                                                  goods

  Weaver                  Wool and fibres         Cloth

  Tannery                 Hides and processing    Leather
                          materials               

  Bakery                  Flour and fuel          Bread

  Kitchen                 Raw food                Prepared meals
  -----------------------------------------------------------------------

## 11.2 Production Rules

-   Each building has a construction cost and production capacity.
-   Buildings require workers to operate, unless explicitly designed as
    passive.
-   Workers need the appropriate skill and tools.
-   Production consumes input materials.
-   Outputs occupy storage space.
-   Production can pause if inputs, workers, fuel, or storage are
    unavailable.
-   Building upgrades can improve speed, capacity, or quality.
-   Skilled workers can improve output efficiency and product quality.

## 11.3 Example: Brick Production

1.  A gatherer or miner collects clay and mud.
2.  A hauler delivers the material to the brickworks.
3.  A brickmaker shapes the material.
4.  Bricks are placed in a drying area.
5.  Sunlight and suitable weather dry the bricks.
6.  Finished bricks are moved to storage.
7.  Builders use the bricks for construction.

Rain can delay sun-drying. The player may later unlock covered drying or
kiln-based production.

## 11.4 Example: Metal Production

1.  Miners extract iron ore.
2.  Workers transport ore to the smeltery.
3.  Fuel is supplied.
4.  A smelter processes the ore into ingots.
5.  Ingots are delivered to the blacksmith's forge.
6.  A qualified blacksmith crafts weapons or tools.
7.  Finished goods are stored or distributed.

The production chain should be visible to the player so they can
identify bottlenecks.

------------------------------------------------------------------------

# 12. Crafting, Blacksmithing, and Equipment

## 12.1 Workstation Restrictions

Weapons and specialised metal equipment can only be crafted by a
character with the appropriate Blacksmithing profession or skill, using
a suitable blacksmith workstation.

For example:

-   A villager assigned as a blacksmith works at the blacksmith's forge.
-   A character with no blacksmithing knowledge cannot simply craft a
    sword anywhere.
-   The player in Character Mode must use an appropriate workstation and
    meet the same requirements.
-   A skilled blacksmith may produce better results than an
    inexperienced one.

Other specialised crafts should follow the same principle. The correct
profession, skill, workstation, recipe, and materials are required.

## 12.2 Weapons

Possible weapon categories:

-   Swords
-   Spears
-   Axes
-   Daggers
-   Bows
-   Crossbows
-   Hammers
-   Shields

## 12.3 Material Tiers

An initial material progression may be:

  Tier   Material                        General characteristics
  ------ ------------------------------- --------------------------------
  1      Stone                           Basic and low durability
  2      Copper                          Early metal equipment
  3      Bronze                          Better strength and durability
  4      Iron                            Reliable equipment
  5      Steel                           Stronger and more durable
  6      Refined or high-quality steel   Advanced equipment
  7+     Rare materials                  Special properties or effects

Material tiers should be adjusted to the desired setting and progression
pace.

## 12.4 Item Quality

The final quality of a weapon should depend on multiple factors:

-   Base material and its quality.
-   Blacksmithing skill.
-   Character attributes relevant to crafting.
-   Character potential and experience.
-   Workstation level.
-   Tool quality.
-   Recipe and production method.
-   Chance-based variation, potentially influenced by Luck.

A master blacksmith may produce an excellent weapon from ordinary iron,
while an inexperienced blacksmith may waste expensive materials or
produce a poor-quality item.

## 12.5 Item Properties

Weapons and tools can have:

-   Damage or work efficiency.
-   Durability.
-   Weight.
-   Attack speed or work speed.
-   Accuracy or handling.
-   Quality grade.
-   Repair requirements.

Tools should affect resource gathering. Better pickaxes, axes, and
fishing equipment improve the efficiency or outcomes of their
corresponding jobs.

------------------------------------------------------------------------

# 13. Construction and Settlement Development

The player begins with limited construction options and gradually
unlocks better buildings.

## 13.1 Building Categories

  -----------------------------------------------------------------------
  Category                            Example buildings
  ----------------------------------- -----------------------------------
  Residential                         Basic huts, wooden houses, brick
                                      houses, stone houses

  Food and agriculture                Farms, barns, granaries, mills

  Resource gathering                  Mines, logging camps, fishing
                                      docks, hunting camps

  Production                          Brickworks, lumber mills,
                                      smelteries, forges

  Military                            Barracks, training grounds,
                                      watchtowers, walls

  Animal care                         Coops, pens, stables, animal
                                      shelters

  Commerce                            Markets, shops, trading posts,
                                      warehouses

  Community                           Town hall, wells, taverns, meeting
                                      halls

  Healthcare                          Clinics and hospitals

  Infrastructure                      Roads, bridges, docks, gates

  Advanced                            Libraries, research buildings,
                                      temples, special structures
  -----------------------------------------------------------------------

## 13.2 Construction Requirements

Buildings require specific materials, not just a generic construction
resource.

Examples:

-   Basic wooden house: logs, planks, thatch.
-   Improved house: planks, bricks, roofing materials.
-   Stone house: cut stone, timber, other components.
-   Barracks: stone, bricks, timber, furniture.
-   Watchtower: timber, stone, construction components.
-   Blacksmith's forge: stone, bricks, timber, furnace components.
-   Granary: materials appropriate to its tier.

Exact costs should be defined in a separate building-recipe data set and
balanced through testing.

## 13.3 Construction Workflow

1.  The player places a building blueprint.
2.  The game displays the required materials.
3.  Materials are reserved or delivered to the construction site.
4.  Builders travel to the site.
5.  Construction progresses over time.
6.  Missing materials or workers pause construction.
7.  The building becomes operational when complete.

The player can cancel, pause, prioritise, or relocate construction where
practical.

## 13.4 Roads and Layout

Roads and infrastructure should have practical effects:

-   Improve movement speed.
-   Improve hauling efficiency.
-   Connect workplaces to storage and homes.
-   Enable bridges and river crossings.
-   Support trade routes.
-   Improve access to public services.

------------------------------------------------------------------------

# 14. Housing, Population, and Community

Housing capacity should matter. People need suitable places to live.

Possible systems:

-   Each house has a capacity.
-   Residents can form households.
-   Families may grow over generations.
-   Housing quality can affect happiness or morale.
-   Overcrowding can cause problems.
-   Public services improve settlement quality.
-   Population growth increases food, housing, and employment needs.

Characters may have relationships, families, and personal histories.
These features can be expanded after the core simulation is stable.

------------------------------------------------------------------------

# 15. Military, Combat, and Defence

## 15.1 Military Buildings

-   Barracks.
-   Training grounds.
-   Archery ranges.
-   Watchtowers.
-   Walls and gates.
-   Weapon and armour storage.
-   Stables.

## 15.2 Training

Villagers can be assigned to military training. Training improves
relevant skills over time.

Possible disciplines:

-   Swordsmanship.
-   Spear combat.
-   Archery.
-   Shield use.
-   Mounted combat.
-   General defence.

Soldiers should retain their individual attributes, potential, and
equipment.

## 15.3 Combat

Combat can occur through:

-   Direct player control in Character Mode.
-   Autonomous combat between soldiers and enemies.
-   Hunting and defence against dangerous wildlife.
-   Raids and attacks from hostile groups.
-   Conflicts with neighbouring settlements.

Combat outcomes should consider attributes, skills, equipment, numbers,
positioning, terrain, fatigue, and other relevant factors.

## 15.4 Threats

Possible threats include:

-   Bandits.
-   Raiders.
-   Hostile wildlife.
-   Rival settlements.
-   Mercenaries.
-   Invading armies.

The player can build defences, train soldiers, set patrols, and organise
responses.

------------------------------------------------------------------------

# 16. Neighbouring Settlements, Diplomacy, and Trade

Neighbouring cities should be more than scenery. They are sources of
people, resources, trade, information, and threats.

## 16.1 Trade

-   Buy and sell resources.
-   Trade food, tools, weapons, and materials.
-   Establish trade routes.
-   Send caravans.
-   Negotiate prices.
-   React to supply and demand.
-   Hire merchants or traders where supported.

## 16.2 Diplomacy

Possible interactions:

-   Improve relationships.
-   Establish alliances.
-   Request recruitment.
-   Exchange knowledge.
-   Sign trade agreements.
-   Request assistance.
-   Pay tribute.
-   Negotiate peace.
-   Declare war.
-   Compete for territory.

The player's choices can change how neighbouring settlements respond.

## 16.3 Independent World Activity

Neighbouring settlements should continue to produce goods, recruit
people, and respond to world events even when the player is not
interacting with them. Their activity can be simulated at a lower level
of detail when far away.

------------------------------------------------------------------------

# 17. Day/Night, Weather, and Seasons

## 17.1 Day/Night Cycle

The world has a continuous clock.

-   Morning: villagers wake and begin work.
-   Day: most production, farming, construction, and trading occur.
-   Evening: workers finish tasks and return home.
-   Night: most villagers rest while guards patrol and nocturnal
    wildlife may become active.

Different jobs can have different schedules. The player may be able to
set shifts for important workplaces.

## 17.2 Weather

Possible weather:

-   Sunny.
-   Cloudy.
-   Rainy.
-   Stormy.
-   Foggy.
-   Snowy.
-   Windy.

Weather affects movement, crops, visibility, outdoor work, and
production. For example, rain can delay sun-dried bricks, while sunshine
can speed up drying.

## 17.3 Seasons

  -----------------------------------------------------------------------
  Season                              Possible effects
  ----------------------------------- -----------------------------------
  Spring                              Planting, growth, and increased
                                      animal activity

  Summer                              Strong crop growth and outdoor
                                      production

  Autumn                              Harvesting and winter preparation

  Winter                              Limited farming, cold conditions,
                                      and increased supply needs
  -----------------------------------------------------------------------

The player should be encouraged to store food, fuel, and essential
materials before difficult seasons.

------------------------------------------------------------------------

# 18. Economy, Money, and Services

The settlement should have a clear economic model.

Possible money sources:

-   Villager payments for food and services.
-   Trading goods with visitors and settlements.
-   Selling surplus production.
-   Taxes or settlement contributions, if enabled.
-   Rewards from contracts and events.

Possible expenses:

-   Recruitment fees.
-   Purchasing resources.
-   Paying merchants or specialists.
-   Maintaining services.
-   Military expenses.
-   Building and operating certain facilities.

The design must define whether villagers have personal money, whether
wages are paid, and how the settlement treasury receives and spends
money.

A simple initial model is recommended:

-   The settlement owns shared resources and a treasury.
-   Villagers receive wages or personal income through a defined system.
-   Food from granaries has a configurable price.
-   The player can subsidise essential food for residents who cannot
    afford it.
-   Trade income and expenses are recorded in a ledger.

This avoids unclear or contradictory money flows.

------------------------------------------------------------------------

# 19. Research and Technology

Research unlocks new buildings, recipes, tools, and systems.

Possible progression:

-   Basic gathering tools to metal tools.
-   Primitive housing to brick and stone construction.
-   Basic farming to improved agricultural methods.
-   Simple furnaces to advanced smelting.
-   Basic weapons to advanced weapons and armour.
-   Basic walls to stronger fortifications.
-   Shallow mining to deeper mining.
-   Basic medicine to improved healthcare.

Research may require a suitable building, knowledgeable characters,
materials, and time.

------------------------------------------------------------------------

# 20. Events and World Challenges

Events create variety and require the player to make decisions.

Possible events:

-   A merchant caravan arrives.
-   Nomads request permission to settle.
-   Refugees arrive from a neighbouring conflict.
-   A skilled craftsman offers their services.
-   A mine reveals a rare deposit.
-   A wolf pack threatens livestock.
-   A neighbouring settlement requests food.
-   A city offers a recruitment contract.
-   Bandits threaten a trade route.
-   A storm damages buildings.
-   A crop disease affects farmland.
-   A diplomatic dispute escalates.

Events should be influenced by world state and not feel entirely random.

------------------------------------------------------------------------

# 21. Interface and Information Design

The interface should make a complex simulation understandable.

## 21.1 Main HUD

Suggested top-bar information:

-   Population.
-   Food reserves.
-   Wood.
-   Stone.
-   Metal.
-   Money.
-   Current time.
-   Season and weather.

## 21.2 Main Management Panels

-   Population and character list.
-   Character details.
-   Job assignment.
-   Workplace management.
-   Construction menu.
-   Production overview.
-   Resource and storage overview.
-   Recruitment.
-   Military.
-   Trade and diplomacy.
-   Research.
-   World map.
-   Divine powers.

## 21.3 Character Details Panel

Selecting a character should display:

-   Name and appearance.
-   Attributes.
-   Skills and experience.
-   Potential.
-   Current job.
-   Current task.
-   Health and needs.
-   Inventory and equipment.
-   Home and workplace.
-   Training and development options.

## 21.4 Alerts

The game should notify the player about important issues:

-   A workplace lacks materials.
-   A building is waiting for workers.
-   A villager is hungry or injured.
-   A granary is empty.
-   A recruitment request has completed.
-   A production chain is blocked.
-   A settlement is under attack.
-   A resource deposit is depleted.
-   A new group of nomads has arrived.

------------------------------------------------------------------------

# 22. Core Gameplay Loop

The main loop is:

1.  Gather resources from the environment.
2.  Assign villagers to gather, farm, hunt, fish, and mine.
3.  Transport raw materials to storage and production sites.
4.  Process materials into usable components.
5.  Build houses, workplaces, farms, storage, and defences.
6.  Recruit people with useful attributes and skills.
7.  Improve villagers through work, training, and divine powers.
8.  Produce food, tools, weapons, and equipment.
9.  Trade with neighbouring settlements.
10. Defend the settlement against threats.
11. Expand territory and unlock advanced production.
12. Develop the village into a town, city, and eventually a kingdom.

The player can enter Character Mode at any point to personally perform
an activity, explore, or participate in combat.

------------------------------------------------------------------------

# 23. Progression Stages

## Stage 1: Survival Camp

-   Small population.
-   Basic shelter.
-   Gathering and hunting.
-   Simple fishing and farming.
-   Basic tools.
-   A basic granary.
-   Limited storage.

## Stage 2: Developing Village

-   More houses.
-   Farms and animal pens.
-   Brickworks and lumber processing.
-   Basic mines.
-   Smeltery and blacksmith.
-   Recruitment from nearby settlements.
-   Basic defence.

## Stage 3: Established Village or Town

-   Specialised workplaces.
-   Better housing and granaries.
-   Skilled workers.
-   Markets and trade.
-   Barracks and trained soldiers.
-   Improved tools and weapons.
-   Stronger storage and logistics.

## Stage 4: City

-   Large population.
-   Multiple production districts.
-   Advanced manufacturing.
-   Strong military.
-   Trade routes and diplomacy.
-   Research and technology.
-   Expanded territory.

## Stage 5: Kingdom

-   Multiple settlements.
-   Kingdom-wide production and logistics.
-   Large armies.
-   Diplomacy and wars.
-   Advanced buildings and equipment.
-   Powerful divine abilities.
-   Long-term world influence.

------------------------------------------------------------------------

# 24. Recommended Initial Playable Version

The full concept is ambitious. The first playable version should prove
the central simulation before adding every advanced system.

## 24.1 Initial Scope

-   One isometric map.
-   One player settlement.
-   A small population of approximately 10--20 villagers.
-   Random names and basic character attributes.
-   A character details panel.
-   God Mode and direct control of one character.
-   Shared gathering and work rules.
-   Jobs for farming, woodcutting, mining, fishing, hunting, hauling,
    building, smelting, and blacksmithing.
-   Basic animal wildlife and a few domestic animals.
-   Basic house, farm, storage, granary, mine, brickworks, smeltery, and
    forge.
-   Simple resource processing chains.
-   Food storage and basic distribution.
-   Day/night cycle.
-   Basic weather.
-   A small recruitment system.
-   Basic threats and defence.

## 24.2 Features to Add Later

-   Deep character potential and advanced training.
-   Complex family and relationship simulation.
-   Large neighbouring cities.
-   Diplomacy and wars.
-   Advanced economy and personal wages.
-   Full seasonal simulation.
-   Animal breeding and genetics.
-   Research tree.
-   Natural disasters.
-   Advanced god powers.
-   Multiple settlements and kingdom management.

------------------------------------------------------------------------

# 25. Technical and Simulation Design Principles

These are implementation requirements rather than player-facing
features.

## 25.1 Data-Driven Design

Define characters, jobs, buildings, recipes, resources, items, animals,
and recruitment rules as data rather than hard-coding every case.

This allows balancing and adding content without rewriting core systems.

## 25.2 Shared Activity System

Create reusable activity definitions for actions such as mining,
fishing, hunting, crafting, and trading.

Both direct player control and autonomous villagers should invoke the
same activity rules. The difference is who selects and controls the
action.

## 25.3 Job and Task Separation

A **job** is a character's assigned profession or responsibility. A
**task** is the immediate action being performed.

Example:

-   Job: Miner.
-   Tasks: travel to mine, equip pickaxe, mine iron, collect ore,
    deliver ore, return to work.

This separation allows characters to retain a profession while
performing many smaller actions.

## 25.4 Workstation and Recipe Validation

A recipe should define:

-   Required inputs.
-   Required output.
-   Required workstation.
-   Required skill or profession.
-   Minimum skill, if applicable.
-   Production time.
-   Tool requirements.
-   Quality calculation.
-   By-products, if any.

The same validation must apply to villagers and player-controlled
characters.

## 25.5 Simulation Efficiency

The game may contain many villagers and animals. Use different
simulation detail levels:

-   Nearby characters: full movement, decisions, and interactions.
-   Distant characters: simplified task and needs simulation.
-   Distant settlements: abstract production and population updates.

The world should remain believable without simulating every distant
movement in full detail.

## 25.6 Navigation and Logistics

Characters need pathfinding to reach workplaces, resource nodes, homes,
storage, and targets.

Hauling should be a first-class system. Resources should not teleport
between production buildings unless a specific storage or logistics rule
allows it.

## 25.7 Save and Load

The game should save:

-   World state and time.
-   Character identity, attributes, skills, potential, and needs.
-   Jobs and current tasks.
-   Inventories and storage.
-   Building states and construction progress.
-   Animal populations and domesticated animals.
-   Recruitment requests.
-   Settlement relationships.
-   Production queues and resource deposits.

------------------------------------------------------------------------

# 26. Important Design Rules

These rules define the intended behaviour of the game and should guide
future implementation.

1.  Villagers can perform the same core world activities as the
    player-controlled character when assigned suitable jobs.
2.  Characters are individuals with randomly generated names,
    attributes, skills, and potential.
3.  Attributes, skills, and potential are separate systems.
4.  Luck influences defined chance-based outcomes, including rare
    discoveries and recruitment, but does not replace skill.
5.  The player can improve villagers through divine powers, subject to
    the progression rules.
6.  The player can remove, reassign, or recruit villagers.
7.  Recruitment from neighbouring settlements costs money, takes time,
    and is not guaranteed.
8.  Recruitment can include minimum attribute and skill requirements.
9.  Food is stored and distributed through granaries; granary
    construction and capacity matter.
10. The initial settlement can build inexpensive basic structures before
    it can afford advanced buildings.
11. Buildings require specific materials and construction time.
12. Raw resources must be processed where the recipe requires it.
13. Specialised crafting requires the correct skill, profession,
    materials, and workstation.
14. Weapons and metal equipment are made by qualified blacksmiths at a
    blacksmith's forge.
15. Crafting quality depends on material quality, worker skill,
    workstation, tools, and defined chance factors.
16. Production chains depend on transport, storage, workers, and input
    materials.
17. The world continues to simulate while the player switches between
    God Mode and Character Mode.
18. Weather, time, and seasons influence appropriate activities and
    production.
19. Neighbouring settlements are active world entities with their own
    economies and populations.
20. The player should always be able to understand why a job, production
    chain, recruitment request, or construction project is delayed.

------------------------------------------------------------------------

# 27. Open Design Decisions

The following details should be decided during prototyping and balancing
rather than assumed prematurely:

-   Is the world one continuous map or divided into connected regions?
-   Can the camera rotate, or is the isometric angle fixed?
-   Does the player control one character at a time or switch between
    several?
-   Are villagers paid wages, or do they receive money through another
    economic system?
-   Is food always purchased, subsidised, or free for certain residents?
-   How visible are character potential and recruitment probabilities?
-   How much control does the player have over individual combat?
-   Can characters die permanently, and how are families and succession
    handled?
-   How detailed should neighbouring settlement simulation be?
-   Is the setting historical, low fantasy, or fully fantasy?

These choices should be tested against the core goal: a coherent living
world in which individual characters, production, settlement growth, and
player intervention all work together.

------------------------------------------------------------------------

# 28. Final Game Identity

This is an isometric living-world and kingdom simulation in which the
player acts as a god overseeing a growing population, while retaining
the option to personally control any character.

Its defining combination is:

-   A settlement builder with detailed production chains.
-   A colony simulation with individual characters, skills, potential,
    and needs.
-   A shared activity system where villagers can do what the player can
    do.
-   A crafting economy where professions and workstations matter.
-   A wildlife and animal husbandry simulation.
-   A recruitment and population-growth system.
-   A world of neighbouring settlements, trade, and conflict.
-   A divine progression system that lets the player shape the people
    and settlement.

The ultimate goal is not merely to place buildings. It is to create a
world that continues to live, work, grow, and respond to the player's
decisions.
