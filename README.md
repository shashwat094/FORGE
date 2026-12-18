<<<<<<< HEAD
# FORGE: Lift. Log. Level up.

Android gym tracker built with Expo (SDK 58), React Native and TypeScript. Local-first: everything is stored on the phone, no account or backend needed, so it works for anyone.

## What it does
- **Workout logger**: per-set weight and reps with +/- steppers, warm-up, back-off and extra sets, supersets that alternate correctly, timed exercises (plank, farmer's walk).
- **Auto rest timer**: starts after every completed set with the rest time from the plan (supersets only rest after the pair). Ring timer, +/-15s, skip, vibration and a rest-over notification even with the screen off.
- **PR tracking**: weight PR, estimated-1RM PR and rep PR detected live, with a banner and confetti, a PR board, per-exercise charts and history.
- **Coach**: double-progression suggestions per exercise (when to add weight, hold, or deload), plus body-weight trend coaching (calorie up/down), waist alerts, plateau and deload detection, missed-session, volume-gap, sleep and steps checks.
- **Plans**: import the **Hulk Plan v3 PDF** (the plan data is embedded in the PDF), pick a template (Hulk, PPL, Upper/Lower, Full Body), import/export plan `.json`, or build and edit your own (days, exercises, sets, reps, rest).
- **Progress**: weekly volume, sets per muscle vs plan, 12-week consistency heatmap, body weight with 7-day average and goal line, waist chart.
- **Daily habits**: water, steps, sleep and the plan's meal checklist.
- **Account**: profile, calculated calorie/protein targets, settings, backup export/import.
- **Developer section**: credits and links (edit `src/config.ts`). Tap the version line 7 times for dev tools (demo data, diagnostics, raw data).

## Run it
```bash
npm install
npx expo start            # scan the QR code with Expo Go (SDK 58), or press "a" for an Android emulator
```

## Build the APK
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview      # gives you an installable .apk
eas build -p android --profile production   # .aab for the Play Store
```
Package name: `com.shashwat.forge` (change it in `app.json` before publishing).

## Importing a PDF
The Hulk Plan v3 PDF carries its plan inside the document metadata (a `FORGEPLAN1:` marker followed by base64 JSON). Forge reads that, so every day, exercise, set, rep range, rest time and meal is set up exactly. PDFs without that data can't be parsed, use a template or build your own plan. The JSON schema is in `src/lib/planData.ts` (`expandPlan`) and an example is `src/data/hulk-plan.json`.

## Project layout
```
src/app/          screens (expo-router): (tabs)/ home, plan, progress, account; workout, summary, exercise/[id], day/[id], import, ...
src/components/   UI kit, charts (SVG), rest timer, confetti, logo
src/lib/          pure logic: calc (e1RM, PRs, stats), suggest (coach), planData, pdfPlan, store (zustand + AsyncStorage)
tests/run.ts      logic tests: npm test
```
Checks: `npm run typecheck` and `npm test`.
=======
# FORGE
FORGE – A modern gym and fitness management app built with React Native, Expo, and TypeScript. Track members, manage workout plans, monitor fitness progress, and organize your gym operations with a clean, intuitive interface.
>>>>>>> 2fe9234ac56740ffae28ae6d818d63e3fae73536
