import { Alert } from "react-native";

/** The viewing stopped without a tap on End. Says so, because the app has just gone back to the phone's own account. */
export function tellViewingEnded(): void {
  Alert.alert("Viewing ended", "You are back on your own account.");
}
