import Link from "next/link";
import type { UserRole } from "@bhavano/types";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchUsers, type AdminUserSort } from "@/lib/bff";
import { buildPageHref, parsePage, parsePageSize, str, type SearchParams } from "@/lib/searchParams";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { UsersTable } from "@/components/UsersTable";
import { Pagination } from "@/components/Pagination";
import { SelectField } from "@/components/SelectField";

import { FullPageLink } from "@/components/FullPageLink";
const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: "user", label: "User" },
  { value: "admin", label: "Admin" },
];

const WELCOMED_OPTIONS: { value: "yes" | "no"; label: string }[] = [
  { value: "yes", label: "Welcomed" },
  { value: "no", label: "Not welcomed" },
];

const SELLER_TYPE_OPTIONS: { value: "owner" | "agent" | "unset"; label: string }[] = [
  { value: "owner", label: "Owner" },
  { value: "agent", label: "Agent / broker" },
  { value: "unset", label: "Not answered" },
];

function nonNegativeInteger(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const currentPage = parsePage(str(sp.page));
  const limit = parsePageSize(str(sp.limit));
  const q = str(sp.q);
  const name = str(sp.name);
  const phone = str(sp.phone);
  const email = str(sp.email);
  const city = str(sp.city);
  const minLiveListings = nonNegativeInteger(str(sp.minLiveListings));
  const maxLiveListings = nonNegativeInteger(str(sp.maxLiveListings));
  const minContactRevealsLeft = nonNegativeInteger(str(sp.minContactRevealsLeft));
  const maxContactRevealsLeft = nonNegativeInteger(str(sp.maxContactRevealsLeft));
  const role = str(sp.role) as UserRole | undefined;
  const welcomed = str(sp.welcomed) as "yes" | "no" | undefined;
  const purchaseRaw = str(sp.purchase);
  const purchase = purchaseRaw === "purchased" || purchaseRaw === "active" || purchaseRaw === "never" ? purchaseRaw : undefined;
  const sellerType = str(sp.sellerType) as "owner" | "agent" | "unset" | undefined;
  const from = str(sp.from);
  const to = str(sp.to);
  const result = await fetchUsers(accessToken, {
    offset: (currentPage - 1) * limit,
    q,
    name,
    phone,
    email,
    city,
    minLiveListings,
    maxLiveListings,
    minContactRevealsLeft,
    maxContactRevealsLeft,
    role,
    welcomed,
    purchase,
    sellerType,
    from,
    to,
    sort: str(sp.sort) as AdminUserSort | undefined,
    limit,
  });
  const totalPages = Math.max(1, Math.ceil(result.total / limit));

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Users</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px" }}>
          {result.total.toLocaleString()} match the current filters. &quot;Welcomed&quot; reflects an actual
          delivered welcome notification, not just an attempted one.
        </p>

        <form
          method="get"
          autoComplete="off"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            alignItems: "flex-end",
            marginBottom: 20,
            padding: 16,
            border: "1px solid var(--border)",
            borderRadius: 10,
            background: "var(--surface)",
          }}
        >
          <Field label="Search">
            <input name="q" defaultValue={q} placeholder="Name, phone or email" style={textInputStyle} />
          </Field>

          <Field label="Name">
            <input name="name" defaultValue={name} placeholder="Contains…" style={textInputStyle} />
          </Field>

          <Field label="Phone">
            <input name="phone" defaultValue={phone} placeholder="Contains…" style={textInputStyle} />
          </Field>

          <Field label="Email">
            <input name="email" defaultValue={email} placeholder="Contains…" style={textInputStyle} />
          </Field>

          <Field label="City">
            <input name="city" defaultValue={city} placeholder="Contains…" style={textInputStyle} />
          </Field>

          <Field label="Live ads min">
            <input type="number" name="minLiveListings" min="0" step="1" defaultValue={str(sp.minLiveListings) ?? ""} style={numberInputStyle} />
          </Field>

          <Field label="Live ads max">
            <input type="number" name="maxLiveListings" min="0" step="1" defaultValue={str(sp.maxLiveListings) ?? ""} style={numberInputStyle} />
          </Field>

          <Field label="Contact reveals left min">
            <input type="number" name="minContactRevealsLeft" min="0" step="1" defaultValue={str(sp.minContactRevealsLeft) ?? ""} style={numberInputStyle} />
          </Field>

          <Field label="Contact reveals left max">
            <input type="number" name="maxContactRevealsLeft" min="0" step="1" defaultValue={str(sp.maxContactRevealsLeft) ?? ""} style={numberInputStyle} />
          </Field>

          <Field label="Role">
            <SelectField name="role" defaultValue={role ?? ""} style={selectStyle}>
              <option value="">Any role</option>
              {ROLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </Field>

          <Field label="Purchases">
            <SelectField name="purchase" defaultValue={purchase ?? ""} style={selectStyle}>
              <option value="">Any</option>
              <option value="purchased">Has purchased</option>
              <option value="active">Active purchase now</option>
              <option value="never">Never purchased</option>
            </SelectField>
          </Field>

          <Field label="Notification status">
            <SelectField name="welcomed" defaultValue={welcomed ?? ""} style={selectStyle}>
              <option value="">Any status</option>
              {WELCOMED_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </Field>

          <Field label="Posts as">
            <SelectField name="sellerType" defaultValue={sellerType ?? ""} style={selectStyle}>
              <option value="">Anyone</option>
              {SELLER_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </Field>

          <Field label="From">
            <input type="date" name="from" defaultValue={from} style={dateInputStyle} />
          </Field>
          <Field label="To">
            <input type="date" name="to" defaultValue={to} style={dateInputStyle} />
          </Field>

          <button type="submit" style={applyButtonStyle}>
            Apply filters
          </button>
          {/* CLEAR_FILTERS_PARAM + prefetch={false} — see logins/page.tsx's comment on the same
            * link shape, and rememberedFilters.ts's decideFilterAction for the full reasoning. */}
          <Link
            href={`/users?${CLEAR_FILTERS_PARAM}=1`}
            prefetch={false}
            style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}
          >
            Reset
          </Link>
        </form>

        {result.items.length === 0 ? (
          <p style={{ color: "var(--muted)", fontSize: 14 }}>No users match these filters.</p>
        ) : (
          <UsersTable users={result.items} searchParams={sp} />
        )}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          buildHref={(p) => buildPageHref("/users", sp, p)}
          pageSize={limit}
          sp={sp}
        />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted)" }}>{label}</label>
      {children}
    </div>
  );
}

const textInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
  minWidth: 150,
};

const selectStyle: React.CSSProperties = { ...textInputStyle };

const dateInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
};

const numberInputStyle: React.CSSProperties = { ...textInputStyle, width: 130, minWidth: 110 };

const applyButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
};
