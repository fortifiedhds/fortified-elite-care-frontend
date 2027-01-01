import { ExternalLink, FileCheck2 } from "lucide-react";
import { useCallback, useState } from "react";
import {
  api,
  UserFacingError,
  apiBase,
  messageFor,
  readResponse,
  secureFetch,
} from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { useLoad } from "../care-forms/hooks/useFormResource";

export function DoctorResources({ admin = false }: { admin?: boolean }) {
  const templates = useLoad(
    useCallback(
      async (signal) =>
        readResponse(await api.GET("/doctor-documents", { signal })),
      [],
    ),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function act(operation: () => Promise<unknown>, message = "") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
      if (message) {
        setNotice(message);
        templates.reload();
      }
    } catch (error) {
      setError(messageFor(error));
    } finally {
      setBusy(false);
    }
  }
  async function upload(path: string, form: FormData) {
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024)
      throw new UserFacingError("Choose a document up to 10 MB.");
    const response = await secureFetch(apiBase + path, {
      method: "POST",
      body: form,
      credentials: "include",
    });
    const json = await response.json();
    return readResponse({
      response,
      ...(response.ok ? { data: json } : { error: json }),
    });
  }
  return (
    <section className="panel stack">
      <div className="list-row">
        <h2>{admin ? "FEC reference documents" : "Documents from FEC"}</h2>
        <FileCheck2 aria-hidden="true" />
      </div>
      <p>
        {admin
          ? "Original documents provided by FEC for doctors to read or sign. Signed copies returned by doctors appear in Submitted records."
          : "Open the documents below to read, complete, download and sign them. Required signed documents must be submitted before you can accept visits."}
      </p>
      <ErrorMessage>{error || templates.error}</ErrorMessage>
      {notice && (
        <p className="feedback success" role="status">
          {notice}
        </p>
      )}
      {!admin && (
        <a
          className="button outline small"
          href={apiBase + "/resources/medical-officer-welcome"}
          target="_blank"
          rel="noopener noreferrer"
        >
          View your welcome pack (PDF)
        </a>
      )}
      {templates.data?.map((template) => (
        <article className="record stack" key={template.id}>
          <h3>{template.title}</h3>
          <p className="muted">
            {template.requiresSignature
              ? "Signature and return required"
              : admin
                ? "No signature required"
                : "For your reference"}
          </p>
          <a
            className="button outline small"
            href={`${apiBase}/doctor-documents/${template.id}/download`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={17} aria-hidden="true" />
            Open document
          </a>
          {!admin &&
            template.requiresSignature &&
            (template.submitted ? (
              <div className="stack">
                <p className="feedback success">
                  Signed copy submitted. Thank you.
                </p>
                {template.submissionId && (
                  <a
                    className="button outline small"
                    href={`${apiBase}/doctor-document-submissions/${template.submissionId}/preview`}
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
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void act(
                    () =>
                      upload(`/doctor-documents/${template.id}/signed`, form),
                    "Your signed document is safely saved and shared with our team.",
                  );
                }}
              >
                <label>
                  {/manual/i.test(template.title)
                    ? "Signed acknowledgement page"
                    : "Signed copy"}
                  <input
                    name="file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                    required
                    disabled={busy}
                  />
                </label>
                <p className="muted">
                  You can upload the full completed and signed document, or just
                  the filled and signed pages. Combine several pages into one
                  PDF.
                </p>
                <label className="form-choice">
                  <input type="checkbox" required disabled={busy} />
                  This is my signed copy of the document provided above.
                </label>
                <button className="button primary small" disabled={busy}>
                  Submit signed copy
                </button>
              </form>
            ))}
        </article>
      ))}
      {templates.data?.length === 0 && (
        <p className="muted">No FEC documents are available yet.</p>
      )}
    </section>
  );
}
