import { Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Keep the one-shot browser event across route changes and auth redirects.
const standalone = window.matchMedia("(display-mode: standalone)");
let installed = navigator.standalone || standalone.matches;
let pendingPrompt;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  pendingPrompt = event;
});
window.addEventListener("appinstalled", () => {
  installed = true;
  pendingPrompt = null;
});

export function InstallApp() {
  const [hidden, setHidden] = useState(installed);
  const dialog = useRef(null);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  useEffect(() => {
    const hide = () => setHidden(true);
    window.addEventListener("appinstalled", hide);
    return () => window.removeEventListener("appinstalled", hide);
  }, []);

  async function install() {
    if (pendingPrompt) {
      const event = pendingPrompt;
      pendingPrompt = null;
      try {
        await event.prompt();
        return;
      } catch {
        // Some in-app browsers expose the event but reject the prompt.
      }
    }
    dialog.current?.showModal();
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
          ) : /Android/.test(navigator.userAgent) ? (
            <ol>
              <li>Open this page in <b>Chrome</b>.</li>
              <li>Tap <b>⋮</b> and choose <b>Add to Home screen</b> or <b>Install app</b>.</li>
              <li>Choose <b>Install</b> and confirm.</li>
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
