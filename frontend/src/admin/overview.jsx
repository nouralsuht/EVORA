import { useQuery } from "@tanstack/react-query";
import { adminRequest } from "../Api.js";
import { cssVariable, numberFormat } from "./shared.jsx";
const metrics = [
  ["profilesCount", "Skin Profiles"],
  ["analysesCount", "Skin Analyses"],
  ["productsCount", "Saved Products"],
  ["aiActionsThisMonth", "AI Actions This Month"],
  ["looksCount", "Saved Looks"],
  ["feedbackCount", "Feedback received"],
];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
function localTime(value) {
  const date = new Date(value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? "–" : dateFormat.format(date);
}
function ActivityChart({ days }) {
  if (!days.length) return <p>Activity data is unavailable.</p>;
  const maximum = Math.max(1, ...days.map(({ count }) => count));
  return (
    <>
      <div id="activity-chart">
        <div className="activity-bars" aria-hidden="true" style={cssVariable("--days", days.length)}>
          {days.map(({ date, count }) => (
            <div
              key={date}
              className="activity-bar"
              title={`${date} · ${count}`}
              style={cssVariable("--height", `${(count / maximum) * 100}%`)}
            />
          ))}
        </div>
        <div className="activity-axis">
          {[days[0], days[Math.floor(days.length / 2)], days.at(-1)].map((day, index) => (
            <span key={index}>{day.date.slice(5)}</span>
          ))}
        </div>
      </div>
      <details>
        <summary>Daily breakdown</summary>
        <ul id="activity-data">
          {days.map(({ date, count }) => (
            <li key={date}>
              {date} · {count}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
export function Overview({ token, initialData }) {
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["overview"],
    queryFn: ({ signal }) => adminRequest("overview", { token, signal }),
    initialData,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
  const planTotal = Math.max(
    1,
    data.planCounts.reduce((total, plan) => total + plan.count, 0),
  );
  return (
    <section id="admin-stats" aria-label="Admin statistics">
      <div className="dashboard-heading">
        <div>
          <h1 className="dashboard-title">Analytics overview</h1>
          <p>Skin analysis, saved activity and customer feedback.</p>
        </div>
      </div>
      <div className="stats-grid">
        {metrics.map(([key, label]) => (
          <article key={key}>
            <h2>{label}</h2>
            <strong>{data[key] ?? "–"}</strong>
          </article>
        ))}
      </div>
      <section className="panel activity-panel" aria-labelledby="plan-counts-title">
        <div className="panel-heading">
          <h2 id="plan-counts-title">Accounts by plan</h2>
          <button type="button" id="overview-refresh" disabled={isFetching} onClick={() => void refetch()}>
            Refresh overview
          </button>
        </div>
        <p>Counts accounts with activity or membership records in LUMÉRA.</p>
        <div id="overview-plans" className="stats-grid">
          {data.planCounts.map((plan) => (
            <article key={plan.name}>
              <h3>{plan.name}</h3>
              <strong>{numberFormat.format(plan.count)}</strong>
              <progress max={planTotal} value={plan.count} aria-label={`${plan.name} share of accounts`} />
            </article>
          ))}
        </div>
        <p id="overview-status" role="status">
          {isError && "Could not refresh the overview."}
        </p>
      </section>
      <section className="panel activity-panel" aria-labelledby="recent-user-activity">
        <h2 id="recent-user-activity">Recent saved activity</h2>
        <p>
          <strong>{data.routinesCount}</strong> saved routines · <strong>{data.remindersCount}</strong> accounts with reminder settings
        </p>
        {data.recentActivity.length === 0 ? (
          <p>No saved activity yet.</p>
        ) : (
          <div
            id="overview-activity-table"
            className="customer-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby="recent-user-activity"
          >
            <table className="customer-table overview-activity-table">
              <thead>
                <tr>
                  <th scope="col">Activity</th>
                  <th scope="col">Customer reference</th>
                  <th scope="col">Local time</th>
                </tr>
              </thead>
              <tbody>
                {data.recentActivity.map((event, index) => (
                  <tr key={index}>
                    <td>{event.action}</td>
                    <td>
                      <code>{event.reference}</code>
                    </td>
                    <td>{localTime(event.occurredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel activity-panel" aria-labelledby="activity-title">
        <div className="panel-heading">
          <h2 id="activity-title">Skin analysis activity</h2>
          <span>Last 14 days · UTC</span>
        </div>
        <ActivityChart days={data.analysisActivity ?? []} />
      </section>
    </section>
  );
}
