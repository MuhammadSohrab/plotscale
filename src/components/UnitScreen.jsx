import { Check } from "lucide-react";
import { AppHeader } from "./AppHeader";

export function UnitScreen({
  title,
  subtitle,
  step,
  children,
  backTo = "/dashboard",
  headerBrand = false,
}) {
  return (
    <main className="unit-page">
      <section className="unit-phone">
        <AppHeader backTo={backTo} backLabel="Go back" />
        {!headerBrand && title && <div className="unit-header__copy unit-heading"><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</div>}
        {step && (
          <div className="unit-progress" aria-label={`Step ${step.current} of ${step.total}`}>
            <span>{step.label}</span>
            <div>{Array.from({ length: step.total }, (_, index) => (
              <i key={index} className={index < step.current ? "is-active" : ""} />
            ))}</div>
          </div>
        )}
        {children}
      </section>
    </main>
  );
}

export function UnitSaveNotice({ visible, children = "Saved on this device" }) {
  if (!visible) return null;
  return <p className="unit-save-notice"><Check size={15} /> {children}</p>;
}

