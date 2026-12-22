import { AlertCircle, Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { extractApiError } from "../utils/errors";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_BCRYPT_BYTES = 72;

const PASSWORD_RULES = [
  { label: "8+ characters (max 72 bytes)", test: (p) => p.length >= 8 && new TextEncoder().encode(p).length <= MAX_BCRYPT_BYTES },
  { label: "Uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "Lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "Number", test: (p) => /[0-9]/.test(p) },
  { label: "Special character", test: (p) => /[^a-zA-Z0-9]/.test(p) },
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    const trimmedUser = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUser) errors.username = "Username is required.";
    else if (trimmedUser.length < 3 || trimmedUser.length > 30) {
      errors.username = "Username must be 3 to 30 characters.";
    } else if (!USERNAME_REGEX.test(trimmedUser)) {
      errors.username = "Use only letters, numbers, underscores, and hyphens.";
    }

    if (!trimmedEmail) errors.email = "Email is required.";
    else if (!EMAIL_REGEX.test(trimmedEmail)) errors.email = "Enter a valid email address.";

    if (PASSWORD_RULES.some((rule) => !rule.test(password))) {
      errors.password = "Meet all password requirements below.";
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register({ username: username.trim(), email: email.trim(), password });
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const parsed = extractApiError(error, "Unable to create account. Please try again.");
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6 sm:py-10">
      <div className="pp-card p-7 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--pp-ink)]">
            Create account
          </h1>
          <p className="text-sm text-[var(--pp-muted)]">
            Set up your workspace to save interview reports and tailored resumes.
          </p>
        </div>

        {formError && (
          <div role="alert" className="pp-badge-danger flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="register-username" className="block text-sm font-medium text-[var(--pp-ink)]">
              Username
            </label>
            <input
              id="register-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? "register-username-error" : undefined}
              placeholder="alex_dev"
              className="pp-input"
            />
            {fieldErrors.username && (
              <p id="register-username-error" className="text-xs text-[var(--pp-danger-text)]">
                {fieldErrors.username}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-email" className="block text-sm font-medium text-[var(--pp-ink)]">
              Email address
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
              placeholder="name@example.com"
              className="pp-input"
            />
            {fieldErrors.email && (
              <p id="register-email-error" className="text-xs text-[var(--pp-danger-text)]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="block text-sm font-medium text-[var(--pp-ink)]">
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby="register-password-rules"
                placeholder="Create a strong password"
                className="pp-input pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--pp-muted)] hover:text-[var(--pp-ink)] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-[var(--pp-danger-text)]">{fieldErrors.password}</p>
            )}

            <ul id="register-password-rules" className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-xs">
              {PASSWORD_RULES.map(({ label, test }) => {
                const ok = test(password);
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-1.5 ${
                      ok ? "text-[var(--pp-success-text)] font-medium" : "text-[var(--pp-muted)]"
                    }`}
                  >
                    <Check
                      className={`h-3 w-3 shrink-0 ${ok ? "opacity-100" : "opacity-30"}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <button type="submit" disabled={submitting} className="pp-btn-primary w-full mt-2">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--pp-muted)]">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-[var(--pp-primary)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
