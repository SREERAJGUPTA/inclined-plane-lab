# Inclined Plane Lab verification

Release 1.0.0 · 28 November 2026

## Physics benchmarks

Independent expected values are asserted by the eight-test Node suite. Run `npm test` from the project folder. Output is included in `evidence/physics-checks.txt`.

| Case | Effort | Full travel | Useful work |
| --- | ---: | ---: | ---: |
| Direct lift, 60 N through 0.30 m | 60 N | 0.30 m | 18 J |
| Short ideal ramp | 30 N | 0.60 m | 18 J |
| Medium ideal ramp | 15 N | 1.20 m | 18 J |
| Long ideal ramp | 10 N | 1.80 m | 18 J |

At 1.20 m with μₖ = 0.20, the model gives **58.09 N** normal, **26.62 N** steady pull, **31.94 J** input, **18.00 J** useful work, **13.94 J** dissipation, **2.25** MA and **56.35%** efficiency. The live scale rounds by its least count.

The rough crate at 20° stays at rest under static friction. At 30° it slides, with **−2.3563 m/s²** signed acceleration. The analytic threshold is **26.5651°** and the modeled travel is **1.20 m** in **1.0092 s** before impact. Gravitational work equals pre-impact kinetic energy plus dissipation.

The design challenge accepts the ideal 1.20 m board at 15 N. The same board needs 32.43 N with the rough sliding crate. The longest permitted rough board, 1.30 m, still needs 31.36 N.

## Browser and package evidence

Screenshots and test traces in `evidence/` are from the production app at the case-sensitive test subpath `/Inclined-Plane-Lab/`. Chapter and syllabus scope are documented in [Curriculum and teaching notes](CURRICULUM.md).

| Check | Observed result |
| --- | --- |
| 3D foot drag and fixed-length edit | The rendered top datum stayed at (0.8900, 0.5370, 0.0350) m while the payload's start contact moved along the bench. The start centre of mass stayed at 0.3440 m. Editing 23° in Fixed Length preserved the 1.70 m board. |
| Physical instrument and contact | The grip-to-hitch line matched the ramp tangent. Cart wheel rotation changed by −12.7659 rad over 0.60 m while its centre rose 0.15 m. |
| View changes and calibration | The live 3D pull reached 34%. The 2D switch and a learning-path switch preserved the trial and progress. With +0.40 N offset and 0.50 N least count, the 26.62 N model force displayed 27.0 N. A 120 N vertical lift displayed over range. |
| WebGL-disabled and recovery | A keyboard-only run completed in the diagram. Invalid run entry produced a range message, the 18 N restricted trial stayed in Build, and a simulated storage quota failure preserved the record for CSV export. |
| Exact force view | SVG values and components matched the physics. Weight was vertical. Normal and effort were orthogonal. Sliding friction opposed the pull. |
| Linked progress and design | The four effort readings were 60, 30, 15 and 10 N. Every route had 9 J input at 50% travel and 18 J at completion. The 18 N test accepted the ideal 1.20 m board and rejected the rough 1.30 m board. |
| Unforced release | The 20° rough case stayed at rest. The 30° case recorded 1.20 m travel, 2.38 m/s final pre-impact speed and −2.36 m/s² signed acceleration. |
| Notebook and export | Two records saved. Both appeared in the CSV, with 36 instrument, motion and setup columns. The teacher practical printed to one A4 page and was visually checked. |
| Offline and subpath | Production loaded at the Pages-style subpath. After precaching, all four sections and the lazy 3D scene loaded with networking disabled. Two records survived a browser restart with the HTTP server stopped. The relative and explicit-base builds both passed static preflight. |
| Mobile layout and touch | In the 390 × 844 touch emulation, dragging moved the foot and preserved the top datum. Vertical page scroll stayed at 0 and there was no horizontal overflow. Reduced motion hid the cinematic control. |

## Graphics performance

Test environment: Linux x86-64 on an AMD EPYC 9V74 host, with 9 logical processors reported to Headless Chromium 158.0.8127.0. WebGL used ANGLE/Vulkan SwiftShader software rendering. Desktop viewport was 1440 × 1024 CSS pixels at DPR 1. Mobile touch and reduced motion were emulated at 390 × 844 at DPR 2. Timings are browser animation-frame intervals observed during interaction, including rendering and scheduling.

| Active sample | Frames sampled | Median interval | 95th percentile |
| --- | ---: | ---: | ---: |
| Studio, around the ramp-foot drag | 63 | 400.0 ms | 750.0 ms |
| Lite, around the spring-balance drag | 35 | 316.8 ms | 899.9 ms |

The software-rendered session ran far below the 60 fps target. Hardware-accelerated frame timing on a physical school laptop, native phone touch and classroom projection remain pending. The exact 2D diagram provides the complete trial workflow. Browser cache update across two different releases also remains pending. The offline and restart results above used the delivered revision.

## Evidence files

| File | Contents |
| --- | --- |
| `01-workshop.png` | Interactive 3D bench with the height lock and local workshop |
| `02-opening.png` | Deck-level close-up of the crate and spring balance |
| `03-ramp-transformation.png` | Extended ramp, original slope trace and force–travel comparison |
| `04-exact-forces.png` | Calibrated 27.0 N indicated reading alongside true force arrows |
| `05-same-height.png` | Four ideal routes at the common finish |
| `06-mobile.png` | 390-pixel touch layout and in-scene foot control |
| `Teacher-Practical.pdf` | One-page practical printed from the release |
| `browser-checks.json` | Captured setup, forces, frame timings, offline and interaction results |
| `physics-checks.txt` | Independent model test output |
| `static-preflight.json` and `explicit-base-preflight.json` | Production asset and subpath checks |
| `fallback-checks.json` | Keyboard, invalid setup, Force Limit and failure recovery in the exact diagram |
