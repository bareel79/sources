# Medieval Life — Artificial Life v0

Walkable medieval town prototype with autonomous NPCs (Creatures/Norns-inspired drives, perception, action selection, and durable solution memory). Observe only — no player avatar, combat, or quests.

## Stack

- Vite + TypeScript
- Three.js

## Run

From this folder:

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

Click **Entrer dans la ville**, then use:

| Control | Action |
|--------|--------|
| Mouse | Look (pointer lock) |
| `WASD` / arrows | Walk |
| `Space` / `Shift` | Fly up / down |
| `Esc` | Release pointer |

## What’s in v0

- Compact town: plaza, fountain, cobbled street, half-timber bakery & blacksmith with hanging signs, market stalls, church, castle on a hill, cart, chickens
- Occupations: baker, blacksmith, merchant, cart driver, townsfolk
- Internal drives (hunger, fatigue, sociability, work need) → action selection
- Solution memory + imitation / teaching between NPCs
- Light stall economy (stocks deplete and refill through NPC behavior)

## Build

```bash
npm run build
npm run preview
```
