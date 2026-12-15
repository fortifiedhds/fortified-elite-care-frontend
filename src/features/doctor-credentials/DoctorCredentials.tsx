import { Link } from "react-router-dom";
import { usePortalPath } from "../portal/navigation";
import { DoctorRegistrationForm } from "./DoctorRegistrationForm";
import { Download, FileCheck2, Upload } from "lucide-react";

import { useCallback, useState } from "react";

import type { FormEvent } from "react";

import {
  api,
  apiBase,
  secureFetch,
  messageFor,
  readResponse,
  UserFacingError,
} from "../../shared/api/client";

import type { components } from "../../shared/api/schema";

import { ErrorMessage } from "../../shared/ui/Feedback";

import { useLoad } from "../care-forms/hooks/useFormResource";

import { Loading } from "../care-forms/components/FormFields";

type Credentials = components["schemas"]["DoctorCredentialsView"];

const certificates = [
  {
    kind: "MEDICAL_DEGREE",

    field: "medicalDegree",

    title: "University Medical Certificate",

    detail: "Upload the university certificate for your medical education.",
  },

  {
    kind: "MDCN_REGISTRATION",

    field: "mdcnRegistration",

    title: "MDCN Certificate of Registration",

    detail:
      "Upload your certificate of registration with the Medical and Dental Council of Nigeria.",
  },
] as const;

export function DoctorCredentials({ doctorId }: { doctorId?: string }) {
  const admin = Boolean(doctorId);
  const portalPath = usePortalPath();

  const result = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          doctorId
            ? await api.GET("/admin/doctors/{id}/credentials", {
                params: { path: { id: doctorId } },

                signal,
              })
            : await api.GET("/doctors/credentials", { signal }),
        ),

      [doctorId],
    ),
  );

  const [files, setFiles] = useState<Partial<Record<string, File>>>({});

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const [reviewedRevision, setReviewedRevision] = useState<number>();

  const data = result.data;

  const required = data?.requiredDocuments ?? certificates;
  const modern = Boolean(data?.requiredDocuments);
  const complete =
    data &&
    (!modern || Boolean(data.registrationSubmittedAt)) &&
    data.registrationNameConfirmed !== false &&
    required.every((c) =>
      data.certificates.some((file) => file.kind === c.kind),
    ) &&
    Boolean(data.submittedAt);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!data) return;

    setError("");

    setNotice("");

    setBusy(true);

    const form = event.currentTarget;

    try {
      const selected = required.filter((document) => files[document.field]);
      if (!selected.length)
        throw new UserFacingError("Choose at least one supporting document.");
      const batches = modern
        ? selected.map((document) => [document])
        : [selected];
      for (const batch of batches) {
        const body = new FormData();
        for (const document of batch) {
          const file = files[document.field]!;
          if (!file.size || file.size > 10 * 1024 * 1024)
            throw new UserFacingError("Choose documents up to 10 MB each.");
          body.append(document.field, file);
        }
        const response = await secureFetch(apiBase + "/doctors/credentials", {
          method: "POST",
          credentials: "include",
          body,
        });
        const json = await response.json();
        readResponse<Credentials>({
          response,
          ...(response.ok ? { data: json } : { error: json }),
        });
        for (const document of batch) {
          const input = form.elements.namedItem(document.field);
          if (input instanceof HTMLInputElement) input.value = "";
        }
        setFiles((old) => {
          const next = { ...old };
          for (const document of batch) delete next[document.field];
          return next;
        });
      }
      setFiles({});

      form.reset();

      setNotice(
        "Your supporting documents have been saved. Complete any remaining registration steps for review.",
      );
    } catch (error) {
      setError(messageFor(error));
    } finally {
      result.reload();
      setBusy(false);
    }
  }

  async function approve() {
    if (!data || !complete || reviewedRevision !== data.revision) return;

    setBusy(true);

    setError("");

    setNotice("");

    try {
      readResponse(
        await api.PATCH("/admin/enrolments/{id}/approve", {
          params: { path: { id: data.doctorId } },

          body: { credentialsRevision: data.revision },
        }),
      );

      setReviewedRevision(undefined);

      result.reload();

      setNotice("Doctor application approved.");
    } catch (error) {
      setError(messageFor(error));

      setReviewedRevision(undefined);

      result.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {modern && (
        <DoctorRegistrationForm
          doctorId={doctorId}
          onSubmitted={result.reload}
        />
      )}
      <section className="panel stack certificate-review" aria-busy={busy}>
        <div>
          <p className="eyebrow">
            {!admin && data?.reviewStatus === "PENDING" && !complete
              ? modern
                ? "SUPPORTING DOCUMENTS"
                : "STEP 2 OF 2 · CERTIFICATES"
              : "DOCTOR APPLICATION"}
          </p>

          <h2>
            {admin
              ? (data?.name ?? "Review certificates")
              : modern
                ? "Supporting documents"
                : "Your medical certificates"}
          </h2>

          <p>
            {admin
              ? modern
                ? "Review the registration form, MDCN Folio Number and all supporting documents before approval."
                : "Check the MDCN Folio Number and both certificates before approving this doctor."
              : modern
                ? "Complete your registration and upload the required documents. Saved files are shared securely with authorised reviewers."
                : "Both certificates are required before the care team can review your application. They are shared securely with authorised enrolment reviewers."}
          </p>
        </div>

        {admin && data && (
          <p>
            {data.name}
            {data.email ? ` · ${data.email}` : ""}
            {data.area ? ` · ${data.area}` : ""}
          </p>
        )}

        {admin && data && (
          <Link
            className="text-link"
            to={
              portalPath("documents") +
              "?search=" +
              encodeURIComponent(data.email ?? data.name)
            }
          >
            View this doctor’s submitted documents
          </Link>
        )}
        {!data && <Loading error={result.error} retry={result.reload} />}

        <ErrorMessage>{error}</ErrorMessage>

        {notice && <p role="status">{notice}</p>}

        {data && (
          <>
            <p>
              <strong>MDCN Folio Number:</strong> {data.credentialId}
            </p>

            <p className="status">
              {data.reviewStatus === "APPROVED"
                ? "Approved"
                : complete
                  ? modern
                    ? "Registration and documents complete · Awaiting review"
                    : "Certificates submitted · Awaiting review"
                  : modern
                    ? "Complete your registration and supporting documents"
                    : "Action needed · Both certificates required"}
            </p>

            {data.submittedAt && (
              <p className="muted">
                Last submitted {new Date(data.submittedAt).toLocaleString()}
              </p>
            )}

            {(admin || data.certificates.length > 0) && (
              <div className="stack">
                {required.map((c) => {
                  const file = data.certificates.find(
                    (file) => file.kind === c.kind,
                  );

                  const download = admin
                    ? "/admin/doctors/" + data.doctorId + "/credentials/"
                    : "/doctors/credentials/";

                  return (
                    <article className="record stack" key={c.kind}>
                      <h3>
                        <FileCheck2 size={18} aria-hidden="true" /> {c.title}
                      </h3>

                      {file ? (
                        <>
                          <p className="muted">
                            {file.name} · {(file.bytes / 1024).toFixed(0)} KB
                          </p>

                          <a
                            className="text-link"

                            href={apiBase + download + c.kind + "/download"}

                            target="_blank"

                            rel="noopener noreferrer"
                          >
                            <Download size={16} aria-hidden="true" /> Open{" "}
                            {c.title}
                          </a>
                        </>
                      ) : (
                        <p className="muted">Not yet submitted.</p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {!admin &&
              (data.reviewStatus === "PENDING" ||
                (modern &&
                  required.some(
                    (document) =>
                      !data.certificates.some(
                        (file) => file.kind === document.kind,
                      ),
                  ))) && (
                <form className="stack" onSubmit={submit}>
                  <h3>
                    {modern
                      ? "Upload supporting documents"
                      : complete
                        ? "Replace your certificates"
                        : "Upload your certificates"}
                  </h3>

                  <p className="muted">
                    PDF, JPEG or PNG, up to 10 MB per file. Make sure the full
                    certificate is readable.{" "}
                    {complete &&
                      "Choose the files you want to update and submit them for review."}
                  </p>

                  {required
                    .filter(
                      (document) =>
                        data.reviewStatus === "PENDING" ||
                        !data.certificates.some(
                          (file) => file.kind === document.kind,
                        ),
                    )
                    .map((c) => (
                      <label className="certificate-upload" key={c.field}>
                        {c.title} <small>(required)</small>
                        <input
                          type="file"
                          name={c.field}

                          accept={
                            c.kind === "CURRICULUM_VITAE"
                              ? ".pdf,application/pdf"
                              : c.kind === "PASSPORT_PHOTOGRAPH"
                                ? ".jpg,.jpeg,.png,image/jpeg,image/png"
                                : ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          }

                          disabled={busy}

                          aria-describedby={c.field + "-help"}

                          onChange={(e) =>
                            setFiles((previous) => ({
                              ...previous,

                              [c.field]: e.target.files?.[0],
                            }))
                          }
                        />
                        <small id={c.field + "-help"}>{c.detail}</small>
                      </label>
                    ))}

                  <div className="actions">
                    <button
                      className="button primary"

                      disabled={
                        busy ||
                        (modern
                          ? !Object.keys(files).length
                          : !files.medicalDegree || !files.mdcnRegistration)
                      }
                    >
                      <Upload size={17} aria-hidden="true" />

                      {busy
                        ? "Submitting…"
                        : modern
                          ? "Save supporting documents"
                          : "Submit both certificates"}
                    </button>
                  </div>
                </form>
              )}

            {!admin && data.reviewStatus === "APPROVED" && (
              <p className="muted">
                Contact the care team if your certificates need to be updated.
              </p>
            )}

            {admin && data.reviewStatus === "PENDING" && (
              <div className="stack">
                {!complete && (
                  <p>
                    The doctor must complete registration and all required
                    supporting documents before approval is available.
                  </p>
                )}

                <label className="certificate-confirmation">
                  <input
                    type="checkbox"

                    checked={reviewedRevision === data.revision}

                    disabled={!complete || busy}

                    onChange={(e) =>
                      setReviewedRevision(
                        e.target.checked ? data.revision : undefined,
                      )
                    }
                  />
                  {modern
                    ? "I have reviewed the registration form, all supporting documents and the MDCN Folio Number."
                    : "I have reviewed both certificates and the MDCN Folio Number."}
                </label>

                <div className="actions">
                  <button
                    className="button primary"

                    disabled={
                      !complete || reviewedRevision !== data.revision || busy
                    }

                    onClick={() => void approve()}
                  >
                    {busy ? "Approving…" : "Approve doctor"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
