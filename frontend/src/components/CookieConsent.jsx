import { useState } from "react";
import { useLocation } from "react-router-dom";
import { EranderLogoHorizontal } from "/public/icons/EranderIcon";

// Bump the version when terms or privacy change, so everyone is asked again.
const KEY = "erander.consent.v1";
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const CONSENT_CSS = `
.cc-shade { position: fixed; inset: 0; z-index: 9999; display: flex; align-items: flex-end; justify-content: center; padding: 1rem; background: rgb(0 0 0 / .55); }
.cc-box { width: min(34rem, 100%); padding: 1.25rem; border-radius: 1rem; background: #fff; color: #14213d; }
.cc-box h2 { font-weight: 800; font-size: 1.15rem; }
.cc-box p { margin: .5rem 0 1rem; line-height: 1.5; }
.cc-box a { text-decoration: underline; }
.cc-box button { padding: .65rem 1.2rem; margin-right: .5rem; border-radius: .6rem; font-weight: 700; background: #35d07f; }
.cc-box .cc-leave { background: transparent; border: 1px solid #cbd5e1; }
`;

export default function CookieConsent() {
  const [accepted, setAccepted] = useState(() => Boolean(read()));
  const { pathname } = useLocation();
  if (accepted || pathname === "/terms" || pathname === "/privacy") return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {
      /* storage blocked: accept for this visit */
    }
    setAccepted(true);
  };

  return (
    <>
      <style>{CONSENT_CSS}</style>
      <div className="cc-shade">
        <div className="cc-box" role="dialog" aria-modal="true" aria-labelledby="cc-title">
          <div className="mb-4">
            <EranderLogoHorizontal size="16" />
          </div>
          <h2 id="cc-title">Cookies and terms</h2>
          <p>
            ERANDER uses cookies. To use this website you must accept all cookies, our{" "}
            <a href="/terms">Terms</a> and our <a href="/privacy">Privacy Policy</a>.
          </p>
          <button type="button" autoFocus onClick={accept}>
            Accept all
          </button>
          <button
            type="button"
            className="cc-leave"
            onClick={() => window.location.replace("https://www.google.com")}
          >
            Leave website
          </button>
        </div>
      </div>
    </>
  );
}
