import { TravelCompanionSetting } from "../components/TravelCompanion";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { authApi } from "../api/auth";
import { useAuthStore } from "../store/authStore";
import { UserAvatar } from "../components/UserAvatar";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  CheckCircle,
  LockKey,
  IdentificationCard,
  MapPin,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { RegistrationWelcome } from "../components/RegistrationWelcome";
import { LogoutAction } from "../components/LogoutAction";

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [nickname, setNickname] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [language, setLanguage] = useState<"zh" | "en">("zh");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<{
    error: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    setNickname(user.nickname || user.username);
    setAvatarUrl(user.avatarUrl || "");
    setBio(user.bio || "");
    setLanguage(user.language || "zh");
    // Avatar uploads update the store too; only initialize when the account changes.
    // This keeps an upload from overwriting the current nickname/bio draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const dirty =
    !!user &&
    (nickname !== (user.nickname || user.username) ||
      bio !== (user.bio || "") ||
      language !== (user.language || "zh"));
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function resetDraft() {
    if (!user) return;
    setNickname(user.nickname || user.username);
    setBio(user.bio || "");
    setLanguage(user.language || "zh");
    setSaved(false);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || avatarBusy || !nickname.trim()) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const updated = await authApi.updateProfile({
        nickname: nickname.trim(),
        avatarUrl,
        bio: bio.trim(),
        language,
      });
      setUser(updated);
      setNickname(updated.nickname);
      setBio(updated.bio || "");
      if (language !== user?.language) {
        localStorage.setItem("min-roamer.language", updated.language);
        await i18n.changeLanguage(updated.language);
      }
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setAvatarMessage(null);
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setAvatarMessage({ error: true, text: t("avatarInvalid") });
      input.value = "";
      return;
    }
    setAvatarBusy(true);
    setError("");
    setSaved(false);
    try {
      const updated = await authApi.uploadAvatar(file);
      setUser(updated);
      setAvatarUrl(updated.avatarUrl || "");
      setAvatarMessage({ error: false, text: t("avatarUploaded") });
    } catch (reason) {
      setAvatarMessage({
        error: true,
        text:
          reason instanceof Error ? reason.message : t("avatarUploadFailed"),
      });
    } finally {
      setAvatarBusy(false);
      input.value = "";
    }
  }

  const displayName = nickname.trim() || user?.username || "";
  const locked = busy || avatarBusy;
  const missingName = dirty && !nickname.trim();
  return (
    <main className="page-shell profile-page traveler-profile">
      <RegistrationWelcome />
      <Link className="back-link" to="/my">
        <ArrowLeft size={16} aria-hidden="true" />
        {t("backHome")}
      </Link>
      <header className="traveler-profile-heading">
        <h1>{t("profile")}</h1>
      </header>

      <div className="profile-layout">
        <section
          className="traveler-card"
          aria-labelledby="traveler-preview-title"
        >
          <div className="traveler-card-art">
            <img src="/field-guide/sanfang-qixiang-scene.webp" alt="" />
            <span>
              <MapPin size={14} aria-hidden="true" />
              {t("profileSceneCaption")}
            </span>
          </div>
          <div className="traveler-card-paper">
            <UserAvatar name={displayName} src={avatarUrl} />
            <h2 id="traveler-preview-title">{t("travelerCardPreview")}</h2>
            <p className="traveler-card-name">{displayName}</p>
            <p className="traveler-handle">@{user?.username}</p>
            <p className="traveler-card-bio">{bio.trim() || t("bioEmpty")}</p>
          </div>
        </section>

        <form
          className="profile-editor"
          onSubmit={handleSubmit}
          onChange={() => {
            setError("");
            setSaved(false);
          }}
        >
          <section aria-labelledby="public-fields-title">
            <h2 id="public-fields-title">
              <IdentificationCard aria-hidden="true" />
              {t("publicProfileFields")}
            </h2>
            <p className="profile-help">{t("profileVisibility")}</p>
            <div className="profile-photo-row">
              <UserAvatar name={displayName} src={avatarUrl} />
              <div>
                <label className="profile-photo-button">
                  <Camera size={19} aria-hidden="true" />{" "}
                  {t(avatarBusy ? "avatarUploading" : "avatarAction")}
                  <input
                    aria-label={t("avatarUpload")}
                    type="file"
                    accept="image/png,image/jpeg"
                    aria-describedby="photo-format"
                    disabled={locked}
                    onChange={handleAvatarChange}
                  />
                </label>
                <p className="profile-help" id="photo-format">
                  {t("photoImmediate")}
                </p>
              </div>
            </div>
            {avatarMessage && (
              <p
                className={avatarMessage.error ? "form-error" : "form-success"}
                role={avatarMessage.error ? "alert" : "status"}
              >
                {avatarMessage.text}
              </p>
            )}

            <label htmlFor="profile-display-name">{t("nickname")}</label>
            <input
              id="profile-display-name"
              autoComplete="nickname"
              maxLength={50}
              required
              disabled={locked}
              aria-invalid={missingName}
              aria-describedby={missingName ? "profile-name-error" : undefined}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            {missingName && (
              <p className="form-error" id="profile-name-error">
                {t("profileNameMissing")}
              </p>
            )}
            <div className="profile-bio-label">
              <label htmlFor="profile-about">{t("bio")}</label>
              <span id="profile-bio-count">{bio.length} / 500</span>
            </div>
            <textarea
              id="profile-about"
              rows={3}
              maxLength={500}
              aria-describedby="profile-bio-count"
              disabled={locked}
              placeholder={t("enterBio")}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </section>

          <section aria-labelledby="profile-preferences-title">
            <h2 id="profile-preferences-title">
              <SlidersHorizontal aria-hidden="true" />
              {t("profilePreferences")}
            </h2>
            <div className="profile-preferences-grid">
              <div>
                <label htmlFor="profile-locale">{t("language")}</label>
                <select
                  id="profile-locale"
                  disabled={locked}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as "zh" | "en")}
                >
                  <option value="zh">中文</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="profile-pet-setting">
                <TravelCompanionSetting />
                <p className="profile-help">{t("profilePetHint")}</p>
              </div>
            </div>
          </section>
          <div className="profile-editor-actions">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <p className="profile-save-status" role="status">
              {saved && !dirty && <CheckCircle size={16} aria-hidden="true" />}
              {dirty ? t("unsaved") : saved ? t("saved") : ""}
            </p>
            <div className="profile-editor-buttons">
              {dirty && (
                <button
                  className="profile-discard"
                  type="button"
                  disabled={locked}
                  onClick={resetDraft}
                >
                  {t("reset")}
                </button>
              )}
              <button
                className="profile-save"
                type="submit"
                disabled={locked || !dirty || missingName}
                aria-busy={busy}
              >
                {t(busy ? "saving" : "profileSaveChanges")}
              </button>
            </div>
          </div>
        </form>

        <section
          className="profile-private"
          aria-labelledby="private-account-title"
        >
          <h2 id="private-account-title">
            <LockKey aria-hidden="true" />
            {t("accountDetails")}
          </h2>
          <dl>
            <div>
              <dt>{t("usernameReadonly")}</dt>
              <dd>@{user?.username}</dd>
            </div>
            <div>
              <dt>{t("emailReadonly")}</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt>{t("accountStatus")}</dt>
              <dd className="profile-active">{t("accountActive")}</dd>
            </div>
          </dl>
          <p className="profile-help">{t("emailPrivate")}</p>
          <LogoutAction className="profile-signout" />
        </section>
      </div>
    </main>
  );
}
