# Dragon Defense — Consolidated Visual Showcase Launcher (`work/preview13-consolidated-showcase`)

> **Experimental Visual Showcase Package** — Separate from `staging/preview13-c02`, `work/preview13-visual-world` (T04.4), and `work/preview13-performance` (PERF01).

## One-Click Launch (Windows)

Double-click **`LAUNCH-SHOWCASE.bat`** (or run from PowerShell):

```powershell
.\showcase\launch-showcase.ps1
```

This starts a local HTTP server bound strictly to `127.0.0.1` on an available ephemeral port and opens the game in your default browser with the full consolidated showcase stack enabled:

- `c02=1&t01=1` — Integrated Tech Freire & North Broad destruction baseline
- `expansion3=1` — 8,681-building calibrated Expansion III Philadelphia neighborhood + horizon depth
- `disasterRealism=1` — Volumetric meteor heat wakes, dust shockwaves, scorched smoke plumes & glow
- `urbanLifeRealism=1` — Proportioned vehicles, PPD/PFD emergency response, SEPTA shelters, hydrants, USPS boxes & pooled halos

### Optional Launch Flags

```powershell
.\showcase\launch-showcase.ps1 -Quality cinematic -Wave 14
.\showcase\launch-showcase.ps1 -Quality mobile
```

## Controls Reference (Real Input)

- **Fly:** `W` / `A` / `S` / `D` or Arrow Keys
- **Flight Burst:** `Shift`
- **Fireball / Aim:** `Space` or Left Click (drag cursor to aim)
- **Wing Gale:** Hold `E` or Left Click
- **Gas Cloud:** `F` or Right Click
- **Pause / Resume:** `P`
- **Performance Overlay:** `F3`
