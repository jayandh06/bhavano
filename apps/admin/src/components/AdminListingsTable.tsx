"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";
import { HighlightBadge, HighlightLegend, rowHighlightStyle, rowHighlightVars, type HighlightKey } from "@/components/RowHighlights";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  AdminListingRowDto,
  Area,
  City,
  ClaimSource,
  ListingCategory,
  ListingDetailDto,
  ListingSource,
  ListingStatus,
  ListingPublishState,
  SendPostedNotificationResponseDto,
  TransactionType,
} from "@bhavano/types";
import { MAX_BULK_ADS, type BulkPublishCheckItemDto } from "@bhavano/types/bulkPublish";
import { listingPriceText } from "@bhavano/types/priceWords";
import {
  bulkDeactivateAction,
  bulkMarkReviewedAction,
  bulkPublishAction,
  checkBulkPublishAction,
  fetchListingDetailAction,
  sendBoostMessageAction,
  sendBoostPromotionAction,
  sendPaymentRemindersAction,
  sendPostedNotificationAction,
} from "@/app/actions/admin";
import { BulkConfirmPanel } from "@/components/BulkConfirmPanel";
import { BulkPublishPanel } from "@/components/BulkPublishPanel";
import { SearchableSelect } from "@/components/SearchableSelect";
import { ListingRowDetail } from "@/components/ListingRowDetail";
import type { AdminListingSortField } from "@/lib/bff";
import { formatDate, formatDateTime } from "@/lib/formatDateTime";
import { buildSuffixSortHref, carriedValue, str, suffixSortDirectionFor, type SearchParams } from "@/lib/searchParams";
import { CLEAR_FILTERS_PARAM, SKIP_REMEMBER_PARAM } from "@/lib/rememberedFilters";
import { SortableHeader } from "@/components/SortableHeader";
import { formatMoney } from "@bhavano/types/market";
import { currentAdminMarket } from "@/lib/market";
import { adsFor, type BulkAd, type ListingBulkAction } from "@/lib/listingBulkActions";
import { CATEGORY_LABELS, FEATURED_FILTER_OPTIONS, STATUS_FILTER_OPTIONS, TRANSACTION_TYPE_LABELS } from "@/lib/listingLabels";
import { toggledSelection, useListingSelection, withSelected } from "@/lib/listingSelection";
import { columnsParamFor, defaultSortFor, listingsExportHref, waitingText, type FilterTab } from "@/lib/listingTabs";

/** The dashboard's listing moderation queue as an actual table — was previously a card list
 * with no view/like/message counts visible at all.
 *
 * A whole row opens the listing via a plain `onClick` + `router.push`, not the `<Link>`-stretched-
 * with-`position:absolute;inset:0`-over-a-`position:relative`-`<tr>` trick an earlier version
 * used. That trick keeps real anchor semantics (ctrl/cmd-click, middle-click, "copy link") for
 * free on desktop, but `position: relative` doesn't reliably establish a containing block for an
 * absolutely-positioned child on a table row across mobile browsers — confirmed broken: tapping a
 * row on a mobile browser didn't navigate at all. A plain click handler has none of table
 * layout's positioning quirks and works everywhere, at the cost of the anchor-only conveniences.
 * The checkbox cell still stops the click from bubbling to the row. `.admin-table-row`
 * (globals.css) adds the hover highlight and pointer cursor.
 *
 * This is a client component (selection state for the bulk "Send notification" action, see
 * UsersTable's identical pattern for welcome emails). Sorting, filtering and column choice are
 * all URL-driven regardless — sorting because the server needs the real order for pagination,
 * and column choice so it survives paging through results (client state would reset on every
 * page link, since pagination is a full-page navigation here).
 */

const dash = <span style={{ color: "var(--muted)" }}>—</span>;

/** Most ads one message action may go to: a full page, as before a selection could span pages. */
const MAX_BULK_MESSAGES = 100;

interface ListingColumn {
  /** Stable key used in `?cols=` — renaming one silently drops it from anybody's saved URL. */
  key: string;
  label: string;
  /** Omitted for columns with no orderable field behind them. */
  sortField?: AdminListingSortField;
  /** Rendered in the header's filter row. Omitted for columns the BFF can't filter on. */
  filter?: ReactNode;
  render: (item: AdminListingRowDto) => ReactNode;
  /** Off-by-default columns exist so their already-supported filters have a home, without making
   * the default table even wider — Category/Transaction/City/Area were filterable long before
   * they were ever shown. */
  defaultVisible: boolean;
  nowrap?: boolean;
}

/** What Awaiting payment shows until the admin chooses otherwise: what is needed to decide whether to wait, remind or publish. */
const AWAITING_PAYMENT_COLUMNS = new Set([
  "title", "owner", "status", "fee", "waiting", "checkouts", "reminders", "ownerLiveAds", "price",
]);

function isDefaultColumn(column: ListingColumn, tab: FilterTab): boolean {
  return tab === "awaitingPayment" ? AWAITING_PAYMENT_COLUMNS.has(column.key) : column.defaultVisible;
}

/** Which columns to render, from `?cols=` (`?payCols=` on Awaiting payment) — falling back to the default set when absent, and
 * ignoring unknown keys so an old bookmark can't render a blank table. Order follows the column
 * registry, not the order the keys happen to appear in the URL. */
function visibleColumnKeys(sp: SearchParams, all: ListingColumn[], tab: FilterTab): Set<string> {
  const raw = str(sp[columnsParamFor(tab)]);
  if (raw === undefined) return new Set(all.filter((c) => isDefaultColumn(c, tab)).map((c) => c.key));
  const known = new Set(all.map((c) => c.key));
  const chosen = raw.split(",").map((k) => k.trim()).filter((k) => known.has(k));
  // An explicitly empty `?cols=` would otherwise render a table of nothing but checkboxes.
  return chosen.length > 0 ? new Set(chosen) : new Set(all.filter((c) => isDefaultColumn(c, tab)).map((c) => c.key));
}

export function AdminListingsTable({
  items,
  sp,
  tab,
  viewKey,
  cities,
  areas,
}: {
  items: AdminListingRowDto[];
  sp: SearchParams;
  tab: FilterTab;
  /** Which list this is (tab and filters, not page or order): a selection lasts while it stays the same. */
  viewKey: string;
  /** Only id and name: the whole city list rides in the page payload, so the page slims it. */
  cities: Pick<City, "id" | "name">[];
  areas: Area[];
}) {
  const router = useRouter();
  const [storedAds, setSelected] = useListingSelection(viewKey);
  // The last row ticked, where a Shift-click range starts.
  const lastClicked = useRef<string | null>(null);
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  // What the server says publishing the selection would do; open while the admin is confirming. Any change to the selection
  // closes it, so what is confirmed is always what was checked.
  const [publishCheck, setPublishCheck] = useState<BulkPublishCheckItemDto[] | null>(null);
  // The same for the two other actions that ask first. Only one confirmation is open at a time.
  const [confirming, setConfirming] = useState<"remind" | "deactivate" | null>(null);
  // Expand-on-demand, cached, multiple rows can stay open at once — same shape as
  // ConversationsTable/PageVisitsTable, fetching the full ListingDetailDto only once per listing.
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState<Record<string, ListingDetailDto | "loading" | "error">>({});

  async function onToggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (details[id] !== undefined) return;

    setDetails((prev) => ({ ...prev, [id]: "loading" }));
    const result = await fetchListingDetailAction(id);
    setDetails((prev) => ({ ...prev, [id]: result.success ? result.listing : "error" }));
  }

  // Every row is selectable. The bar offers only the actions that fit some of the selected ads (lib/listingBulkActions.ts), and
  // the server applies its own rules to each ad and reports per listing in the summary below.
  const freshById = new Map(items.map((item) => [item.id, item]));
  // Ads on this page as they are now; those on other pages as they were when ticked. The server checks each one again anyway.
  const selectedAds: BulkAd[] = storedAds.map((ad) => freshById.get(ad.id) ?? ad);
  const selected = new Set(selectedAds.map((ad) => ad.id));
  const onOtherPages = selectedAds.filter((ad) => !freshById.has(ad.id)).length;
  const allSelected = items.length > 0 && items.every((item) => selected.has(item.id));
  const pendingPostedCount = adsFor("posted", items).length;

  const cityId = str(sp.cityId);

  const columns: ListingColumn[] = [
    {
      key: "created",
      label: "Created",
      sortField: "createdAt",
      render: (item) => formatDateTime(item.createdAt),
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "owner",
      label: "Owner",
      sortField: "owner",
      // Filtering by owner already exists above the table (the UserPicker "Posted by" filter in
      // page.tsx) — a second filter here on the same field would just fight it. SKIP_REMEMBER_PARAM
      // so clicking through from a listing to "everything this owner posted" is a one-off jump, not
      // something that silently becomes the remembered Posted-by filter for every later bare visit
      // to this screen — only actually typing/picking a name in the UserPicker should persist.
      render: (item) => (
        <Link
          href={`/?userId=${item.owner.id}&userLabel=${encodeURIComponent(item.owner.name ?? item.owner.phone ?? item.owner.id)}&${SKIP_REMEMBER_PARAM}=1`}
        >
          {item.owner.name ?? item.owner.phone ?? item.owner.id}
        </Link>
      ),
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "title",
      label: "Title",
      sortField: "title",
      filter: <input name="search" defaultValue={str(sp.search) ?? ""} placeholder="contains…" style={headerInputStyle} />,
      render: (item) => {
        const mark = featuredMark(item);
        return mark ? (
          <>
            {item.title}
            <div style={{ marginTop: 4, fontWeight: 400 }}>
              <HighlightBadge highlight={mark} text={mark === "featured" ? "Featured now" : "Was featured"} />
            </div>
          </>
        ) : (
          item.title
        );
      },
      defaultVisible: true,
    },
    {
      key: "status",
      label: "Listing status",
      sortField: "status",
      filter: (
        <select name="status" defaultValue={str(sp.status) ?? ""} style={headerSelectStyle}>
          {STATUS_FILTER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ),
      render: (item) => (
        <ListingStatusBadge
          status={item.status}
          publishState={item.publishState}
          publishAt={item.publishAt ?? null}
          previewOnly={!!item.previewOnly}
          photosPending={!!item.photosPending}
        />
      ),
      defaultVisible: true,
      nowrap: true,
    },
    // The next five are filled in only for ads awaiting payment. The BFF can't sort by any but the waiting time.
    {
      key: "fee",
      label: "Fee owed",
      render: ({ awaitingPayment: a }) => (a ? (a.fee > 0 ? formatMoney(currentAdminMarket().id, a.fee) : "None") : dash),
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "waiting",
      label: "Waiting",
      sortField: "createdAt",
      render: ({ awaitingPayment: a, createdAt }) =>
        a ? <span title={`Saved ${formatDateTime(createdAt)}`}>{waitingText(a.waitingMinutes)}</span> : dash,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "checkouts",
      label: "Payment tried",
      render: ({ awaitingPayment: a }) =>
        a ? (
          <WithDate
            text={a.checkoutsOpened === 0 ? "Never" : a.checkoutsOpened === 1 ? "Opened once" : `Opened ${a.checkoutsOpened} times`}
            at={a.lastCheckoutAt}
          />
        ) : (
          dash
        ),
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "reminders",
      label: "Reminders sent",
      render: ({ awaitingPayment: a }) =>
        a ? <WithDate text={a.remindersSent === 0 ? "None" : `${a.remindersSent} of 3`} at={a.lastReminderAt} /> : dash,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "ownerLiveAds",
      label: "Owner's live ads",
      render: ({ awaitingPayment: a }) => (a ? a.ownerLiveAds : dash),
      defaultVisible: false,
    },
    {
      key: "moderation",
      label: "Moderation",
      sortField: "moderationState",
      // No filter input: the Needs review / Flagged / All tabs above the table are this column's
      // filter, and a second control for the same field would just fight them.
      render: (item) => <StatusBadge moderationState={item.moderationState} adminReviewed={item.adminReviewed} />,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "category",
      label: "Category",
      sortField: "category",
      filter: (
        <select name="category" defaultValue={str(sp.category) ?? ""} style={headerSelectStyle}>
          <option value="">Any</option>
          {(Object.keys(CATEGORY_LABELS) as ListingCategory[]).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      ),
      render: (item) => CATEGORY_LABELS[item.category] ?? item.category,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "transactionType",
      label: "Transaction",
      sortField: "transactionType",
      filter: (
        <select name="transactionType" defaultValue={str(sp.transactionType) ?? ""} style={headerSelectStyle}>
          <option value="">Any</option>
          {(Object.keys(TRANSACTION_TYPE_LABELS) as TransactionType[]).map((t) => (
            <option key={t} value={t}>
              {TRANSACTION_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      ),
      render: (item) => TRANSACTION_TYPE_LABELS[item.transactionType] ?? item.transactionType,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "city",
      label: "City",
      // Searchable rather than a plain <select>, and auto-submitting: it binds to the page's
      // ancestor filter form (see page.tsx). Without the `areaId` reset, picking a new city would
      // resubmit the old city's area and filter to nothing. Area *must* auto-submit here too —
      // its option list is fetched server-side for the chosen city, so the reload is what
      // populates it.
      filter: (
        <SearchableSelect
          name="cityId"
          defaultValue={cityId}
          autoSubmit
          resetFieldsOnChange={["areaId"]}
          width={116}
          ariaLabel="Filter by city"
          placeholder="Search cities…"
          options={cities.map((c) => ({ value: c.id, label: c.name }))}
        />
      ),
      render: (item) => item.cityName,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "area",
      label: "Area",
      // Still city-gated: `areas` is only fetched for the selected city, and the BFF's areaId
      // filter is per-city, so there's no meaningful all-cities area list to search.
      filter: (
        <SearchableSelect
          name="areaId"
          defaultValue={str(sp.areaId)}
          autoSubmit
          disabled={!cityId}
          disabledLabel="Pick a city"
          width={116}
          ariaLabel="Filter by area"
          placeholder="Search areas…"
          options={areas.map((a) => ({ value: a.id, label: a.name }))}
        />
      ),
      render: (item) => item.area,
      defaultVisible: false,
      nowrap: true,
    },
    {
      key: "source",
      label: "Source",
      sortField: "source",
      render: (item) => <SourceBadge source={item.source} />,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "claimSource",
      label: "Claimed via",
      sortField: "claimSource",
      render: (item) => <ClaimSourceBadge source={item.claimSource} />,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "notification",
      label: "Notification",
      render: (item) => (
        <PostedNotificationBadge
          sent={item.postedNotificationSent}
          channel={item.postedNotificationChannel}
          sentAt={item.postedNotificationSentAt}
          deliveryStatus={item.postedNotificationDeliveryStatus}
        />
      ),
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "boostPromo",
      label: "Feature promo",
      render: (item) => <BoostPromoBadge promo={item.boostPromo} />,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "boosted",
      label: "Featured",
      sortField: "boosted",
      filter: (
        <select name="boosted" defaultValue={str(sp.boosted) ?? ""} style={headerSelectStyle}>
          {FEATURED_FILTER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ),
      render: (item) => <BoostedBadge boostedUntil={item.boostedUntil} isBoosted={item.isBoosted} />,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "views",
      label: "Total views",
      sortField: "viewCount",
      render: (item) => item.viewCount,
      defaultVisible: true,
    },
    {
      key: "organicViews",
      label: "Unique signed-in views",
      sortField: "organicViewCount",
      render: (item) => item.organicViewCount,
      defaultVisible: true,
    },
    {
      key: "anonymousViews",
      label: "Anonymous views",
      sortField: "anonymousViewCount",
      render: (item) => item.anonymousViewCount,
      defaultVisible: true,
    },
    { key: "likes", label: "Likes", sortField: "likeCount", render: (item) => item.likeCount, defaultVisible: true },
    {
      key: "messages",
      label: "Messages",
      sortField: "messageCount",
      render: (item) => item.messageCount ?? 0,
      defaultVisible: true,
    },
    {
      key: "price",
      label: "Price",
      sortField: "price",
      render: (item) => `${listingPriceText(item, "full")}${item.priceQualifier ? ` ${item.priceQualifier}` : ""}`,
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "updated",
      label: "Modified",
      sortField: "updatedAt",
      render: (item) => formatDateTime(item.updatedAt),
      defaultVisible: true,
      nowrap: true,
    },
    {
      key: "expires",
      label: "Expires",
      sortField: "expiresAt",
      render: (item) => formatDate(item.expiresAt),
      defaultVisible: false,
      nowrap: true,
    },
  ];

  const visibleKeys = visibleColumnKeys(sp, columns, tab);
  const visible = columns.filter((c) => visibleKeys.has(c.key));
  const hasAnyFilter = visible.some((c) => c.filter);

  function closeConfirmations() {
    setPublishCheck(null);
    setConfirming(null);
  }

  function changeSelection(ads: BulkAd[]) {
    closeConfirmations();
    setSelected(ads);
  }

  function toggleAll() {
    changeSelection(withSelected(selectedAds, items, !allSelected));
  }

  function toggleOne(id: string, shift: boolean) {
    changeSelection(toggledSelection(selectedAds, items, id, shift ? lastClicked.current : null));
    lastClicked.current = id;
  }

  /** After an action, only the ads it skipped stay ticked. */
  function keepSelected(skipped: { listingId: string }[]) {
    const ids = new Set(skipped.map((r) => r.listingId));
    setSelected(selectedAds.filter((ad) => ids.has(ad.id)));
  }

  const notLive = selectedAds.filter((item) => item.publishState !== "live");
  const fits: Record<ListingBulkAction, BulkAd[]> = {
    review: adsFor("review", selectedAds),
    publish: adsFor("publish", selectedAds),
    remind: adsFor("remind", selectedAds),
    posted: adsFor("posted", selectedAds),
    promo: adsFor("promo", selectedAds),
    deactivate: adsFor("deactivate", selectedAds),
  };
  const nothingFits = Object.values(fits).every((ads) => ads.length === 0);
  const tooMany = (count: number, most = MAX_BULK_ADS) => (count > most ? `Select ${most} of these ads or fewer` : undefined);

  async function onCheckPublish() {
    closeConfirmations();
    setPending(true);
    setSummary(null);
    const result = await checkBulkPublishAction(notLive.map((item) => item.id));
    setPending(false);
    if (result.success) setPublishCheck(result.items);
    else setSummary(`Failed: ${result.error}`);
  }

  async function onPublish(includePreviewOnly: boolean) {
    if (!publishCheck) return;
    setPending(true);
    const result = await bulkPublishAction({ listingIds: publishCheck.map((i) => i.listingId), includePreviewOnly });
    setPending(false);
    setPublishCheck(null);
    if ("success" in result) {
      // The request may have got part way before it failed, so show the real state rather than assume nothing happened.
      setSummary(`Failed: ${result.error}. Some ads may already be live, so check the list before trying again.`);
      router.refresh();
      return;
    }
    const titles = new Map(publishCheck.map((i) => [i.listingId, i.title]));
    const skipped = result.results.filter((r) => !r.success);
    const detail = skipped.map((r) => `${titles.get(r.listingId) ?? r.listingId}: ${r.error}`).join("; ");
    setSummary(`${result.sent} published${skipped.length > 0 ? `, ${skipped.length} skipped. ${detail}` : ""}`);
    keepSelected(skipped);
    router.refresh();
  }

  /** Every other action takes the ads it fits and reports a result per ad, so they share one handler. `done` is what happened to
   * the ads that went through: "3 reminded". */
  async function runBulk(
    ads: BulkAd[],
    done: string,
    run: (listingIds: string[]) => Promise<SendPostedNotificationResponseDto | { success: false; error: string }>,
  ) {
    if (ads.length === 0) return;
    setPending(true);
    setSummary(null);
    const result = await run(ads.map((ad) => ad.id));
    setPending(false);
    closeConfirmations();
    if ("success" in result) {
      setSummary(`Failed: ${result.error}`);
      router.refresh();
      return;
    }
    const titles = new Map(ads.map((ad) => [ad.id, ad.title]));
    const skipped = result.results.filter((r) => !r.success);
    const detail = skipped.map((r) => `${titles.get(r.listingId) ?? r.listingId}: ${r.error}`).join("; ");
    setSummary(`${result.sent} ${done}${skipped.length > 0 ? `, ${skipped.length} skipped. ${detail}` : ""}`);
    keepSelected(skipped);
    router.refresh();
  }

  return (
    <div>
      {selected.size > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 12,
            marginBottom: 12,
            padding: "10px 14px",
            border: "1px solid var(--border)",
            borderRadius: 10,
            background: "var(--surface)",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700 }}>
            {selected.size} selected
            {onOtherPages > 0 && <span style={{ fontWeight: 400, color: "var(--muted)" }}>, {onOtherPages} not on this page</span>}
          </span>
          <button
            type="button"
            onClick={() => changeSelection([])}
            disabled={pending}
            style={{ ...secondaryActionButtonStyle, border: "none", padding: "7px 0", color: "var(--muted)" }}
          >
            Clear
          </button>
          {fits.review.length > 0 && (
            <button
              type="button"
              onClick={() => void runBulk(fits.review, "marked reviewed", bulkMarkReviewedAction)}
              disabled={pending || fits.review.length > MAX_BULK_ADS}
              style={actionButtonStyle}
              title={tooMany(fits.review.length)}
            >
              Mark reviewed ({fits.review.length})
            </button>
          )}
          {fits.publish.length > 0 && (
            <button
              type="button"
              onClick={() => void onCheckPublish()}
              disabled={pending || publishCheck !== null || notLive.length > MAX_BULK_ADS}
              style={actionButtonStyle}
              title={tooMany(notLive.length)}
            >
              Publish without payment ({fits.publish.length})
            </button>
          )}
          {fits.remind.length > 0 && (
            <button
              type="button"
              onClick={() => {
                closeConfirmations();
                setConfirming("remind");
              }}
              disabled={pending || confirming === "remind" || fits.remind.length > MAX_BULK_ADS}
              style={actionButtonStyle}
              title={tooMany(fits.remind.length)}
            >
              Send payment reminder ({fits.remind.length})
            </button>
          )}
          {fits.posted.length > 0 && (
            <button
              type="button"
              onClick={() => void runBulk(fits.posted, "sent", sendPostedNotificationAction)}
              disabled={pending || fits.posted.length > MAX_BULK_MESSAGES}
              style={actionButtonStyle}
              title={tooMany(fits.posted.length, MAX_BULK_MESSAGES)}
            >
              Send posted notification ({fits.posted.length})
            </button>
          )}
          {fits.promo.length > 0 && (
            <>
              {/* Boost/Instant Alerts promotion to the owners of the selected live ads. Secondary
                * styling because it is marketing: reaching for it should be a decision, not the
                * thing your cursor lands on. type="button" so these don't submit the surrounding
                * filter form. */}
              <button
                type="button"
                onClick={() => void runBulk(fits.promo, "sent", sendBoostPromotionAction)}
                disabled={pending || fits.promo.length > MAX_BULK_MESSAGES}
                style={secondaryActionButtonStyle}
                title={
                  tooMany(fits.promo.length, MAX_BULK_MESSAGES) ??
                  "Emails (or WhatsApps) the owner a Feature / Instant Alerts offer linking straight to checkout for that ad"
                }
              >
                Send Feature promo ({fits.promo.length})
              </button>
              {/* The same offer as an in-app message from "Bhavano Admin" in the owner's inbox (plus a
                * push if they have the app). Free, and it has its own cooldown, so it can follow an
                * email/WhatsApp promo. The "Boost promo" column counts these as "in-app". */}
              <button
                type="button"
                onClick={() => void runBulk(fits.promo, "sent", sendBoostMessageAction)}
                disabled={pending || fits.promo.length > MAX_BULK_MESSAGES}
                style={secondaryActionButtonStyle}
                title={
                  tooMany(fits.promo.length, MAX_BULK_MESSAGES) ??
                  "Sends the owner an in-app Feature / Instant Alerts message from Bhavano Admin (push notification if they have the app). Free — the admin's own name is never shown."
                }
              >
                Send Feature message (in-app) ({fits.promo.length})
              </button>
            </>
          )}
          {fits.deactivate.length > 0 && (
            <button
              type="button"
              onClick={() => {
                closeConfirmations();
                setConfirming("deactivate");
              }}
              disabled={pending || confirming === "deactivate" || fits.deactivate.length > MAX_BULK_ADS}
              style={{ ...secondaryActionButtonStyle, color: "var(--danger)" }}
              title={tooMany(fits.deactivate.length)}
            >
              Deactivate ({fits.deactivate.length})
            </button>
          )}
          {nothingFits && <span style={{ fontSize: 12.5, color: "var(--muted)" }}>No bulk action fits these ads</span>}
          {pending && <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Working…</span>}
          {pendingPostedCount > 0 && (
            <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
              {pendingPostedCount} live on this page never got the posted notification
            </span>
          )}
        </div>
      )}

      {publishCheck && (
        <BulkPublishPanel
          items={publishCheck}
          alreadyLive={selectedAds.length - notLive.length}
          pending={pending}
          onConfirm={(includePreviewOnly) => void onPublish(includePreviewOnly)}
          onCancel={() => setPublishCheck(null)}
        />
      )}

      {confirming && fits[confirming].length > 0 && (
        <BulkConfirmPanel
          action={confirming}
          ads={fits[confirming]}
          leftOut={selectedAds.length - fits[confirming].length}
          pending={pending}
          onConfirm={() =>
            void (confirming === "remind"
              ? runBulk(fits.remind, "reminded", sendPaymentRemindersAction)
              : runBulk(fits.deactivate, "deactivated", bulkDeactivateAction))
          }
          onCancel={closeConfirmations}
        />
      )}

      {summary && <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 12px" }}>{summary}</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start", justifyContent: "space-between" }}>
        <ColumnSelector columns={columns} visibleKeys={visibleKeys} sp={sp} param={columnsParamFor(tab)} />
        {/* A plain link, not next/link: it's a file download, and prefetching it would build the file on hover. */}
        <a
          href={listingsExportHref(sp, tab)}
          download
          title="Every ad in this list, all pages, as a spreadsheet file (up to 50,000). No owner names, phones or emails."
          style={{ ...secondaryActionButtonStyle, color: "var(--text-soft)", background: "var(--surface)", textDecoration: "none", whiteSpace: "nowrap" }}
        >
          Export CSV
        </a>
      </div>

      {/* Header inputs bind to the page's ancestor <form> (see page.tsx) — one "Apply filters"
          submit for bar + columns. CarriedParams only keeps filters whose column is currently
          hidden (hiding a column must not silently widen the result set); everything the bar and
          visible headers already own is omitted so we don't double-submit the same name. */}
      <CarriedParams
        sp={sp}
        omit={[
          "page",
          // Apply is the admin choosing a filter, so it must be remembered — see SKIP_REMEMBER_PARAM.
          SKIP_REMEMBER_PARAM,
          ...LISTINGS_FORM_OWNED_PARAMS,
          ...visible.filter((c) => c.filter).map((c) => filterNameFor(c)),
        ]}
      />
      <HighlightLegend keys={["featured", "featuredPast"]} labels={{ featured: "Featured now", featuredPast: "Was featured" }} />
      {/* Its own scroll box (both ways) so the header and the first columns can stick, as on Page visits. */}
      <div style={{ overflow: "auto", maxHeight: "calc(100vh - 90px)", border: "1px solid var(--border)", borderRadius: 10 }}>
        <table className="pv-table listings-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
              <th style={thStyle} className="pv-sticky-col">
                {items.length > 0 && (
                  <input type="checkbox" aria-label="Select every ad on this page" checked={allSelected} onChange={toggleAll} />
                )}
              </th>
              {visible.map((c) => (
                <th key={c.key} style={thStyle} className={stickyClass(c)}>
                  {c.sortField ? (
                    <SortableHeader
                      label={c.label}
                      href={buildSuffixSortHref("/", sp, c.sortField, defaultSortFor(tab))}
                      direction={suffixSortDirectionFor(sp, c.sortField, defaultSortFor(tab))}
                    />
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
            {hasAnyFilter && (
              <tr style={{ background: "var(--surface-alt)" }}>
                {/* Empty corner cell — Apply lives in the page bar, not a second "Go" here. */}
                <th style={filterThStyle} className="pv-sticky-col" />
                {visible.map((c) => (
                  <th key={c.key} style={filterThStyle} className={stickyClass(c)}>
                    {c.filter ?? null}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {items.map((item) => {
              const isOpen = expandedIds.has(item.id);
              const mark = featuredMark(item);
              const marks = mark ? [mark] : [];
              return (
                <Fragment key={item.id}>
                  <tr
                    className={`admin-table-row${selected.has(item.id) ? " admin-table-row-selected" : ""}`}
                    onClick={() => router.push(`/listings/${item.id}`)}
                    style={{
                      borderTop: "1px solid var(--border)",
                      ...(selected.has(item.id) ? {} : rowHighlightStyle(marks)),
                      ...rowHighlightVars(marks),
                    }}
                  >
                    <td className="pv-sticky-col" style={{ ...tdStyle, whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => onToggleExpand(item.id)}
                          aria-label={isOpen ? "Collapse details" : "Expand details"}
                          style={expandButtonStyle}
                        >
                          {isOpen ? "▾" : "▸"}
                        </button>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.title}`}
                          title="Shift-click to select a range"
                          checked={selected.has(item.id)}
                          onChange={(e) => toggleOne(item.id, (e.nativeEvent as MouseEvent).shiftKey === true)}
                        />
                      </div>
                    </td>
                    {visible.map((c) => (
                      <td
                        key={c.key}
                        className={stickyClass(c)}
                        style={{
                          ...tdStyle,
                          ...(c.nowrap ? { whiteSpace: "nowrap" as const } : {}),
                          ...(c.key === "title" ? { fontWeight: 700, maxWidth: 260 } : {}),
                        }}
                      >
                        {c.render(item)}
                      </td>
                    ))}
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={visible.length + 1} style={{ padding: 0, borderTop: "1px solid var(--border)" }}>
                        <ListingRowDetail state={details[item.id]} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {items.length === 0 && (
              <tr style={{ borderTop: "1px solid var(--border)" }}>
                {/* Inside the table, so the header filters stay reachable — filtering down to
                    nothing must not remove the controls needed to widen the filter again. */}
                <td
                  colSpan={visible.length + 1}
                  style={{ ...tdStyle, color: "var(--muted)", textAlign: "center", padding: "20px 12px" }}
                >
                  Nothing matches these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Query params owned by the listings page filter bar / link controls — CarriedParams must not
 * re-emit them as hidden inputs when the table sits inside that same form (would double-submit). */
const LISTINGS_FORM_OWNED_PARAMS = [
  "tab",
  "bulkImport",
  "userId",
  "userLabel",
  "createdFrom",
  "createdTo",
  "updatedFrom",
  "updatedTo",
  "sort",
  "cols",
  "limit",
] as const;

/** The query-param name a column's filter input uses — needed so `CarriedParams` doesn't emit a
 * hidden duplicate of a value the visible header input is already submitting. */
function filterNameFor(column: ListingColumn): string {
  if (column.key === "title") return "search";
  if (column.key === "city") return "cityId";
  if (column.key === "area") return "areaId";
  return column.key;
}

/** Keeps filters whose inputs aren't currently on the page alive through Apply — typically a
 * column filter whose column is hidden. `omit` covers `page` (filter changes reset to page 1),
 * every field the page bar / visible headers already submit, and anything else that would
 * otherwise double-submit. */
function CarriedParams({ sp, omit }: { sp: SearchParams; omit: string[] }) {
  const skip = new Set(omit);
  return (
    <>
      {Object.entries(sp).map(([key, value]) => {
        const v = carriedValue(key, value);
        if (v === undefined || skip.has(key)) return null;
        return <input key={key} type="hidden" name={key} value={v} />;
      })}
    </>
  );
}

/** Which columns the table shows, as `?cols=` rather than client state — pagination here is a
 * full-page navigation, so a client-only choice would reset the moment the admin turned a page.
 * A plain `<details>` so it needs no popover/outside-click handling, and each checkbox is one
 * link rather than a form: toggling is a single navigation either way. */
function ColumnSelector({
  columns,
  visibleKeys,
  sp,
  param,
}: {
  columns: ListingColumn[];
  visibleKeys: Set<string>;
  sp: SearchParams;
  /** The query param that holds this tab's column choice. */
  param: string;
}) {
  function hrefToggling(key: string): string {
    const next = new Set(visibleKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);

    const params = new URLSearchParams();
    for (const [k, value] of Object.entries(sp)) {
      if (k === param || k === "page") continue;
      const v = carriedValue(k, value);
      if (v !== undefined) params.set(k, v);
    }
    // Registry order, not click order, so the URL is stable regardless of how it was built.
    const ordered = columns.filter((c) => next.has(c.key)).map((c) => c.key);
    if (ordered.length > 0) params.set(param, ordered.join(","));
    return `/?${params.toString()}`;
  }

  const hiddenCount = columns.length - visibleKeys.size;

  return (
    <details style={{ marginBottom: 12 }}>
      <summary
        style={{
          cursor: "pointer",
          fontSize: 12.5,
          fontWeight: 700,
          color: "var(--text-soft)",
          display: "inline-block",
          padding: "7px 12px",
          border: "1px solid var(--border)",
          borderRadius: 8,
          background: "var(--surface)",
        }}
      >
        Columns ({visibleKeys.size}/{columns.length})
        {hiddenCount > 0 && <span style={{ color: "var(--muted)", fontWeight: 400 }}> · {hiddenCount} hidden</span>}
      </summary>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginTop: 8,
          padding: 12,
          border: "1px solid var(--border)",
          borderRadius: 10,
          background: "var(--surface)",
        }}
      >
        {columns.map((c) => {
          const on = visibleKeys.has(c.key);
          return (
            <Link
              key={c.key}
              href={hrefToggling(c.key)}
              style={{
                fontSize: 12,
                fontWeight: 700,
                textDecoration: "none",
                padding: "5px 10px",
                borderRadius: 999,
                border: `1px solid ${on ? "var(--green)" : "var(--border)"}`,
                color: on ? "var(--green)" : "var(--muted)",
                background: on ? "var(--surface-alt)" : "transparent",
                whiteSpace: "nowrap",
              }}
            >
              {on ? "✓ " : ""}
              {c.label}
            </Link>
          );
        })}
        {/* prefetch={false}: when no other filter is active this resolves to a bare "/" — the
          * same page it's rendered on — and see AdminNav.tsx's comment for why that specific case
          * needs prefetching disabled. */}
        <Link
          href={hrefResetting(sp, param)}
          prefetch={false}
          style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", alignSelf: "center" }}
        >
          Reset to default
        </Link>
      </div>
    </details>
  );
}

/** Drops the column choice entirely rather than listing the defaults out — an absent param is what "default
 * columns" means, so this keeps the URL clean and the default able to change later.
 *
 * When no other filter survives that drop, the result would otherwise be a bare "/" — the exact
 * shape middleware.ts's restore check is looking for, and this is a column reset, not a "please
 * bring back whatever filter I had" request. CLEAR_FILTERS_PARAM makes that explicit instead of
 * leaving it to look like a fresh arrival. */
function hrefResetting(sp: SearchParams, param: string): string {
  const params = new URLSearchParams();
  for (const [k, value] of Object.entries(sp)) {
    if (k === param || k === "page") continue;
    const v = carriedValue(k, value);
    if (v !== undefined) params.set(k, v);
  }
  const qs = params.toString();
  return qs ? `/?${qs}` : `/?${CLEAR_FILTERS_PARAM}=1`;
}

/** A short fact with when it last happened under it. */
function WithDate({ text, at }: { text: string; at: string | null }) {
  return (
    <>
      {text}
      {at && <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{formatDateTime(at)}</div>}
    </>
  );
}

const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  active: "Active",
  sold: "Sold",
  rented: "Rented",
  deactivated: "Deactivated",
};

/** The listing's own lifecycle state (active/sold/rented/deactivated) — distinct from the
 * moderation "Status" column next to it (needs review/reviewed/flagged), which is about admin
 * review, not whether the listing itself is live. A listing only ever leaves the public grid when
 * its own status changes — never just from its `expiresAt` passing (see
 * docs/plans/explicit-close-not-auto-expire.md) — so "Active" here always means publicly visible,
 * with no separate "Expired" state to show.
 *
 * `publishState: pending_checkout` is shown as a second badge beside lifecycle status — create()
 * still stores `status: active`, but the ad is not buyer-visible until publish payment completes. */
function ListingStatusBadge({
  status,
  publishState,
  publishAt,
  previewOnly,
  photosPending,
}: {
  status: ListingStatus;
  publishState: ListingPublishState;
  publishAt: string | null;
  previewOnly: boolean;
  photosPending: boolean;
}) {
  const statusLabel = LISTING_STATUS_LABELS[status];
  const statusColor =
    status === "active"
      ? "var(--green)"
      : status === "deactivated"
        ? "var(--danger)"
        : "var(--muted)";

  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      <Badge label={statusLabel} color={statusColor} />
      {publishState === "pending_checkout" && (
        <Badge label={photosPending ? "Not live — waiting for photos" : previewOnly ? "Not live — previewed, not posted" : "Not live — payment pending"} color="var(--danger)" />
      )}
      {publishState === "scheduled" && (
        <Badge
          label={publishAt ? `Scheduled — goes live ${formatDateTime(publishAt)}` : "Scheduled — not live yet"}
          color="var(--muted)"
        />
      )}
      {publishState === "awaiting_claim" && (
        <Badge label="Not live — awaiting seller claim" color="var(--danger)" />
      )}
    </span>
  );
}

function StatusBadge({ moderationState, adminReviewed }: { moderationState: string; adminReviewed: boolean }) {
  const label = moderationState === "flagged" ? "Flagged" : adminReviewed ? "Reviewed" : "Needs review";
  const color = moderationState === "flagged" ? "var(--danger)" : adminReviewed ? "var(--green)" : "var(--muted)";
  return <Badge label={label} color={color} />;
}

const SOURCE_LABELS: Record<ListingSource, string> = {
  direct: "Direct",
  manual: "Manual",
  google_api: "Google API",
};

function SourceBadge({ source }: { source?: ListingSource }) {
  if (!source) return dash;
  return <Badge label={SOURCE_LABELS[source]} color="var(--muted)" borderColor="var(--border)" />;
}

const CLAIM_SOURCE_LABELS: Record<ClaimSource, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  assisted: "Assisted",
};

/** Which outreach channel's claim link the owner actually clicked — see
 * Listing.claimSource's doc comment. Blank for a never-claimed (or non-bulk-imported) listing —
 * the overwhelming majority of rows. */
function ClaimSourceBadge({ source }: { source?: ClaimSource | null }) {
  if (!source) return dash;
  return <Badge label={CLAIM_SOURCE_LABELS[source]} color="var(--muted)" borderColor="var(--border)" />;
}

/** Whether the "your ad is live" acknowledgement was confirmed delivered — see
 * ListingDetailDto.postedNotificationSent's doc comment: derived from a real
 * ListingNotificationLog row, not a dispatch-attempted flag. Mirrors UsersTable's "welcomed"
 * badge for the same reason (a missing row could mean the owner has neither email nor phone, or
 * that the send itself failed — this doesn't distinguish those, it only says whether one landed). */
function PostedNotificationBadge({
  sent,
  channel,
  sentAt,
  deliveryStatus,
}: {
  sent?: boolean;
  channel?: string | null;
  sentAt?: string | null;
  deliveryStatus?: string | null;
}) {
  if (sent === undefined) return dash;
  const color = sent ? "var(--green)" : "var(--danger)";
  const label = sent
    ? `Sent · ${channel ?? "unknown"}${deliveryStatus ? ` · ${deliveryStatus}` : ""}${sentAt ? ` · ${formatDate(sentAt)}` : ""}`
    : "Not sent";
  return <Badge label={label} color={color} />;
}

/** Whether the Boost / Instant Alerts promotion has gone to this listing's owner, on which
 * channels, how many times and when the last one went.
 *
 * Counts, not a yes/no, because unlike the posted acknowledgement this one repeats: it can go
 * again after its 14-day cooldown, and "3× email, last in July" is a different decision from
 * "1×, yesterday" when choosing whether to send another. An owner with both an email and a phone
 * gets one row per channel per send, so `2× email · 2× WhatsApp` means two sends, not four. "in-app"
 * is the message from Bhavano Admin in the owner's inbox.
 *
 * "WhatsApp", not "SMS": the promotion has never gone out over SMS — the two channels are the
 * templated WhatsApp message and the email. */
function BoostPromoBadge({
  promo,
}: {
  promo?: { emailCount: number; whatsappCount: number; inAppCount: number; lastSentAt: string | null };
}) {
  if (!promo) return dash;
  const parts = [
    promo.emailCount > 0 ? `${promo.emailCount}× email` : null,
    promo.whatsappCount > 0 ? `${promo.whatsappCount}× WhatsApp` : null,
    promo.inAppCount > 0 ? `${promo.inAppCount}× in-app` : null,
  ].filter(Boolean);
  if (parts.length === 0) return <Badge label="Never sent" color="var(--muted)" borderColor="var(--border)" />;
  return (
    <Badge
      label={`${parts.join(" · ")}${promo.lastSentAt ? ` · ${formatDate(promo.lastSentAt)}` : ""}`}
      color="var(--green)"
    />
  );
}

/** Whether the listing is currently boosted right now — `boostedUntil` in the future — not
 * whether it was ever boosted (ListingBoost has the full purchase history for that; this is just
 * the live denormalized status, same field the public "⭐ Featured" badge reads). */
function BoostedBadge({ boostedUntil, isBoosted }: { boostedUntil: string | null; isBoosted: boolean }) {
  if (!isBoosted) return dash;
  return <Badge label={`Until ${formatDate(boostedUntil!)}`} color="var(--gold)" />;
}

/** One pill, so the badges above don't each carry their own copy of the same eight style
 * properties. */
function Badge({ label, color, borderColor }: { label: string; color: string; borderColor?: string }) {
  return (
    <span
      style={{
        display: "inline-block",
        whiteSpace: "nowrap",
        fontSize: 11,
        fontWeight: 700,
        color,
        border: `1px solid ${borderColor ?? color}`,
        borderRadius: 6,
        padding: "2px 8px",
      }}
    >
      {label}
    </span>
  );
}

const thStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontSize: 11.5,
  fontWeight: 700,
  color: "var(--muted)",
  whiteSpace: "nowrap",
};
const tdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };
const expandButtonStyle: React.CSSProperties = {
  background: "none",
  border: "1px solid var(--border)",
  borderRadius: 6,
  width: 20,
  height: 20,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  fontSize: 11,
  color: "var(--text-soft)",
  padding: 0,
  flexShrink: 0,
};

/** Tight under the labels it belongs to, with a bottom border so the two rows read as one header
 * block rather than the inputs looking like a first data row. */
const filterThStyle: React.CSSProperties = {
  padding: "0 8px 8px",
  borderBottom: "1px solid var(--border)",
  verticalAlign: "top",
};

const headerInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 7,
  padding: "5px 7px",
  fontSize: 12,
  background: "var(--surface)",
  color: "var(--text)",
  width: 120,
  fontWeight: 400,
};

const headerSelectStyle: React.CSSProperties = { ...headerInputStyle, width: 116 };

const secondaryActionButtonStyle: React.CSSProperties = {
  background: "none",
  color: "var(--text)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "7px 12px",
  fontSize: 12.5,
  fontWeight: 700,
  cursor: "pointer",
};

const actionButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "7px 12px",
  fontSize: 12.5,
  fontWeight: 700,
  cursor: "pointer",
};

/** The title stays in view beside the tick box (globals.css). */
function stickyClass(column: ListingColumn): string | undefined {
  return column.key === "title" ? "listings-sticky-title" : undefined;
}

/** A listing's highlight: featured while a boost runs, "was featured" once it has ended (the BFF's `everFeatured`). */
function featuredMark(item: { isBoosted: boolean; everFeatured?: boolean }): HighlightKey | null {
  if (item.isBoosted) return "featured";
  return item.everFeatured ? "featuredPast" : null;
}
