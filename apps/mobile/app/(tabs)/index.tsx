import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ListViewToken,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useAppTheme } from "../../src/theme/ThemeContext";
import { useHomeSheets } from "../../src/context/HomeSheetsProvider";
import { deriveHomeRequirementCriteria } from "../../src/lib/homeRequirementCriteria";
import { useAreasQuery, useInfiniteListingsQuery } from "../../src/lib/queries";
import { CategoryChips } from "../../src/components/home/CategoryChips";
import { CollapsedHeaderBar } from "../../src/components/home/CollapsedHeaderBar";
import { HomeDrawer } from "../../src/components/home/HomeDrawer";
import { HomeExploreFooter } from "../../src/components/home/HomeExploreFooter";
import { Icon } from "../../src/components/Icon";
import { ListingCard } from "../../src/components/home/ListingCard";
import { BrandHeader } from "../../src/components/home/BrandHeader";
import { RequirementPrompt } from "../../src/components/home/RequirementPrompt";
import { FilterSheet, EMPTY_FILTERS, activeFilterCount, type AppliedFilters } from "../../src/components/home/FilterSheet";
import { SortSheet, SORT_OPTIONS, type SortValue } from "../../src/components/home/SortSheet";
import { homeTabs, type HomeTabValue } from "../../src/components/home/categories";
import { tabListingFilter } from "../../src/lib/tabListingFilter";

import { HeaderSearchInput } from "../../src/components/home/HeaderSearchInput";
import { SaveSearchButton } from "../../src/components/home/SaveSearchButton";
import { useMarket } from "../../src/lib/market";
import { Trellis } from "../../src/components/Trellis";
/** Below this width, `FlatList` renders one column; at/above it, two — comfortably below every
 * iPad's portrait width (744pt+) and above every phone's, including large phones in portrait. */
const WIDE_SCREEN_BREAKPOINT = 700;

export default function HomeScreen() {
  const { colors, theme, toggleTheme } = useAppTheme();
  const { city, openLocationPicker, requireLogin, accessToken, isLoggedIn, profile, logout } = useHomeSheets();
  const router = useRouter();
  const market = useMarket();
  const { width } = useWindowDimensions();
  const numColumns = width >= WIDE_SCREEN_BREAKPOINT ? 2 : 1;

  const [category, setCategory] = useState<HomeTabValue>("all");
  // Set when a category chip is tapped on Requirements/Blog, which show the same strip but are
  // their own screens. `t` changes on every tap so choosing the same category again still lands.
  const { category: categoryParam, t: categoryTap } = useLocalSearchParams<{ category?: string; t?: string }>();
  useEffect(() => {
    const next = homeTabs(market.id).find((tab) => tab.value === categoryParam)?.value;
    if (next) {
      setCategory(next);
      setFilters(EMPTY_FILTERS);
    }
  }, [categoryParam, categoryTap]);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<AppliedFilters>(EMPTY_FILTERS);
  const tabFilter = tabListingFilter(category, filters);
  const propertyType = category === "buy" || category === "rentLease" ? filters.propertyType : undefined;
  const [sort, setSort] = useState<SortValue>("auto");

  // Which cards ListingCard's own isVisible prop should treat as "on screen right now" — see its
  // doc comment. minimumViewTime debounces this to once the visible set has actually settled,
  // not on every scroll frame; viewabilityConfig/onViewableItemsChanged must stay referentially
  // stable across renders (useRef, not useState+inline) — FlatList warns/misbehaves otherwise.
  const [visibleIds, setVisibleIds] = useState<ReadonlySet<string>>(new Set());
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 400 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    setVisibleIds(new Set(viewableItems.map((v) => v.item.id as string)));
  }).current;

  const filterSheetRef = useRef<BottomSheetModal>(null);
  const sortSheetRef = useRef<BottomSheetModal>(null);
  const listRef = useRef<FlatList>(null);

  // Mirrors the web app's mobile collapsed header (see CollapsedHeaderBar) — the rich header
  // above lives inside the list's own ListHeaderComponent and scrolls away with it, so once the
  // user has scrolled well past it this overlay bar (hamburger/search/logo/Post ad) takes over as
  // the always-reachable way back to navigation, without needing to scroll back to the top.
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsedSearchOpen, setCollapsedSearchOpen] = useState(false);
  // The rich header's own search reveal — independent of the collapsed bar's, since only one of
  // the two is ever visible at a time (unscrolled vs scrolled) but each keeps its own open state.
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  const COLLAPSE_THRESHOLD = 80;

  const { data: cityAreas = [] } = useAreasQuery(city?.id);
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, refetch, isRefetching } = useInfiniteListingsQuery(
    {
      ...tabFilter,
      sharingType: category === "pg" ? filters.sharingType : undefined,
      condition: category === "furniture" ? filters.condition : undefined,
      serviceType: category === "interiors" ? filters.serviceType : undefined,
      cityId: city?.id,
      q: query || undefined,
      areaIds: filters.areaIds,
      bedrooms: filters.bedrooms,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      furnished: filters.furnished,
      facts: filters.facts,
      postedBy: (category === "buy" || category === "rentLease") && filters.ownersOnly ? "owner" : undefined,
      sort,
      limit: 20,
    },
    accessToken,
  );
  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.total ?? 0;
  const categoryLabel = homeTabs(market.id).find((t) => t.value === category)?.label ?? "All";
  const sortLabel = SORT_OPTIONS.find((s) => s.value === sort)?.label ?? "Auto";
  const filterCount = activeFilterCount(filters);

  // A dead-end search is the highest-intent moment on the site — see
  // docs/plans/property-requirements-demand-side.md — so an empty result captures what was
  // searched for instead of just saying nothing was found (which this screen used to do: no
  // ListEmptyComponent at all). See homeRequirementCriteria.ts for the actual mapping (and its
  // own tests) — kept out of this component so it's testable without rendering the screen.
  const { criteria: requirementCriteria, label: requirementLabel } = deriveHomeRequirementCriteria({
    category,
    propertyType,
    deal: filters.deal,
    cityId: city?.id,
    cityName: city?.name,
    areaIds: filters.areaIds,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    bedrooms: filters.bedrooms,
    furnished: filters.furnished,
    sharingType: category === "pg" ? filters.sharingType : undefined,
    condition: category === "furniture" ? filters.condition : undefined,
    serviceType: category === "interiors" ? filters.serviceType : undefined,
  });

  // Switching tabs/property-type clears stale filters — a leftover BHK/price selection from
  // House shouldn't silently apply once the user switches to PG (same rule the web app's
  // CategoryTabs already enforces).
  // Coming back from another tab, the list can restart at the top without a scroll event, which
  // left the slim collapsed bar (plain background) laid over the full header as a blank band. Start
  // each visit unscrolled with the full header showing, so the two always agree.
  useFocusEffect(
    useCallback(() => {
      setHeaderCollapsed(false);
      setCollapsedSearchOpen(false);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }, []),
  );

  function onSelectCategory(next: HomeTabValue) {
    setCategory(next);
    setFilters(EMPTY_FILTERS);
  }

  function onApplyFilters(next: AppliedFilters) {
    setFilters(next);
    filterSheetRef.current?.dismiss();
  }
  function onSelectSort(value: SortValue) {
    setSort(value);
    sortSheetRef.current?.dismiss();
  }

  // Selecting a category from the drawer happens while scrolled well past the top — jump back so
  // the visitor actually sees the (now-filtered) results land, instead of a silent state change
  // somewhere off-screen above them.
  function onSelectCategoryFromDrawer(next: HomeTabValue) {
    onSelectCategory(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Trellis surface="body" />
      <FlatList
        ref={listRef}
        refreshControl={<RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            // tintColor is iOS-only and `colors` is the Android equivalent — set both, or the
            // Android spinner falls back to its stock blue. progressBackgroundColor keeps the
            // circle it sits in from staying light against a dark theme.
            tintColor={colors.green}
            colors={[colors.green]}
            progressBackgroundColor={colors.surface}
          />}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          if (y > COLLAPSE_THRESHOLD && !headerCollapsed) setHeaderCollapsed(true);
          else if (y <= COLLAPSE_THRESHOLD && headerCollapsed) {
            setHeaderCollapsed(false);
            setCollapsedSearchOpen(false);
          }
        }}
        scrollEventThrottle={16}
        // FlatList's numColumns can't change on an already-mounted list without a forced
        // remount — this key makes rotating an iPad (or resizing a split-view window) between
        // 1- and 2-column widths work instead of warning/breaking.
        key={`cols-${numColumns}`}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        onEndReached={() => hasNextPage && fetchNextPage()}
        onEndReachedThreshold={0.5}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        // While the next page loads, a spinner. Once the feed has run out (and there is something in
        // it), the explanatory footer: an endless list would never have reached it.
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator style={{ marginVertical: 20 }} color={colors.green} />
          ) : !hasNextPage && items.length > 0 ? (
            <HomeExploreFooter />
          ) : undefined
        }
        // Only once the first page has actually resolved — otherwise this would flash the
        // "nothing found" card for every category/filter change while the new query is still
        // loading, which reads as a real (and wrong) answer instead of a loading state.
        ListEmptyComponent={
          isLoading ? undefined : <RequirementPrompt criteria={requirementCriteria} label={requirementLabel} cityName={city?.name} />
        }
        renderItem={({ item }) => (
          <View style={numColumns > 1 ? styles.gridItem : styles.singleItem}>
            <ListingCard item={item} isVisible={visibleIds.has(item.id)} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        ListHeaderComponent={
          <View>
            <BrandHeader search={{ open: topSearchOpen, onToggle: () => setTopSearchOpen((o) => !o) }} />

            {/* Only shown on demand — typing already live-filters the list via `query`, so this
                button's job is just to confirm/dismiss the keyboard rather than trigger a fetch
                that's already happening. */}
            {topSearchOpen && (
              <View style={styles.searchBar}>
                <View style={[styles.searchInputWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Icon name="search" size={15} color={colors.muted} />
                  <HeaderSearchInput value={query} onChangeText={setQuery} paddingVertical={11} />
                </View>
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss();
                    setTopSearchOpen(false);
                  }}
                  style={[styles.searchGoButton, { backgroundColor: colors.green }]}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.onGreen }}>Search</Text>
                </Pressable>
              </View>
            )}

            <View style={{ marginTop: 12 }}>
              <CategoryChips active={category} onSelect={onSelectCategory} />
            </View>

            <View style={styles.filterSortRow}>
              {/* The All tab mixes every category together, so none of these filters mean one
                * consistent thing across a PG, a plot, and a sofa in the same list — same
                * reasoning as the web app's own filter row, which hides itself the same way (see
                * BrowseListingsView.tsx). Area is the exception, as on web: a place means the same thing
                * for every category, so inside a city the All tab gets an Area-only button.
                * Sort still applies fine regardless of category, so it stays. */}
              {(category !== "all" || cityAreas.length > 1) && (
                <Pressable
                  onPress={() => filterSheetRef.current?.present()}
                  style={[styles.pillButton, { backgroundColor: colors.surfaceAlt, borderColor: filterCount > 0 ? colors.green : colors.border }]}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: filterCount > 0 ? colors.green : colors.text }}>
                    {category === "all" ? "Area" : "Filters"}
                  </Text>
                  {filterCount > 0 && (
                    <View style={[styles.badge, { backgroundColor: colors.green }]}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: colors.onGreen }}>{filterCount}</Text>
                    </View>
                  )}
                </Pressable>
              )}
              <Pressable
                onPress={() => sortSheetRef.current?.present()}
                style={[styles.pillButton, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
              >
                <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }} numberOfLines={1}>
                  Sort: {sortLabel}
                </Text>
              </Pressable>
              {/* Not on All, like the filters: a saved search needs one category's price range. */}
              {/* On Commercial an alert is for lease or for sale, so one has to be chosen first. */}
              {category !== "all" && (category !== "commercial" || filters.deal) && (
                <SaveSearchButton
                  // Remount per search so the "Saved" state never carries over to different filters.
                  key={`${category}|${filters.deal}|${city?.id}|${filters.areaIds.join(",")}|${filters.bedrooms.join(",")}|${filters.minPrice}|${filters.maxPrice}|${propertyType}`}
                  criteria={{
                    category: requirementCriteria.category,
                    transactionType: requirementCriteria.transactionType,
                    cityId: city?.id,
                    areaIds: requirementCriteria.areaIds,
                    minPrice: filters.minPrice,
                    maxPrice: filters.maxPrice,
                    bedroomOptions: requirementCriteria.bedroomOptions,
                  }}
                />
              )}
            </View>

            <View style={styles.sectionHeading}>
              {/* No fontFamily: "serif" here (unlike the brand wordmark above, or the boost/
                  subscription modals) — Android has no equivalent of iOS's serif system font, so
                  it falls back to Noto Serif, which reads as a jarringly different typeface next
                  to every other sans-serif label on this same screen ("All"/"Buy"/"Rent & Lease"
                  etc.). The system default font matches the rest of the listing feed instead. */}
              <Text style={{ fontSize: 17, fontWeight: "600", color: colors.text }}>
                {categoryLabel}
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.muted, fontWeight: "600" }}>{total} results</Text>
            </View>
          </View>
        }
      />

      {headerCollapsed && (
        <CollapsedHeaderBar
          searchOpen={collapsedSearchOpen}
          onToggleSearch={() => {
            setCollapsedSearchOpen((o) => !o);
            setMenuOpen(false);
          }}
          onOpenMenu={() => {
            setMenuOpen(true);
            setCollapsedSearchOpen(false);
          }}
          onPostAd={() => router.push("/post")}
          query={query}
          onChangeQuery={setQuery}
        />
      )}

      <HomeDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        city={city}
        onOpenLocationPicker={openLocationPicker}
        activeCategory={category}
        onSelectCategory={onSelectCategoryFromDrawer}
        isLoggedIn={isLoggedIn}
        userName={profile?.name}
        onLogin={() => requireLogin()}
        onLogout={() => void logout()}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <FilterSheet
        ref={filterSheetRef}
        cityAreas={cityAreas}
        category={category}
        applied={filters}
        onApply={onApplyFilters}
      />
      <SortSheet ref={sortSheetRef} active={sort} onSelect={onSelectSort} />

      {/* The floating "＋ Post ad" button that used to sit here pushed to the same /post route as
          the ＋ Post tab, and being position:absolute bottom:16 it floated directly above that
          tab — two identical affordances stacked on each other, the upper one covering the last
          row of listings. The tab bar is persistent across every screen, so it is the better
          single home for the action. */}
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchGoButton: { borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16 },
  filterSortRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 10,
  },
  pillButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexShrink: 1,
  },
  badge: { minWidth: 16, height: 16, borderRadius: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  sectionHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: 16,
    paddingBottom: 10,
    paddingTop: 14,
  },
  singleItem: { paddingHorizontal: 16 },
  gridItem: { flex: 1 },
  columnWrapper: { gap: 12, paddingHorizontal: 16 },
});
