import { useEffect } from "react";
import { AppState } from "react-native";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UnreadUpdateEvent } from "@bhavano/types";
import type { RequirementFeedFilters } from "@bhavano/types/requirementFeed";
import {
  fetchAreas,
  fetchCities,
  fetchAlertPreferences,
  fetchContactRevealBalance,
  fetchLoginMethods,
  fetchConversations,
  fetchMyReferrals,
  fetchFavourites,
  fetchListingById,
  fetchLoginNudgeSettings,
  fetchListings,
  fetchMessages,
  fetchMyListing,
  fetchMyListings,
  fetchPaymentHistory,
  fetchRequirementsFeed,
  fetchRequirementsFeedSummary,
  fetchUnreadCount,
  type ListingsQuery,
} from "./bffClient";
import { getSocket } from "./socket";
import { withTimeLimit } from "./timeLimit";
import { setAppBadgeCount } from "./push";

export const UNREAD_QUERY_KEY = ["unread"] as const;

/** Cursor-based infinite scroll (FlatList `onEndReached` → `fetchNextPage`) — mobile has no
 * SEO/crawlable-URL reason to use numbered pages the way the web app's browse pages do (see
 * docs/plans/mobile-filters-and-sort.md), so this is the natural fit instead. */
export function useInfiniteListingsQuery(query: Omit<ListingsQuery, "cursor">, accessToken?: string | null) {
  return useInfiniteQuery({
    queryKey: ["listings", query, accessToken],
    queryFn: ({ pageParam }: { pageParam: string | undefined }) => fetchListings({ ...query, cursor: pageParam }, accessToken),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export function useListingQuery(id: string, accessToken?: string | null) {
  return useQuery({
    queryKey: ["listing", id, accessToken],
    queryFn: () => fetchListingById(id, accessToken),
  });
}

/** Admin-tuned, rarely changes: fetched once and reused for every listing opened. */
export function useLoginNudgeSettingsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ["login-nudge-settings"],
    queryFn: fetchLoginNudgeSettings,
    enabled,
    staleTime: 10 * 60 * 1000,
  });
}

/** How long one try at the city list may take, with one retry: a screen waiting on it (Post Ad) can then offer "Try again". */
const CITIES_TIME_LIMIT_MS = 12_000;

export function useCitiesQuery(q?: string, all?: boolean) {
  return useQuery({
    queryKey: ["cities", q ?? "", !!all],
    queryFn: () => withTimeLimit(fetchCities(q, all), CITIES_TIME_LIMIT_MS),
    retry: 1,
  });
}

/** The city's full area list, for FilterSheet's Areas section — `all=true` mirrors the web
 * AreaFilter's own fetch (see docs/plans/mobile-filters-and-sort.md). */
export function useAreasQuery(cityId: string | undefined) {
  return useQuery({
    queryKey: ["areas", cityId],
    queryFn: () => fetchAreas(cityId!, undefined, true),
    enabled: !!cityId,
  });
}

export function useFavouritesQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["favourites", accessToken],
    queryFn: () => fetchFavourites(accessToken!),
    enabled: !!accessToken,
  });
}

export function useMyListingsQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["myListings", accessToken],
    queryFn: () => fetchMyListings(accessToken!),
    enabled: !!accessToken,
  });
}

export function useMyListingQuery(id: string, accessToken: string | null) {
  return useQuery({
    queryKey: ["myListing", id, accessToken],
    queryFn: () => fetchMyListing(accessToken!, id),
    enabled: !!accessToken,
  });
}

/** The requirements browse feed — mobile counterpart to web's `/requirements` page fetch.
 * `enabled` on `accessToken` alone: the BFF route itself decides `eligible` (declared seller
 * type, Agent Pro, or a live listing), not this hook. */
export function useRequirementsFeedQuery(filters: RequirementFeedFilters, accessToken: string | null) {
  return useQuery({
    queryKey: ["requirementsFeed", filters, accessToken],
    queryFn: () => fetchRequirementsFeed(filters, accessToken!),
    enabled: !!accessToken,
  });
}

/** Public counts-only view, shown instead of the full feed to a signed-out visitor or one not yet
 * eligible for it. */
export function useRequirementsFeedSummaryQuery(cityId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["requirementsFeedSummary", cityId ?? ""],
    queryFn: () => fetchRequirementsFeedSummary(cityId),
    enabled,
  });
}

/** What the login sheet may offer: Google / Apple ("all" until the lookup answers or if it fails) and the ways a code can be sent to a phone. */
export function useLoginMethodsQuery() {
  return useQuery({ queryKey: ["loginMethods"], queryFn: fetchLoginMethods, staleTime: 60_000 });
}

export function useAlertPreferencesQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["alertPreferences", accessToken],
    queryFn: () => fetchAlertPreferences(accessToken!),
    enabled: !!accessToken,
  });
}

export function useContactRevealBalanceQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["contactRevealBalance", accessToken],
    queryFn: () => fetchContactRevealBalance(accessToken!),
    enabled: !!accessToken,
  });
}

export function useMyReferralsQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["myReferrals", accessToken],
    queryFn: () => fetchMyReferrals(accessToken!),
    enabled: !!accessToken,
  });
}

/** Same cursor-based infinite-scroll shape as useInfiniteListingsQuery above, for the Purchases
 * screen's FlatList. */
export function useInfinitePaymentHistoryQuery(accessToken: string | null) {
  return useInfiniteQuery({
    queryKey: ["paymentHistory", accessToken],
    queryFn: ({ pageParam }: { pageParam: string | undefined }) => fetchPaymentHistory(accessToken!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!accessToken,
  });
}

export function useConversationsQuery(accessToken: string | null) {
  return useQuery({
    queryKey: ["conversations", accessToken],
    queryFn: () => fetchConversations(accessToken!),
    enabled: !!accessToken,
  });
}

export function useMessagesQuery(accessToken: string | null, conversationId: string) {
  return useQuery({
    queryKey: ["messages", conversationId, accessToken],
    queryFn: () => fetchMessages(accessToken!, conversationId),
    enabled: !!accessToken,
  });
}

/** Total unread messages — the number on the Messages icon's badge. Read anywhere; the live
 * updates are driven once by {@link useUnreadCountSync}, mounted at the app root. */
export function useUnreadCountQuery(accessToken: string | null) {
  return useQuery({
    queryKey: UNREAD_QUERY_KEY,
    queryFn: () => fetchUnreadCount(accessToken!).then((r) => r.count),
    enabled: !!accessToken,
    initialData: 0,
  });
}

/**
 * Keeps `["unread"]` current: pushes from the socket's `unread_update` events (a message
 * arrived, or a thread was read on this or another device) straight into the cache, refetches
 * when the app returns to the foreground, and mirrors the value onto the OS app-icon badge.
 * Mount exactly once, near the root.
 */
export function useUnreadCountSync(accessToken: string | null): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken) {
      queryClient.setQueryData(UNREAD_QUERY_KEY, 0);
      void setAppBadgeCount(0);
      return;
    }

    const apply = (count: number) => {
      queryClient.setQueryData(UNREAD_QUERY_KEY, count);
      void setAppBadgeCount(count);
    };

    const refetch = () => {
      fetchUnreadCount(accessToken)
        .then((r) => apply(r.count))
        .catch(() => undefined);
    };
    refetch();

    const socket = getSocket(accessToken);
    const onUnread = (e: UnreadUpdateEvent) => apply(e.unreadCount);
    socket.on("unread_update", onUnread);

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refetch();
    });

    return () => {
      socket.off("unread_update", onUnread);
      sub.remove();
    };
  }, [accessToken, queryClient]);
}
