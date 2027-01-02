# Glossary

The words the game, its code and its docs use. The world uses Hunger Games terms, because they are the ones people remember. The tributes themselves are original: no names or characters from the books or films.

The code uses the same words. Runs saved before it did are translated when they load (`inTodaysWords` in `js/run.js`).

| Term | Meaning |
| --- | --- |
| **The Games** | One playthrough, from the gong to the last tribute standing. |
| **Difficulty** | How hard the Games are: easy, medium, hard or extra hard. Each is a **mode** in code, with what it **sets**. |
| **Tribute** | Anyone competing, you included. A **rival** is any tribute but you. |
| **District** | Where a tribute is from. There are twelve, with two tributes each. |
| **Partner** | The rival from your own district: Linnet if you play as a boy, Tobin if you play as a girl. Never strikes first until few are left. |
| **Meeting place** | The pond where you and your partner agreed to meet. |
| **Cornucopia** | The horn of weapons and supplies at the centre, where everyone starts. |
| **The lake** | What surrounds the Cornucopia in some Games, with the **island** in it and the **shore** outside. The five others are ponds. |
| **The river** | Deep water that winds through the forest into its pond. People **swim** it, or go round. |
| **Beam** | One of eight narrow bridges to the island. Your **lean** on one is how close you are to falling in. |
| **The bloodbath** | The first minute, when about a third of the field dies. |
| **Careers, the Career pack** | The six trained volunteers who hunt together until eight are left. |
| **The Careers' supplies** | What the Careers pile up at the Cornucopia after the bloodbath, and live off. In code, the **hoard**, and each thing in it one of its **goods**. Whoever stays with it by day is the **guard**. |
| **Holding the Cornucopia** | Having the pile, and being known to. The Careers do until they fall apart, and then whoever **takes it over**. In code, its **holders**. To **put by** is to leave something of yours on the pile. |
| **Loner** | A hunter outside the Career pack. |
| **Band** | Two or three rivals who stay together, usually from one district. |
| **Pack** | In code, any group that moves as one: the Careers or a band. To the player, what you carry. |
| **Ally, pact** | The one rival who has agreed to stay with you, and that agreement. Its strength is **loyalty**. |
| **Debt** | What a tribute owes whoever spared, fed or saved them. It is paid back once. In code, `t.debt`, and whoever is loyal enough **honours** it. |
| **Gamemakers** | The people running the Games. They close ground and release wolves when it gets quiet. |
| **Staged fight** | Two sides of rivals the Gamemakers **drive** into each other near you, when you've had a calm spell. |
| **Arena** | The ground the Games are held on: the **Wilds**, the **Badlands** or the **Clock**. In code, what it is made of is its recipe, `arena.site`. |
| **Land** | One of the kinds of ground an arena is made of, such as the forest or the marsh. In code, its traits are in `BIOMES`, and rules ask for a trait, not for a land by name. |
| **Shade** | In the Badlands, where the heat of noon doesn't reach: under a tree, in the cave or a shelter, or close by a crag or rock. Whoever is out of it then is **baking** in code. |
| **Spring** | To the player, a pond in the Badlands. There are three. |
| **Hour** | In the Clock, what the Gamemakers send over one wedge when the **bell** tolls, and which passes again. In code it is a zone that is `passing`, `arena.hour`. Ground it is on is **struck**, not closed. |
| **Pool** | To the player, a pond in the Clock. It is full for a while after its hour, and **drained** after that. |
| **Zone** | One of ten pieces of ground, far or near, that the Gamemakers can close for good, with fire, poison, frost or Brindles. Ground is **taken** once they have reached it, and **deadly** if it is fire or poison. |
| **Brindles** | Striped beasts that keep a far zone for themselves. A collar turns them back at its edge. |
| **Frost** | Cold that takes a far zone. It builds up in whoever is there, and a hide cloak keeps most of it out. |
| **Bait** | The weapon the Gamemakers drop on ground that can still be entered, the Brindles' or the frost, to tempt people in. |
| **Crag** | A slab of bare rock standing above the land, which anyone can climb. Its edge is the **rim** in code. |
| **Double crag** | Two crags, one on the other. The walkway round the upper one is the **ledge**. In code, each half is a crag with its **tier**. |
| **Hill** | A broad rise that anyone walks up. How far up someone is, from 0 to 1, is its **rise** in code. |
| **High ground** | Standing higher than whoever you fight, on a hill or a crag. |
| **Hurdle** | In code, a row of pieces to jump over: a broken wall, great fallen tree, low wall, fallen column or log. To the player, its own name. A **long** one costs seconds to go round. |
| **Sighting** | Where you last made out someone, or smoke, from a crag. Your map keeps it for a while. |
| **Leap** | In code, any move through the air or over a crag's edge: a jump, a climb's last heave, letting yourself down, a fall. |
| **Signs** | What you can notice in the ten seconds before a zone closes. Never a message. |
| **Stay** | In code, the spot someone has been keeping to and the daylight they have spent around it. Too long a one is **hiding out**, and the Gamemakers end it. |
| **Favor** | How much the crowd likes a tribute. Bold play earns it, and it pays for gifts. |
| **Lull** | In code, how long since a tribute did anything worth watching. |
| **Ears** | In code, how well someone hears, from 1 to 5. **Hearing** to the player. |
| **Tracker jackers** | They nest in three trees. A nest that comes down is a **swarm**. |
| **Nightlock** | Poisonous berries, nearly black, on a few of the bushes. |
| **Mockingjay** | A bird that repeats sounds from where it sits. What it sings is an **echo**. |
| **Roost** | A tree with a flock of birds in it, another each day. The flock goes up when someone runs or fights beneath it. |
| **Trick** | The one rule each weapon bends. Fists **catch** (a parry disarms), a knife **slips** (a clean roll earns a riposte), a spear **keeps off** (it thrusts from behind a guard), an axe **hooks** (drags a guard down) a bow **pins** (a full draw holds them), a sword parries sooner, a trident **traps** (a parry disarms and holds), a sling's stones **lure** (they draw whoever hears them land) and a burning branch keeps beasts back. |
| **Ruse** | A way of catching people out: striking from a tree, from tall grass or by the water, a snare, or coming while they sleep. A rival who saw one of yours and lived is **wise** to it. |
| **Net** | Thrown over someone to hold them. Whoever is under one is **netted**, until time, a blade or a blow frees them. In code, whatever keeps someone on the spot **holds** them: a snare, an arrow, a net or a trident. |
| **Throwing knives** | A belt of three, thrown from the pack. In code, `throwknife`. |
| **Burning branch** | Lit at a campfire and held like a weapon until its **flame** runs out. In code, `branch`. |
| **Bait, in a fight** | In code, a **feint**: a hunter's slash held back to draw your guard, which then turns into a thrust or a hook. |
| **Down** | On the ground after a blow that should have killed: able to crawl, until someone finishes them or they get up. |
| **Hovercraft** | What takes the dead away, 40 seconds after they fall, or once the bloodbath's cannons sound. |
| **Mist** | The weather that hides people. Fog is the poison the Gamemakers send. |
| **Plot** | What the Gamemakers have planned for surprise Games, such as high water, the storm, the drought or first snow. Standard Games have none. |
| **Metal** | Weapons and things that draw lightning: blades, heads and iron tools, not wood, stone or bone. |
| **Footprints** | What walking on soft ground leaves. In code, `tracks`. |
| **Gift** | What a sponsor sends by parachute. |
| **Rare gift** | The one that falls to somebody every day on a golden parachute: body armor, night glasses, camouflage paint or binoculars. |
| **Starting plate** | Where a tribute stands for the countdown. Three still have a live **landmine** under them. A **plate** of body armor is something else. |
| **Feast** | The one time supplies are laid out again, when eight are left. |
| **Retry** | Going back to the day's dawn after dying, restarting, or leaving mid-day. |
| **True victory** | Winning without a single retry. |
| **Victor's interview** | What follows a victory: the host asks about what you did, and you choose what to say. In code, what it may ask about is a **topic**. |
| **Won over** | In code, how far the Capitol and the districts take to you at the interview is their **standing**. Past a mark they are won over, and which of them are decides how you are remembered. |
| **Still** | A picture of a moment in your Games, kept with your story and shown at the interview. |
| **Tutorial** | Lessons played in the arena under the real rules, outside the Games. Each **lesson** has **steps**, and a step is done once you have done what it teaches. There are eight: Attack, Moving and Hiding, Survival, Crafting, Items, Animals, Allies and Rivals, and Arena Dangers. |
| **Sparring partner** | The other tribute in a step of a tutorial: your partner, or a **stranger** when it's about someone who isn't. Either is away from where you are when a step has no use for them. They do what the step needs, and nobody there can die. |
| **Training Centre** | The hall you can visit before the Games, to see how everyone trains and talk to them. In code, the **hall**. Its **stations** each train one thing. |
| **Promise** | What comes of a talk in the Training Centre: an **ally**, someone who **owes you**, an **enemy**, or a **truce** or a **bluff** with the Careers. |
| **Private session** | The end of a visit to the Training Centre: you alone before the Gamemakers, who give you your score. The one shot at the Head Gamemaker's glass is the **dare**. |
| **Marked** | In code, that a Career saw you do well in the Training Centre, so that they all look farther for you. |
| **Prelude** | In code, what a visit to the Training Centre leaves behind for the arena: your promises, and whose skills you studied. |
| **Sworn** | In code, a stranger who promised in the Training Centre to be your ally. They wait at your pond on day 1. |
| **Feud** | In code, what an enemy you made in the Training Centre has with you: they come looking for you. |
