# Dice Roller

[Open Dice Roller on your phone](https://rudrapatel3504.github.io/Magic-Dice/)

A single-die, offline-capable performance prop. React and TypeScript manage the interface, Three.js renders the chamber, and Web Audio synthesizes the impacts. All models, textures, fonts and sounds are local or procedural. The app needs no backend, account or API key.

**For entertainment and rehearsal only.** A performer can control an outcome. Never use this for bets, competitions, prizes, or decisions requiring a provably fair draw. Keep configuration exports private. The source code includes the default access settings.

## Run locally

Use Node.js 24 and npm. From this folder, run the following commands.

~~~sh
npm ci
npm run dev
~~~

Open the URL Vite prints. Use the development server for editing. The service worker runs only in the production build. To test installation or offline use on the same computer, run the following commands and open the preview URL on localhost.

~~~sh
npm run build
npm run preview
~~~

Use an HTTPS deployment on a phone. Opening index.html directly from disk or visiting an unsecured LAN address will prevent some features from working. [MDN explains the installation requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## Install and verify offline use

1. In Android Chrome, visit the deployed page, let the app finish loading and use **Install app** or **Add to Home screen** in the browser menu. In Safari, use the Share menu and **Add to Home Screen**.
2. Launch the installed app online once. Configure and rehearse in that same app window. Installed apps and browser tabs can have separate storage.
3. Allow motion during rehearsal if prompted. Tap the die or **Roll Dice** once to activate audio. Try a roll with the network disabled. Close and reopen the app offline, then check the selected card in the rehearsal tools.
4. After a deployment, open online and close all windows for this site to let the waiting worker activate. Reopen and repeat the offline check. Updates never force a reload in the middle of a performance.

The build script hashes the files in **dist** and produces a scope-specific service worker. It precaches the HTML entry, JavaScript, CSS, fonts, icons, manifest and every face and back, including unselected cards. The renderer generates the geometry and paper texture locally. The worker uses the cache for known same-scope static resources, allowing for different request headers on module preloads. It keeps the old cache until the new worker activates. Clearing site data or browser storage eviction removes offline access. An initial network connection is required to restore it.

## Deployment

### GitHub Pages

1. Put the project, lockfile and **.github/workflows/pages.yml** on your repository's default branch. Keep **node_modules**, **dist** and local configuration exports out of Git. Anyone with repository access can read this guide.
2. In the repository's **Settings → Pages**, select **GitHub Actions** as the publishing source.
3. Under **Actions**, select **Publish Dice Roller** and **Run workflow**. The manual workflow installs the locked dependencies, runs the unit suite and builds and publishes only **dist**.
4. Open the deployment URL with its trailing slash. The relative Vite base, manifest and worker scope support project subdirectories. Repeat the workflow to release changes. See [Vite's static deployment guide](https://vite.dev/guide/static-deploy.html#github-pages).

### Vercel

Import the repository as a Vite project, select the directory containing package.json and use Node 24. The included **vercel.json** builds with **npm run build**, serves **dist** and revalidates the service worker. No environment variables, API functions, rewrites or runtime database are needed. Deploy and check the production HTTPS URL. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

## Tests and maintenance

~~~sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
~~~

Vitest exercises random rejection sampling, transactional counters, timeouts, motion and gesture priority, six final orientations, contact bounds, PIN validation, imports, rehearsal isolation, interruptions and reveal states. Playwright starts its own preview server on port 4179. The production browser suite drives touch input, checks offline reloads, inspects rendered card colors and tests the protected dashboard. To use an installed Chrome in PowerShell, set **$env:CHROME_CHANNEL = 'chrome'** before running **npm run test:e2e**. Rebuild after source changes. Run **npm run format** to format the code.

| Location | Responsibility |
| --- | --- |
| src/engine/outcomes.ts | Crypto random sampling and commit or rollback of delayed rolls |
| src/engine/motion.ts and faces.ts | Damped trajectory, support distance, wall impacts and final quaternions |
| src/engine/session.ts | Public and practice sessions, roll guard, reveal steps and reset |
| src/input | Pointer priority, motion filtering, audio, vibration and wake lock |
| src/scene | Rounded die with recessed pips, studio shaders, moving chamber and four paper sections |
| src/store/settings.ts | Defaults, validation, profiles and storage |
| src/components | Spectator surface, PIN and protected tools |
| scripts | Static cache generator, service worker, icon and back artwork generators |

### Artwork and credits

Face SVGs in **public/assets/cards** are adapted from Adrian Kennard's [playing cards](https://www.me.uk/cards/) via [Letele Motebang's CC0 deck](https://github.com/letele/playing-cards). The Ace of Spades center and one Joker color were edited. The original two-color ornamental backs use mirrored rosettes and linework. They contain no Bicycle logos or scans. To replace them, supply self-contained Red.svg and Blue.svg files in that folder with the same 5:7 aspect ratio. The modeled sheet represents a 63.5 × 88.9 mm card. Replace individual faces by preserving their file names. Run **node scripts/backs.mjs** to regenerate the included backs or **node scripts/icons.mjs** to regenerate PNG icons, then rebuild. Font and component notices ship with the app.

### Compatibility and limits

- Target Android Chrome with WebGL 2, Pointer Events and a secure origin. Use a recent Safari on iOS. A desktop mouse handles single-pointer actions. Rotation, cancellation and quick reset need multitouch or emulated touch input.
- Motion data can be absent, restricted or permission-gated. The app requests permission on the first roll gesture where required. A permission prompt or tab change can interrupt that roll. [MDN documents motion permission](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent/requestPermission_static). Touch and button input remain available. Some browsers expose a motion interface without delivering samples.
- Vibration, wake lock, audio startup and full screen are best effort. Silent mode, low power settings, system gestures and browser restrictions may override them. Rehearse using the exact device, orientation and installation you plan to use.
- The renderer uses a procedural studio lighting model, contact shadows and a bounded animation with a planned landing. It does not perform full optical ray tracing or a general rigid-body simulation. Extreme viewing angles can bring the transparent rim across the die. WebGL 2 is required for the scene.
- Browser tests use emulated touch in desktop Chrome. Physical Android and iOS device behavior, accelerometer calibration, haptic feel, uninterrupted wake lock, real home-screen installation and hosted deployments should be checked on the intended device.
