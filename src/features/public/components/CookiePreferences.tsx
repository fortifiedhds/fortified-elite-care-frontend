import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Modal } from "../../../shared/ui/Modal";
import { siteHref } from "../../../shared/lib/sites";
import {
  cookiePreferenceKey,
  readCookiePreference,
  saveCookiePreference,
  type CookiePreference,
} from "./cookie-preferences";
import "./cookie-preferences.css";

export function CookiePreferences() {
  const [preference, setPreference] = useState(readCookiePreference);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === null || event.key === cookiePreferenceKey)
        setPreference(readCookiePreference());
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  function choose(choice: CookiePreference["choice"]) {
    setPreference(saveCookiePreference(choice));
    setOpen(false);
  }
  const choices = (
    <div className="cookie-actions">
      <button
        type="button"
        className="button outline small"
        onClick={() => choose("REJECT")}
      >
        Reject optional cookies
      </button>
      <button
        type="button"
        className="button outline small"
        onClick={() => choose("ACCEPT")}
      >
        Accept cookies
      </button>
    </div>
  );
  return (
    <>
      <button
        type="button"
        className="cookie-settings-link"
        onClick={() => setOpen(true)}
      >
        Cookie settings
      </button>
      {!preference &&
        !open &&
        createPortal(
          <aside className="cookie-banner" aria-label="Cookie preferences">
            <div>
              <h2>Your privacy matters</h2>
              <p>
                We use essential cookies to keep sign-in and your portal secure.
                We currently use no optional tracking cookies.{" "}
                <Link to={siteHref("public", "/privacy")}>Privacy notice</Link>
              </p>
            </div>
            <div className="cookie-controls">
              {choices}
              <button
                type="button"
                className="cookie-manage"
                onClick={() => setOpen(true)}
              >
                Manage preferences
              </button>
            </div>
          </aside>,
          document.body,
        )}
      {open &&
        createPortal(
          <Modal title="Cookie preferences" onClose={() => setOpen(false)}>
            <div className="stack cookie-dialog">
              <p>
                You choose whether to allow optional cookies. Essential cookies
                keep your account secure and cannot be switched off here.
              </p>
              <div className="record">
                <h3>
                  Essential cookies{" "}
                  <span className="status">Always active</span>
                </h3>
                <p>
                  Sign-in sessions, verification requests and protection against
                  unauthorised requests.
                </p>
              </div>
              <div className="record">
                <h3>
                  Analytics and marketing{" "}
                  <span className="status">Not used</span>
                </h3>
                <p>
                  There are no analytics or advertising cookies on this website.
                  Accepting cookies does not give permission for tracking added
                  in the future.
                </p>
              </div>
              <p className="muted">
                We remember this choice in this browser for six months, where
                browser storage is available. You can return to Cookie settings
                at any time.
              </p>
              {choices}
            </div>
          </Modal>,
          document.body,
        )}
    </>
  );
}
