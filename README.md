# volt-coil-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kesunma41-dev/volt-coil-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kesunma41-dev/volt-coil-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOLT COIL** is an original offline desktop browser arcade interceptor built for [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) on make.fun. Pilot the V-01 Interceptor across an octagonal high-voltage capacitor arena, weave electrified Spark Dash lightning coils that sever enemy formations and convert incoming fire into homing Counter-Sparks, and graze enemy volleys inside your proximity risk ring to surge your score multiplier up to `x16.0`.

## Highlights

- **10-Second Rule, High-Skill Ceiling**: Thrust with `WASD` / `Arrow Keys`, aim & fire rapid Ion Bolts with the mouse, and trigger `SPACE` / `Right-Click` **Spark Dash** to leave live **Arc Coils** across the arena.
- **Risk-Reward Scoring System**: Skim enemy fire inside your dashed Graze Ring to build up to `x16.0` Risk Multiplier, charge `EMP NOVA [E]`, and drop high-value Surge Cores on point-blank and Arc-Sever kills.
- **Readable Escalation & Boss Encounters**: Escalating waves introduce Spindle Drones, telegraphing Rail Lancers, splitting Prism Weavers, front-shielded Bulwark Turrets, elite Storm Conduits, and multi-pylon Boss Wardens every third wave (`HEX-WARDEN KRONOS`, `SOLAR SOVEREIGN`, `OMEGA CONDUIT`).
- **Zero-Network Static Build & Synthesized WebAudio**: Pure HTML5 Canvas ES modules under `game/` with real-time WebAudio procedural SFX and bassline pulse—zero external assets, fonts, or network requests.

## Run it

Play locally in desktop Chrome:

```sh
node serve.ts
# Then open http://127.0.0.1:8080 in Chrome (or open game/index.html via any static server)
```

Build the competition deliverable (`game/`, `screenshots/`, and `dossier.json`) into `out/`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered in [Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000) on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
