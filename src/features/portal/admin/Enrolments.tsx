import { Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Loading } from "../../care-forms/components/FormFields";
import { Link, useSearchParams } from "react-router-dom";
import type { Dashboard } from "../../../shared/api/client";
import { api, pathParams, readResponse } from "../../../shared/api/client";
import { Empty } from "../../../shared/ui/Feedback";
import { useLoad } from "../../care-forms/hooks/useFormResource";
import { Panel } from "../components/Panel";
import { usePortalPath } from "../navigation";
import type { Action } from "../types";

export function Enrolments({
  act,
  busy,
}: {
  data: Dashboard;
  act: Action;
  busy: boolean;
}) {
  const portalPath = usePortalPath();
  const [params, setParams] = useSearchParams();
  function choice<T extends string>(
    key: string,
    allowed: readonly T[],
    fallback: T,
  ): T {
    const value = params.get(key) as T;
    return allowed.includes(value) ? value : fallback;
  }
  const filter = choice(
    "status",
    ["ALL", "PENDING", "APPROVED"] as const,
    "ALL",
  );
  const role = choice("role", ["ALL", "PATIENT", "DOCTOR"] as const, "ALL");
  const progress = choice(
    "progress",
    ["ALL", "INCOMPLETE", "UNPAID", "PAID"] as const,
    "ALL",
  );
  const query = (params.get("search") ?? "").slice(0, 100);
  const pageText = params.get("page") ?? "1";
  const page = /^[1-9]\d{0,5}$/.test(pageText) ? Number(pageText) : 1;
  const [search, setSearch] = useState(query);
  useEffect(() => setSearch(query), [query]);
  function update(values: Record<string, string | number>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value === "ALL" || value === "" || (key === "page" && value === 1))
        next.delete(key);
      else next.set(key, String(value));
    }
    setParams(next);
  }
  const result = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.GET("/admin/enrolments", {
            params: {
              query: {
                status: filter,
                role,
                progress,
                search: query,
                page,
                pageSize: 25,
              },
            },
            signal,
          }),
        ),
      [filter, role, progress, query, page],
    ),
  );
  const entries = result.data?.items ?? [];

  return (
    <Panel
      title="Enrolled patients and doctors"
      detail="Find every enrolled user, review their details and follow enrolment and payment progress."
    >
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          update({ search: search.trim(), page: 1 });
        }}
      >
        <label>
          Find a person
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Full name or email"
            maxLength={100}
          />
        </label>
        <button className="button outline small">Search</button>
      </form>
      <div className="actions">
        <label className="filter-label">
          Show
          <select
            value={filter}
            onChange={(event) => {
              update({ status: event.target.value, page: 1 });
            }}
          >
            <option value="PENDING">Awaiting review</option>
            <option value="APPROVED">Approved</option>
            <option value="ALL">All accounts</option>
          </select>
        </label>
        <label>
          Account type
          <select
            value={role}
            onChange={(event) => {
              update({ role: event.target.value, page: 1 });
            }}
          >
            <option value="ALL">Patients and doctors</option>
            <option value="PATIENT">Patients</option>
            <option value="DOCTOR">Doctors</option>
          </select>
        </label>
        <label>
          Enrolment progress
          <select
            value={progress}
            onChange={(event) => {
              update({ progress: event.target.value, page: 1 });
            }}
          >
            <option value="ALL">All progress</option>
            <option value="INCOMPLETE">Enrolment incomplete</option>
            <option value="UNPAID">Enrolment complete · unpaid</option>
            <option value="PAID">Enrolment complete · paid</option>
          </select>
        </label>
      </div>
      {result.data && (
        <p className="muted">
          {result.data.total} matching account(s) · Page {page}
        </p>
      )}
      {!result.data ? (
        <Loading error={result.error} retry={result.reload} />
      ) : entries.length ? (
        <div className="stack">
          {entries.map((account) => (
            <div className="record-heading record" key={account.id}>
              <span className="icon-box">
                <Users size={19} aria-hidden="true" />
              </span>
              <div>
                <h3>{account.name}</h3>
                {account.email && (
                  <p>
                    <a href={"mailto:" + account.email}>{account.email}</a>
                  </p>
                )}
                {account.phone && (
                  <p>
                    <a href={"tel:" + account.phone}>{account.phone}</a>
                  </p>
                )}
                {account.role === "PATIENT" && (
                  <p className="muted">
                    {account.registrationSubmitted
                      ? "Enrolment complete"
                      : "Enrolment incomplete"}{" "}
                    ·{" "}
                    {account.paid ? "Payment confirmed" : "Payment outstanding"}
                  </p>
                )}
                <p>
                  {account.role === "DOCTOR" ? "Doctor" : "Patient"} ·{" "}
                  {account.area}
                  {account.credentialId &&
                    ` · MDCN Folio Number: ${account.credentialId}`}
                </p>
                {account.role === "PATIENT" && (
                  <Link
                    className="text-link"
                    to={portalPath("enrolments/" + account.id + "/review")}
                  >
                    View / edit registration
                  </Link>
                )}
                {account.role === "PATIENT" && (
                  <p>
                    <Link
                      className="text-link"
                      to={portalPath("enrolments/" + account.id + "/payments")}
                      state={{ enrolmentsSearch: params.toString() }}
                    >
                      View payments
                    </Link>
                  </p>
                )}
                {account.role === "DOCTOR" && (
                  <p className="muted">
                    {account.credentialsSubmitted
                      ? "Supporting documents submitted"
                      : "Certificates required"}
                  </p>
                )}
                {account.role === "DOCTOR" &&
                  account.reviewStatus === "APPROVED" && (
                    <Link
                      className="text-link"
                      to={portalPath(
                        "enrolments/" + account.id + "/credentials",
                      )}
                      state={{ enrolmentsSearch: params.toString() }}
                    >
                      View registration and documents
                    </Link>
                  )}
              </div>
              {account.reviewStatus === "APPROVED" ? (
                <span className="status completed">Approved</span>
              ) : account.role === "DOCTOR" ? (
                <Link
                  className="button outline small"
                  to={portalPath("enrolments/" + account.id + "/credentials")}
                  state={{ enrolmentsSearch: params.toString() }}
                >
                  Review registration and documents
                </Link>
              ) : (
                <button
                  className="button primary small"
                  disabled={
                    busy || !account.registrationSubmitted || !account.paid
                  }
                  title={
                    !account.registrationSubmitted || !account.paid
                      ? "Complete enrolment and confirm payment first"
                      : undefined
                  }
                  aria-label={`Approve ${account.name}`}
                  onClick={() =>
                    void act(async () => {
                      const response = readResponse(
                        await api.PATCH(
                          "/admin/enrolments/{id}/approve",
                          pathParams(account.id),
                        ),
                      );
                      result.reload();
                      return response;
                    }, "Enrolment approved.")
                  }
                >
                  Approve
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty title="No matching accounts">
          Enrolment records will appear here.
        </Empty>
      )}
      {result.data && (
        <div className="actions">
          <button
            className="button outline small"
            disabled={page <= 1}
            onClick={() => update({ page: page - 1 })}
          >
            Previous page
          </button>
          <button
            className="button outline small"
            disabled={page * result.data.pageSize >= result.data.total}
            onClick={() => update({ page: page + 1 })}
          >
            Next page
          </button>
          <button className="button outline small" onClick={result.reload}>
            Refresh list
          </button>
        </div>
      )}
    </Panel>
  );
}
