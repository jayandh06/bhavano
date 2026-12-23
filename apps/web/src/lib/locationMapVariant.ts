import { rolloutBucket } from "@bhavano/types/loginNudge";

/** How the location is set on the redesigned and guided post-ad forms (docs/plans/faster-location-pin-step.md, phase 2): `move` slides the map
 * under a fixed pin, `pin` is a pin tapped or dragged on the map. Written into the funnel's step events as `map=`. */
export type LocationMapVariant = "move" | "pin";

export function parseLocationMapVariant(value: unknown): LocationMapVariant | null {
  return value === "move" || value === "pin" ? value : null;
}

/** `override` (`?map=`) wins, for testing. Admins get the newest, as with the form version. Everyone else is placed by a stable bucket of its
 * own: the suffix keeps it independent of the bucket that decides the form version, or the two comparisons would mix. */
export function resolveLocationMapVariant(input: {
  isAdmin: boolean;
  override: LocationMapVariant | null;
  percent: number;
  viewerKey: string;
}): LocationMapVariant {
  if (input.override) return input.override;
  if (input.isAdmin || input.percent >= 100) return "move";
  return input.viewerKey && rolloutBucket(`${input.viewerKey}:map`) < input.percent ? "move" : "pin";
}
