import { useEffect, useMemo, useRef, useState } from "react";
import arenaHeroImg from "../assets/cricket-arena-hero.jpg";
import indianBatsmanImg from "../assets/indian-batsman.png";
import australianPlayerImg from "../assets/australian-player.png";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import GoogleSignInButton from "./GoogleSignInButton.jsx";
import {
  AnalyticsIcon,
  BroadcastIcon,
  ChatIcon,
  DatabaseIcon,
  DocumentIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldCheckIcon,
  SignInArrowIcon,
  TrophyIcon,
  UsersGroupIcon,
} from "./Icons.jsx";
import KrikbuzzShieldLogo from "./KrikbuzzShieldLogo.jsx";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ARENA_FEATURES = [
  { line1: "Live", line2: "Matches", Icon: BroadcastIcon, tone: "is-red" },
  { line1: "Over", line2: "Predictions", Icon: AnalyticsIcon, tone: "is-blue" },
  { line1: "Fan", line2: "Chat", Icon: ChatIcon, tone: "is-emerald" },
  { line1: "Leaderboard", line2: "", Icon: TrophyIcon, tone: "is-amber" },
  { line1: "AI", line2: "Commentary", Icon: DocumentIcon, tone: "is-purple" },
];

const NAV_ITEMS = ["Matches", "Over Predictions", "Fan Arena", "Stats & Analytics"];

function checkPasswordRules(password) {
  return [
    { label: "8+ characters", met: password.length >= 8 },
    { label: "Uppercase (A–Z)", met: /[A-Z]/.test(password) },
    { label: "Lowercase (a–z)", met: /[a-z]/.test(password) },
    { label: "Number (0–9)", met: /[0-9]/.test(password) },
  ];
}

function getPasswordStrength(rules) {
  const metCount = rules.filter((r) => r.met).length;
  if (metCount === 0) return { score: 0, label: "", cls: "" };
  if (metCount === 1) return { score: 1, label: "Weak", cls: "is-weak" };
  if (metCount === 2) return { score: 2, label: "Fair", cls: "is-fair" };
  if (metCount === 3) return { score: 3, label: "Good", cls: "is-good" };
  return { score: 4, label: "Strong", cls: "is-strong" };
}

export default function AuthPage() {
  const { setSession, notice, clearNotice } = useAuth();
  const [mode, setMode] = useState("login");
  const emailInputRef = useRef(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [requestError, setRequestError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const passwordRules = useMemo(() => checkPasswordRules(password), [password]);
  const strength = useMemo(() => getPasswordStrength(passwordRules), [passwordRules]);
  const isSignup = mode === "signup";
  const handledRedirectCredRef = useRef(false);

  useEffect(() => {
    if (handledRedirectCredRef.current || typeof document === "undefined") return;
    const match = document.cookie.match(/(?:^|;\s*)g_cred=([^;]+)/);
    if (!match) return;
    handledRedirectCredRef.current = true;
    // Delete the short-lived cookie immediately before sending to /api/auth/google.
    document.cookie = "g_cred=; Path=/; Max-Age=0; SameSite=Lax; Secure";
    document.cookie = "g_cred=; Path=/; Max-Age=0; SameSite=Lax";
    let credential = "";
    try {
      credential = decodeURIComponent(match[1]);
    } catch {
      credential = match[1];
    }
    if (credential) {
      void handleGoogleCredential(credential);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setRequestError("");
    clearNotice();
  }

  function focusSignInPrompt() {
    switchMode("login");
    setRequestError("");
    emailInputRef.current?.focus();
  }

  function validateForm() {
    const errors = {};
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (isSignup && trimmedName.length < 2) {
      errors.name = "Please enter your full name (at least 2 characters).";
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }

    if (!password) {
      errors.password = "Please enter your password.";
    } else if (isSignup) {
      const unmet = passwordRules.find((rule) => !rule.met);
      if (unmet) {
        errors.password = "Password does not meet all requirements below.";
      }
    }

    if (isSignup && confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setRequestError("");
    clearNotice();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);
    try {
      const payload = isSignup
        ? await api.signup({ name: name.trim(), email: email.trim(), password })
        : await api.login({ email: email.trim(), password });

      setSession(payload.token, payload.user);
    } catch (err) {
      setRequestError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleCredential(credential) {
    setRequestError("");
    clearNotice();
    setSubmitting(true);
    try {
      const payload = await api.google(credential);
      setSession(payload.token, payload.user);
    } catch (err) {
      setRequestError(err.message || "Google sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="ref-arena-root" data-mode={isSignup ? "signup" : "login"}>
      {/* Continuous full-screen cinematic stadium background (no vertical divider) */}
      <img
        src={arenaHeroImg}
        alt=""
        className="ref-stadium-bg"
        width="1648"
        height="928"
        decoding="async"
        aria-hidden="true"
      />
      <div className="ref-stadium-vignette" aria-hidden="true" />

      {/* Top navigation matching reference — top-right corner intentionally clean */}
      <header className="ref-topbar">
        <button type="button" className="ref-live-pill" onClick={focusSignInPrompt}>
          <BroadcastIcon size={15} />
          <span>LIVE</span>
        </button>

        <nav className="ref-topbar-nav" aria-label="Platform sections">
          {NAV_ITEMS.map((item) => (
            <button
              key={item}
              type="button"
              className="ref-topbar-link"
              onClick={focusSignInPrompt}
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      {/* Main 60/40 floating composition */}
      <div className="ref-canvas">
        {/* Left Hero (~60%) */}
        <section className="ref-hero" aria-label="Krikbuzz Live arena">
          <p className="ref-mobile-welcome">Welcome to Krikbuzz Live</p>
          <div className="ref-trio-stage">
            <img
              src={indianBatsmanImg}
              alt=""
              className="ref-player ref-player--india"
              decoding="async"
              aria-hidden="true"
            />
            <div className="ref-crest-pos">
              <KrikbuzzShieldLogo width={345} />
            </div>
            <img
              src={australianPlayerImg}
              alt=""
              className="ref-player ref-player--aus"
              decoding="async"
              aria-hidden="true"
            />
          </div>

          <div className="ref-hero-copy">
            <h1 className="ref-headline">Every Ball. Every Insight.</h1>
            <p className="ref-tricolor">
              <span className="ref-live-blue">Live.</span>{" "}
              <span className="ref-predict-gold">Predict.</span>{" "}
              <span className="ref-interact-purple">Interact.</span>
            </p>
            <p className="ref-desc">
              Real-time match updates, smart predictions, smart commentary
              <br className="ref-desc-br" /> and a complete fan arena — all in one platform.
            </p>
          </div>

          <div className="ref-feature-row" aria-label="Platform features">
            {ARENA_FEATURES.map(({ line1, line2, Icon, tone }) => (
              <div key={`${line1}-${line2}`} className="ref-feature-card">
                <span className={`ref-feature-icon ${tone}`} aria-hidden="true">
                  <Icon size={32} />
                </span>
                <span className="ref-feature-label">
                  {line1}
                  {line2 ? (
                    <>
                      <br />
                      {line2}
                    </>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Right Floating Translucent Auth Panel (~40%, left: 60.4%, right: 3.2%, radius: 28px) */}
        <main className="ref-auth-col">
          <section className="ref-auth-card" aria-label={isSignup ? "Create account" : "Sign in"}>
            <div className="ref-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={!isSignup}
                className={`ref-tab ${!isSignup ? "is-active" : ""}`}
                onClick={() => switchMode("login")}
              >
                <SignInArrowIcon size={16} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignup}
                className={`ref-tab ${isSignup ? "is-active" : ""}`}
                onClick={() => switchMode("signup")}
              >
                Create Account
              </button>
            </div>

            <div className="ref-welcome-row">
              <span className="ref-welcome-icon" aria-hidden="true">
                <UsersGroupIcon size={38} />
              </span>
              <div>
                <h2 className="ref-welcome-title">Join the Krikbuzz Arena!</h2>
                <p className="ref-welcome-sub">
                  {isSignup
                    ? "Create your account to enter the cricket dashboard"
                    : "Sign in to continue to your cricket dashboard"}
                </p>
              </div>
            </div>

            {notice && (
              <div className="ref-alert" role="alert">
                {notice}
              </div>
            )}

            {requestError && (
              <div className="ref-alert" role="alert">
                {requestError}
              </div>
            )}

            <div className="ref-google-pill">
              <GoogleSignInButton
                onCredential={handleGoogleCredential}
                disabled={submitting}
                theme="light"
              />
            </div>

            <div className="ref-divider" role="separator">
              OR
            </div>

            <form className="ref-form" onSubmit={handleSubmit} noValidate>
              {isSignup && (
                <div className="ref-field">
                  <label htmlFor="auth-name" className="sr-only">
                    Full Name
                  </label>
                  <div className="ref-input-wrap">
                    <span className="ref-input-icon" aria-hidden="true">
                      <UsersGroupIcon size={18} />
                    </span>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? "name-error" : undefined}
                      placeholder="Enter your full name"
                      className="has-leading-icon"
                      disabled={submitting}
                      required
                    />
                  </div>
                  {fieldErrors.name && (
                    <p id="name-error" className="ref-field-error" role="alert">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              )}

              <div className="ref-field">
                <label htmlFor="auth-email" className="sr-only">
                  Email Address
                </label>
                <div className="ref-input-wrap">
                  <span className="ref-input-icon" aria-hidden="true">
                    <MailIcon size={18} />
                  </span>
                  <input
                    ref={emailInputRef}
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "email-error" : undefined}
                    placeholder="Enter your email"
                    className="has-leading-icon"
                    disabled={submitting}
                    required
                  />
                </div>
                {fieldErrors.email && (
                  <p id="email-error" className="ref-field-error" role="alert">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="ref-field">
                <label htmlFor="auth-password" className="sr-only">
                  Password
                </label>
                <div className="ref-input-wrap">
                  <span className="ref-input-icon" aria-hidden="true">
                    <LockIcon size={18} />
                  </span>
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password
                        ? isSignup
                          ? "password-error password-rules"
                          : "password-error"
                        : isSignup
                          ? "password-rules"
                          : undefined
                    }
                    placeholder="Enter your password"
                    className="has-leading-icon has-toggle"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    className="ref-pw-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="ref-field-error" role="alert">
                    {fieldErrors.password}
                  </p>
                )}

                {isSignup && (
                  <div
                    className="arena-strength"
                    data-pw-typing={password.length > 0 ? "true" : "false"}
                    aria-live="polite"
                  >
                    <div className="arena-strength-bar" aria-hidden="true">
                      {[1, 2, 3, 4].map((seg) => (
                        <span
                          key={seg}
                          className={`arena-strength-seg ${seg <= strength.score ? strength.cls : ""}`}
                        />
                      ))}
                    </div>
                    <div className="arena-strength-meta">
                      <span>Password strength</span>
                      <strong>{strength.label || "Enter password"}</strong>
                    </div>
                    <ul
                      id="password-rules"
                      className="arena-rules-list"
                      aria-label="Password requirements"
                    >
                      {passwordRules.map((rule) => (
                        <li key={rule.label} className={rule.met ? "is-met" : ""}>
                          {rule.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {isSignup && (
                <div className="ref-field">
                  <label htmlFor="auth-confirm-password" className="sr-only">
                    Confirm Password
                  </label>
                  <div className="ref-input-wrap">
                    <span className="ref-input-icon" aria-hidden="true">
                      <LockIcon size={18} />
                    </span>
                    <input
                      id="auth-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      aria-describedby={
                        fieldErrors.confirmPassword ? "confirm-password-error" : undefined
                      }
                      placeholder="Confirm your password"
                      className="has-leading-icon has-toggle"
                      disabled={submitting}
                      required
                    />
                    <button
                      type="button"
                      className="ref-pw-toggle"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                      }
                    >
                      {showConfirmPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p id="confirm-password-error" className="ref-field-error" role="alert">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              <button type="submit" className="ref-submit" disabled={submitting}>
                {submitting ? (
                  <span className="spinner" aria-hidden="true" />
                ) : (
                  <SignInArrowIcon size={20} />
                )}
                <span>
                  {submitting
                    ? isSignup
                      ? "Creating Account…"
                      : "Signing In…"
                    : isSignup
                      ? "Create Account"
                      : "Sign In"}
                </span>
              </button>
            </form>

            <p className="ref-switch">
              {isSignup ? (
                <>
                  Already have an account?{" "}
                  <button type="button" className="ref-link-btn" onClick={() => switchMode("login")}>
                    Sign In
                  </button>
                </>
              ) : (
                <>
                  New to Krikbuzz Live?{" "}
                  <button
                    type="button"
                    className="ref-link-btn"
                    onClick={() => switchMode("signup")}
                  >
                    Create Account
                  </button>
                </>
              )}
            </p>

            <div className="ref-security-strip" aria-label="Security features">
              <div className="ref-sec-item">
                <ShieldCheckIcon size={20} className="ref-sec-icon is-blue" />
                <span>
                  Secured by
                  <br />
                  JWT &amp; bcrypt
                </span>
              </div>
              <div className="ref-sec-divider" aria-hidden="true" />
              <div className="ref-sec-item">
                <DatabaseIcon size={20} className="ref-sec-icon is-cyan" />
                <span>
                  MySQL
                  <br />
                  Powered
                </span>
              </div>
              <div className="ref-sec-divider" aria-hidden="true" />
              <div className="ref-sec-item">
                <span className="ref-google-g" aria-hidden="true">
                  G
                </span>
                <span>
                  Google
                  <br />
                  OAuth 2.0
                </span>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
