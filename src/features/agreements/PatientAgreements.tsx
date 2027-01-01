import { ExternalLink, FileCheck2 } from "lucide-react";
import { useCallback, useState } from "react";
import {
  api,
  apiBase,
  messageFor,
  readResponse,
  secureFetch,
  UserFacingError,
} from "../../shared/api/client";
import { useLoad } from "../care-forms/hooks/useFormResource";
import { ErrorMessage } from "../../shared/ui/Feedback";
export function PatientAgreements({ admin = false }: { admin?: boolean }) {
  const resource = useLoad(
    useCallback(
      async (signal) =>
        readResponse(await api.GET("/patient-agreements", { signal })),
      [],
    ),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  return (
    <section
      className="panel stack"
      aria-label={admin ? "FEC patient agreement" : "Your service agreement"}
    >
      <div className="list-row">
        <h2>{admin ? "FEC patient agreement" : "Your service agreement"}</h2>
        <FileCheck2 aria-hidden="true" />
      </div>
      <p>
        {admin
          ? "The original agreement provided by FEC. Completed, signed copies from patients appear in Submitted records."
          : "Read the agreement, complete the applicable details and sign it. Then upload the completed document or just the filled and signed pages. Keep a copy for your records."}
      </p>
      <p className="muted">
        Care permissions are recorded separately from the service agreement.
      </p>
      <ErrorMessage>{error || resource.error}</ErrorMessage>
      {resource.error && (
        <button className="button outline small" onClick={resource.reload}>
          Try again
        </button>
      )}
      {!resource.data && !resource.error && (
        <p role="status">Loading your agreement…</p>
      )}
      {notice && (
        <p className="feedback success" role="status">
          {notice}
        </p>
      )}
      {resource.data?.length === 0 && (
        <p>The current agreement will appear here when it is available.</p>
      )}
      {resource.data?.map((agreement) => (
        <article className="record stack" key={agreement.id}>
          <h3>{agreement.title}</h3>
          <a
            className="button outline small"
            href={`${apiBase}/patient-agreements/${agreement.id}/download`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={17} aria-hidden="true" />
            Open agreement (PDF)
          </a>
          {!admin &&
            (agreement.submitted ? (
              <div className="stack">
                <p className="feedback success">
                  Signed copy submitted. Thank you.
                </p>
                {agreement.submissionId && (
                  <a
                    className="button outline small"
                    href={`${apiBase}/patient-agreement-submissions/${agreement.submissionId}/preview`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open your signed copy
                  </a>
                )}
              </div>
            ) : (
              <form
                className="stack"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const file = (
                    event.currentTarget.elements.namedItem(
                      "file",
                    ) as HTMLInputElement
                  ).files?.[0];
                  const form = new FormData();
                  if (file) form.set("file", file);
                  setBusy(true);
                  setError("");
                  setNotice("");
                  try {
                    if (
                      !(file instanceof File) ||
                      !file.size ||
                      file.size > 10 * 1024 * 1024
                    )
                      throw new UserFacingError(
                        "Choose a PDF, PNG or JPEG file up to 10 MB.",
                      );
                    const response = await secureFetch(
                      `${apiBase}/patient-agreements/${agreement.id}/signed`,
                      { method: "POST", body: form, credentials: "include" },
                    );
                    const result = await response.json();
                    readResponse({
                      response,
                      ...(response.ok ? { data: result } : { error: result }),
                    });
                    resource.reload();
                    setNotice(
                      "Your completed, signed agreement is safely saved and shared with the care team.",
                    );
                  } catch (error) {
                    setError(messageFor(error));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  Completed and signed agreement
                  <input
                    type="file"
                    name="file"
                    accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                    required
                    disabled={busy}
                  />
                </label>
                <p className="muted">
                  Upload the whole document or only the completed and signed
                  pages. PDF, PNG or JPEG, up to 10 MB. Combine several pages
                  into one PDF.
                </p>
                <label className="form-choice">
                  <input type="checkbox" required disabled={busy} />
                  This is my completed and signed copy of the agreement above.
                </label>
                <button className="button primary small" disabled={busy}>
                  Submit signed agreement
                </button>
              </form>
            ))}
        </article>
      ))}
    </section>
  );
}
