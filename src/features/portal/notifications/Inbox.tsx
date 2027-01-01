import "./inbox.css";
import type { Dashboard } from "../../../shared/api/client";
import { api, pathParams, readResponse } from "../../../shared/api/client";
import { Empty } from "../../../shared/ui/Feedback";
import { Panel } from "../components/Panel";
import type { Action } from "../types";

export function Inbox({
  data,
  act,
  busy,
}: {
  data: Dashboard;
  act: Action;
  busy: boolean;
}) {
  const unread =
    data.unreadNotifications ??
    data.notifications.filter((item) => !item.read).length;
  return (
    <Panel
      title="Inbox"
      detail="Updates from the care team and the visit workflow."
    >
      {unread > 0 && (
        <div className="actions">
          <button
            className="button outline small"
            disabled={busy}
            onClick={() =>
              void act(
                async () =>
                  readResponse(await api.PATCH("/notifications/read-all")),
                "All notifications marked as read.",
              )
            }
          >
            Mark all as read
          </button>
        </div>
      )}
      {data.notifications.length ? (
        <div className="stack">
          {data.notifications.map((item) => (
            <div className="notification-row record" key={item.id}>
              <p>{item.message}</p>
              {!item.read && (
                <button
                  className="button outline small"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      async () =>
                        readResponse(
                          await api.PATCH(
                            "/notifications/{id}/read",
                            pathParams(item.id),
                          ),
                        ),
                      "Notification marked as read.",
                    )
                  }
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty title="You’re all caught up">
          Account and visit updates will appear here.
        </Empty>
      )}
    </Panel>
  );
}
