import { AmbientWeather } from "./field-guide/AmbientWeather";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { PhotoCredits } from "./field-guide/Discovery";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  Compass,
  SquaresFour,
  UserCircle,
  Users,
  ArrowUpRight,
  CaretRight,
  Sun,
  Moon,
  Sparkle,
  MapTrifold,
} from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { authApi } from "./api/auth";
import i18n from "./i18n";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { useAuthStore } from "./store/authStore";
import { UserAvatar } from "./components/UserAvatar";
import { TravelCompanion } from "./components/TravelCompanion";
import { LogoutAction } from "./components/LogoutAction";
import { applyTheme, readTheme, type Theme } from "./theme";

// Every page is its own chunk: the shell (nav, theme, session) stays small and
// a route only downloads the page it shows. The landing page is the exception -
// it is the first thing a visitor sees, so it is bundled with the shell instead
// of costing one more round trip. Named exports are kept as they are, so each
// import maps the module to the default that React.lazy expects.
import { HomePage } from "./pages/HomePage";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((module) => ({ default: module.LoginPage })),
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((module) => ({
    default: module.ProfilePage,
  })),
);
const MyHomePage = lazy(() =>
  import("./pages/MyHomePage").then((module) => ({
    default: module.MyHomePage,
  })),
);
const PublicUserPage = lazy(() =>
  import("./pages/PublicUserPage").then((module) => ({
    default: module.PublicUserPage,
  })),
);
const RegisterPage = lazy(() =>
  import("./pages/RegisterPage").then((module) => ({
    default: module.RegisterPage,
  })),
);
const PeoplePage = lazy(() =>
  import("./pages/PeoplePage").then((module) => ({
    default: module.PeoplePage,
  })),
);
const AiAssistantPage = lazy(() =>
  import("./pages/AiAssistantPage").then((module) => ({
    default: module.AiAssistantPage,
  })),
);
const DestinationsPage = lazy(() =>
  import("./pages/DestinationsPage").then((module) => ({
    default: module.DestinationsPage,
  })),
);
const DestinationDetailPage = lazy(() =>
  import("./pages/DestinationDetailPage").then((module) => ({
    default: module.DestinationDetailPage,
  })),
);
const CreateTripPage = lazy(() =>
  import("./pages/CreateTripPage").then((module) => ({
    default: module.CreateTripPage,
  })),
);
const MyTripsPage = lazy(() =>
  import("./pages/MyTripsPage").then((module) => ({
    default: module.MyTripsPage,
  })),
);
const TripDetailPage = lazy(() =>
  import("./pages/TripDetailPage").then((module) => ({
    default: module.TripDetailPage,
  })),
);

function SessionHydrator() {
  const { token, setUser, clearSession } = useAuthStore();
  const { t } = useTranslation();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!token) return;
    let active = true;
    setError(false);
    void authApi
      .me()
      .then((user) => {
        if (active) setUser(user);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        const status = (reason as { status?: number }).status;
        if (status === 401 || status === 403) clearSession();
        else setError(true);
      });
    return () => {
      active = false;
    };
  }, [token, setUser, clearSession, attempt]);
  return error && token ? (
    <div className="session-error" role="alert">
      <span>{t("sessionError")}</span>
      <button
        className="button button-secondary"
        onClick={() => setAttempt((v) => v + 1)}
      >
        {t("retry")}
      </button>
      <button className="link-button" onClick={clearSession}>
        {t("logout")}
      </button>
    </div>
  ) : null;
}

// Placeholder while a page chunk is on the wire. Keeping three skeleton bars in
// the content area means the shell, the sidebar and the footer stay put instead
// of the layout collapsing and jumping when the page arrives.
function RouteFallback({ label }: { label: string }) {
  return (
    <div className="route-fallback" role="status" aria-label={label}>
      <span className="route-fallback-bar" aria-hidden="true" />
      <span className="route-fallback-bar" aria-hidden="true" />
      <span
        className="route-fallback-bar route-fallback-bar-short"
        aria-hidden="true"
      />
    </div>
  );
}

export default function App() {
  const { t } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const { pathname } = useLocation();
  const [theme, setTheme] = useState<Theme>(readTheme);
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    const synchronize = (event: StorageEvent) => {
      if (event.key === "min-roamer.theme") setTheme(readTheme());
    };
    window.addEventListener("storage", synchronize);
    return () => window.removeEventListener("storage", synchronize);
  }, []);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = header.current;
    if (!node) return;
    const measure = () => document.documentElement.style.setProperty(
      "--fg-header-measured",
      node.offsetHeight + "px",
    );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--fg-header-measured");
    };
  }, []);
  const chinese = i18n.language.startsWith("zh");
  const page = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const isAuthScreen = page === "/login" || page === "/register";
  const hasSidebar = !!user && !isAuthScreen;
  const sharedCompanion = !isAuthScreen && page !== "/people";
  const title =
    pathname === "/"
      ? t("atlasHome")
      : pathname === "/image-credits"
        ? (chinese ? "摄影与授权" : "Photo credits")
      : pathname === "/login"
        ? t("login")
        : pathname === "/register"
          ? t("register")
          : pathname === "/profile"
            ? t("profile")
            : pathname === "/people"
              ? t("people")
              : pathname === "/ai"
                ? t("aiAssistant")
                : pathname.startsWith("/trips/") && pathname !== "/trips/new"
                  ? t("tripDetail")
                  : pathname.startsWith("/trips")
                    ? t("myTrips")
                    : pathname.startsWith("/destinations")
                      ? t("dest.nav")
                      : pathname.startsWith("/users/")
                        ? t("travelerProfile")
                        : t("overview");
  async function switchLanguage(language: "zh" | "en") {
    localStorage.setItem("min-roamer.language", language);
    await i18n.changeLanguage(language);
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  }
  useEffect(() => {
    document.documentElement.lang = i18n.language.startsWith("zh")
      ? "zh-CN"
      : "en";
    document.title = `${title} · MIN-roamer`;
  }, [title]);
  return (
    <div className={hasSidebar ? "app-frame with-sidebar" : "app-frame"}>
      <SessionHydrator />
      <header ref={header} className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <Compass size={25} weight="duotone" />
          </span>
          <span>
            MIN<span className="brand-separator">·</span>roamer
            <small>漫行札记</small>
          </span>
        </Link>
        {hasSidebar && (
          <div className="topbar-context">
            <span>{t("workspace")}</span>
            <CaretRight size={12} />
            <strong>{title}</strong>
          </div>
        )}
        <nav aria-label={t("account")}>
          {pathname === "/" && !user && (
            <div className="guide-nav">
              <a href="#field-notes">
                {i18n.language === "en" ? "City field notes" : "城市手记"}
              </a>
              <a href="#travel-tools">
                {i18n.language === "en" ? "Travel tools" : "旅行工具"}
              </a>
            </div>
          )}
          <Link className="topbar-explore" to="/destinations">
            {t("dest.nav")}
          </Link>
          <div className="theme-switch" role="group" aria-label={t("theme")}>
            <button
              title={t("lightTheme")}
              aria-label={t("lightTheme")}
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              <Sun size={17} />
              <span>{t("lightTheme")}</span>
            </button>
            <button
              title={t("darkTheme")}
              aria-label={t("darkTheme")}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              <Moon size={17} />
              <span>{t("darkTheme")}</span>
            </button>
          </div>
          <div
            className="language-switch"
            role="group"
            aria-label={t("language")}
          >
            <button
              aria-pressed={i18n.language === "zh"}
              onClick={() => void switchLanguage("zh")}
            >
              中
            </button>
            <button
              aria-pressed={i18n.language === "en"}
              onClick={() => void switchLanguage("en")}
            >
              EN
            </button>
          </div>
          {user ? (
            <Link className="account-link" to="/profile">
              <UserAvatar
                name={user.nickname || user.username}
                src={user.avatarUrl}
                size="small"
              />
              <span>{user.nickname || user.username}</span>
            </Link>
          ) : (
            <Link
              className="button button-secondary"
              to={pathname === "/register" ? "/login" : "/register"}
            >
              {pathname === "/register" ? t("login") : t("register")}
              <ArrowUpRight size={16} />
            </Link>
          )}
        </nav>
      </header>
      {hasSidebar && (
        <aside className="app-sidebar">
          <div className="sidebar-section-label">{t("dest.explore")}</div>
          <nav aria-label={t("dest.explore")}>
            <NavLink to="/destinations">
              <Compass size={21} aria-hidden="true" />
              <span>{t("dest.nav")}</span>
            </NavLink>
          </nav>
          <div className="sidebar-section-label">{t("personalNav")}</div>
          <nav aria-label={t("workspace")}>
            <NavLink to="/my">
              <SquaresFour size={21} />
              {t("overview")}
            </NavLink>
            <NavLink to="/trips">
              <MapTrifold size={21} />
              {t("myTrips")}
            </NavLink>
            <NavLink to="/people">
              <Users size={21} />
              {t("people")}
            </NavLink>
            <NavLink to="/ai">
              <Sparkle size={21} aria-hidden="true" />
              {t("aiAssistant")}
            </NavLink>
            <div className="sidebar-section-label">{t("account")}</div>
            <NavLink to="/profile">
              <UserCircle size={21} />
              {t("profile")}
            </NavLink>
          </nav>
          <div className="sidebar-bottom">
            {sharedCompanion ? (
              <TravelCompanion pose="standing" />
            ) : (
              <Compass size={30} weight="thin" />
            )}
            <p>{t("brandTagline")}</p>
            <small>MIN-ROAMER / EST. 2026</small>
            <LogoutAction />
          </div>
        </aside>
      )}
      {!hasSidebar && sharedCompanion && (
        <div className="guest-companion-dock"><TravelCompanion pose="standing" /></div>
      )}
      <div className="app-content">
        <AmbientWeather pathname={pathname} />
        <Suspense fallback={<RouteFallback label={t("routeLoading")} />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/image-credits" element={<PhotoCredits />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/destinations" element={<DestinationsPage />} />
            <Route
              path="/destinations/:id"
              element={<DestinationDetailPage />}
            />
            <Route element={<ProtectedRoute />}>
              <Route path="/my" element={<MyHomePage />} />
              <Route path="/trips" element={<MyTripsPage />} />
              <Route path="/trips/new" element={<CreateTripPage />} />
              <Route path="/trips/:id" element={<TripDetailPage />} />
              <Route path="/people" element={<PeoplePage />} />
              <Route path="/ai" element={<AiAssistantPage key={user?.id} />} />
              <Route path="/users/:id" element={<PublicUserPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <footer className="app-footer">
          <Link to="/image-credits">{chinese ? "摄影与授权" : "Photo credits"}</Link>
          <span>© 2026 MIN-roamer</span>
          <span>{t("brandTagline")}</span>
        </footer>
      </div>
    </div>
  );
}
