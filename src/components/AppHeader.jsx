import { lazy, Suspense, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CircleHelp } from "lucide-react";
import { Link } from "react-router-dom";
import { Brand } from "./Brand";

const Guide = lazy(() => import("../pages/HelpTutorialPage"));

export function AppHeader({ backTo = "/dashboard", leading = null, onBack = null, backLabel = "Back to dashboard", action = null, onVideo = null }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const arrow = <ArrowLeft size={21} />;
  return (
    <>
      <header className="app-header">
        {leading ?? (onBack ? (
          <button type="button" aria-label={backLabel} onClick={onBack}>{arrow}</button>
        ) : (
          <Link aria-label={backLabel} to={backTo}>{arrow}</Link>
        ))}
        <Brand compact />
        {action ?? (
          <button type="button" aria-haspopup="dialog" onClick={() => {
            setOpen(true);
            dialog.current.scrollTop = 0;
            dialog.current.showModal();
          }}>
            <CircleHelp size={19} /> Help
          </button>
        )}
      </header>
      {!action && createPortal(
        <dialog className="guide-modal" ref={dialog} aria-label="Help" onKeyDown={event => event.stopPropagation()} onClose={() => setOpen(false)}>
          {open && <Suspense fallback={<button onClick={() => dialog.current.close()}>Close</button>}>
            <Guide onBack={() => dialog.current.close()} onVideo={onVideo && (() => {
              dialog.current.close();
              onVideo();
            })} />
          </Suspense>}
        </dialog>, document.body
      )}
    </>
  );
}
