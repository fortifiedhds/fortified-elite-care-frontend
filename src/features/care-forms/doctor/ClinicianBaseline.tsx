import { useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  api,
  pathParams as idParams,
  readResponse,
} from "../../../shared/api/client";
import { DraftWizard } from "../components/DraftWizard";
import { Loading, Summary } from "../components/FormFields";
import {
  useDefinition,
  useDefinitionForDoctor,
  useLoad,
} from "../hooks/useFormResource";

export function ClinicianBaseline({ id }: { id: string }) {
  const definition = useDefinition("BASELINE_CLINICIAN");
  const selfDefinition = useDefinitionForDoctor();
  const record = useLoad(
    useCallback(
      async (signal) =>
        readResponse(
          await api.GET("/visits/{id}/baseline", { ...idParams(id), signal }),
        ),
      [id],
    ),
  );
  const reload = record.reload;
  useEffect(() => {
    const refresh = () => reload();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [reload]);
  if (!definition.data || !record.data)
    return (
      <Loading
        error={definition.error || record.error}
        retry={() => {
          definition.reload();
          record.reload();
        }}
      />
    );
  return (
    <div className="stack">
      {record.data.selfReport && (
        <section className="panel">
          <h2>Patient baseline assessment</h2>
          <p className="muted">
            Available while this visit is assigned to you.
          </p>
          <Summary
            answers={record.data.selfReport.answers}
            definition={selfDefinition.data}
          />
        </section>
      )}
      {record.data.canDocument === false ? (
        <section className="panel stack">
          <p>
            You can review the patient’s submitted assessment now. Your visit
            assessment opens on the visit date.
          </p>
          <Link className="button outline" to="/portal/assigned">
            Back to assigned visits
          </Link>
        </section>
      ) : (
        <DraftWizard
          definition={definition.data}
          initial={record.data}
          exit="/portal/assigned"
          onSave={async (body) =>
            readResponse(
              await api.PATCH("/visits/{id}/baseline", {
                ...idParams(id),
                body,
              }),
            )
          }
          description="Record clinician observations and a care plan for this assigned visit. Patient responses are separate."
          submitLabel="Complete baseline assessment"
        />
      )}
    </div>
  );
}
