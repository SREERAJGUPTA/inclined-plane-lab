# Inclined Plane Lab

Sakura Atelier · The Mechanics Workshop

Reshape a 3D ramp, pull the same load through matched height datums and compare the readings with a direct lift. The three learning paths use the same apparatus and notebook.

## Open the production build

Extract the complete folder. From the folder containing `dist`, run either local server. Open http://127.0.0.1:8000/ and leave the server window running.

**Python**

```sh
python3 -m http.server --bind 127.0.0.1 --directory dist 8000
```

**Windows with the Python launcher**

```powershell
py -m http.server --bind 127.0.0.1 --directory dist 8000
```

**Node.js**

```sh
node scripts/serve.mjs --port=8000
```

The production folder includes all runtime assets. Browser-cached offline use becomes available after **Ready offline** appears in the footer. Keep the same URL and browser profile to retain the notebook. The local server can also serve the downloaded files on a computer with no internet connection.

## A first class run

1. Start on the **Bench**. Keep **Lock height** selected and drag the brass foot. The horizontal run field and slider offer keyboard and touch alternatives.
2. Predict whether the slope will need more, the same, or less effort than a direct lift. Start the trial and drag the spring balance or use the progress control.
3. Inspect **Forces** to see the directions and magnitudes. Record your reading in **Review**.
4. Open **Same height** for the linked 60 N comparison. Predict and reveal, scrub the routes together, then test the 18 N design challenge using both surfaces.
5. Try the two angle presets in **Release Lab**. Reset between trials and use the position and speed charts to distinguish static equilibrium from sliding.
6. Use **Notebook** for saved trials, graph points, CSV, the one-screen summary, and the printable practical. Use the screen icon for projection mode and **Display settings** to select a graphics tier or reduce decorative motion.

The opening film is available below the 3D bench. **Skip opening** and Escape return to the live apparatus. The **2D** button and the automatic WebGL fallback provide the measurement workflow in an interactive diagram.

## Edit and rebuild

Use Node.js 22.18+ with npm. From the top-level project folder:

```sh
npm ci
npm test
npm run dev
```

Create a new production output and its precache manifest:

```sh
npm run build
```

The source lives in `src`. Physics and geometry live in `physics.ts` and `rig.ts`. The Three.js apparatus and instrument live under `src/scene`. Curriculum text lives in `content.ts`. The test suite runs independently of the graphics.

## Host on GitHub Pages

The supplied `dist` uses a relative base. For a new Pages repository, copy the **contents** of `dist` to the publishing directory, including `.nojekyll`, `index.html`, `sw.js`, and `assets`. Commit and push. In **Settings → Pages**, choose **Deploy from a branch** and select the branch and root or `/docs` directory that contains `index.html`. The URL uses the repository’s exact case. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

Use `LAB_BASE` when the build should target a specific absolute subpath.

```sh
LAB_BASE=/Inclined-Plane-Lab/ npm run build
node scripts/serve.mjs --base=/Inclined-Plane-Lab/ --port=8000
```

```powershell
$env:LAB_BASE = "/Inclined-Plane-Lab/"
npm run build
node scripts/serve.mjs --base=/Inclined-Plane-Lab/ --port=8000
```

Open http://127.0.0.1:8000/Inclined-Plane-Lab/ for that subpath check.

## Included references

- [Curriculum and teaching notes](CURRICULUM.md)
- [Verification report](VERIFICATION.md)
- [Asset credits](ASSETS.md)
