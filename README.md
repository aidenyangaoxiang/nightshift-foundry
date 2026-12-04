# Nightshift Foundry

An original pixel-art, top-down roguelite shooter. Take control of a repair robot, unlock themed chapters, and work your way to the central reactor.

![Nightshift Foundry cover art showing a repair robot facing a giant reactor arm](docs/cover.png)

## Play

[Play online on GitHub Pages](https://aidenyangaoxiang.github.io/nightshift-foundry/). The same page works in desktop and mobile browsers. No account or installation is needed. To play offline, clone or download this repository and open `index.html` in a browser. The game uses Canvas and Web Audio and runs without a build step or package installation.

| Action | Control |
| --- | --- |
| Move | WASD |
| Aim and fire | Mouse and left mouse button |
| Dash | Space |
| Pick up items, open containers, and enter doors | E |
| Use the selected quick supply | Q |
| Activate the equipped skill | F |
| Open or close the backpack | B |
| Switch weapons | 1–6 |
| Pause, then save and return to the office | Esc |

On a touchscreen, use the left stick to move. Drag the right stick to aim and fire, and release it to stop firing. Tap the action buttons to dash, interact, use a supply or skill, open the backpack, or pause. Combat fills the available screen and opens with a landscape layout. The game requests full screen and landscape when the browser supports those features. Mobile catalogs use on-screen page buttons. Saves stay in the browser and on the device where you play.

## Offline LAN co-op

Connect up to four players to the same local network. The host computer needs Node.js 18 or later. Start the game server with `Start LAN.command` on macOS, `Start LAN.cmd` on Windows, or `node lan-server.mjs` from this folder. The server serves the game files locally and has no package dependencies.

1. On the host computer, open `http://localhost:4310` and choose **局域网联机** in the office.
2. Create a room. Share the LAN address shown in the lobby and its six-digit room code.
3. Other players open the LAN address in their browsers and use the room code to join. The host selects the route and confirms room transitions and module choices.

Keep the server and the host's game tab open while playing. Each guest controls a separate robot and can move, aim, shoot, dash, and interact with nearby items. Co-op runs use temporary progress and keep each player's solo save in their own browser. The public GitHub Pages link serves single-player play. Use the address from your local host for co-op.

## Chapters and combat

Start in **Maintenance Depot**. Clear all combat rooms in a chapter to unlock the next one for free. You can replay any unlocked chapter from the office. The final chapter leads to the central reactor boss.

You can buy access to any locked chapter directly from the map selection screen. The second chapter costs 88 gold, and the price increases by 12 gold at each subsequent campaign position. The chapter clear count only reflects completed missions. The same illustrated map dossier appears when you first unlock a chapter through a clear or a purchase.

There are **21 chapter themes and 84 combat rooms**, plus the central reactor arena. Chapters get longer as you progress. Rooms within a chapter use different cover and terrain layouts, and normal enemy types and spawn positions are rerolled within the chapter's roster.

| Chapters | Combat rooms per chapter | Waves per room |
| --- | ---: | --- |
| 1–7 | 3 | 2, 2, 3 |
| 8–14 | 4 | 2, 3, 3, 4 |
| 15–21 | 5 | 3, 3, 4, 4, 5 |

| Chapter | Example combat rooms | Example enemies |
| --- | --- | --- |
| Abandoned Metro | Sealed Platform, Rat Tunnel, Track Control Room | Tunnel Rats, Iron-Shell Roaches |
| Orbital Observatory | Docking Bay, Star Chart Corridor, Ion Observatory | Stardust Eyes, Void Tendrils |
| Maintenance Depot | Service Apron, Spare Parts Store, Automated Maintenance Hall | Wrench Droids, Heavy Tread Units |

The first chapter has 10, 15, and 20 enemies in its three rooms. Later chapters and rooms bring larger groups and more elite variants. Each chapter has a miniboss partway through and a major boss in the final wave. Watch for attack warnings and use the bestiary to learn each enemy's movement and attacks. After each combat room, choose one of three upgrades for the current mission. Gift drops can provide repairs, extra health, a shield, or a weapon.

### Weapons and loadouts

The armory keeps weapons permanently after you pick them up in a mission or buy them with gold at home. Both pickups and shop purchases show an illustrated weapon dossier when they add a weapon to your armory for the first time. Each of the 21 chapters has a signature weapon. Unlocking a chapter also opens its weapon in the shop. Unlocking a hero adds that hero’s starting weapon to your armory.

Owned weapons can be upgraded individually in the permanent armory. The armory shows their current stats and previews the next upgrade. The bonuses below are relative to level 1 and carry over to any hero or chapter that uses the weapon.

| New weapon level | Gold cost | Damage bonus | Time between shots |
| --- | ---: | ---: | ---: |
| 2 | 5 | +10% | Base |
| 3 | 9 | +20% | −4% |
| 4 | 14 | +30% | −8% |
| 5 | 20 | +40% | −12% |

Before entering each combat room, pick up to four, five, or six weapons based on hero level. During combat, use the backpack or keys 1–6 to switch between them.

### Terrain hazards

Hazards change position between rooms and leave a safe route around them. Jungle swamps and desert quicksand slow movement, Arctic thin ice keeps you sliding after you release the controls, and lava deals damage while you stand in it. Tomb traps and electrified rails warn you before activating. Conveyor belts, wind, and escaping air push you in their marked direction.

## Maintenance office

The home screen is the maintenance office. The left door opens the hero gallery, the top door opens the monster bestiary, the bottom door opens the permanent armory, and the right door starts a challenge. Browse the full bestiary or filter it by theme. Entries stay gray until you encounter their enemy in combat. Your first encounter with each enemy and first unlock of each hero show illustrated reveal cards. Combat pauses while a reveal is open. The armory and pre-room loadout display pixel previews of the corresponding weapons. The office, each of the 21 map themes, and the reactor boss have distinct synthesized music loops. Music and sound effects have independent controls. Walking and selecting interface controls produce brief synthesized sound effects.

### Supply shop

Use the amber terminal in the office to buy supplies with gold. Select a quick supply in the shop and press **Q** to use one. You can switch to a different quick supply in the backpack during a run. Each item has its own stock, and unused items carry over between runs.

| Supply | Gold | Effect |
| --- | ---: | --- |
| Repair Pack | 4 | Restore up to 3 HP |
| Heavy Repair Pack | 7 | Restore up to 5 HP |
| Emergency Armor Plate | 6 | Absorb the next hit |
| Dash Coolant | 6 | Ready the dash immediately and halve its cooldown for 8 seconds |

Each skill is a permanent unlock. Equip one at the shop before starting a run, then press **F** to activate it. Resuming a saved run keeps its equipped skill, timers, and quick supply selection. Any supplies you buy before resuming are available immediately.

| Skill | Gold | Effect | Cooldown |
| --- | ---: | --- | ---: |
| Emergency Shield | 14 | Absorb the next hit | 22 s |
| Phase Dodge | 18 | Become invulnerable for 1.5 seconds | 24 s |
| Shock Pulse | 20 | Deal 42 damage within 104 pixels to enemies in line of sight | 18 s |
| Cryo Field | 22 | Slow normal enemies in line of sight within 125 pixels for 4 seconds | 18 s |
| Fire Control Overclock | 24 | Reduce time between shots by 30% for 5 seconds | 24 s |
| Rail Volley | 26 | Fire 3 shots that deal 25 damage each and penetrate up to 2 additional targets | 20 s |

## Heroes and progression

The home screen shows **21 playable robots, one for each chapter theme**, each with a portrait, base stats, and a starting weapon. The maintenance robot is available immediately. Spend gold to unlock the other robots and level up each unlocked hero independently.

All hero portraits and levels 2–5 stay visible, with locked heroes and unearned levels shown in grayscale. Each hero has a terrain advantage in their own theme, even at level 1. For example, the jungle specialist loses less speed in swamps, the volcanic specialist takes one HP of lava damage instead of two, and the Arctic specialist turns and stops faster on ice. All unlocked heroes remain playable in other themes.

| New level | Gold cost | Bonus gained |
| --- | ---: | --- |
| 2 | 6 | +1 maximum HP |
| 3 | 10 | +10% weapon damage and a fifth backpack slot |
| 4 | 16 | 12% shorter dash cooldown |
| 5 | 24 | +1 maximum HP, another 10% weapon damage, and a sixth backpack slot |

At level 5, the cumulative bonuses are **+2 maximum HP, +20% weapon damage, and a 12% shorter dash cooldown**.

- Earn **1 gold for every 3 enemies defeated** across runs.
- A successful shot drops **1 silver**. Move close to collect it before leaving the room.
- Exchange **50 silver for 1 gold** on the home screen.

Your collected currency, hero unlocks, hero levels, selected hero, chapter progress, armory (including weapon levels), and supplies are saved in your current browser. During a run, press Esc and choose **Save and return to the office**. Use **Resume shift** in the office to continue the same room and wave with your health, enemies, and gear intact. The game also autosaves during play and when the page closes or goes into the background. Previous-version run saves still open at their recorded room checkpoint. Starting a new run replaces the current run save.

## License

The source code and original procedural game art are available under the [MIT License](LICENSE).

The bundled ZCOOL QingKe HuangYou display font is licensed under the SIL Open Font License 1.1. The license text is included in `index.html`.
