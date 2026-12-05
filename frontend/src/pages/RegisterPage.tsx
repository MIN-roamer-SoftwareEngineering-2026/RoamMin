import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import "./RegisterChinese.css";
import { RegisterGallery } from "../components/RegisterGallery";
import { useTranslation } from "react-i18next";
import { authApi } from "../api/auth";
import { useAuthStore } from "../store/authStore";

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const zh = i18n.language.startsWith("zh");
  const welcome = useRef(false);
  const [editing, setEditing] = useState(false);
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) {
      setError(t("passwordMismatch"));
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError(t("passwordBytes"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const session = await authApi.register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      welcome.current = true;
      setSession(session.token, session.user);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Registration failed",
      );
    } finally {
      setBusy(false);
    }
  }

  if (user)
    return (
      <Navigate
        to="/profile"
        replace
        state={welcome.current ? { registered: true } : null}
      />
    );
  return (
    <main className="rg-page">
      <section
        className="rg-panel"
        aria-labelledby="auth-title"
      >
        {!zh && (
          <Link className="journey-back" to="/">
            <ArrowLeft size={16} aria-hidden="true" /> {t("home")}
          </Link>
        )}
        <div className="rg-intro">
          <h1 id="auth-title">{t("registerTitle")}</h1>
          <p className="muted">
            {zh ? "保存想去的地点，和同伴一起安排行程。" : t("registerPrompt")}
          </p>
        </div>
        <form
          onSubmit={handleSubmit}
          onFocus={() => setEditing(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setEditing(false);
          }}
        >
          <label>
            {t("username")}
            <input
              autoComplete="username"
              minLength={2}
              maxLength={50}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            {t("email")}
            <input
              type="email"
              autoComplete="email"
              maxLength={100}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            {t("password")}
            <input
              type={showPassword ? "text" : "password"}
              aria-describedby="password-length-hint"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <p id="password-length-hint" className="field-hint">
            {t("passwordsHint")}
          </p>
          <label>
            {t("passwordConfirm")}
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            {t("showPassword")}
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button button-primary full-width"
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? t("registering") : zh ? "创建账号" : t("register")}
            {!zh && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </form>
        <p className="rg-login">
          {t("haveAccountLead")}{" "}
          <Link className="text-link" to="/login">
            {t("login")}
          </Link>
        </p>
      </section>
      <RegisterGallery editing={editing} withCompanion />
    </main>
  );
}
