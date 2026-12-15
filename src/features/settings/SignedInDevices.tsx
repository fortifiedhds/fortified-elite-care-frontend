import { Monitor, RotateCw, Smartphone } from "lucide-react";
import { useCallback } from "react";
import { api, readResponse } from "../../shared/api/client";
import { useLoad } from "../care-forms/hooks/useFormResource";
import { Loading } from "../care-forms/components/FormFields";

export function SignedInDevices() {
  const result = useLoad(
    useCallback(
      async (signal) =>
        readResponse(await api.GET("/auth/sessions", { signal })),
      [],
    ),
  );
  return (
    <section
      className="signed-in-devices stack"
      aria-labelledby="signed-in-devices-title"
    >
      <div className="list-row">
        <h3 id="signed-in-devices-title">Signed-in devices</h3>
        <button
          type="button"
          className="button outline small"
          disabled={!result.data && !result.error}
          onClick={result.reload}
        >
          <RotateCw size={16} aria-hidden="true" /> Refresh devices
        </button>
      </div>
      {/* <p className="muted">One entry per signed-in browser. A device can appear more than once.</p> */}
      {!result.data ? (
        <Loading error={result.error} retry={result.reload} />
      ) : result.data.length ? (
        <ul className="device-session-list">
          {result.data.map((session, index) => {
            const Icon = /iPhone|iPad|Android/.test(session.device)
              ? Smartphone
              : Monitor;
            return (
              <li key={index}>
                <Icon size={22} aria-hidden="true" />
                <div className="device-session-content">
                  <div className="device-session-heading">
                    <strong>{session.device}</strong>
                    {session.current && (
                      <span className="device-session-current">
                        This browser
                      </span>
                    )}
                  </div>
                  {session.signedInAt && (
                    <span className="muted">
                      Signed in{" "}
                      <time dateTime={session.signedInAt}>
                        {new Date(session.signedInAt).toLocaleString(
                          undefined,
                          { dateStyle: "medium", timeStyle: "short" },
                        )}
                      </time>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">No active browser sessions found.</p>
      )}
    </section>
  );
}
