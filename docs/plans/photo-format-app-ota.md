# Sending the photo fix to installed apps over the air

Checked 2026-12-03. Follows [Phase 1 of photo format support](photo-format-support.md) (merged in PR 147, commit `311ec9b8`).
Nothing was published or built.

## Decision (2026-12-03)

**No over-the-air update for this fix. It ships as part of the next app version.** The sections below are kept as the record of what was
checked; their steps are not planned.

For the next version:

- Build from a source that includes `feefa80d`. Master has it; `expo-sdk-58` (PR 145) does not until master is merged into it.
- TestFlight 1.6.0 builds made from `7f099d02` or earlier do not include it, so do not submit one of those as the release.
- Do the phone checks in [photo-format-support.md](photo-format-support.md) on the release build.
- Until people update, installed apps keep the old photo behaviour; only the server-side part of Phase 1 reaches them.

## Answer

Yes, an over-the-air (OTA) update can carry it, but **not from master**. It needs one update per store version, each built from that
version's own source with the photo commit (`feefa80d`, mobile parts only) added.

## What is installed

| Store | Listed version (2026-12-03) | Built from | Channel | Photo commit applies |
|---|---|---|---|---|
| Google Play | 1.3.0 (updated 24 Oct) | `c19ce04f` (EAS build, 23 Oct; matched by version and date) | `production` | Mobile files merge with no conflicts |
| App Store (India) | 1.2.0 | `f90e60e1` (EAS build, 20 Oct) | `production` | One conflict each in `PostAdWizard.tsx` and `my-listings/[id]/edit.tsx` |

- `runtimeVersion` follows the app version, so an update published for 1.6.0 (master) reaches neither.
- Both builds use the same Expo (`~57.0.4`), React Native (`0.86.0`), `expo-image-picker`, `expo-file-system` and `expo-updates` ranges as
  master, and the fix adds no native module.
- Nothing has been published to the `production` channel for 1.2.0 or 1.3.0 (only two updates for 1.1.0), so there is no earlier update to preserve.
- 1.2.0 has no post-form event reporting, so the `photo_rejected` events have to be left out or the reporting helper brought in.
- People still on older versions (1.0.x, 1.1.0) get nothing unless those are published too. How many there are was not measured.

## Steps

1. For each version, branch from its build commit; add the mobile changes and `photoFormats` in `packages/types` (rebuild `dist`).
2. Type check and run the app tests on each branch.
3. Check the `EXPO_PUBLIC_*` values `eas update` will bake in. It reads them at publish time, from local env files or an EAS environment, not
   from the old build. A wrong server address or map key would ship to every user.
4. Publish to `production` per platform, starting with a partial rollout (`--rollout-percentage`); roll back with `eas update:rollback`.
5. Phones download on one launch and apply it on the next.

## Risks

- No preview binary exists for 1.2.0 or 1.3.0, so the exact update cannot easily be tried first. A build of each branch on a test phone is the safest check.
- Not verified: type check or tests on either branch, and anything on a device.

## Related

- iOS TestFlight 1.6.0 builds so far (latest from `7f099d02`) do **not** include the fix. A 1.6.0 store release needs a build from `311ec9b8` or later.
- The `expo-sdk-58` branch (PR 145) needs master merged in before it carries the fix.
