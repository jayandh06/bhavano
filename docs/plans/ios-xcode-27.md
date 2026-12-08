# Building the iPhone app with Xcode 27 (Expo SDK 58)

## Status: upgrade written on branch `expo-sdk-58`, no native build yet (2026-12-03)

Apple's notice on build 1.6.0 (25), ITMS-90725: it was built with the iOS 26.5 SDK, and **from April 2027** uploads must use the iOS 27 SDK
(Xcode 27) or later. The owner chose to start now.

## Why SDK 58
Apps built with Xcode 27 start on iOS 27 only with the UIKit scene life cycle. SDK 58 has it built in; staying on SDK 57 meant moving to
57.0.23+ for an opt-in flag that Expo calls a stopgap. Either way the 57.0.4 pins had to go.

## As written
- Expo 57.0.4 → 58.1.1, React Native 0.86 → 0.88.1, React 19.3, gesture handler 2 → 3 (only `GestureHandlerRootView` is used).
- Removed the `pnpm-workspace.yaml` overrides for `expo-modules-core` and `expo-file-system`. `@parcel/watcher` install script refused.
- `@expo/dom-webview` added to the app (a stale 57 copy was otherwise kept).
- `app.config.js`: **Android code shrinking (R8) turned off** (SDK 58 turns it on; Razorpay, Firebase, Google sign-in and the billing module
  would need keep rules). `expo-localization` and `expo-status-bar` plugins added.
- React Native's strict types: refs retyped, refresh handlers return nothing, list props take no `null`. The keyboard library types its scroll
  ref as `never`, so it is cast.
- No direct package of the website, admin or server changed in the lockfile.

## Checked
Type checks and tests (app 212, website 353, admin 95, server 1790), `expo-doctor` 20/20, Android and iOS JavaScript bundles export,
app config resolves.

## Not done
- **pnpm's one-day release age**: seven Expo packages were published 2026-12-02 about 15:49 UTC. `pnpm install --frozen-lockfile` (CI, EAS,
  GitHub Android build) refuses them until about **2026-12-03 16:00 UTC**. No exemption was added.
- No native build, and nothing run on a phone. The 2026 build failures behind commit `765f1b1e` were native, so they would only show here.
- EAS image is left on `auto` (for SDK 58 an Xcode 27 image, a release candidate on 2026-12-03). Pin `image` in `eas.json` if a build or
  submission objects.
- Do not merge before builds are tested: it changes the Android app too.
- **R8 must be revisited** (Play Console, seen 2026-12-03 on release 1.3.0): "DEX code optimisation is below our threshold"
  (obfuscation 1%), to be fixed by February 2027 or the app's visibility and publishing may be affected. Leaving R8 off does not
  fix this; it needs R8 on with keep rules, tested on a release build.

## Test on phones (iOS 27 and Android release build)
Start-up, Google and Apple sign-in, shared links (cold and warm start), Razorpay and UPI return, Apple purchases, push notifications, location,
photo picking, keyboard and scrolling on the posting form, bottom sheets, pull to refresh.

## Sources (read 2026-12-03)
- https://docs.expo.dev/build-reference/infrastructure/
- https://expo.dev/changelog/sdk-58
- https://docs.expo.dev/versions/v58.0.0/
- https://expo.fyi/ios-scene-lifecycle
