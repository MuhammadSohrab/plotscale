import { useState } from "react";
import { cloudSyncService } from "../services/CloudSyncService";
import { checkOAuthProvider } from "../services/supabaseClient";

const providers = [
  { id: "google", label: "Google", logo: "https://cdn.simpleicons.org/google" },
  { id: "apple", label: "Apple", logo: "https://cdn.simpleicons.org/apple/000000" },
  { id: "facebook", label: "Facebook", logo: "https://cdn.simpleicons.org/facebook" },
];

export function OAuthButtons({ onError, disabled }) {
  const [checking, setChecking] = useState(false);
  const authenticate = async (provider, label) => {
    setChecking(true);
    onError("");
    try {
      await checkOAuthProvider(provider, label);
      await cloudSyncService.signInWithOAuth(provider);
    } catch (error) {
      onError(error.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="divider">
        <span />
        <small>or continue with</small>
        <span />
      </div>
      <div className="oauth-grid">
        {providers.map(({ id, label, logo }) => (
          <button
            className="oauth-button"
            type="button"
            key={id}
            aria-label={`Continue with ${label}`}
            title={`Continue with ${label}`}
            disabled={disabled || checking}
            onClick={() => authenticate(id, label)}
          >
            <img onError={event => { event.currentTarget.hidden = true; }} src={logo} alt="" width="21" height="21" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
