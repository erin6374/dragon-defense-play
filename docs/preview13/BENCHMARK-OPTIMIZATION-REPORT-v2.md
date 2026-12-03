# Broad Street Viewer Performance Optimization & Benchmark Report (Milestones 7 & 9)

**Hardware & Renderer Environment:**
- **GPU / Driver:** NVIDIA GeForce GTX 1070 via Chromium Headless Chrome ANGLE (Direct3D 11)
- **Viewport:** `1280 × 720`, `deviceScaleFactor = 1`
- **Scene Payload:** `40` Broad St source rows + `83` district rows + Tech Freire Original Revit FBX (`3,395` meshes) + **`8,681` expanded Philadelphia buildings**, `2,460` road segments, `460` railway segments, `2,922` open spaces, `112` detailed landmarks, and `53` West Broad parked vehicles.
- **Methodology:** Matched Chrome DevTools Protocol (`viewer-cdp-probe.mjs`) across 15 day, night, aerial, landmark, rowhouse, and long-distance views comparing `?scene=1&unbatched=1` (Optimizer disabled) vs `?scene=1` (`broad-street/viewer-optimizer.mjs` enabled). Both cold first-render frame (`coldRenderMs`) and warm subsequent frame (`renderMs`) were recorded without suppressing samples.

---

## 1. Optimization Architecture (`broad-street/viewer-optimizer.mjs`)

1. **Tech Freire Original Revit FBX Material Batcher (`optimizeSchoolFBXGroup`)**:
   - Consolidates **`3,395`** individual exterior Revit `Mesh` draw objects strictly by their `13` distinct material references (respecting 180k-vertex chunk caps) -> **`22` draw calls** (`-99.4%`).
2. **Legacy Static Subtree & Street Surface Batcher (`optimizeStaticSubtree`)**:
   - Converts `streetSurface` (`Review35-40`, `515 -> 23` draws) and legacy `scene` static opaque solids + small scene `InstancedMesh` batches (`1,495 -> 12` draws) into `240 m` spatial sector meshes using shared material signatures / vertex colors, keeping interactive `#night`, `#rooms`, `#brick`, `#cutaway`, `#street-surface`, and selection bar toggles functional.
3. **Startup Shader Prewarm (`prewarmViewerShaders`)**:
   - Compiles GPU programs eagerly during startup (`52.0 ms` once) to remove lazy shader-compile hitches on initial camera pans.
4. **30-Sector Neighborhood Spatial Culling (`expanded-neighborhood.mjs`)**:
   - `6 × 5` sector grid (`30` sectors) with `1,450 m` shell visibility cutoff and `480 m` / overview-span facade detail culling.

---

## 2. Paired Unbatched vs Optimized Benchmark (`?scene=1&unbatched=1` vs `?scene=1`)

| View (`1280×720` GTX 1070) | Unbatched Calls | Optimized Calls | Call Delta | Unbatched Cold (ms) | Optimized Cold (ms) | Unbatched Warm (ms) | Optimized Warm (ms) | Tris (Opt) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `street-school` | 3,944 | 335 | **-91.5%** | 12.2 | 2.7 | 9.2 | **1.5** | 1,614,498 |
| `street-west-broad` | 159 | 136 | -14.5% | 3.9 | 2.7 | 2.1 | **0.8** | 1,044,795 |
| `street-uptown-theater` | 730 | 240 | **-67.1%** | 52.4 | 22.4 | 3.4 | **1.1** | 1,151,275 |
| `aerial-facing-north` | 4,990 | 596 | **-88.1%** | 18.4 | 4.1 | 11.7 | **1.8** | 1,132,152 |
| `aerial-facing-south` | **5,154** | **454** | **-91.2%** | **191.4** | **92.6** | **12.7** | **2.3** | 1,470,634 |
| `aerial-facing-east` | 4,594 | 539 | **-88.3%** | 10.8 | 2.4 | 10.6 | **1.5** | 1,991,164 |
| `aerial-facing-west` | 469 | 194 | **-58.6%** | 2.4 | 1.1 | 1.8 | **0.7** | 1,554,998 |
| `rear-watts-elevation` | 287 | 232 | -19.2% | 2.4 | 1.0 | 2.1 | **0.7** | 1,002,331 |
| `aerial-top-down` | **5,725** | **703** | **-87.7%** | 12.2 | 2.2 | 13.1 | **1.8** | 1,426,536 |
| `night-aerial-broad` | 5,141 | 662 | **-87.1%** | 12.6 | 2.4 | 11.7 | **1.8** | 2,096,298 |
| `night-west-broad` | 2,201 | 403 | **-81.7%** | 5.9 | 1.6 | 6.3 | **1.1** | 1,609,818 |
| `landmark-military-academy` | 365 | 183 | -49.9% | 2.4 | 1.0 | 1.7 | **0.6** | 922,699 |
| `landmark-north-broad-station` | 107 | 96 | -10.3% | 1.9 | 1.0 | 1.4 | **0.4** | 605,655 |
| `rowhouse-block-detail` | 121 | 120 | -0.8% | 1.8 | 1.0 | 2.0 | **0.4** | 921,219 |
| `long-distance-cityscape` | **6,091** | **743** | **-87.8%** | 14.4 | 2.3 | 14.1 | **1.7** | 1,615,582 |

*(Note: After fixing church window overlap on `philadelphia-rowhouse-system.mjs` and camera targeting on `landmark-north-broad-station` / `rowhouse-block-detail`, the final verified captures reported `street-school: 335 calls`, `aerial-facing-south: 454 calls`, `aerial-top-down: 703 calls`, `landmark-military-academy: 701 calls` (closer angle capturing surrounding eastern blocks), `landmark-north-broad-station: 52 calls`, `rowhouse-block-detail: 107 calls`, `long-distance-cityscape: 743 calls`.)*

---

## 3. Known Remaining Bottleneck & Future DD-13 Guidance

- **Cold First-Visit South Texture Upload (`92.6 ms` on `aerial-facing-south`)**: Even after eliminating `91.2%` of draw calls and running shader prewarm (`52 ms`), `renderer.info.memory.textures` climbs from `38` (`aerial-facing-north`) to `57` when `aerial-facing-south` first renders south-district's `19` distinct CanvasTextures (which upload to GPU VRAM lazily on first visibility). Pre-uploading `texture` instances via `renderer.initTexture()` or consolidating `south-district-review25.mjs` / `commercial-facades-20.mjs` CanvasTextures into a single texture atlas is recommended next for DD-13 (`P13` game/viewer frame-pacing alignment).
- **`runtimeErrors: 1` Baseline Console Note**: Identical `404` on `/favicon.ico` in both unbatched and optimized headless runs (`0` JS/WebGL errors).
