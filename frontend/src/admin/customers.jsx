import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { adminRequest, pagePath, pageSummary } from "../Api.js";
import { CustomerMap } from "./customer-map.jsx";
import { cssVariable, numberFormat, Pagination } from "./shared.jsx";
import { Globe, ScanFace, UserRound } from "lucide-react";
function CountryChart({ countries }) {
  const maximum = Math.max(1, ...countries.flatMap(({ profiles, analyses }) => [profiles, analyses]));
  return (
    <section className="country-chart" aria-labelledby="country-chart-title">
      <h3 id="country-chart-title">Profiles and analyses by country</h3>
      <div className="country-chart-legend">
        <span className="country-chart-profiles">Profiles</span>
        <span className="country-chart-analyses">Analyses</span>
      </div>
      {countries.length === 0 ? (
        <p>No country activity yet.</p>
      ) : (
        <div
          className="country-chart-scroll"
          tabIndex={0}
          role="region"
          aria-labelledby="country-chart-title"
        >
          <ul className="country-list" id="country-list">
            {countries.map((entry) => (
              <li key={entry.country ?? ""}>
                <div className="country-chart-columns">
                  {["profiles", "analyses"].map((series) => (
                    <div
                      key={series}
                      className={`country-chart-column country-chart-${series}`}
                      style={cssVariable("--height", `${(entry[series] / maximum) * 100}%`)}
                    >
                      <span aria-label={`${entry[series]} ${series}`}>
                        {numberFormat.format(entry[series])}
                      </span>
                    </div>
                  ))}
                </div>
                <span className="country-chart-name">{entry.country || "Country not provided"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
export function Customers({ token, active }) {
  const [page, setPage] = useState(1);
  const [subscription, setSubscription] = useState("all");
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["customers", subscription, page],
    queryFn: ({ signal }) => adminRequest(pagePath("customers", { page, subscription }), { token, signal }),
    enabled: active,
    placeholderData: keepPreviousData,
  });
  if (!active) return null;
  const countries = data?.countries ?? [];
  const customers = data?.customers;
  const metrics = [
    { label: "Customer profiles", value: data?.profilesCount, Icon: UserRound },
    {
      label: "Reported countries",
      value: data && countries.filter(({ country }) => country).length,
      Icon: Globe,
    },
    {
      label: "Skin analyses",
      value: data && countries.reduce((total, entry) => total + entry.analyses, 0),
      Icon: ScanFace,
    },
  ];
  return (
    <section id="admin-customers" aria-labelledby="customers-title">
      <header className="customer-hero">
        <div>
          <h1 id="customers-title">Customers</h1>
          <p>Saved beauty profiles and skin analysis activity.</p>
        </div>
      </header>
      <div className="customer-metrics" aria-label="Customer totals">
        {metrics.map(({ label, value, Icon }) => (
          <div key={label} className="customer-metric">
            <div>
              <span>{label}</span>
              <strong>{value === undefined ? "–" : numberFormat.format(value)}</strong>
            </div>
            <Icon className="customer-metric-icon" strokeWidth={1.6} aria-hidden="true" />
          </div>
        ))}
      </div>
      <section className="panel" aria-labelledby="country-title">
        <h2 id="country-title">Skin analyses by country</h2>
        {data && (
          <>
            <CustomerMap countries={countries} />
            <CountryChart countries={countries} />
          </>
        )}
      </section>
      <section className="panel" aria-labelledby="customer-directory-title">
        <div className="customer-panel-heading">
          <h2 id="customer-directory-title">Customer directory</h2>
          <div className="customer-panel-heading">
            <label htmlFor="customer-subscription">Subscription</label>
            <select
              id="customer-subscription"
              value={subscription}
              disabled={isFetching}
              onChange={(event) => {
                setSubscription(event.currentTarget.value);
                setPage(1);
              }}
            >
              <option value="all">All customers</option>
              <option value="active">Active subscriptions</option>
              <option value="stripe">Active via Stripe</option>
              <option value="admin">Active via admin</option>
            </select>
            <button type="button" disabled={isFetching} onClick={() => void refetch()}>
              Refresh
            </button>
          </div>
        </div>
        <p id="customer-status" role="status">
          {isFetching
            ? "Loading customers."
            : isError
              ? "Could not load customers. Try refreshing."
              : customers?.total
                ? pageSummary(customers)
                : "No customer profiles yet."}
        </p>
        <div
          className="customer-table-wrap"
          tabIndex={0}
          role="region"
          aria-labelledby="customer-directory-title"
        >
          <table className="customer-table">
            <thead>
              <tr>
                {[
                  "Customer reference",
                  "Country",
                  "Skin analyses",
                  "Plan",
                  "Subscription status",
                  "Source",
                  "Profile updated",
                ].map((heading) => (
                  <th key={heading} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {customers?.data.map((customer) => (
                <tr key={customer.reference}>
                  <td>{customer.reference}</td>
                  <td>{customer.country || "Not provided"}</td>
                  <td>{customer.analyses}</td>
                  <td>{customer.planName}</td>
                  <td>{customer.subscriptionStatus?.replaceAll("_", " ") ?? "–"}</td>
                  <td>{customer.subscriptionSource ?? "–"}</td>
                  <td>{customer.profileUpdatedAt ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={customers} label="Customer pages" busy={isFetching} onChange={setPage} />
      </section>
    </section>
  );
}
