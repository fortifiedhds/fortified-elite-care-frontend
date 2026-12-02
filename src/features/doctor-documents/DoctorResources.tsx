import { Download, FileCheck2, Upload } from "lucide-react";
import { useCallback, useState } from "react";
import {
  api,
  UserFacingError,
  apiBase,
  messageFor,
  pathParams,
  readResponse,
  secureFetch,
} from "../../shared/api/client";
import { ErrorMessage } from "../../shared/ui/Feedback";
import { useLoad } from "../care-forms/hooks/useFormResource";

export function DoctorResources({
  admin = false,
  doctorId,
}: {
  admin?: boolean;
  doctorId?: string;
}) {
  const templates = useLoad(
    useCallback(
      async (signal) =>
        readResponse(await api.GET("/doctor-documents", { signal })),
      [],
    ),
  );
  const submissions = useLoad(
    useCallback(
      async (signal) =>
        admin
          ? readResponse(
              await api.GET("/admin/doctor-document-submissions", {
                params: { query: { doctorId } },
                signal,
              }),
            )
          : [],
      [admin, doctorId],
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
        submissions.reload();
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
        <h2>
          {admin
            ? "Doctor resources and signed documents"
            : "Your FEC welcome resources"}
        </h2>
        <FileCheck2 aria-hidden="true" />
      </div>
      <p>
        {admin
          ? "Publish an approved FEC PDF. Each new version is kept separately, alongside the doctor’s signed return."
          : "Download your FEC documents below. If a signature is requested, sign the document and return a PDF, PNG or JPEG copy here. Your signed copy is shared securely with the care team."}
      </p>
      <ErrorMessage>
        {error || templates.error || submissions.error}
      </ErrorMessage>
      {notice && (
        <p className="feedback success" role="status">
          {notice}
        </p>
      )}
      {admin && !doctorId && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void act(
              () => upload("/admin/doctor-documents", form),
              "The new document version is published for approved doctors.",
            );
          }}
        >
          <label>
            Document title
            <input
              name="title"
              required
              minLength={3}
              maxLength={100}
              placeholder="For example, FEC Doctor Service Agreement"
              disabled={busy}
            />
          </label>
          <label>
            Does the doctor need to sign and return it?
            <select name="requiresSignature" required disabled={busy}>
              <option value="true">Yes — signed return required</option>
              <option value="false">
                No — download only, such as a welcome pack
              </option>
            </select>
          </label>
          <label>
            FEC branded PDF
            <input
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              required
              disabled={busy}
            />
          </label>
          <p className="muted">
            Use FEC-approved wording and branding. Publishing the same title
            creates a new version.
          </p>
          <button className="button primary" disabled={busy}>
            <Upload size={17} aria-hidden="true" />
            Publish document
          </button>
        </form>
      )}
      {templates.data?.map((template) => (
        <article className="record stack" key={template.id}>
          <h3>{template.title}</h3>
          <p className="muted">
            Version {template.version} ·{" "}
            {template.requiresSignature
              ? "Signature and return required"
              : "For your reference"}
          </p>
          <button
            className="button outline small"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const result = readResponse(
                  await api.GET(
                    "/doctor-documents/{id}/download",
                    pathParams(template.id),
                  ),
                );
                window.location.assign(result.url);
              })
            }
          >
            <Download size={17} aria-hidden="true" />
            Download document
          </button>
          {!admin &&
            template.requiresSignature &&
            (template.submitted ? (
              <p className="feedback success">
                Signed copy submitted. Thank you.
              </p>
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
                  Signed copy
                  <input
                    name="file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                    required
                    disabled={busy}
                  />
                </label>
                <label className="form-choice">
                  <input type="checkbox" required disabled={busy} />
                  This is my signed copy of version {template.version}.
                </label>
                <button className="button primary small" disabled={busy}>
                  Submit signed copy
                </button>
              </form>
            ))}
        </article>
      ))}
      {templates.data?.length === 0 && (
        <p className="muted">
          {admin
            ? "No approved documents have been published yet. Add FEC’s documents when they are ready."
            : "Your care team will add any approved documents you need here."}
        </p>
      )}
      {admin && (
        <div className="stack">
          <h3>Returned signed copies</h3>
          {submissions.data?.map((submission) => (
            <article className="record stack" key={submission.id}>
              <h4>{submission.doctorName}</h4>
              <p>{submission.doctorEmail}</p>
              <p>
                {submission.title} · Version {submission.version} ·{" "}
                {new Date(submission.submittedAt).toLocaleDateString("en-NG")}
              </p>
              <button
                className="button outline small"
                disabled={busy}
                onClick={() =>
                  void act(async () => {
                    const result = readResponse(
                      await api.GET(
                        "/doctor-document-submissions/{id}/download",
                        pathParams(submission.id),
                      ),
                    );
                    window.location.assign(result.url);
                  })
                }
              >
                <Download size={16} aria-hidden="true" />
                Download signed copy
              </button>
            </article>
          ))}
          {submissions.data?.length === 0 && (
            <p className="muted">
              Signed returns will appear here against each doctor’s profile.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
