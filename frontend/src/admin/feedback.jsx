import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bug, Filter, Lightbulb, RefreshCw, Search } from "lucide-react";
import { adminRequest, pagePath, pageSummary } from "../Api.js";
import { cssVariable, Pagination, ratings, stars } from "./shared.jsx";
const experiences = ["Overall Experience", "Skin Analyses", "Saved Products", "Saved Looks"];
const statusItems = [
  { id: "new", label: "New", color: "#986884", icon: "•" },
  { id: "in_progress", label: "In progress", color: "#ac91c7", icon: "◔" },
  { id: "resolved", label: "Resolved", color: "#518c7b", icon: "✓" },
];
function FeedbackInsights({ counts = {} }) {
  const total = statusItems.reduce((sum, item) => sum + Number(counts[item.id] ?? 0), 0);
  let offset = 0;
  const bands = statusItems.flatMap(({ id, color }) => {
    const count = Number(counts[id] ?? 0);
    if (!count || !total) return [];
    const start = offset;
    offset += (count / total) * 100;
    return `${color} ${start}% ${offset}%`;
  });
  return (
    <div id="feedback-insights" className="feedback-insights">
      <div className="feedback-intro">
        <div>
          <h3>Customer feedback</h3>
          <p>Track bug reports, suggestions, and their progress.</p>
        </div>
        <svg className="feedback-illustration" viewBox="0 0 150 110" aria-hidden="true">
          <path
            d="M52 49h76a8 8 0 0 1 8 8v29a8 8 0 0 1-8 8h-13l-13 12V94H52a8 8 0 0 1-8-8V57a8 8 0 0 1 8-8Z"
            fill="#c9b9dc"
          />
          <path
            d="M17 20h88a9 9 0 0 1 9 9v34a9 9 0 0 1-9 9H43L25 88V72h-8a9 9 0 0 1-9-9V29a9 9 0 0 1 9-9Z"
            fill="#fff8fc"
            stroke="#805276"
            strokeWidth="2"
          />
          <path d="M27 39h65M27 52h44" stroke="#b47591" strokeWidth="4" strokeLinecap="round" />
          <path d="M126 7v19m-9-9h18" stroke="#895b80" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <section className="feedback-chart" aria-labelledby="feedback-chart-title">
        <h3 id="feedback-chart-title">Status breakdown</h3>
        <div className="feedback-chart-body">
          <div
            className="feedback-donut"
            aria-hidden="true"
            style={cssVariable(
              "--segments",
              bands.length ? `conic-gradient(${bands.join(", ")})` : "#efe6ee",
            )}
          >
            <strong>{total}</strong>
          </div>
          <ul className="feedback-chart-legend" aria-live="polite">
            {statusItems.map(({ id, label, color }) => (
              <li key={id} style={cssVariable("--status-color", color)}>
                <span>{label}</span>
                <strong>{counts[id] ?? 0}</strong>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
function ReviewRatings({ data, month }) {
  const counts = ratings.map((rating) => Number(data?.ratingDistribution?.[rating] ?? 0));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const average = total ? counts.reduce((sum, count, index) => sum + (index + 1) * count, 0) / total : 0;
  const maximum = Math.max(1, ...counts);
  const period = month
    ? new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${month}-01T00:00:00Z`),
      )
    : "All dates";
  const averages = data?.experienceAverages ?? [];
  return (
    <section id="admin-ratings" className="panel" aria-labelledby="rating-title">
      <h2 id="rating-title">Experience ratings</h2>
      <div className="review-rating-layout">
        <div className="review-rating-summary">
          <strong id="rating-average" className="rating-score">
            {total ? `${average.toFixed(1)}/5` : "–"}
          </strong>
          <div className="rating-summary-stars" aria-hidden="true">
            {stars(Math.round(average))}
          </div>
          <p id="rating-total">
            {total ? `· ${total} ${total === 1 ? "rating" : "ratings"}` : "No ratings yet"}
          </p>
        </div>
        <ol className="rating-columns" aria-label="Rating distribution">
          {ratings.map((rating, index) => (
            <li key={rating} data-rating={rating}>
              <span className="rating-column-count">{counts[index]}</span>
              <div className="rating-column-track" aria-hidden="true">
                <span
                  className="rating-column-bar"
                  style={cssVariable("--height", `${(100 * counts[index]) / maximum}%`)}
                />
              </div>
              <span aria-label={`${rating} stars`}>
                {rating}{" "}
                <span className="rating-axis-star" aria-hidden="true">
                  ★
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <section className="experience-comparison" aria-labelledby="experience-comparison-title">
        <h3 id="experience-comparison-title">Average by experience</h3>
        <p id="experience-comparison-period">{period} · scores out of 5</p>
        <ol className="experience-score-list" id="experience-score-list">
          {averages.length === 0 && <li>No ratings for this period.</li>}
          {averages.map((entry) => (
            <li key={entry.subject} className="experience-score-card">
              <span className="experience-score-name">{entry.subject}</span>
              <span
                className="experience-card-stars"
                aria-hidden="true"
                style={cssVariable("--score", `${(Number(entry.average) / 5) * 100}%`)}
              >
                ★★★★★
              </span>
              <div className="experience-score-meta">
                <strong>{Number(entry.average).toFixed(1)} / 5</strong>
                <small>
                  {entry.total} {Number(entry.total) === 1 ? "rating" : "ratings"}
                </small>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
function MessageStatus({ token, entry, disabled }) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (status) =>
      adminRequest(`feedback/${encodeURIComponent(entry.id)}`, {
        token,
        method: "PATCH",
        body: { status },
      }),
    onSuccess: async ({ status }) => {
      queryClient.setQueriesData({ queryKey: ["feedback", "feedback"] }, (current) => {
        const previous = current?.data.find((item) => item.id === entry.id)?.status;
        if (!current || !previous || previous === status) return current;
        const counts = { ...current.statusDistribution };
        counts[previous] = Math.max(0, Number(counts[previous] ?? 0) - 1);
        counts[status] = Number(counts[status] ?? 0) + 1;
        return {
          ...current,
          statusDistribution: counts,
          data: current.data.map((item) => (item.id === entry.id ? { ...item, status } : item)),
        };
      });
      await queryClient.invalidateQueries({ queryKey: ["feedback", "feedback"] });
    },
  });
  return (
    <div className="feedback-control feedback-status-control">
      Status
      <div className="feedback-status-buttons" role="group" aria-label="Message status">
        {statusItems.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            data-status={id}
            aria-pressed={entry.status === id}
            disabled={disabled || save.isPending}
            onClick={() => {
              if (entry.status !== id) save.mutate(id);
            }}
          >
            <span className="feedback-status-symbol" aria-hidden="true">
              {icon}
            </span>
            {label}
          </button>
        ))}
      </div>
      <span className="feedback-save-result" role="status">
        {save.isPending
          ? "Saving."
          : save.isError
            ? "Could not save. Try again."
            : save.isSuccess
              ? "Saved."
              : ""}
      </span>
    </div>
  );
}
function EntryCard({ entry, token, review, disabled }) {
  const date = entry.created_at?.slice(0, 10);
  const Icon = entry.type === "bug" ? Bug : Lightbulb;
  return (
    <li data-feedback-type={review ? undefined : entry.type}>
      {review ? (
        <div className="review-card-heading">
          <div>
            <strong>{entry.subject}</strong>
            {date && (
              <time className="review-card-meta" dateTime={date}>
                {date}
              </time>
            )}
          </div>
          {entry.rating !== null && entry.rating >= 1 && entry.rating <= 5 && (
            <span className="review-card-stars" role="img" aria-label={`${entry.rating} out of 5 stars`}>
              {stars(entry.rating)}
            </span>
          )}
        </div>
      ) : (
        <div className="feedback-entry-header">
          <Icon className="feedback-entry-icon" strokeWidth={1.6} aria-hidden="true" />
          <div>
            <strong>{entry.subject}</strong>
            <span className="feedback-entry-meta">
              {entry.type === "bug" ? "Bug report" : "Suggestion"}
              {date && ` · ${date}`}
            </span>
          </div>
        </div>
      )}
      {entry.message && <p>{entry.message}</p>}
      {!review && <MessageStatus token={token} entry={entry} disabled={disabled} />}
    </li>
  );
}
export function Feedback({ token, mode, active }) {
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const [subject, setSubject] = useState("");
  const [rating, setRating] = useState("");
  const [month, setMonth] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const review = mode === "review";
  const filters = review
    ? { page, type: mode, subject, rating, month, search: appliedSearch }
    : { page, type: type || mode };
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["feedback", mode, filters],
    queryFn: ({ signal }) => adminRequest(pagePath("feedback", filters), { token, signal }),
    enabled: active,
    placeholderData: keepPreviousData,
  });
  function applySearch(event) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(search.trim());
  }
  function refresh() {
    if (page === 1) void refetch();
    else setPage(1);
  }
  if (!active) return null;
  const filterCount = [subject, rating, month].filter(Boolean).length;
  const status = isFetching
    ? "Loading messages."
    : isError
      ? "Could not load feedback. Try refreshing."
      : data?.total
        ? pageSummary(data)
        : "No feedback matches this filter.";
  return (
    <div className="dashboard-panels" data-mode={mode}>
      {review && <ReviewRatings data={data} month={month} />}
      <section id="admin-feedback" data-mode={mode} className="panel" aria-labelledby="feedback-title">
        {!review && <FeedbackInsights counts={data?.statusDistribution} />}
        <div className="panel-heading">
          <h2 id="feedback-title">{review ? "Customer reviews" : "Feedback inbox"}</h2>
          {review ? (
            <>
              <details id="review-filter-menu" className="review-filter-menu">
                <summary>
                  <Filter className="review-tool-icon" aria-hidden="true" />
                  Filters{filterCount > 0 && <span id="review-filter-count">({filterCount})</span>}
                </summary>
                <div className="review-filter-fields">
                  <label className="feedback-control">
                    Experience
                    <select
                      value={subject}
                      disabled={isFetching}
                      onChange={(event) => {
                        setSubject(event.currentTarget.value);
                        setPage(1);
                      }}
                    >
                      <option value="">All experiences</option>
                      {experiences.map((experience) => (
                        <option key={experience}>{experience}</option>
                      ))}
                    </select>
                  </label>
                  <label className="feedback-control">
                    Stars
                    <select
                      value={rating}
                      disabled={isFetching}
                      onChange={(event) => {
                        setRating(event.currentTarget.value);
                        setPage(1);
                      }}
                    >
                      <option value="">All ratings</option>
                      {[...ratings].reverse().map((value) => (
                        <option key={value} value={value}>
                          {value}/5
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="feedback-control">
                    Month and year
                    <input
                      type="month"
                      value={month}
                      disabled={isFetching}
                      onChange={(event) => {
                        setMonth(event.currentTarget.value);
                        setPage(1);
                      }}
                    />
                  </label>
                </div>
              </details>
              <form
                className="review-tools-search"
                role="search"
                aria-label="Search reviews"
                onSubmit={applySearch}
              >
                <input
                  id="review-search"
                  type="search"
                  aria-label="Search reviews"
                  placeholder="Search reviews"
                  maxLength={150}
                  value={search}
                  disabled={isFetching}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setSearch(value);
                    if (!value && appliedSearch) {
                      setAppliedSearch("");
                      setPage(1);
                    }
                  }}
                />
                <button
                  type="submit"
                  id="review-search-button"
                  aria-label="Search"
                  title="Search"
                  disabled={isFetching}
                >
                  <Search className="review-tool-icon" aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <label className="feedback-control">
              Type
              <select
                value={type}
                disabled={isFetching}
                onChange={(event) => {
                  setType(event.currentTarget.value);
                  setPage(1);
                }}
              >
                <option value="">All types</option>
                <option value="bug">Bugs</option>
                <option value="suggestion">Suggestions</option>
              </select>
            </label>
          )}
          <button
            type="button"
            id="load-feedback"
            title="Refresh messages"
            aria-label="Refresh messages"
            data-review={review ? "" : undefined}
            disabled={isFetching}
            onClick={refresh}
          >
            {review ? <RefreshCw className="review-tool-icon" aria-hidden="true" /> : "Refresh messages"}
          </button>
        </div>
        {!review && (
          <p id="feedback-status" role="status">
            {status}
          </p>
        )}
        <ul id="feedback-list">
          {data?.data.map((entry) => (
            <EntryCard key={entry.id} entry={entry} token={token} review={review} disabled={isFetching} />
          ))}
        </ul>
        {review && (
          <p id="feedback-status" role="status">
            {status}
          </p>
        )}
        <Pagination page={data} label="Feedback and reviews pages" busy={isFetching} onChange={setPage} />
      </section>
    </div>
  );
}
