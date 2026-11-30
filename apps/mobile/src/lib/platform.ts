import { Platform } from "react-native";

/** "ios", "android" or "web", in one place so logic that needs it can be tested outside an app. */
export function appPlatform(): string {
  return Platform.OS;
}
