import { useEffect, useRef, useState } from "react";

const GOOGLE_SCRIPT_ID = "google-identity-services-script";
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

function loadGoogleScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.getElementById(GOOGLE_SCRIPT_ID);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google script.")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script."));
    document.head.appendChild(script);
  });
}

export default function GoogleSignInButton({ onCredential, disabled, theme }) {
  const containerRef = useRef(null);
  const callbackRef = useRef(onCredential);
  const [loadError, setLoadError] = useState("");

  callbackRef.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      return undefined;
    }

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
          return;
        }
        containerRef.current.innerHTML = "";
        const isMobile =
          typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response?.credential) {
              callbackRef.current(response.credential);
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_button: true,
          ...(isMobile
            ? {
                ux_mode: "redirect",
                login_uri: `${window.location.origin}/api/auth/google/redirect`,
              }
            : {}),
        });

        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          width: Math.min(340, containerRef.current.offsetWidth || 320),
        });
        setLoadError("");
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            "Google sign-in could not be loaded right now. Check your connection or use email/password login."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [theme]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <div className="google-unavailable" role="status">
        <strong>Continue with Google is currently unavailable</strong>
        Configure <code>VITE_GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_ID</code> locally to
        enable Google sign-in.
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="google-unavailable" role="alert">
        {loadError}
      </div>
    );
  }

  return (
    <div
      className="google-section"
      style={{ pointerEvents: disabled ? "none" : "auto", opacity: disabled ? 0.6 : 1 }}
    >
      <div ref={containerRef} className="google-btn-mount" aria-label="Continue with Google" />
    </div>
  );
}
