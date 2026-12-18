import { Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Keep the one-shot browser event across route changes and auth redirects.
const standalone = window.matchMedia("(display-mode: standalone)");
let installed = navigator.standalone || standalone.matches;
const android = /Android/.test(navigator.userAgent);
let pendingPrompt;
const changed = () => window.dispatchEvent(new Event("plotscale-install-change"));
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  pendingPrompt = event;
  changed();
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pendingPrompt = null;
  changed();
});

export function InstallApp() {
  const [hidden, setHidden] = useState(() => installed || (android && !pendingPrompt));
  const dialog = useRef(null);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  useEffect(() => {
    const sync = () => setHidden(installed || (android && !pendingPrompt));
    sync();
    window.addEventListener("plotscale-install-change", sync);
    return () => window.removeEventListener("plotscale-install-change", sync);
  }, []);

  async function install() {
    if (pendingPrompt) {
      const event = pendingPrompt;
      pendingPrompt = null;
      try {
        const choice = event.prompt();
        changed();
        await choice;
        return;
      } catch {
        changed();
      }
    }
    if (!android) dialog.current?.showModal();
  }

  if (hidden) return null;
  return (
    <>
      <button type="button" className="install-app" onClick={install} aria-label="Install PlotScale">
        <Download size={16} /> Install
      </button>
      <dialog className="install-help" ref={dialog} aria-labelledby="install-title">
        <form method="dialog">
          <button className="icon-button" aria-label="Close instructions"><X size={18} /></button>
          <img src="/assets/plotscale-192.png" alt="" width="54" height="54" />
          <h2 id="install-title">Install PlotScale</h2>
          {apple ? (
            <ol>
              <li>Open this page in <b>Safari</b> and tap <b>Share</b>.</li>
              <li>Choose <b>Add to Home Screen</b>.</li>
              <li>Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.</li>
            </ol>
          ) : (
            <p>Open this page in Chrome or Edge. Select the install icon in the address bar or choose <b>Install PlotScale</b> from the browser menu.</p>
          )}
          <button className="primary-button">Got it</button>
        </form>
      </dialog>
    </>
  );
}
