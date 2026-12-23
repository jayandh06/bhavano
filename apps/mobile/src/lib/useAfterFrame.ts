import { useEffect, useState } from "react";

/** False on the first render, true one native frame later: a `MapView` must mount into a parent that is already on screen.
 *
 * On Android, react-native-maps' MapView is backed by a SurfaceView, which attaches to the window through a different, slightly async
 * native path than ordinary views. Inserting it in the SAME commit as a whole form step's subtree raced that attach against Android's own
 * bookkeeping of the parent ViewGroup's child count and crashed with "IllegalStateException: addViewAt: Failed to insert view [...] into
 * parent [...] at index N". iOS never needed this, and it is harmless there.
 *
 * requestAnimationFrame, not a bare state update: see PostAdWizard's identical detailsReady comment for why a plain useEffect body doesn't
 * reliably force a real native frame boundary on Android. */
export function useAfterFrame(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  return ready;
}
