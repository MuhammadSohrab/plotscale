import { ArrowRight, CloudOff, Database, ShieldCheck } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Brand } from "../components/Brand";
import { ScreenShell } from "../components/ScreenShell";
import { useAppStore } from "../store/useAppStore";

export function GuestPage() {
  const enterGuestMode = useAppStore((state) => state.enterGuestMode);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const continueOffline = () => {
    enterGuestMode();
    const requestedPath = searchParams.get("next");
    navigate(requestedPath?.startsWith("/") ? requestedPath : "/dashboard", { replace: true });
  };

  return (
    <ScreenShell showBrand={false} className="guest-screen">
      <div className="guest-brand"><Brand /></div>
      <section className="guest-card">
        <span className="guest-icon"><CloudOff size={32} /></span>
        <span className="eyebrow">Offline access</span>
        <h1>You are in Guest Mode</h1>
        <p>
          Start offline or create an account to back up settings and custom units.
        </p>
        <div className="guest-facts">
          <span><Database size={18} /><strong>Plots stay local</strong><small>Saved on this device</small></span>
          <span><ShieldCheck size={18} /><strong>No account required</strong><small>Start privately and offline</small></span>
        </div>
        <button className="primary-button" type="button" onClick={continueOffline}>
          Continue offline <ArrowRight size={18} />
        </button>
        <Link className="secondary-button" to="/signup">Create free account</Link>
      </section>
      <Link className="back-link" to="/">Back to welcome</Link>
    </ScreenShell>
  );
}
