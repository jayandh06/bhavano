import { useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { applyMarketSwitch, hydrateMarket, useMarket, useMarketPhase } from "../lib/market";
import { hydrateViewingAs, useViewingAs, useViewingAsLoaded } from "../lib/viewingAs";
import { FirstMarketChooser } from "./FirstMarketChooser";

/** The brand green of the splash screen and status bar, shown for the moment there is no market to draw. */
const HOLD_COLOUR = "#11523C";

/** Draws the app only once the market is known, and again from scratch after a switch: new screens, new providers and an empty query cache, so
 * nothing fetched from one market's server can appear in the other. While loading or switching there are no screens at all. See
 * docs/plans/mobile-market-switch.md ("Switching"). "View as user" starting or ending redraws it the same way, so one account's data never shows
 * in the other (docs/plans/admin-view-as-user.md). */
export function MarketRoot({ children }: { children: ReactNode }) {
  const { id } = useMarket();
  const phase = useMarketPhase();
  const viewingId = useViewingAs()?.sessionId ?? "own";
  const viewingLoaded = useViewingAsLoaded();
  // A cache belongs to one server, and to one account.
  const queryClient = useMemo(() => new QueryClient(), [id, viewingId]);

  useEffect(() => {
    void hydrateMarket().then(hydrateViewingAs);
  }, []);

  // The old account's screens go away completely first, as in a market switch. Redrawn in one step, the screen left open would come back for a
  // moment under the other account, and one that needs a login would ask for it.
  const [drawnId, setDrawnId] = useState(viewingId);
  useEffect(() => setDrawnId(viewingId), [viewingId]);

  // An effect, so it runs only after the render that removed the old screens, once their own cleanup has run.
  useEffect(() => {
    if (phase === "switching") applyMarketSwitch();
  }, [phase]);

  if (phase === "choosing") return <FirstMarketChooser />;
  if (phase !== "ready" || !viewingLoaded || drawnId !== viewingId) return <View style={{ flex: 1, backgroundColor: HOLD_COLOUR }} />;

  return (
    <QueryClientProvider key={`${id}:${viewingId}`} client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
