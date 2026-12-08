# Publishing Nearlings on GitHub

A checklist for putting the project, its wiki and a playable demo online.

## 0. Before you publish

- [ ] Branding lives in `src/config.ts`, `index.html`, `public/manifest.webmanifest`, `capacitor.config.ts` and `package.json` if you ever rename the app.
- [ ] Set `REPO_URL` in `src/config.ts` to your repository URL.
- [ ] Put your name in `LICENSE` (`Copyright (c) 2026 <Your Name>`).
- [ ] Make sure no API key is in the code: keys belong in the app settings, `.env.local` or `worker/.dev.vars`, all git-ignored.
- [ ] `npm test` and `npm run build` pass.

## 1. Create the repository

On github.com: **New repository** → name `nearlings` → Public → **do not** add a README, licence or .gitignore (the project has them) → Create.

## 2. Push the code (PowerShell, in the project folder)

```powershell
git init
git add .
git commit -m "Nearlings v0.1: 3D buddy, AI quests, island, Android project"
git branch -M main
git remote add origin https://github.com/<you>/nearlings.git
git push -u origin main
```

GitHub Desktop works too: File → Add local repository → choose this folder → Publish repository.

## 3. Publish the wiki

A GitHub wiki is its own git repository, and it only exists after the first page is created.

1. On the repo page open **Wiki → Create the first page**, leave the default text, **Save page**.
2. Then:

```powershell
cd ..
git clone https://github.com/<you>/nearlings.wiki.git
Copy-Item .\nearlings\docs\wiki\* .\nearlings.wiki\ -Force
cd nearlings.wiki
git add .
git commit -m "Add Nearlings wiki"
git push
```

`Home.md` becomes the wiki front page and `_Sidebar.md` the navigation on every page. Keep editing in `docs/wiki/` and repeat the copy and push to update.

## 4. Live demo on GitHub Pages

1. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main` (or run the "Deploy demo to GitHub Pages" workflow by hand).
3. The demo appears at `https://<you>.github.io/nearlings/`. Add it to the repo's About box.

Optional AI in the demo: deploy the worker (`worker/README.md`), then add a repository **variable** `QUEST_PROXY_URL` under Settings → Secrets and variables → Actions → Variables.

## 5. Make the repo look good

- **About**: "Tiny AI-made quests you do with real people nearby. A 3D buddy, a floating island, and a lantern for everyone you meet." Website: the Pages URL.
- **Topics**: `loneliness`, `social-good`, `threejs`, `webgl`, `glsl`, `react`, `capacitor`, `android`, `llm`, `groq`, `game`, `mental-health`.
- **Social preview**: Settings → General → Social preview → upload a screenshot from `docs/screenshots/`.
- Pin the repo on your profile.

## 6. Release an APK

```powershell
npm run android
```

In Android Studio: Build → Generate Signed App Bundle / APK → APK → release. Then on GitHub: **Releases → Draft a new release** → tag `v0.1.0` → attach the `.apk` → publish. Keep the keystore file out of git.
