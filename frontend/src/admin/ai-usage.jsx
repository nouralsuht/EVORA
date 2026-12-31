import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest } from "../Api.js";
const usageKey = ["ai-usage"];
const limitInput = { type: "number", min: 0, max: 10_000, step: 1, required: true };
export function AiUsage({ token, onNavigate }) {
  const queryClient = useQueryClient();
  const [limits, setLimits] = useState({});
  const [membershipPlan, setMembershipPlan] = useState("premium");
  const [duration, setDuration] = useState("1");
  const usage = useQuery({
    queryKey: usageKey,
    queryFn: ({ signal }) => adminRequest("ai-usage", { token, signal }),
  });
  const saveLimits = useMutation({
    mutationFn: (body) => adminRequest("ai-usage", { token, method: "PATCH", body }),
    onSuccess: (data) => {
      queryClient.setQueryData(usageKey, data);
      setLimits({});
    },
  });
  const addPlan = useMutation({
    mutationFn: (body) => adminRequest("ai-usage/plans", { token, method: "POST", body }),
    onSuccess: ({ customPlans }) => {
      queryClient.setQueryData(usageKey, (current) => current && { ...current, customPlans });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
  const saveMembership = useMutation({
    mutationFn: (body) => adminRequest("ai-usage/membership", { token, method: "PATCH", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
    },
  });
  const data = usage.data;
  const plans = data
    ? [
        { code: "free", name: "Free", monthlyLimit: data.monthlyLimit },
        { code: "premium", name: "Premium", monthlyLimit: data.premiumLimit },
        ...data.customPlans,
      ]
    : [];
  const busy = usage.isFetching || saveLimits.isPending || addPlan.isPending || saveMembership.isPending;
  const customEnd = membershipPlan !== "free" && duration === "custom";
  function submitLimits(event) {
    event.preventDefault();
    if (!data || busy) return;
    const readLimit = (code, value) => Number(limits[code] ?? value);
    saveLimits.mutate({
      monthlyLimit: readLimit("free", data.monthlyLimit),
      premiumLimit: readLimit("premium", data.premiumLimit),
      customLimits: data.customPlans.map(({ code, monthlyLimit }) => ({
        code,
        monthlyLimit: readLimit(code, monthlyLimit),
      })),
    });
  }
  function submitPlan(event) {
    event.preventDefault();
    if (busy || !data) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    addPlan.mutate(
      { name: String(fields.get("name")), monthlyLimit: Number(fields.get("monthlyLimit")) },
      { onSuccess: () => form.reset() },
    );
  }
  function submitMembership(event) {
    event.preventDefault();
    if (busy || !data) return;
    const fields = new FormData(event.currentTarget);
    saveMembership.mutate({
      reference: String(fields.get("reference")).trim(),
      plan: membershipPlan,
      durationMonths:
        membershipPlan !== "free" && ["1", "2", "12"].includes(duration) ? Number(duration) : null,
      endsOn: customEnd ? String(fields.get("endsOn")) : null,
    });
  }
  return (
    <section id="admin-ai-usage" className="panel">
      <header>
        <h2>AI Usage &amp; Memberships</h2>
        <p id="ai-usage-total" role="status">
          {data && `${data.actionsThisMonth} AI actions used across all accounts this month`}
        </p>
      </header>
      <form id="ai-usage-form" onSubmit={submitLimits}>
        <div id="ai-plan-grid" className="ai-grid">
          {plans.map(({ code, name, monthlyLimit }) => (
            <div key={code} className={`ai-card${code === "premium" ? " ai-premium" : ""}`}>
              <h3>{name}</h3>
              <label>
                Monthly AI actions per account *
                <input
                  {...limitInput}
                  min={code === "premium" ? Number(limits.free ?? data.monthlyLimit) : 0}
                  value={limits[code] ?? monthlyLimit}
                  disabled={busy}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setLimits((current) => ({ ...current, [code]: value }));
                  }}
                />
              </label>
            </div>
          ))}
        </div>
        <button type="submit" disabled={busy || !data}>
          Save plan limits
        </button>
        {usage.isError && (
          <button type="button" disabled={busy} onClick={() => void usage.refetch()}>
            Retry
          </button>
        )}
        <p id="ai-usage-status" role="status">
          {usage.isFetching
            ? "Loading usage."
            : (usage.error?.message ??
              (saveLimits.isPending
                ? "Saving limits."
                : (saveLimits.error?.message ?? (saveLimits.isSuccess ? "Monthly limit saved." : ""))))}
        </p>
      </form>
      <form id="ai-plan-form" className="ai-card" onSubmit={submitPlan}>
        <h3>Add a subscription plan</h3>
        <div className="ai-grid">
          <label>
            Plan name * <input name="name" pattern=".*\S.*" maxLength={60} placeholder="e.g. Plus" required />
          </label>
          <label>
            Monthly AI actions * <input name="monthlyLimit" {...limitInput} />
          </label>
        </div>
        <button type="submit" disabled={busy || !data}>
          Add plan
        </button>
        <p id="ai-plan-status" role="status">
          {addPlan.isPending
            ? "Adding plan."
            : (addPlan.error?.message ??
              (addPlan.isSuccess ? "Plan added and visible on the Plans page." : ""))}
        </p>
      </form>
      <form id="ai-membership-form" className="ai-card" onSubmit={submitMembership}>
        <h3>Manage a customer's membership</h3>
        <p className="ai-description">
          Use the reference from <a href="/admin/customers" onClick={onNavigate}>
            Customers
          </a>
          . The selected duration starts today. Choose a custom date if needed.
        </p>
        <div className="ai-grid">
          <label>
            Customer reference * <input name="reference" pattern="[A-Fa-f0-9]{12}" required />
          </label>
          <label>
            Plan * <select required value={membershipPlan} onChange={(event) => setMembershipPlan(event.currentTarget.value)}>
              {[...plans, { code: "plus", name: "Plus (15 AI actions)" }]
                .sort((left, right) => Number(right.code === "premium") - Number(left.code === "premium"))
                .map((plan) => (
                  <option key={plan.code} value={plan.code}>
                    {plan.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Membership duration {membershipPlan !== "free" && "*"}
            <select
              required={membershipPlan !== "free"}
              value={duration}
              disabled={membershipPlan === "free"}
              onChange={(event) => setDuration(event.currentTarget.value)}
            >
              <option value="1">1 month</option>
              <option value="2">2 months</option>
              <option value="12">1 year</option>
              <option value="custom">Custom end date</option>
              <option value="unlimited">No expiry</option>
            </select>
          </label>
          {customEnd && (
            <label>
              Membership end date * <input name="endsOn" type="date" min={new Date().toISOString().slice(0, 10)} required />
            </label>
          )}
        </div>
        <button type="submit" disabled={busy || !data}>
          Save membership
        </button>
        <p id="ai-membership-status" role="status">
          {saveMembership.isPending
            ? "Saving membership."
            : (saveMembership.error?.message ??
              (saveMembership.data &&
                `${saveMembership.data.reference} is now on ${plans.find(({ code }) => code === saveMembership.data.plan)?.name ?? saveMembership.data.plan}.`))}
        </p>
      </form>
    </section>
  );
}
