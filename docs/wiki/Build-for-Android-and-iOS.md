# Build for Android and iOS

The app is a Vite web build wrapped by **Capacitor**, so one codebase ships to both stores.

## Android

1. Install **Android Studio** (it bundles a suitable JDK and the Android SDK).
2. From the repo root:

   ```bash
   npm install
   npm run android      # vite build → cap sync → opens Android Studio
   ```

3. In Android Studio pick a device or emulator and press **Run ▶**.

The `android/` project is committed. Permissions in `android/app/src/main/AndroidManifest.xml`: `INTERNET`, `ACCESS_COARSE_LOCATION`, `CAMERA` (Quest Pass scanning and photos), `VIBRATE`.

### Release APK or AAB for the Play Store

Android Studio → **Build → Generate Signed App Bundle / APK**, create a keystore (keep it safe and out of git), choose *release*. Upload the `.aab` to the Play Console. Replace the default launcher icons first (Android Studio → New → Image Asset, using `public/icon.svg`).

## iOS (macOS only)

```bash
npm install @capacitor/ios
npx cap add ios
npm run ios
```

Add to `ios/App/App/Info.plist`:

- `NSCameraUsageDescription`: "Scan a friend's Quest Pass and take memory photos."
- `NSLocationWhenInUseUsageDescription`: "Find quests in your neighbourhood. Your exact location never leaves your phone."

## After changing web code

```bash
npm run build && npx cap sync
```

## App id and name

`capacitor.config.ts`: change `appId` (reverse domain you own, e.g. `io.github.<you>.nearlings`) **before** your first store upload, because it cannot change afterwards.
