// Shared settings, read by every other script.
const params = new URLSearchParams(location.search);

const CFG = {
  WIDTH: 960,
  HEIGHT: 640,
  WORLD: 2600,
  BORDER: 420, // forest nobody can enter, all round the arena: half a screen from high ground, so you stay mid-screen at the edge
  ZOOM: 1.45, // camera zoom: bigger, more detailed characters
  DAY_SECONDS: Number(params.get('day')) || 150, // one in-arena day
  COUNTDOWN: params.has('autoplay') ? 0 : 5,
  COUNTDOWN_FRAME_MS: 250, // the most one frame counts for, so a hitch or a pause doesn't skip a number
  START_RADIUS: 360,
  // the lake (js/lake.js): in some Games the Cornucopia stands on an island
  LAKE_CHANCE: 0.4,
  LAKE_ISLAND: 180, // px from the centre to the water
  LAKE_SHORE: 430, // and to the far side of it
  LAKE_PLATES: 465, // where the tributes start
  LAKE_BEAMS: 8,
  BEAM_HALF: 14, // half as wide as a beam
  BEAM_FLARE: 36, // wider by this at each end, over as far
  BEAM_TIP: 0.8, // how fast a lean grows by itself, per second at a walk. It goes with the square of your speed.
  BEAM_SWAY: 0.35, // and how fast you start to lean
  BEAM_SWAY_MS: [350, 900], // before you sway another way
  BEAM_CORRECT: 2.6, // how fast you right yourself, pressing straight across
  BEAM_SETTLE: 1.3, // how fast you steady, standing still,
  BEAM_STEADY: 0.6, // less and less up to this share of a walk
  BEAM_BUMP: 1.6, // per second, against someone
  BEAM_ROCK: 0.0025, // per point of a blow's knock
  BEAM_TOPPLE: 34, // px to the side you land
  BEAM_CLIMB_REACH: 52, // px from the middle of a beam that a swimmer can climb back onto it from
  BEAM_CLIMB_SECONDS: 1, // and how long that takes, half for those who climb
  BEAM_CLIMB_WORTH: 80, // px: rivals swim on when the bank is closer than this
  BEAM_CARELESS: 0.25, // how often a rival doesn't notice they're swaying
  BEAM_NOTICED: 0.3, // a smaller lean than this doesn't worry them
  BEAM_CALM: 0.65, // share of their speed they cross at when nothing is pressing
  // the river (js/river.js), and swimming in it or the lake
  RIVER_WIDTH: 140,
  RIVER_SLANT: 0.5, // radians from the middle of its area to where it comes in
  RIVER_POINTS: 28,
  RIVER_BEND: 60, // px it winds to either side
  BANK_EDGE: 7, // px from the water where whoever means to stay dry steps back
  RIVER_FLOW: 14, // px per second
  SWIM_PACE: 0.42, // share of your speed on land, for the ordinary
  SPEED_SWIM: 0.17, // and how much more for each point of speed
  HEAD: 5, // px from the middle of a swimmer that an arrow still hits
  SWIMS_AFTER: 4, // hunters this fast swim after you. The others go round.
  SWIM_DREAD: 200, // px farther a rival walks to stay dry
  // high water, one of the plots (js/flood.js)
  FLOOD_DAYS: 4, // it rises until the dawn of this day
  FLOOD_RIVER: 11, // px to each side, every dawn
  FLOOD_PONDS: 10,
  FLOOD_PASSES: [480, 900], // px from the Cornucopia that the new arm passes it,
  FLOOD_BENDS: [[0.5, 1.2], [1.6, 2.4]], // at these bearings from the pond, in radians,
  FLOOD_EXIT: [2.5, 3.6], // and where it leaves the arena
  FLOOD_SHARE: 0.25, // of the arena at least, on the far side
  FLOOD_ROOM: 115, // px it keeps from rock and hills, half its own width included
  FLOOD_TRIES: 3000,
  FLOOD_POINTS: 48,
  FLOOD_SHOWS: 0.45, // share of the day after which the water creeps towards where it will be tomorrow
  DROUGHT_LEFT: [0.85, 0.5], // share of the width of every pond and the river that is left on day 1, on day 2,
  DROUGHT_DRY: 3, // and by this day nothing
  SPRING: [205, 62, 46], // px: how far from the Cornucopia it wells up, and its size
  SPRING_ROOM: 150, // px it keeps from the Careers' things, if it can
  SNOW_CHILL: 0.25, // how cold it gets you without a cloak, as a share of CHILL_MAX
  SNOW_BITE: 0.15, // and how fast, where cold water is 1
  SNOW_HEAL: 0.5, // times how fast you heal, cold
  SNOW_NIGHT: 1.5, // times what a night in the open usually costs
  SNOW_COVERS_MS: 15000, // blood and footprints while it snows
  SNOW_TRUST: 1.5, // times as long hunters trust a footprint in it
  SIP: 30, // thirst quenched per second of drinking,
  SNOW_SIP: 12, // and of eating snow,
  SNOW_SIP_CHILL: 1, // which gets you this much colder a second
  SNOW_THIRST: 80, // you eat it only when thirstier than this
  FLOOD_TRICKLE: 16, // half the width of the trickle that shows where the new arm will run
  PLAYER_SPEED: 140,
  AI_SPEED: 118,
  QUIET_SPEED: 80, // slower than this counts as sneaking or resting
  SNEAK: 0.5, // share of full speed while holding Shift
  HP_REGEN_PER_SEC: 0.6, // when fed and watered
  HUNGER_PER_DAY: 60, // from dawn to nightfall; the night is NIGHT_DRAIN
  THIRST_PER_DAY: 88,
  STARVE_DPS: 1.5,
  CAREER_APPETITE: 1, // the Careers have never gone hungry, and need their supplies
  AI_APPETITE: 0.5, // rivals need less food and water than you, so scarcity doesn't empty the arena
  // food is scarce: a day costs about 75 hunger with the night, a handful of berries gives back 18
  BERRIES_PER_BUSH: 2,
  BERRY_REGROW_SECONDS: 120, // per handful; one more grows back overnight
  FOOD_VALUE: { berries: 18, food: 45, cooked: 35, meat: 15 },
  BOTTLE_VALUE: 50,
  // AI fights against you are sharp; AI fights among themselves are cagey, so the field lasts
  AMBUSH_DAMAGE: 2, // your melee hits on someone who hasn't noticed you
  GRAZE_DAMAGE: 0.6, // the last few px of a swing, a spear thrust from too close, a spent arrow
  ARROW_SPENT: 320, // an arrow that has flown farther than this only grazes
  RUNNING: 85, // moving faster than this (a stroll or a sneak is slower), away from the blow, counts as caught running
  RUNNING_ARC: Math.PI / 3, // how far from straight away still counts
  STRIKE_FROM: 0.75, // rivals step inside this share of their reach before winding up, so a step back isn't enough
  WINDUP_LUNGE: 0.9, // share of full speed while winding up a swing
  AI_VS_AI_DAMAGE: 0.45, // after the bloodbath, when nobody holds back
  ANIMAL_VS_AI_DAMAGE: 0.4,
  AI_KILLS_PER_DAY: 3, // after the bloodbath, rivals only pick fights with each other up to this many kills, spread over the day
  FINALE_AT: 5, // from day 2, once this few are left, nobody hides by day: everyone hunts near the centre
  HUNT_RANGE: 260,

  // the bloodbath: everyone who runs for the Cornucopia fights for what's there, and about a third of the field dies
  BLOODBATH_SECONDS: 60,
  BLOODBATH_RUN: 1.75, // times a rival's normal speed: in the sprint off the plates, they're as fast as you
  SPRINT: 2, // the same for the sprinters, who are faster than you until they reach the pile
  SPRINTERS: 4, // the fastest of those who run for it, the Careers aside
  PULL_SECONDS: { trained: 0.5, other: 1.25 }, // to pull a weapon free of the pile; trained = a hunter, or anyone with quick hands
  BACK_TURNED: 0.3, // someone pulling at a weapon looks this much closer to whoever wants them dead
  PILE: 240, // the pile reaches this far from the centre
  BLOODBATH_SIGHT: 520, // an armed fighter goes for anyone this close
  BLOODBATH_GROUND: 640, // the fight stays this near the centre
  CANNON_GAP_MS: 2500, // from one shot to the next, however fast they die. The bloodbath's all sound once it's over

  KILL_REST_MS: 40000, // a hunter rests after a kill
  CHASE_MS: 14000, // give up a chase this long after the last hit, if it hasn't worn them out sooner
  CHASE_REST_MS: 27000, // and catch their breath before starting another
  MAX_ATTACKERS: 2, // melee attackers on you at once; the rest circle
  CORNUCOPIA_AREA: 320, // lone hunters leave this ground to the pack

  // how rivals think (js/mind.js, js/foresight.js, js/plans.js, js/tactics.js); what each option is worth to them is WEIGHTS in js/choices.js
  DARING: 0.7, // anyone this bold picks fights too, once armed
  MEMORY_SECONDS: 60, // how long they steer clear of where they saw someone
  FORESIGHT_MS: 2000, // before they think a fight through again
  AMBUSH_SECONDS: 50, // lying in wait before trying something else
  AMBUSH_REACH: 130, // they spring it this close
  TRAIL_GAP: 230, // following someone hurt, far enough back not to be noticed
  TRAIL_SECONDS: 70,
  FLANK: 0.9, // radians to either side when closing in with a friend
  TRUST_SECONDS: 8, // two strangers keeping their distance this long may team up
  TREACHERY: 0.0024, // chance per second that someone with no loyalty turns on a healthy partner, with twelve left

  // wounds (js/wounds.js)
  BLEED_DPS: 0.35, // until bound, with no healing meanwhile
  SEEP_DPS: 0.1, // once bound
  BOUND_SECONDS: 60, // a bound wound closes after this
  BIND_SECONDS: 3, // hold F, standing still
  PRESS_PACE: 0.5, // or sneaking with a hand on the wound: slower, but no trail
  SHELTER_MEND_SECONDS: 10, // or rest this long in your shelter
  BLEED_RETREAT: 5, // bleeding rivals break off with this much more health left
  BIND_CLEARANCE: 260, // and stop to bind once nobody is this close
  LEG_PACE: 0.9, // share of full speed
  LEG_SAFE_MS: 8000, // after a leg wound heals, before the next
  STAGGER_MS: 600,
  STAGGER_PACE: 0.5,
  STEADY_MS: 4000, // before you can be staggered again
  BLOOD_GAP: 40, // px between drops
  BLOOD_MS: 40000,
  BLOOD_MAX: 200,
  TRAIL_RANGE: 160, // a hunter picks up your trail this close to where they lost you

  // guard, parry and dodge (js/combat.js)
  PLAYER_WINDUP: 100, // from your click to the blow
  PLAYER_THRUST: 380, // a thrust takes longer, so it can be read
  // holding a blow back (js/aim.js), counted from your click. You can't defend yourself meanwhile
  AIM_MS: 250, // to lock on
  CHARGE_MS: 1000, // to charge it fully
  CHARGE_KEEPS_MS: 750, // you can keep it full this long, then it goes by itself
  AIMED_DAMAGE: 1.25, // once locked on
  CHARGED_DAMAGE: 1.75, // fully charged, when it breaks a guard too
  AIM_ARC: 0.35, // with a bow, how far from where you point someone may be (radians); blades use their own
  HINT_HURT: 50, // below this health, a hint says so if you carry something for it
  AIM_NEAR: 110, // px past a blade's reach
  SWING_PACE: 0.6, // share of full speed mid-swing
  GUARD_ARC: Math.PI / 3, // how far to either side a guard covers
  GUARD_PACE: 0.5,
  GUARD_NEAR: 40, // rivals cover up this close to your reach
  BLOCKED_DAMAGE: 0.15, // share that still gets through; a weapon's `guard` overrides it
  BLOCKED_KNOCK: 0.4,
  BLOCKED_OPEN_MS: 650, // a blocked attacker is open this long
  BLOCK_STAMINA: 0.5, // per point of the weapon's damage
  PARRY_MS: 150, // a guard raised this soon before the blow turns it aside
  RIPOSTE_MS: 1000, // after a parry, a strike this soon is a riposte
  RIPOSTE_DAMAGE: 1.5,
  THRUST_SHARE: 0.15, // how often rivals thrust
  THRUST_AT_GUARDER: 0.45, // at someone who guarded a moment ago
  THRUST_AT_GUARD: 0.75, // at a raised guard
  GUARDER_MS: 6000,
  // what each weapon alone can do (the fields under WEAPONS)
  SLIP_MS: 700, // roll this soon before a blow that would have hit you, and it's a clean dodge
  SLIP_DODGE: 0.3, // how much likelier rivals with a knife are to roll
  POINT_THRUST: 0.35, // how often rivals with a spear thrust: they needn't lower their guard for it
  HOOKED_MS: 900, // staggered, once an axe has dragged your guard down
  FEINT_MS: 600, // how long a hunter holds back a slash that is meant to draw your guard. An axe takes that long anyway
  FEINT_TURN_MS: 340, // and how long you then have to get out of the way of the thrust or hook it turns into
  SWORD_PARRY: 0.6, // how often rivals with a sword try to parry
  SWORD_DODGE: 0.2, // and how much likelier they are to roll than to stand behind a guard
  BRANCH_SECONDS: 60, // how long a burning branch lasts
  BRANCH_RAIN: 3, // times as fast in the rain
  BRANCH_WARD: 115, // px that wolves, boars and Brindles keep away from one
  LURE_APART: 120, // px between two stones that each draw somebody
  HOLD_MS: { arrow: 1000, net: 2200, trident: 900 }, // held by a fully drawn arrow, a net, or the prongs that caught their blow
  NET_CUT_MS: 1300, // by a net, with a knife or axe to cut it
  NET_FROM: 150, // px a rival throws a net from
  KNIFE_FROM: 200, // and a knife
  THROW_CHANCE: 0.55, // each time they think it over
  CATCH_THROW: 55, // px a weapon flies when bare hands catch it
  GUARD_REST_MS: 600, // down at least this long before it can parry again
  DODGE_MS: 280, // a roll
  DODGE_REACH: 95, // px
  DODGE_UP_MS: 260, // getting back on your feet: no running, guarding or striking
  DODGE_PACE: 0.5,
  DODGE_REST_MS: 900,
  TAP_MS: 200, // Space let go sooner than this is a roll, not a run
  PRESSED_RANGE: 220, // but with someone this close and after you, it rolls the moment you press
  DODGE_STAMINA: 15,
  GUARD_WAIT_MS: [500, 1300], // how long rivals hold a guard once they could strike
  SIZE_UP_MS: 4000, // out of reach this long, and it's a new fight
  RETREAT: { hunter: 35, hider: 50 }, // health at which rivals break off
  BROKEN_DAMAGE: 0.6, // share of a heavy move that a guard still stops short
  MOVE_THINK_MS: 1200, // how often rivals consider theirs
  HEAVY_MISREAD: 0.25, // how much likelier they are to be caught by yours
  REACT_MS: 250, // how long a rival takes to read a wind-up

  // weight: nobody stops, turns or gets going at once (propel in js/footwork.js)
  ACCELERATION: 560, // px per second, each second
  BRAKING: 1100,
  TURN_RATE: 10, // radians per second
  RUN_TURN_RATE: 6, // while running
  RUN_FACING: 1, // nobody runs until they've turned this close to where they're going (radians)
  TURNING_PACE: 0.45, // share of their speed until then
  SIDEWAYS_PACE: 0.85, // share of it while they keep their eyes on someone and run sideways
  BACKWARD_PACE: 0.75, // and backwards

  // running (js/stamina.js). Stamina runs 0 to 100.
  PLAYER_RUN: 205,
  AI_RUN: 1.4, // times a rival's normal speed
  RUN_SECONDS: 5, // your full bar; rivals' are in SKILLS
  RUN_THIRST: 1, // thirst you lose per second of running
  STAMINA_REST: 12, // regained per second, still or sneaking
  STAMINA_WALK: 5,
  STAMINA_DELAY_MS: 1000, // after running, before it starts coming back
  WINDED_UNTIL: 30, // run out, and you can't run again until here
  WINDED_SPEED: 0.8,
  CHASE_START_GAP: 40, // a chaser runs once you're this far out of reach
  CHASE_QUIT_GAP: 160, // a winded hunter gives up beyond this distance
  FLEE_RUN_GAP: 200,
  FOLLOW_RUN_GAP: 120,
  BLOODBATH_RUSH: 10, // seconds
  ARCHER_RANGE: 340, // archers close in to this distance
  SEARCH_MS: 10000, // looking for someone who slipped away
  SEARCH_LOOK_MS: 1200, // time spent on the first place

  // the Careers: hunts in two parties by day, regroups around a campfire at dusk
  SCOUT_FROM: 0.2, // share of the day
  PACK_CALL: 500, // how far off packmates join a fight
  PACK_CALL_SCOUTING: 300,
  CAREERS_UNTIL: 8, // with this few left they turn on each other

  // other tributes stay together too (js/packs.js), and make camp (js/camps.js)
  BANDS: 4, // district pairs who stay together, of the eight that could
  BANDS_OF_THREE: 2,
  BANDS_UNTIL: 6,
  SHOUTS_RANGE: 900,
  SUPPLIES_MAX: 3, // slots a rival fills with supplies; the rest are for materials
  CHORE_RANGE: 700, // how far a rival goes to gather, trap, or take over a shelter (js/chores.js)
  EVENING_RANGE: 300, // once they have a home to sleep in
  BAND_RANGE: 250, // followers and your ally don't stray farther
  SHELTER_FROM: 0.3, // share of the day: hiders have a roof well before dark
  HOME_CHANCE: 0.5, // that a rival lying low does it at home
  THIEF_STEALTH: 4, // who dares to rob a sleeper
  THEFT_RANGE: 600,
  CAMP_FROM: 0.68, // share of the day
  CAMP_CLEAR: 640, // no camps this close to the centre
  CAMP_FIRE_CHANCE: 0.35,
  WATCH_SECONDS: 20,
  SMOKE_SEEN: 1100, // you notice a camp's smoke this far off
  WAKE_MS: 20000,
  ROB_SECONDS: 2.5, // searching a body takes as long
  BODY_SECONDS: 40, // how long the dead lie before the hovercraft comes
  LIFT_SECONDS: 6, // from its coming to its going
  HOVERCRAFT_HEARD: 500,
  SEARCH_GREED: 0.4, // rivals less greedy than this leave the dead alone unless they're starving

  PACK_SHAKEN_MS: 10000, // they fall back from whoever killed one of them

  // how far away a tribute can be noticed
  SIGHT: 360,
  SIGHT_RUNNING: 480, // runners are seen from afar, even in cover
  SIGHT_CHASE: 480, // whoever is already chasing you...
  SIGHT_CHASE_COVER: 140, // ...isn't fooled by cover this close
  SIGHT_SNEAKING: 210,
  SIGHT_COVER_MOVING: 160,
  SIGHT_COVER_STILL: 65,
  SIGHT_SHELTER: 60,
  SIGHT_BEHIND: 0.25, // multiplier outside the field of view; behind them it's mostly their ears you have to fear
  SIGHT_DUSK: 0.75,
  FIELD_OF_VIEW: 1.25, // half-angle, radians
  REVEAL_MS: 2500, // attacking gives away your cover

  // hearing (js/hearing.js): how far each noise carries to ordinary ears, in px
  NOISE: { pant: 80, walk: 140, work: 180, run: 280, fight: 340 },
  NOISE_FIGHT_MS: 400,
  FOOTSTEPS: 60, // slower than this makes no sound
  HEARING_STEP: 0.2, // for each point above or below 3
  HEARING_ASLEEP: 0.65,
  HEARING_DULLED: 0.5, // running, out of breath, or full of venom
  HEARING_ERROR: 0.25, // how far off they place it, as a share of the distance

  // mockingjays (js/mockingjays.js)
  CAUSES_MS: 20000, // how far back the death screen looks
  WON_OVER: 0.53, // how far you have to win the Capitol or the districts over, at the interview, to be remembered for it
  CLOSE_CALL: 40, // health below which the interview asks how close it came
  ALREADY_HURT: 50, // health below which a fight was half lost before it began
  ROOSTS: 20, // trees with a flock in them, others each day
  ROOSTS_APART: 260,
  ROOST_STARTLE: 75, // running or fighting this close puts them up
  ROOST_REST_MS: 40000, // before they settle again
  ROOST_EVERY_MS: 200,
  FLOCK_HEARD: 500, // farther than anything a tribute does
  SNORT_HEARD: 320,
  BOAR_NERVE: 0.35, // rivals bolder than this back away from a boar at a walk; the rest run, which is a mistake
  HUSH_MS: 9000, // how long the birds keep quiet after a fight or a flock
  JAYS: 6,
  JAYS_APART: 450,
  JAY_DELAY_MS: [1500, 4000], // from the sound to the echo
  JAY_REST_MS: [9000, 20000],
  JAY_STARTLE: 60, // running this close sends one off

  // weather (js/weather.js); when it comes is in WEATHER
  WEATHER_FADE: 8, // seconds to set in, and to pass
  RAIN_MUFFLE: 0.5, // share of its usual distance a sound carries
  WASH_MS: 6000, // blood and footprints in the rain
  WET_SECONDS: 30, // the ground stays soft after it
  MIST_SIGHT: 0.55, // share of the usual distance
  MIST_SEE: 185, // how far you see, in px
  // the storm, one of the plots (js/storm.js); when it comes is in STORM
  STORM_MUFFLE: 0.5, // on top of the rain
  STORM_HAZE: 0.75, // as much as this share of a thick mist
  STORM_PUSH: 110, // px per second per second, on an arrow
  RAINWATER_MS: 12000, // how long an empty bottle takes to fill
  LIGHTNING_MS: [5000, 9000], // between strikes
  CRACKLE_MS: 2600, // the air crackles this long before one
  METAL_HEAP: 60, // px: pieces this close together pull for each other
  HORN_PULL: 9, // how much it's drawn to the Cornucopia, where one piece of metal by itself is 1,
  TREE_PULL: 9, // and to some tree
  HORN_SHIELDS: 170, // px from the middle of it: nobody is struck there
  BOLT_KILLS: 34, // px: whoever is this close takes all of it
  BOLT_REACH: 100, // and out to here some
  BOLT_DAMAGE: [60, 30],
  LIGHTNING_SENSE: 0.6, // how often a rival gets away from their metal in time
  CRACKLE_HEARD: 420, // px
  THUNDER_HEARD: 1800,
  STORM_NERVE: 0.8, // only hunters bolder than this go hunting in it

  // footprints (js/tracks.js)
  TRACK_GAP: 44,
  TRACK_MS: 75000,
  TRACK_FADE_MS: 25000, // the last of that, as they fade
  TRACK_FRESH_MS: 12000, // hunters trust none older than this
  TRACK_NOTICED: 130, // px: the first ones you come this close to are pointed out
  BANK: 1.5, // soft ground around a pond, as a share of its size

  // nightlock (js/nightlock.js)
  NIGHTLOCK: 4, // bushes
  NIGHTLOCK_KNOWN: 0.8, // share of rivals who can tell, besides those who know healing
  NIGHTLOCK_SECONDS: 12,
  NIGHTLOCK_DPS: 4.5,

  // going down before dying (js/downed.js)
  DOWN_CHANCE: 0.4, // that a killing blow doesn't quite
  DOWN_HP: 12,
  DOWN_SECONDS: 12, // until they can stand again
  CRAWL_SPEED: 26,
  // debts
  HONOUR: 0.4, // how loyal someone is who pays theirs
  DEBT_SIGHT: 450, // px: they notice what happens to whoever they owe
  DEBT_FIGHT: 320, // px from there to whoever is after them
  DEBT_HP: 40, // too hurt to step in below this
  DEBT_STANDS_MS: 8000, // how long they stay in the fight
  DEBT_WARNS: 250, // px: a hunter farther from you than this is worth a warning
  DEBT_WALK: 1800, // px they'd come by night to leave you something
  MERCY: 0.35, // that someone outside the Careers walks away

  // rivals who see through your ruses (js/ruses.js)
  RUSE_SEEN: 340, // px from which someone facing that way sees it happen
  RUSE_BANK: 1.8, // how near water counts as being at it, as a share of the pond's size
  RUSE_TOLD_AFTER: 6, // seconds before a witness tells anyone,
  RUSE_TOLD: 260, // px: whoever is this close
  RUSE_LOOK_MS: 1000, // how long they stop to look,
  RUSE_REST_MS: 12000, // and how long before they stop again
  RUSE_FINDS: 130, // px from which that look finds someone hiding there
  RUSE_BERTH: 45, // px they keep from tall grass
  RUSE_STIRS: 70, // px: a light sleeper may wake to someone creeping this close,
  RUSE_STIR_CHANCE: 0.1, // each time they're tested, about three times a second

  // the cast (js/cast.js)
  RUSHERS: 13, // who run for the Cornucopia besides the Careers: every lone hunter, and hiders bold enough to make up the number
  HOLDS_BACK: 0.2, // that a score says less than it should
  STARE_FROM: 0.4, // someone half sure they've seen you stops for a better look
  STARE_MS: 600,
  STARE_REST_MS: 4000, // before another
  ALMOST_SURE: 0.95,
  STARE_CLEARANCE: 90, // anyone closer needs no second look
  HEARING_NOTICE: 0.5, // a sound alone never makes them sure of you
  HEARD_MS: 4000, // how long a sound is worth following up
  LISTEN_MS: 900, // time spent looking toward it
  LISTEN_REST_MS: 1500,
  // the music (js/score.js). MUSIC lists the pieces
  SCORE_EVERY_MS: 250,
  MOOD_MS: { battle: 6000, fierce: 5000, bolt: 8000, wary: 7000 }, // how long each lingers after its last cause
  WARY_RANGE: 380, // someone in sight walking toward you from closer than this
  WARY_SPEED: 30,
  OUTNUMBERED: 2, // this many on you at once
  MUSIC_DUCKED: 0.5, // share of its loudness left while you hear something that matters, or the announcer speaks
  LISTEN_EVERY_MS: 600, // how often you listen
  HEARD_FOR_MS: 900, // how long you go on hearing someone's feet: until you've listened again
  SENSED_MS: 3000, // how long you still know someone is about after you last saw, heard or felt them

  // sounds of what goes on around you (js/soundscape.js). EFFECTS lists the recorded ones
  EARSHOT: 450, // px from which you hear a blow, an arrow or a branch
  EARSHOT_VOICE: 900, // someone speaking to you
  EARSHOT_FEET: 260, // and the feet of someone in sight
  FARTHEST: 0.45, // loudness of what is only just in earshot
  FEET_AT_ONCE: 3, // no more people than this, the nearest
  FEET: { run: 0.8, walk: 0.5, sneak: 0.12 }, // how loud your own are
  FEET_OF_OTHERS: { run: 1.6, walk: 1, sneak: 0.12 }, // louder, because they matter more, unless they sneak
  FEET_LISTENING: 0.4, // share of your own left while you hear someone coming
  TRAMP: 2.2, // how loud the extra weight is in the step of someone right beside you who's coming your way
  STRIDE_RUN: 62, // px between footfalls
  STRIDE_WALK: 44,

  // tracker jackers (js/jackers.js)
  NESTS: 3,
  NESTS_APART: 300,
  NEST_SPOTTED: 0.7, // chance that a rival knows about each nest
  NEST_HUM: 150, // you hear one this close
  NEST_RUN_CHANCE: 0.25, // per second of running beneath one
  NEST_CHOP_CHANCE: 0.35, // for each piece of wood
  SWARM_MS: 10000,
  SWARM_SPEED: 160, // between your walk and your run
  SWARM_RANGE: 220,
  SWARM_ALARM: 110, // rivals run from one this close, chased or not
  SWARM_REACH: 22,
  STING_MS: 900,
  STING_DAMAGE: 5,
  VENOM_MS: 5000, // per sting
  VENOM_MAX_MS: 25000,
  VENOM_PACE: 0.85,
  VENOM_SWAY: 0.03, // radians

  // the cold (js/cold.js). Water is for drinking, not for fighting.
  CHILL_GRACE: 3, // seconds in a pond before it hurts
  CHILL_MAX: 8,
  CHILL_DPS: 3,
  CHILL_SLOW: 0.4, // slowdown at full chill, until you warm up

  // alliances (loyalty runs 0 to 100)
  TALK_RANGE: 110,
  TALK_SECONDS: 1.5, // hold T this long
  PARLEY_RANGE: 200, // sneak this close and a tribute hears you out...
  PARLEY_MS: 8000, // ...for this long, before they run or attack
  PARLEY_REST_MS: 30000,
  PACT_MIN_FIELD: 4, // nobody makes a pact with this few left
  SHARE_COST: 20, // hunger and thirst you give up to share supplies
  LOYALTY_START: { hider: 65, hunter: 50 },
  LOYALTY_RESCUE: 25, // extra if you saved them from an attacker
  LOYALTY_SHARE: 20,
  LOYALTY_KILL: 12, // for each kill either of you makes
  LOYALTY_DRAIN: 5, // per minute
  LOYALTY_DRAIN_FIELD: 5, // more per minute for every tribute below LOYALTY_FIELD
  LOYALTY_FIELD: 9,
  LOYALTY_DRAIN_STARVING: 19,
  LOYALTY_CAP: 10, // most loyalty possible, per tribute still alive: late on, trust can't be bought
  LOYALTY_UNEASY: 50,
  LOYALTY_WARN: 25, // below this they strike if you're weak, or leave in the night
  BETRAY_HP: 45,
  PARTNER_LOYALTY: 80, // your partner from home starts here
  PARTNER_MEET_RANGE: 320, // and step out to you from here
  PARTNER_FROM_WATER: 60, // they wait in cover this far from the bank
  PARTNER_STRAYS: 420, // and go no farther from the pond than this
  WHISTLE_RANGE: 650, // you hear them from here, with ordinary ears
  WHISTLE_EVERY_MS: 6000,
  WHISTLE_SEEN_MS: 2200, // how long you're shown where it came from
  PARTNER_UNTIL: 6, // with this few left, home no longer counts
  PART_TRUCE_MS: 25000, // a parted ally keeps away from you this long
  LAST_TWO_TRUCE_MS: 8000,
  ALLY_SIGHT: 1.5, // allies keep watch

  // the show (js/show.js)
  SHOW_QUIET: 30, // seconds without a death before the Gamemakers step in
  SHOW_FROM: 0.25, // share of the day; never before,
  SHOW_UNTIL: 0.7, // or after
  CLOSE_BY: 0.6, // share of the day when the day's last one starts, so that even a near zone with beasts behind it has gone by night,
  CLOSE_GAP: 0.12, // and how far apart they start, when it's busy
  WOLVES_CHANCE: 0.35, // they release wolves instead
  WOLVES_MAX: 9,
  WOLVES_FROM: 520,
  FAVOR_PER_POINT: 9, // of training score above 4
  FAVOR: { hit: 2, kill: 25, robbed: 20, ruined: 40, spared: 15, saved: 15, fed: 5, repaid: 20, ungrateful: -20, escaped: 15, beast: 15 }, // what the crowd makes of you
  GIFT_PRICE: 50, // in favor, on day 1. Nobody gets more than one a day.
  GIFT_PRICE_RISE: 15, // each day after
  GIFT_HEALTH: 50, // below this, or bleeding, you need something for it
  GIFT_HUNGER: 35, // and below this, food or water
  RARE_GIFT: [0.42, 0.62], // share of the day: when the day's rare gift is sent, to anyone. Never during the bloodbath.
  RARE_LEAST: 4, // even a tribute nobody favors counts for this much favor when it's drawn
  PRAISE_MS: 3500, // how long the HUD says what just won you favor
  GIFT_FALL: 6, // seconds
  GIFT_CHIME: 700, // you hear one this far off
  GIFT_HEARD: 480, // and hunters come to look
  FEAST_AT: 8, // when this few are left
  FEAST_BEFORE: 0.45, // share of the day: any later and night would cut it short, so it waits for morning
  FEAST_NOTICE: 30,
  FEAST_LASTS: 50,
  FEAST_WAIT: 380,
  FEAST_TABLE: ['axe', 'bow', 'arrows', 'spear', 'net', 'throwknife', 'salve', 'food', 'food', 'water'], // besides one thing for each

  // a fight near you, after a calm spell (js/staged-fights.js)
  STAGED_CALM: 20, // seconds since you last struck, were struck or did anything worth watching
  STAGED_FROM: 1500, // px: nobody is driven farther than this
  STAGED_AT: 560, // px from you to where they're to meet: off your screen, and in earshot
  STAGED_CLEAR: 420, // px: they pass you no closer on the way, and it's off if you come this close first
  STAGED_CLASH: 330, // px: this close to each other, they fight
  STAGED_GATHER: 22, // seconds they have to get there
  STAGED_LASTS: 40,
  STAGED_STANDS_MS: 14000, // how long nobody thinks of running, unless they're badly hurt
  STAGED_CLASH_MS: 1800, // between one sound of it and the next
  STAGED_HEALTH: 60, // only those in better shape than this,
  STAGED_FED: 35, // and neither hungry nor thirsty

  // hiding in one place (js/hideouts.js)
  STAY_SHARE: 2 / 3, // of a day's light around one spot, and the Gamemakers close it
  STAY_RANGE: 400, // px: how far around it still counts
  STAY_MOVE: 600, // px: how far rivals go when they move on, so that errands from the new place don't count as the old
  STAY_LEAVE: 0.7, // share of that after which rivals move on,
  STAY_BACK: 0.2, // and below which they might come back

  // the arena closes in (js/closing.js)
  CLOSE_SIGNS: 10, // seconds of smoke, sound and fleeing animals before each one. Nothing else gives it away.
  CLOSE_SIGNS_RANGE: 260, // you notice them this close to the zone
  CLOSE_SWEEP: 24, // seconds for the fire or poison to cross the zone
  CLOSE_CORE: 560, // the centre never closes
  CLOSE_MID: 1100, // boundary between inner and outer zones
  BRINDLE_ZONES: 2, // far zones that go to the Brindles instead of fire or poison
  BRINDLE_PACK: 3, // to a zone. Those killed are replaced at dawn.
  BRINDLE_LEASH: [60, 160], // px past the edge of their ground that a chase may carry them, different each time
  BRINDLE_ENRAGED: 340, // and if whoever they're after has drawn blood. Farther than an arrow does full damage.
  BRINDLE_HEEL_MS: 1600, // how long the collar keeps one busy after that
  BRINDLE_ALERT: 1.5, // times as far that they notice someone running or fighting
  BRINDLE_SNEAK: 0.65, // share of that at which they notice someone sneaking in the open, compared with other animals
  BRINDLE_CALL: 330, // others this close join a chase
  BRINDLE_PACE: 170, // they walk beside whoever is this close to their edge
  BRINDLE_BAIT: 260, // they go to raw meat they smell this far off,
  BRINDLE_CHEW_MS: 5000, // and notice nobody while they eat it
  BRINDLE_LAUGH: 420, // you hear one this far off
  BRINDLE_LAUGH_MS: [9000, 16000],
  FROST_ZONES: 1, // far zones that freeze
  FROST_DPS: 6, // once the cold is all the way into you (CHILL_MAX)
  FROST_CLOAK: 0.25, // share of the cold that gets through a hide cloak
  DARE_BOLD: 0.6, // rivals this bold follow someone onto the Brindles' ground
  DARE_GREED: 0.65, // and those this greedy go in for bait, there or in the frost,
  DARE_HEALTH: 55, // if they're in better shape than this
  DARE_REACH: 700, // and it's no farther than this
  FIRE_DPS: 14,
  POISON_DPS: 2,
  POISON_RAMP: 0.7, // extra damage per second for each second spent breathing it

  // what you can tell (js/explore.js)
  EXPLORE_CELL: 40, // px per square of the map
  EXPLORE_RANGE: 320, // you map what is this close
  NAME_RANGE: 320, // close enough to recognise someone: most of the screen
  FACE_RANGE: 110, // close enough to see whose body it is, or hear them beg
  HURT_LOOK: 35, // below this health, rivals limp, and sway where they stand
  STRIDE: 15, // px per second: slower than this and they are standing still

  DUSK: 0.75, // share of the day
  // the night (js/night.js)
  NIGHT_SECONDS: 60, // if you stay awake
  SIGHT_NIGHT: 0.5,
  NIGHT_SEE: 135, // how far you see in the dark, in px
  FIRE_LIGHT: 170,
  TORCH_LIGHT: 85, // the Careers hunting at night carry one
  SLEEP_SAFE: { hidden: 110, cover: 200, open: 360, lit: 520 }, // nobody hunting may be closer than this if you want to sleep
  TIRED_WIND: 0.7, // how long you can run the day after a night awake
  NIGHT_COLD_DAMAGE: 20, // a night in the open, asleep or not
  NIGHT_BLEED_DAMAGE: 15, // more, if you sleep out there with an unbound wound
  AI_COLD_DAMAGE: 8, // rivals with neither a shelter nor a cloak
  NIGHT_SHELTER_HEAL: 30,
  NIGHT_DRAIN: 15, // hunger and thirst lost overnight
  WOOD_FOR_SHELTER: 6,

  // carrying and crafting (js/pack.js, js/crafting.js)
  PACK_SLOTS: 6,
  EDGE_ROOM: 14, // how close to the arena's edge people get
  REACH: 38, // how close something on the ground has to be to pick up
  GATHER_SECONDS: { wood: 1.4, stone: 1.8, fibre: 1, herbs: 0.3 }, // per piece (wood takes half as long with an axe)
  SOURCE_YIELD: { wood: 3, stone: 2, fibre: 2, herbs: 1 }, // pieces per tree, rock, clump of tall grass, plant
  HERBS_REGROW: 3, // plants that come back each dawn
  BOTTLE_FILL_SECONDS: 1.5,
  PECKISH: 45, // rivals open their pack below this
  BANDAGE_SECONDS: 1.5, // standing still
  USE_SECONDS: 0.8, // eating, drinking or anything else from the pack: at a walk or slower
  BUILD_SECONDS: 3, // holding B, standing still
  BANDAGE_HEAL: 10,
  SALVE_HEAL: 30,
  SALVE_SECONDS: 10,
  CLOAK_COLD_DAMAGE: 5, // sleeping in the open in a hide cloak

  SNARE_SECONDS: 1.5, // to set one
  SNARE_MAX: 4,
  SNARE_RADIUS: 18,
  SNARE_HOLD_MS: 1500, // being hit frees them sooner
  SNARE_IMMUNE_MS: 4000,
  TRAPPER_SNARE_MAX: 6, // for someone who knows snares
  AI_SNARE_MAX: 1, // per rival; twice as many for those who do
  SNARE_ALERT: 160, // someone caught notices you within this distance

  CORNUCOPIA_CLEAR: 140, // no shelter or campfire this close to it
  FIRE_SECONDS: 60, // how long a campfire burns
  FIRE_WARMTH: 60, // cook and craft within this distance
  FIRE_WOLVES: 110, // wolves start no chase this close to it
  SMOKE_AFTER: 5, // seconds before the smoke can be seen
  FIRECRAFT_SMOKE_AFTER: 15, // for someone who knows fire
  SMOKE_RANGE: 700,
  CACHE_SECONDS: 4,
  CACHE_NOISE: 500,
  INVESTIGATE_MS: 4000, // time hunters spend looking around smoke or noise

  // abilities (js/abilities.js): the change for each point above or below 3
  STRENGTH_DAMAGE: 0.1,
  STRENGTH_PULL: 0.15, // how fast a weapon comes free of the pile
  SPEED_PACE: 0.035,
  SPEED_WIND: 0.12, // how long a run lasts
  STEALTH_SIGHT: 0.1,
  TRAINING_POINTS: 12,
  CLIMB_REACH: 38,
  CLIMB_SECONDS: 1.2,
  CLIMB_ESCAPE: [0.1, 0.9], // chance that a blow from below misses you, from the first foothold to the last
  SIGHT_CLIMBED: 30,
  REACH_UP_STRENGTH: 4, // this strong, or trained to climb, a tribute can strike someone in the tree above
  TREED: 80, // with whoever is after them this close, a rival jumps down and runs
  HALL_SECONDS: 180, // how long a visit to the Training Centre lasts
  HALL_TALKS: 3, // how many people you can come to something with there
  HALL_REACH: 74, // px, to talk to someone
  HALL_WATCH_RANGE: 170, // px, to study how someone trains,
  HALL_WATCH_SECONDS: 3, // for this long
  PROMISED_LOYALTY: 60, // your partner, if you agreed there to run together from the gong
  TAUNT_FAVOR: 15, // what the crowd makes of an enemy you made there
  FEUD_OFF: 220, // such an enemy comes looking this many px from you
  FEUD_EVERY: 25, // and tries somewhere else after this many seconds
  SCORE_APPEAL: 0.07, // the Careers look this much farther for you per point of score above 7

  // crags and jumping (js/crags.js)
  CRAG_LONG: [105, 145], // half a crag's length, in px
  CRAG_SHORT: [75, 105],
  CRAG_CLEAR: 54, // no trunks or rocks this close to the edge, on either side
  CRAG_STEP: 26, // how far from the edge people stand to climb it, and end up
  CRAG_REACH: 40,
  RIM: 13, // the edge is a ring of these
  RIM_GAP: 18,
  CRAG_SECONDS: 1.6, // half for climbers
  DOUBLE_LONG: [186, 206], // the foot of a double crag
  DOUBLE_SHORT: [162, 178],
  DOUBLE_LEDGE: 88, // the walkway round its upper half
  // what each height does, on the ground, on a crag and on the upper half of a double one
  CRAG_EXPOSED: [1, 1.3, 1.5], // spotted from this much farther
  LOOKOUT_SIGHT: [1, 1.25, 1.5], // rivals see this much farther
  CRAG_VIEW: [1, 1.26, 1.6], // your view is this much wider
  LOOKOUT_RANGE: [0, 750, 1150], // px: how far off you make out people, smoke and the lie of the land
  SCAN_MS: 500,
  SIGHTING_MS: 25000, // your map keeps what you saw this long
  // worn (js/wearing.js)
  ARMOR_DAMAGE: 0.25, // what gets through a plate as it breaks
  ARMOR_RUN: 0.88, // share of running speed
  ARMOR_WIND: 0.75, // share of how long they can run
  PAINT_SECONDS: 3, // standing still
  PAINT_STILL_MS: 700, // keep still this long to vanish
  PAINT_RAIN_SECONDS: 8, // of hard rain to wash it all off
  PAINT_RUN_SECONDS: 6, // of running
  NIGHT_GLASSES_SEE: 330, // px
  DAZZLED_SEE: 60, // px, near a flame with the glasses on
  DAZZLED_SIGHT: 0.25, // the same for rivals, as a share of their sight by day
  DAZZLE_MS: 1500, // and for this long after
  GLINT: 24, // px: how much light their lenses show in the dark
  // landmines (js/mines.js)
  MINES: 3, // how many plates still have a live one
  // the Careers' supplies
  HOARD_GROUND: 340, // px from the middle: whatever lies this close goes on the pile
  HOARD_STACKERS: 700, // Careers farther off than this don't come back to tidy up
  HOARD_REACH: 46,
  STACK_SECONDS: 0.4,
  HOARD_DAILY: ['food', 'cooked', 'water', 'bandage'], // what is added every morning
  HOARD_TAKE_SECONDS: 1.2, // each thing
  HOARD_COUNTED: 170, // px: from here a Career sees how much is left
  HOARD_MISSED: 3, // this many gone since they last looked, and they know they've been robbed
  HOARD_SHOUT: 900, // px: other hunters this close come running when they do
  HOARD_BURNS: 12, // seconds
  HOARD_SMOKE: 1600, // px
  GUARD_ROUND: 62, // px from the pile
  GUARD_POST_SECONDS: 5,
  GUARD_LURE: 700, // px: smoke or noise this close to the pile draws the guard away
  GUARD_LEASH: 420, // px from the pile: they chase nobody farther than this
  RAID_RANGE: 900, // px
  RAID_WATCH: 330, // px: rivals look on from here first, or from the shore of a lake
  RAID_PATIENCE: 25, // seconds before they give up
  RAID_GREED: 0.5,
  RAID_NERVE: 0.5, // how bold to spend a landmine on it
  RAID_TAKES: 2, // things a rival takes
  RAID_TEMPTS: 0.03, // how much less greed it takes for each thing there, once the Careers are gone
  // holding the Cornucopia after them (js/holding.js)
  HOLD_SECONDS: 3, // to take it over
  HOLD_NEAR: 420, // px: with no holder this close, anyone else can have it
  HOLD_STRAYS: 320, // px: rivals who hold it drift back from here
  HOLD_RANGE: 1100, // px from which rivals come to take it over,
  HOLD_HEALTH: 60, // in better shape than this,
  HOLD_NERVE: 0.5, // and this bold, if they're alone and no hunter
  HOLD_DRAWS: 35, // seconds of daylight from one hunter drawn to it to the next,
  HOLD_SEEN: 500, // px: from this far off, with nothing on the pile,
  HOLD_SEEN_EACH: 70, // and this much farther for each thing on it
  HOLD_WARM: 100, // px from the pile, out of the wind
  HOLD_THIEF_PER: 6, // one more thief a night for this many things on it
  MINE_DIG_SECONDS: 5,
  MINE_BURY_SECONDS: 3,
  MINE_AHEAD: 40, // px in front of you
  MINE_ARMS_MS: 3000,
  MINE_TRIGGER: 16, // px
  MINE_KILLS: 26, // anyone this close dies
  MINE_BLAST: 90, // and is hurt this far out
  MINE_DAMAGE: [200, 60], // that close, and just beyond
  MINE_KNOCK: 420,
  MINE_HEARD: 1000,
  MINE_TICKS: 120, // you hear a rival's from here
  MINE_REACH: 600, // how far a rival goes to dig one up
  MINE_PATIENCE: 0.65, // and how patient they have to be to think of it
  // binoculars (js/binoculars.js)
  BINOCULARS_RANGE: 620, // px
  BINOCULARS_ARC: 0.42, // half the width of what you see through them, in radians
  BINOCULARS_VIEW: 1.4, // your view is at least this much wider, seen from above,
  BINOCULARS_AHEAD: 230, // and moves this far the way you look, in px
  BINOCULARS_PACE: 0.5, // share of your speed while you look
  BINOCULARS_KEEP_MS: 4000, // you keep sight of whoever you found this long after looking away
  LYING_EXPOSED: [0.45, 0.35, 0.35], // flat on level ground, a crag and a double crag, you're spotted from this share of the distance
  LIE_SECONDS: 0.8,
  RISE_SECONDS: 1,
  WATCH_MS: 14000, // how long hunters keep watch up there
  WATCH_REACH: 600, // how far they'd go out of their way for it, in px
  WATCH_EVERY_MS: 45000, // and how long before they want another look
  CRAG_WATCHED: 90, // a rival climbs the other side if you wait this close above them
  CRAG_REFUGE: 260, // how far a rival will run to climb out of an animal's reach
  CRAG_KNOCK: 230, // a blow this hard, near the edge, sends you over it: spear, axe and shove
  FALL_DAMAGE: 12,
  // hills
  HILL_FLAT: 0.3, // this share of the way out from the middle is level
  HILL_TOP: 0.7, // from this share of the way up you see as from a crag
  HILL_HIDES: 0.4, // a hill this much higher than both hides people from each other
  HIGH_GROUND: 0.25, // this much higher than someone and the advantage is whole
  DOWNHILL_DAMAGE: 1.25, // striking or shooting down at them
  UPHILL_DAMAGE: 0.8, // and up
  UPHILL_PACE: 0.85, // going up the steepest part
  // jumping
  JUMP_WALK: 62, // px
  JUMP_RUN: 96,
  JUMP_STAMINA: 12,
  HURDLE_CLEAR: 62, // open ground on both sides of what you jump over, in px
  HURDLE_DETOUR: 50, // tributes walk round one when that is no farther than this
  JUMP_REST_MS: 700,
  WOLF_LANDS_MS: 350, // a wolf coming down from a jump finds its feet for this long
  LEAP_MS: { jump: 420, mantle: 260, lower: 800, fall: 380, topple: 300 },
  NOISE_LAND_MS: 300,

  // terrain (js/biomes.js)
  MUD_SLOW: 0.7,
  WALLS: 7,
  CAVE_RADIUS: 44, // inside, you're out of sight and out of the wind
  CAVE_WALL: { r: 62, stone: 17, from: Math.PI * 0.72, to: Math.PI * 2.28, stones: 13 }, // boulders in a ring, solid all round but for a mouth to the south
  HILLS_VIEW: 1.26, // you see this much farther there
};

// How hard the Games are (js/difficulty.js). Each mode sets these in CFG, and nothing else differs between them.
// LONE_HUNTERS: hunters besides the six Careers. CLOSED_AFTER: zones taken by the end of day 1, day 2 and so on, quiet or not. Nine is all but the centre and the last pond's ground. PONDS: of the five areas, how many have one. PLENTY: food that grows, lives or lies around, as a share of the usual.
// BLOWS: how much a blow, arrow or bite hurts you, as a share of the usual. What you do to others stays the same.
const DIFFICULTIES = {
  easy: { label: 'Easy', sets: { LONE_HUNTERS: 1, CLOSED_AFTER: [1, 2, 4, 6, 9], PONDS: 5, PLENTY: 1.5, BLOWS: 0.5 } },
  medium: { label: 'Medium', sets: { LONE_HUNTERS: 4, CLOSED_AFTER: [1, 3, 6, 9], PONDS: 5, PLENTY: 1, BLOWS: 1 } },
  hard: { label: 'Hard', sets: { LONE_HUNTERS: 6, CLOSED_AFTER: [2, 5, 9], PONDS: 4, PLENTY: 0.75, BLOWS: 1.25 } },
  extra: { label: 'Extra hard', sets: { LONE_HUNTERS: 8, CLOSED_AFTER: [4, 9], PONDS: 3, PLENTY: 0.5, BLOWS: 1.5 } },
};

const CENTER = CFG.WORLD / 2;
const LAND = { from: -CFG.BORDER, to: CFG.WORLD + CFG.BORDER, size: CFG.WORLD + CFG.BORDER * 2 }; // everything drawn: the arena and its border

// Two tributes from each district. Looks: shirt, pants, skin, hair (hex numbers).
// type, bold, stats, talent and score are only a sample: every Games deals new ones (js/cast.js). Hearing is rolled in js/hearing.js. pack = travels and fights with the others in that pack. bold = runs for the Cornucopia rather than the trees.
const PLAYER_INFO = {
  name: 'You', district: 9, type: 'player',
  stats: { strength: 3, speed: 3, stealth: 3, hearing: 3 }, talent: null, score: 7, // chosen in training (js/training.js)
}; // and your looks and your partner come from CHARACTERS
const AI_ROSTER = [
  // the Careers: trained volunteers who hunt together until eight are left
  { name: 'Rowan', district: 1, type: 'hunter', pack: 'careers', stats: { strength: 5, speed: 3, stealth: 2 }, talent: 'healing', score: 10, look: { shirt: 0xb83a32, pants: 0x3a2f2a, skin: 0xc68a63, hair: 0x1c1410, hairStyle: 'buzz' } },
  { name: 'Brynn', district: 1, type: 'hunter', pack: 'careers', stats: { strength: 3, speed: 4, stealth: 4 }, talent: 'climbing', score: 9, look: { shirt: 0xc9b037, pants: 0x3a3226, skin: 0xf2cfae, hair: 0xe3c46b, hairStyle: 'long' } },
  { name: 'Cole', district: 2, type: 'hunter', pack: 'careers', stats: { strength: 5, speed: 3, stealth: 2 }, talent: 'fire', score: 9, look: { shirt: 0x7d4aa8, pants: 0x2a2a33, skin: 0x8d5a3c, hair: 0x120d0a, hairStyle: 'short' } },
  { name: 'Dax', district: 4, type: 'hunter', pack: 'careers', stats: { strength: 4, speed: 4, stealth: 2 }, talent: 'snares', score: 9, look: { shirt: 0x2f8f6a, pants: 0x29332e, skin: 0xd9a77e, hair: 0x2b1a10, hairStyle: 'buzz' } },
  { name: 'Vera', district: 2, type: 'hunter', pack: 'careers', stats: { strength: 4, speed: 3, stealth: 4 }, talent: 'healing', score: 10, look: { shirt: 0x9c2f58, pants: 0x2b2329, skin: 0xe8c3a0, hair: 0x2a1512, hairStyle: 'long' } },
  { name: 'Marlo', district: 4, type: 'hunter', pack: 'careers', stats: { strength: 4, speed: 4, stealth: 3 }, talent: 'climbing', score: 8, look: { shirt: 0x2a6f8f, pants: 0x23303a, skin: 0xb07a52, hair: 0x9a7a3a, hairStyle: 'short' } },
  // loners
  { name: 'Sable', district: 6, type: 'hunter', bold: true, stats: { strength: 3, speed: 4, stealth: 5 }, talent: 'climbing', score: 8, look: { shirt: 0x4a4a52, pants: 0x222228, skin: 0xb07a52, hair: 0x0f0b08, hairStyle: 'long' } },
  { name: 'Thorne', district: 10, type: 'hunter', bold: true, stats: { strength: 5, speed: 3, stealth: 2 }, talent: 'fire', score: 8, look: { shirt: 0x8a5a2b, pants: 0x3b2f22, skin: 0xe4b896, hair: 0x7a3e1d, hairStyle: 'short' } },
  { name: 'Bram', district: 7, type: 'hunter', bold: true, stats: { strength: 4, speed: 3, stealth: 3 }, talent: 'snares', score: 7, look: { shirt: 0x56683f, pants: 0x3a3424, skin: 0x7a4c30, hair: 0x17100b, hairStyle: 'buzz' } },
  { name: 'Hollis', district: 12, type: 'hunter', bold: true, stats: { strength: 4, speed: 3, stealth: 4 }, talent: 'healing', score: 7, look: { shirt: 0x3c4650, pants: 0x2a2624, skin: 0xd8b59a, hair: 0x16120f, hairStyle: 'short' } },
  // your partner from home
  { district: 9, type: 'hider', stats: { strength: 2, speed: 3, stealth: 4 }, talent: 'healing', score: 6 },
  // everyone else
  { name: 'Mira', district: 5, type: 'hider', stats: { strength: 2, speed: 4, stealth: 4 }, talent: 'climbing', score: 5, look: { shirt: 0xd99a2b, pants: 0x4a3b2a, skin: 0xf0c9a5, hair: 0xb5562a, hairStyle: 'long' } },
  { name: 'Orin', district: 5, type: 'hider', bold: true, stats: { strength: 3, speed: 3, stealth: 2 }, talent: 'fire', score: 5, look: { shirt: 0xe0c04a, pants: 0x3d3a30, skin: 0x9a6644, hair: 0x20140d, hairStyle: 'buzz' } },
  { name: 'Ash', district: 11, type: 'hider', stats: { strength: 2, speed: 3, stealth: 5 }, talent: 'snares', score: 6, look: { shirt: 0x3a9db3, pants: 0x3b4a3a, skin: 0xd9a77e, hair: 0xd8c27a, hairStyle: 'long' } },
  { name: 'Cade', district: 11, type: 'hider', bold: true, stats: { strength: 4, speed: 3, stealth: 2 }, talent: 'fire', score: 7, look: { shirt: 0x5a9a5f, pants: 0x3a3f2a, skin: 0x6f452b, hair: 0x110c08, hairStyle: 'short' } },
  { name: 'Wren', district: 8, type: 'hider', stats: { strength: 2, speed: 4, stealth: 3 }, talent: 'healing', score: 4, look: { shirt: 0xc2567a, pants: 0x3a2a33, skin: 0x9a6644, hair: 0x1a120c, hairStyle: 'long' } },
  { name: 'Odell', district: 8, type: 'hider', bold: true, stats: { strength: 3, speed: 2, stealth: 3 }, talent: 'fire', score: 4, look: { shirt: 0xa36bb0, pants: 0x33293a, skin: 0xf0cdb0, hair: 0xa8562c, hairStyle: 'short' } },
  { name: 'Lio', district: 3, type: 'hider', stats: { strength: 2, speed: 2, stealth: 4 }, talent: 'snares', score: 5, look: { shirt: 0x5c7fd1, pants: 0x2f3442, skin: 0xe8c3a0, hair: 0x3b2516, hairStyle: 'short' } },
  { name: 'Nell', district: 3, type: 'hider', bold: true, stats: { strength: 2, speed: 3, stealth: 4 }, talent: 'snares', score: 6, look: { shirt: 0x7a86a8, pants: 0x2c2f3a, skin: 0xc68a63, hair: 0x2a1a10, hairStyle: 'long' } },
  { name: 'Juno', district: 7, type: 'hider', bold: true, stats: { strength: 3, speed: 4, stealth: 3 }, talent: 'climbing', score: 6, look: { shirt: 0x6b8f3a, pants: 0x353d27, skin: 0xc28c66, hair: 0x5e2f1a, hairStyle: 'short' } },
  { name: 'Kit', district: 6, type: 'hider', bold: true, stats: { strength: 2, speed: 4, stealth: 3 }, talent: 'climbing', score: 4, look: { shirt: 0x8d8f96, pants: 0x33343a, skin: 0xecc7a6, hair: 0xd0a85a, hairStyle: 'short' } },
  { name: 'Tamsin', district: 10, type: 'hider', bold: true, stats: { strength: 3, speed: 3, stealth: 3 }, talent: 'healing', score: 5, look: { shirt: 0xb0703a, pants: 0x443422, skin: 0x8d5a3c, hair: 0x2b1a10, hairStyle: 'long' } },
  { name: 'Pia', district: 12, type: 'hider', stats: { strength: 2, speed: 3, stealth: 5 }, talent: 'climbing', score: 3, look: { shirt: 0x6a6f78, pants: 0x2e2a28, skin: 0xe2bfa4, hair: 0x4a2c1a, hairStyle: 'long' } },
];
// How each kind of rival fights. cooldown = how much slower than you they swing. runSeconds = how long they can run.
// feint = how often a slash is bait for your guard. steady = they come at you behind a raised guard, and lower it only to strike.
const SKILLS = {
  careers: { cooldown: 1.3, speed: 1, runSeconds: 11, guard: 0.65, parry: 0.3, dodge: 0.2, raiseMs: 200, feint: 0.2 },
  loner: { cooldown: 1, speed: 1.08, runSeconds: 9.5, guard: 0.9, parry: 0.4, dodge: 0.2, raiseMs: 100, feint: 0.5, steady: true },
  hider: { cooldown: 1.35, speed: 1, runSeconds: 5, guard: 0.2, parry: 0.1, dodge: 0.5, raiseMs: 500, feint: 0 },
};
const ALL_TRIBUTES = [PLAYER_INFO, ...AI_ROSTER];
ALL_TRIBUTES.forEach((t, i) => { t.key = `tribute${i}`; });
// Who you can play as. District 9 sends one girl and one boy, so your partner is the other. It changes looks and the partner's name and voice, and no rule.
const CHARACTERS = {
  girl: {
    label: 'Girl',
    you: { key: 'girl', look: { shirt: 0x2f6fd6, pants: 0x2c3442, skin: 0xe0b48f, hair: 0x4a2a18, hairStyle: 'long' } },
    partner: { key: 'tobin', name: 'Tobin', look: { shirt: 0x4f8fd8, pants: 0x3a3a34, skin: 0xe6bd98, hair: 0x8a5a2c, hairStyle: 'short' } },
  },
  boy: {
    label: 'Boy',
    you: { key: 'boy', look: { shirt: 0x2f6fd6, pants: 0x2c3442, skin: 0xe0b48f, hair: 0x5a3a22, hairStyle: 'short' } },
    partner: { key: 'linnet', name: 'Linnet', look: { shirt: 0x4f8fd8, pants: 0x3a3a34, skin: 0xe6bd98, hair: 0x8a5a2c, hairStyle: 'long' } },
  },
};

// The one skill each tribute brings to the arena.
const TALENTS = {
  climbing: { label: 'Climbing', icon: 'tree0', about: 'R takes you up trees, where you can strike others. Climb crags and beams twice as fast, land on your feet, sway half as much.' },
  snares: { label: 'Snares', icon: 'snare', about: 'Set them twice as fast, keep six, and they hold twice as long.' },
  healing: { label: 'Healing', icon: 'salve', about: 'Heal faster, bind wounds twice as fast, tell nightlock from berries. Medicine heals double.' },
  fire: { label: 'Fire', icon: 'ic_wood', about: 'Your smoke shows late. Fire work is twice as fast, and flames burn you half as much.' },
  hands: { label: 'Quick hands', icon: 'spear', about: 'Pull weapons from the Cornucopia as fast as a hunter. Gather twice as fast.' },
};
// How much you let the judges see.
const SESSIONS = [
  { label: 'Hold back', score: 4, about: 'The Careers will leave you for later.' },
  { label: 'Do your best', score: 7, about: 'Neither feared nor forgotten.' },
  { label: 'Show off', score: 10, about: 'Sponsors watch. So do the Careers.' },
];

// Wounds a hit can leave
const BLEED = { kind: 'bleed' };
const LEG = { kind: 'leg', secs: 8 };
const DEEP_LEG = { kind: 'leg', secs: 12 };

// solid = the wound from a clean hit. running = the wound if they were running from it. stagger = breaks a wind-up.
// Heavy moves change what the weapon does for one blow. rest = ms before the next. breaks = no guard stops it.
const LUNGE = { id: 'lunge', label: 'Lunge', windup: 320, rest: 6000, damage: 42, range: 120, arc: 0.3, dash: 70, dashMs: 140, breaks: true };
const THROW = { id: 'throw', label: 'Throw', windup: 450, rest: 1000, damage: 50, range: 300, speed: 480, ranged: true, thrown: true, tooClose: 0 };

// A thrust: narrow, longer than a slash, and it goes past a raised guard. Only a parry or a step aside answers it.
const THRUST = { id: 'thrust', label: 'Thrust', windup: 480, arc: 0.24, pierces: true };

// An axe has no point to thrust with. It hooks instead: little harm, but it drags a raised guard down.
const HOOK = { ...THRUST, id: 'hook', label: 'Hook', windup: 520, arc: 0.45, range: 68, damage: 14, knock: -220, solid: null, running: null, stagger: false, pierces: false, hooks: true };
// A spear thrusts from behind its guard, which stays up.
const POINT = { ...THRUST, keeps: true, windup: 440, yours: 260 };

// Each weapon bends one rule: fists disarm with a parry, a knife slips (a clean dodge earns a riposte), a spear keeps its guard up
// as it thrusts, an axe hooks a guard down, and a bow pins with its full draw. `trick` says so to the player.
// Weapons. rank = how much the AI wants it. windup = warning (ms) before a rival's blow lands. arc = half-width of a melee swing (radians).
const WEAPONS = {
  fists: { label: 'Fists', blurb: 'weak, but always with you', trick: 'Parry, and you catch their weapon', range: 38, damage: 9, cooldown: 500, windup: 320, arc: 0.9, knock: 160, rank: 0, blunt: true, stagger: true, disarms: true, guard: 0.5, thrust: { ...THRUST, windup: 420, range: 46 }, move: { id: 'shove', label: 'Shove', windup: 260, rest: 5000, damage: 5, range: 42, knock: 620, stagger: true, breaks: true } },
  knife: { label: 'Knife', blurb: 'quick and reliable', trick: 'Roll clear of a blow to strike back 50% harder', range: 54, damage: 34, cooldown: 600, windup: 380, arc: 0.8, knock: 200, rank: 1, solid: BLEED, running: LEG, slips: true, thrust: { ...THRUST, windup: 460, range: 68, damage: 36 }, move: LUNGE },
  spear: { label: 'Spear', blurb: 'the longest thrust', trick: 'Thrust without lowering your guard', range: 78, damage: 34, cooldown: 950, windup: 460, arc: 0.45, knock: 240, rank: 2, solid: LEG, running: DEEP_LEG, tooClose: 42, thrust: { ...POINT, range: 94, damage: 30 }, move: THROW },
  axe: { label: 'Axe', blurb: 'slow, heavy, wide swing', trick: 'Click while guarding and you hook theirs down', range: 60, damage: 55, cooldown: 1350, windup: 620, arc: 1.0, knock: 380, rank: 2, solid: BLEED, running: LEG, stagger: true, thrust: HOOK, move: { id: 'cleave', label: 'Cleave', windup: 700, rest: 8000, damage: 62, range: 66, arc: Math.PI, sweeps: true, breaks: true } },
  stoneknife: { label: 'Stone knife', art: 'knife', blurb: 'crude, but it cuts', trick: 'Roll clear of a blow to strike back 50% harder', range: 50, damage: 25, cooldown: 650, windup: 380, arc: 0.8, knock: 180, rank: 0.5, solid: BLEED, running: LEG, slips: true, thrust: { ...THRUST, windup: 460, range: 64, damage: 27 }, move: { ...LUNGE, damage: 31 } },
  woodspear: { label: 'Wooden spear', art: 'spear', blurb: 'long reach, light hits', trick: 'Thrust without lowering your guard', range: 72, damage: 26, cooldown: 950, windup: 460, arc: 0.45, knock: 220, rank: 1, solid: LEG, running: DEEP_LEG, tooClose: 42, thrust: { ...POINT, range: 88, damage: 23 }, move: { ...THROW, damage: 38 } },
  bow: { label: 'Bow', blurb: 'shoots arrows from range', trick: 'Q pins them to the spot for a second', range: 520, damage: 36, cooldown: 1100, windup: 550, ranged: true, speed: 540, knock: 140, guard: 0.5, rank: 3, ammo: 'arrows', solid: BLEED, running: LEG, move: { id: 'draw', label: 'Full draw', windup: 900, rest: 6000, damage: 55, range: 620, spent: 620, speed: 780, rooted: true, holds: 'arrow' } },
};
Object.assign(WEAPONS, {
  // parry = how soon before a blow a guard turns it aside, riposte = how hard the answer hits. Both in place of the usual.
  sword: { label: 'Sword', blurb: 'the duelist\'s blade', trick: 'Easier to parry with. Strikes back double', range: 64, damage: 38, cooldown: 650, windup: 380, arc: 0.85, knock: 220, rank: 2.5, solid: BLEED, running: LEG, parry: 250, riposte: 2, thrust: { ...THRUST, windup: 470, range: 80, damage: 38 }, move: { id: 'fell', label: 'Cut down', windup: 380, rest: 6000, damage: 50, range: 82, arc: 0.6, knock: 320, breaks: true } },
  branch: { label: 'Burning branch', blurb: 'burns for a minute', trick: 'Beasts keep back from it, and it lights the night', range: 56, damage: 14, cooldown: 650, windup: 380, arc: 0.8, knock: 260, rank: 0.4, blunt: true, thrust: { ...THRUST, windup: 460, range: 66, damage: 15 }, move: { id: 'scorch', label: 'Scorch', windup: 450, rest: 5000, damage: 24, range: 62, arc: 0.6, knock: 420, stagger: true, breaks: true } },
  // ammo = what it shoots, looks = what that is drawn as, lures = how far off a stone that hits nobody draws people
  sling: { label: 'Sling', blurb: 'hurls the stones you carry', trick: 'A stone that hits nobody draws hunters and guards to where it lands', range: 340, damage: 15, cooldown: 1000, windup: 520, ranged: true, speed: 480, knock: 160, guard: 0.5, rank: 0.9, ammo: 'stone', looks: 'pebble', lures: 300, blunt: true, stagger: true, spent: 260, move: { id: 'hurl', label: 'Long cast', windup: 900, rest: 6000, damage: 28, range: 480, spent: 480, speed: 640, rooted: true } },
  // traps = a parry also holds them
  trident: { label: 'Trident', blurb: 'three points, long reach', trick: 'Parry, and the prongs take their weapon and hold them fast', range: 78, damage: 38, cooldown: 900, windup: 450, arc: 0.55, knock: 240, rank: 2.8, solid: BLEED, running: DEEP_LEG, tooClose: 38, disarms: true, traps: true, thrust: { ...POINT, range: 94, damage: 34 }, move: { ...THROW, damage: 60 } },
});
// Thrown from the pack (js/throwing.js). yours = your own wind-up, recover = how long until you can strike again, girth = half its width. Otherwise as above.
const THROWN = {
  net: { id: 'cast', item: 'net', looks: 'netOpen', trick: 'Press its number to throw it. Holds them 2 seconds', windup: 480, yours: 220, recover: 350, damage: 0, range: 190, speed: 430, girth: 12, knock: 0, blunt: true, holds: 'net' },
  throwknife: { id: 'flick', item: 'throwknife', looks: 'throwknife', trick: 'Press its number to throw one past a guard', windup: 340, yours: 120, recover: 420, damage: 24, range: 230, speed: 600, girth: 5, knock: 90, solid: BLEED, running: LEG },
};
Object.values(THROWN).forEach((w) => Object.assign(w, { ranged: true, thrown: true, aim: 0.05 }));
const WEAPON_KINDS = ['knife', 'spear', 'axe', 'bow', 'sword', 'branch', 'sling', 'trident']; // the ones with their own character art
const ARROWS_WITH_BOW = 6;
const ARROWS_PER_BUNDLE = 5;

// Everything else you can carry. `about` is shown when you first pick one up, or use something that has no use by itself.
// sort = which of SORTS it is. does = what its box in the pack says it does (`short` is its name there), unless that is a number: see effectOf in js/pack-hud.js.
// keeps = rivals pick it up and keep it. prized = they always make room for it: one of each, or a belt of knives. What using one does is in USES (js/items.js).
const ITEMS = {
  wood: { label: 'Wood', stack: 6, sort: 'material', does: 'B  Build', about: 'For a shelter (B, 6 wood), campfires, snares and arrows.' },
  stone: { label: 'Stone', stack: 4, sort: 'material', does: 'C  Craft', about: 'For blades, spears and arrowheads.' },
  fibre: { label: 'Fibre', stack: 4, sort: 'material', does: 'C  Craft', about: 'For bandages, snares and bindings.' },
  hide: { label: 'Hide', stack: 4, sort: 'material', does: 'C  Craft', keeps: true, about: 'Two make a cloak, at a fire. It keeps out the cold.' },
  herbs: { label: 'Herbs', stack: 4, sort: 'medicine', does: 'Stop bleeding', about: 'Bind a cut at once, or make a salve at a fire.' },
  food: { label: 'Ration', stack: 1, sort: 'food', keeps: true, about: 'A good meal. It keeps.' },
  cooked: { label: 'Cooked meat', stack: 1, sort: 'food', keeps: true, about: 'A decent meal. It keeps.' },
  meat: { label: 'Raw meat', stack: 1, sort: 'food', keeps: true, about: 'Poor eating, and it spoils overnight. Cook it at a campfire.' },
  water: { label: 'Bottle', stack: 1, sort: 'water', keeps: true, about: 'Hold E by water to refill it.' },
  bandage: { label: 'Bandage', stack: 2, sort: 'medicine', keeps: true, about: 'Closes your wounds. Takes a moment, standing still.' },
  salve: { label: 'Salve', stack: 2, sort: 'medicine', keeps: true, about: 'Closes your wounds and heals you over a few seconds.' },
  binoculars: { label: 'Binoculars', stack: 1, sort: 'gear', does: 'Spot people', about: 'Press their number to look through them. You make out even those hiding in trees and grass.' },
  armor: { label: 'Body armor', stack: 4, comes: 4, sort: 'gear', does: 'Stops blows', keeps: true, prized: true, about: 'Worn as soon as you carry it. Four plates, and each takes one blow to the body. It leaves your legs open and slows your running.' },
  nightglasses: { label: 'Night glasses', stack: 1, sort: 'gear', does: 'See at night', keeps: true, prized: true, about: 'At night, press their number to put them on. You see far in the dark, but any flame close by blinds you.' },
  paint: { label: 'Camouflage paint', short: 'Camo paint', stack: 1, sort: 'gear', does: 'Hide', keeps: true, prized: true, about: 'Press its number to paint yourself. Then lie still anywhere and you all but vanish. Water, rain and running take it off.' },
  mine: { label: 'Landmine', stack: 1, sort: 'trap', does: 'Bury', keeps: true, prized: true, about: 'Press its number to bury it in front of you. It kills whoever steps on it, you included.' },
  net: { label: 'Net', stack: 1, sort: 'trap', does: 'Hold them', keeps: true, prized: true, about: 'Press its number to throw it where you point. It holds them for two seconds, unable to defend. A knife or axe cuts it sooner. So does a blow.' },
  throwknife: { label: 'Throwing knives', short: 'Knives', stack: 3, comes: 3, sort: 'weapon', does: 'Throw', keeps: true, prized: true, about: 'Press their number to throw one where you point, even at a run. No guard stops them. Fetch them back.' },
  snare: { label: 'Snare', stack: 2, sort: 'trap', does: 'Set trap', keeps: true, about: 'Catches rabbits, and trips up anyone who didn\'t see you set it.' },
};
// What kinds of things there are, and the colour of their boxes.
const SORTS = { food: 0xe8943a, water: 0x3ea0e8, medicine: 0xe5646a, weapon: 0xc3ced6, trap: 0xb98ae0, gear: 0x6fc98a, material: 0xb08a5a };
const FOODS = ['food', 'cooked', 'meat'];
const SUPPLIES = Object.keys(ITEMS).filter((kind) => ITEMS[kind].keeps);
const RARE_GIFTS = ['binoculars', 'armor', 'nightglasses', 'paint', 'trident']; // one of these is sent to somebody every day
const PRIZED = Object.keys(ITEMS).filter((kind) => ITEMS[kind].prized);
// What wins favor, as the HUD says it. How much each is worth is CFG.FAVOR.
const DEEDS = { hit: 'a blow landed', kill: 'a kill', robbed: 'robbing them', ruined: "the Careers' supplies destroyed", spared: 'mercy', saved: 'a rescue', fed: 'kindness', repaid: 'a debt paid', ungrateful: 'a debt betrayed', escaped: 'losing a hunter', beast: 'a beast brought down' };
const labelOf = (kind) => (kind === 'arrows' ? 'Arrows' : (WEAPONS[kind] || ITEMS[kind]).label); // arrows are only counted, so they are neither

// What you can make, in panel order. atFire = only beside a lit campfire. Everything goes in your pack unless crafting.js says otherwise.
const RECIPES = [
  { id: 'bandage', label: 'Bandage', cost: { fibre: 2 }, seconds: 2, blurb: 'closes wounds, +10 health' },
  { id: 'snare', label: 'Snare', cost: { wood: 1, fibre: 2 }, seconds: 3, blurb: 'catches rabbits, trips rivals' },
  { id: 'stoneknife', label: 'Stone knife', cost: { stone: 1, fibre: 1 }, seconds: 3, blurb: 'a crude blade' },
  { id: 'campfire', label: 'Campfire', cost: { wood: 3 }, seconds: 3, blurb: 'cook here; the smoke is seen' },
  { id: 'arrows', label: 'Arrows ×2', cost: { wood: 1, stone: 1, fibre: 1 }, seconds: 3, count: 2, needsBow: true, blurb: 'needs a bow' },
  { id: 'cooked', label: 'Cooked meat', cost: { meat: 1 }, seconds: 3, atFire: true, blurb: 'more filling, and keeps' },
  { id: 'salve', label: 'Salve', cost: { herbs: 2, fibre: 1 }, seconds: 4, atFire: true, blurb: 'closes wounds, +30 health' },
  { id: 'woodspear', label: 'Wooden spear', cost: { wood: 3, stone: 1 }, seconds: 4, atFire: true, blurb: 'long reach' },
  { id: 'cloak', label: 'Hide cloak', cost: { hide: 2, fibre: 2 }, seconds: 5, atFire: true, blurb: 'keeps out cold and frost' },
  { id: 'net', label: 'Net', cost: { fibre: 4 }, seconds: 4, blurb: 'throw it to hold someone' },
  { id: 'sling', label: 'Sling', cost: { fibre: 3 }, seconds: 3, blurb: 'hurls stones from your pack' },
  { id: 'branch', label: 'Burning branch', cost: { wood: 1 }, seconds: 2, atFire: true, blurb: 'beasts keep back; a minute' },
];
const RECIPE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=']; // the top row of the keyboard, in the same order
// Listed with them, but built where you stand with a key of its own: see buildShelter in js/player.js.
const SHELTER_RECIPE = { id: 'shelter', key: 'B', label: 'Shelter', cost: { wood: CFG.WOOD_FOR_SHELTER }, blurb: `hold B for ${CFG.BUILD_SECONDS} seconds; sleep there to heal` };

// One biome per wedge, shuffled by the seed. sight = how far off someone out in the open there is spotted.
// The counts are how many of each thing grow there; the ones in `far` grow mostly in the far zone, which closes first.
const BIOMES = {
  forest: { label: 'Forest', sight: 0.7, rule: 'The trees close in. You are harder to spot here.', trees: 52, rocks: 3, bushes: 3, grass: 6, herbs: 3, far: ['trees'], ground: ['#2f4a22', '#3a5228', '#4a4a26', '#5a4a2a'] },
  hills: { label: 'Hills', sight: 1.3, rule: 'High ground. You see farther, and are seen from farther.', trees: 14, rocks: 16, bushes: 2, grass: 3, herbs: 0, far: ['rocks'], ground: ['#9a8a5e', '#8c7d54', '#a5966a', '#7d7350'] },
  marsh: { label: 'Marsh', sight: 1, rule: 'Mud slows everyone who crosses it. Herbs grow here.', trees: 22, rocks: 2, bushes: 2, grass: 14, herbs: 9, far: ['grass', 'herbs'], ground: ['#4a5a30', '#566234', '#3f5236', '#5d6238'] },
  meadow: { label: 'Meadow', sight: 1, rule: 'Berries and rabbits. Wolves come at dusk.', trees: 12, rocks: 2, bushes: 8, grass: 14, herbs: 2, far: ['bushes', 'grass'], ground: ['#a3a352', '#94a04c', '#b0a75a', '#869a48'] },
  ruins: { label: 'Ruins', sight: 1, rule: 'Old walls block sight and arrows. Search for what was left behind.', trees: 16, rocks: 4, bushes: 1, grass: 3, herbs: 0, far: [], ground: ['#7c7a70', '#6b6f5e', '#87826f', '#5f6a4c'] },
};
// The crags: where each stands, and what lies on top. A double one has a second crag on the first. They need the most room, so they come first.
const CRAGS = [
  { biome: 'hills', holds: 'salve', double: true }, { biome: 'meadow', holds: 'snare', double: true }, { biome: 'hills', holds: 'bandage' }, { biome: 'forest', holds: 'water' },
  { biome: 'ruins', holds: 'salve' }, { biome: 'marsh', holds: 'bandage' },
];
// Long, low things that you jump over or walk round, most of them in the ruins. No tribute's sight or arrow is stopped by one.
const HURDLES = [
  { art: 'rampart', biome: 'ruins', count: 2, pieces: [10, 14] }, { art: 'trunk', biome: 'forest', count: 1, pieces: [8, 10] }, { art: 'trunk', biome: 'meadow', count: 1, pieces: [8, 10] },
  { art: 'sill', biome: 'ruins', count: 2, pieces: [3, 3] }, { art: 'column', biome: 'ruins', count: 3, pieces: [3, 3] },
  { art: 'log', biome: 'forest', count: 1, pieces: [3, 3] }, { art: 'log', biome: 'marsh', count: 1, pieces: [3, 3] },
];
const HURDLE_NAMES = { rampart: 'broken wall', trunk: 'great fallen tree', sill: 'low wall', column: 'fallen column', log: 'log' };
// Half their length and half their width, in px.
const HILLS = [
  { biome: 'hills', long: [250, 290], short: [205, 235] }, { biome: 'meadow', long: [215, 250], short: [180, 205] },
];
const CENTRE_GROWTH = { trees: 14, rocks: 3, bushes: 2, grass: 4, herbs: 0, far: [] };

// When the weather comes, if it does that day, and for how long, in shares of the day.
const WEATHER = {
  mist: { chance: 0.4, start: [0, 0.1], lasts: [0.3, 0.5] },
  rain: { chance: 0.5, start: [0.35, 0.8], lasts: [0.15, 0.3] },
};

// The days it blows. wind = the share of day 1 when it gets up, eye = when on its first day it stops, and still = for how many seconds.
// First snow: the share of day 1 after which breath shows, the days it lies and the water freezes, and when more falls, as shares of the day.
const SNOW = { breath: 0.6, first: 2, ice: 3, falls: [[0, 0.1], [0.45, 0.75]], lasts: [0.12, 0.22] };
const STORM = { first: 2, last: 3, wind: 0.5, eye: [0.35, 0.55], still: 34 };
// What draws lightning. What you make yourself, of wood and stone, doesn't.
const METAL = ['knife', 'spear', 'axe', 'sword', 'trident', 'throwknife', 'armor', 'mine'];

// Wild animals. radius = half their width, harmless = it is no threat to anyone and too light for a mine, browses = it goes from bush to bush, roams = how far it wanders at a time
const ANIMALS = {
  rabbit: { label: 'Rabbit', radius: 6, harmless: true, browses: true, hp: 12, speed: 70, flee: 170, sight: 170, meat: 1, hide: 0, count: 6 },
  boar: { label: 'Boar', radius: 11, hp: 110, speed: 55, charge: 190, damage: 12, cooldown: 1500, warns: 150, warning: 700, sight: 90, meat: 2, hide: 1, count: 3, pounce: { from: 150, crouch: 450, speed: 320, ms: 800, reach: 28, knock: 320, recoil: true }, running: BLEED, stagger: true },
  // no hide, and what little meat there is the others go for
  brindle: { label: 'Brindle', radius: 10, hp: 65, speed: 80, chase: 210, damage: 12, vsRivals: 1, cooldown: 1200, sight: 205, duskSight: 290, meat: 1, hide: 0, pounce: { from: 95, crouch: 300, speed: 470, ms: 260, reach: 24, knock: 150 }, solid: BLEED, running: BLEED },
  wolf: { label: 'Wolf', radius: 9, roams: 400, jumps: true, hp: 70, speed: 85, chase: 180, damage: 7, cooldown: 1100, sight: 170, duskSight: 320, meat: 1, hide: 1, packs: 2, packSize: 3, pounce: { from: 52, crouch: 300, speed: 420, ms: 180, reach: 24, knock: 150 }, solid: BLEED, running: BLEED },
};

// The music in sound/music: how long each loop is, how loud, and how many seconds it takes to fade in. Kept below the sound effects:
// the quieter ones, such as footsteps, are about as loud as `calm` before it makes room for them.
const MUSIC = {
  anthem: { seconds: 400 / 11, level: 0.3, fade: 1 }, // menus, the fallen, the victor
  calm: { seconds: 48, level: 0.11, fade: 4 },
  night: { seconds: 48, level: 0.16, fade: 4 },
  wary: { seconds: 320 / 11, level: 0.3, fade: 1.5 }, // someone is coming
  bolt: { seconds: 25.6, level: 0.22, fade: 0.6 }, // birds and animals take flight
  battle: { seconds: 32, level: 0.35, fade: 0.4, tune: 'fight' },
  fierce: { seconds: 32, level: 0.4, fade: 1, tune: 'fight' }, // a fight you're losing, or against more than one
  cornucopia: { seconds: 40, level: 0.36, fade: 1.5 },
  showtime: { seconds: 240 / 7, level: 0.26, fade: 1 }, // the victor's interview
};

// The recorded sound effects, in sound/effects: how many takes each file holds, how long each is, and how loud. tools/sound/effects.py makes
// them, and prints these. SFX in js/audio.js plays them.
const EFFECTS = {
  grass: { takes: 6, seconds: 0.6, level: 0.65 },
  forest: { takes: 6, seconds: 0.6, level: 0.53 },
  rock: { takes: 6, seconds: 0.6, level: 0.69 },
  mud: { takes: 6, seconds: 0.6, level: 0.40 },
  water: { takes: 6, seconds: 0.8, level: 0.56 },
  step: { takes: 6, seconds: 0.6, level: 1.01 }, // someone out of sight
  plunge: { takes: 2, seconds: 2.4, level: 0.90 },
  dripping: { takes: 2, seconds: 2.6, level: 0.36 },
  swing: { takes: 5, seconds: 0.5, level: 0.32 },
  slash: { takes: 5, seconds: 0.7, level: 0.75 },
  thud: { takes: 4, seconds: 0.6, level: 1.24 },
  parry: { takes: 4, seconds: 1.1, level: 0.99 },
  block: { takes: 4, seconds: 0.7, level: 0.73 },
  bow: { takes: 3, seconds: 0.7, level: 0.52 },
  stuck: { takes: 4, seconds: 0.6, level: 0.77 },
  chop: { takes: 5, seconds: 0.6, level: 0.50 },
  breath: { takes: 4, seconds: 0.5, level: 0.10 },
  flock: { takes: 3, seconds: 4.2, level: 0.40 },
  flutter: { takes: 2, seconds: 1.2, level: 0.30 },
  cannon: { takes: 3, seconds: 5.5, level: 0.99 },
  // the audience at the interview, by tools/sound/crowd.py
  'crowd-laugh': { takes: 1, seconds: 3.4, level: 0.49 },
  'crowd-cheer': { takes: 1, seconds: 4.8, level: 0.46 },
  'crowd-weep': { takes: 1, seconds: 2.4, level: 0.27 },
  'crowd-gasp': { takes: 1, seconds: 3, level: 0.32 },
  'crowd-applause': { takes: 1, seconds: 6.6, level: 0.27 },
};
