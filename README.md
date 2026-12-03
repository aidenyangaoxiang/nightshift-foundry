# Nightshift Foundry

An original pixel-art, top-down roguelite shooter. Take control of a night-shift repair robot, fight through two themed chapters, and shut down the central reactor.

![Nightshift Foundry gameplay showing the player robot, a combat room, and the mission HUD](docs/gameplay.jpg)

## Play

[Play the hosted version](https://nightshift-foundry.prime-loach-9536.chatgpt.site) with a ChatGPT account that has access to the private site. To play offline, clone or download this repository and open `index.html` in a desktop browser. The game uses Canvas and Web Audio and runs without a build step or package installation.

| Action | Control |
| --- | --- |
| Move | WASD |
| Aim and fire | Mouse and left mouse button |
| Dash | Space |
| Pick up items, open containers, and enter doors | E |
| Open or close the backpack | B |
| Switch weapons | 1–4 |
| Pause | Esc |

## Chapters and combat

Choose your first theme or let the game pick it. Each run takes you through **two chapters of three combat rooms each**. The second chapter is randomly chosen from the remaining themes. Clear all six rooms to reach the central reactor boss.

There are **21 chapter themes and 63 combat rooms**. Each chapter has its own enemy roster, and its three rooms vary the cover and terrain layout. Enemy types and spawn positions are rerolled within the chapter's roster.

| Chapter | Combat rooms | Example enemies |
| --- | --- | --- |
| Abandoned Metro | Sealed Platform, Rat Tunnel, Track Control Room | Tunnel Rats, Iron-Shell Roaches |
| Orbital Observatory | Docking Bay, Star Chart Corridor, Ion Observatory | Stardust Eyes, Void Tendrils |
| Maintenance Depot | Service Apron, Spare Parts Store, Automated Maintenance Hall | Wrench Droids, Heavy Tread Units |

The six rooms have **10, 15, 20, 25, 30, and 35 enemies** respectively, split into waves. Later rooms have tougher, faster enemies and more elite variants. After each room, choose one of three upgrades for the current run. Gift drops can provide repairs, extra health, a shield, or a weapon.

The four-slot backpack stores weapons for the current run. A pickup immediately equips the new weapon. If your backpack is full, the weapon you were holding stays on the floor as a pickup.

### Terrain hazards

Hazards change position between rooms and leave a safe route around them. Jungle swamps and desert quicksand slow movement, Arctic thin ice keeps you sliding after you release the controls, and lava deals damage while you stand in it. Tomb traps and electrified rails warn you before activating. Conveyor belts, wind, and escaping air push you in their marked direction.

## Heroes and progression

The home screen shows **nine playable robots**, each with a portrait, base stats, and a starting weapon. The maintenance robot is available immediately. Spend gold to unlock the other robots and level up each unlocked hero independently.

| New level | Gold cost | Bonus gained |
| --- | ---: | --- |
| 2 | 6 | +1 maximum HP |
| 3 | 10 | +10% weapon damage |
| 4 | 16 | 12% shorter dash cooldown |
| 5 | 24 | +1 maximum HP and another 10% weapon damage |

At level 5, the cumulative bonuses are **+2 maximum HP, +20% weapon damage, and a 12% shorter dash cooldown**.

- Earn **1 gold for every 3 enemies defeated** across runs.
- A successful shot drops **1 silver**. Move close to collect it before leaving the room.
- Exchange **50 silver for 1 gold** on the home screen.

Your collected currency, hero unlocks, hero levels, and selected hero are saved in your current browser.

## License

The source code and original procedural game art are available under the [MIT License](LICENSE).
