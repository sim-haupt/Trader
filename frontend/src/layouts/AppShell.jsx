import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import PositionSizingDialog from "../components/PositionSizingDialog";
import api from "../services/api";
import journalService from "../services/journalService";
import setupService from "../services/setupService";
import tagService from "../services/tagService";
import tradeService from "../services/tradeService";
import tradeReviewService from "../services/tradeReviewService";

const navigationItems = [
  { label: "Dashboard", path: "/dashboard", icon: "M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { label: "Calendar", path: "/calendar", icon: "M7 2v3M17 2v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" },
  { label: "Reports", path: "/reports", icon: "M4 19V9M10 19V5M16 19v-8M22 19V3" },
  { label: "Trades", path: "/trades", icon: "M4 18h16M5 15l4-4 3 3 7-8" },
  { label: "Reviews", path: "/trade-reviews", icon: "M4 5h16v14H4V5zm3 3h3v3H7V8zm0 6h3v2H7v-2zm6-6h4m-4 4h4m-4 4h4" },
  { label: "Gallery", path: "/gallery", icon: "M4 5h16v14H4V5zm0 11 5-5 4 4 2-2 5 5M15 9h.01" },
  { label: "Setups", path: "/setups", icon: "M5 4h14v16H5V4zm3 11 3-3 2 2 3-4M8 8h3" },
  { label: "Journal", path: "/journal", icon: "M7 4h10a2 2 0 0 1 2 2v12H7a2 2 0 0 0-2 2V6a2 2 0 0 1 2-2zm0 0a2 2 0 0 0-2 2v14" },
  { label: "Tax reports", path: "/tax-reports", icon: "M6 3h9l3 3v15H6V3zm8 0v4h4M8 11h8M8 15h8M8 19h5" },
  { label: "Settings", path: "/settings", icon: "M12 3l2.4 2.2 3.2-.6.9 3.1 3 1.2-1.3 3 1.3 3-3 1.2-.9 3.1-3.2-.6L12 21l-2.4-2.2-3.2.6-.9-3.1-3-1.2 1.3-3-1.3-3 3-1.2.9-3.1 3.2.6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" }
];

function NavIcon({ path }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PositionSizingButton({ onClick, className }) {
  return (
    <button type="button" aria-haspopup="dialog" className={className} onClick={onClick}>
      <span className="text-white/42"><NavIcon path="M4 5h16v14H4zM4 10h16M9 10v9M14 10v9" /></span>
      <span>Position sizing</span>
    </button>
  );
}

function FinishDayButton({ onClick, sending, disabled }) {
  return (
    <button
      type="button"
      className="ui-button w-full justify-center px-4 py-2.5 text-sm disabled:opacity-60"
      onClick={onClick}
      disabled={sending || disabled}
    >
      {sending ? "Sending…" : "Finish day"}
    </button>
  );
}

function getPageMeta(pathname) {
  if (pathname.startsWith("/calendar")) {
    return { title: "Calendar", description: "Daily performance and journal entry points." };
  }
  if (pathname.startsWith("/reports")) {
    return { title: "Reports", description: "Compare behavior, performance, and instrument context." };
  }
  if (pathname.startsWith("/tax-reports")) {
    return { title: "Tax reports", description: "Supporting German tax calculations from imported broker data." };
  }
  if (/^\/trades\/[^/]+\/replay$/.test(pathname)) return { title: "Trade replay", description: "" };
  if (pathname.startsWith("/trades/")) {
    return { title: "Trade Review", description: "Execution detail, notes, and chart context." };
  }
  if (pathname === "/trade-reviews" || pathname === "/trade-reviews/grade") {
    return { title: "Blind entry review", description: "" };
  }
  if (pathname === "/trade-reviews/execution-psychology") {
    return { title: "Execution Psychology", description: "Log each opportunity as you identify it in real time." };
  }
  if (pathname === "/gallery") {
    return { title: "Gallery", description: "" };
  }
  if (pathname === "/setups") {
    return { title: "Setups", description: "" };
  }
  if (pathname.startsWith("/trades")) {
    return { title: "Trades", description: "Import, filter, and review your full trade history." };
  }
  if (pathname.startsWith("/journal")) {
    return { title: "Journal", description: "Daily summaries, reflections, and trading notes." };
  }
  if (pathname.startsWith("/settings")) {
    return { title: "Settings", description: "Reusable tags, setups, and account defaults." };
  }
  if (pathname.startsWith("/admin")) {
    return { title: "Admin", description: "Workspace oversight and user trade management." };
  }
  return { title: "Dashboard", description: "Performance overview across your trading workspace." };
}

function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, updateSettings } = useAuth();
  const { notify } = useNotifications();
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [isFinishingDay, setIsFinishingDay] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(() => {
    try {
      return localStorage.getItem("trader-sidebar-collapsed") !== "true";
    } catch {
      return true;
    }
  });
  const [mobileMenuKey, setMobileMenuKey] = useState(null);
  const [positionSizingOpen, setPositionSizingOpen] = useState(false);
  const reviewWorkspace = /^\/trade-reviews(?:\/|$)/.test(location.pathname) || /^\/trades\/[^/]+\/replay$/.test(location.pathname);
  const mobileMenuOpen = mobileMenuKey === location.key;
  const HeaderTitle = reviewWorkspace || location.pathname === "/setups" ? "h1" : "p";
  const pageMeta = getPageMeta(location.pathname);
  const isLiveAccount = user?.activeAccountScope === "LIVE";
  const accountLabel = user?.activeAccountScope === "LIVE" ? "Live" : "Simulator";
  const accountLabelClass =
    user?.activeAccountScope === "LIVE" ? "text-mint" : "text-[var(--text-muted)]";

  useEffect(() => {
    if (!user?.id || reviewWorkspace) {
      return;
    }

    void Promise.allSettled([
      tradeService.getTrades(),
      tradeService.getAllTrades(),
      tradeReviewService.getTags(),
      journalService.getJournalDays(),
      tagService.getTags(),
      setupService.getSetups()
    ]);
  }, [user?.id, user?.activeAccountScope, user?.liveDataStartDate, reviewWorkspace]);

  async function handleAccountScopeToggle() {
    const nextScope = isLiveAccount ? "SIMULATOR" : "LIVE";

    setIsSwitchingAccount(true);

    try {
      await updateSettings({ activeAccountScope: nextScope });
      notify({
        title: "Account switched",
        description: `${nextScope === "LIVE" ? "Live" : "Simulator"} is now active.`,
        tone: "success"
      });
    } catch (err) {
      notify({ title: "Could not switch account", description: err.message, tone: "error" });
    } finally {
      setIsSwitchingAccount(false);
    }
  }

  async function handleFinishDay() {
    setIsFinishingDay(true);
    try {
      await api.post("/push/finish-day");
      notify({ title: "Day summary sent", tone: "success" });
    } catch (error) {
      notify({ title: "Could not send day summary", description: error.message, tone: "error" });
    } finally {
      setIsFinishingDay(false);
    }
  }

  function toggleDesktopMenu() {
    setDesktopMenuOpen(!desktopMenuOpen);
    try {
      localStorage.setItem("trader-sidebar-collapsed", String(desktopMenuOpen));
    } catch {
      // The menu can still be toggled when browser storage is unavailable.
    }
  }

  return (
    <div className="app-shell">
      <div className="desktop-frame" data-sidebar-open={desktopMenuOpen}>
        <aside id="desktop-workspace-navigation" className={`ui-sidebar hidden min-h-screen px-4 py-4 ${desktopMenuOpen ? "xl:block" : ""}`}>
          <div className="flex items-center gap-3 px-2 pb-5 pt-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--line)] bg-black">
              <img src="/favicon.png" alt="tradingStats" className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold tracking-[-0.02em] text-white">tradingStats</p>
              <p className={`text-xs ${accountLabelClass}`}>{accountLabel}</p>
            </div>
          </div>

          <nav aria-label="Main navigation" className="ui-sidebar-nav">
            {navigationItems.map((item) => (
              <NavLink key={item.path} to={item.path}>
                {({ isActive }) => (
                  <span className="ui-sidebar-link" data-active={isActive || location.pathname.startsWith(item.path)}>
                    <span className={(isActive || location.pathname.startsWith(item.path)) ? "text-mint" : "text-white/42"}>
                      <NavIcon path={item.icon} />
                    </span>
                    <span>{item.label}</span>
                  </span>
                )}
              </NavLink>
            ))}

            <PositionSizingButton className="ui-sidebar-link w-full text-left" onClick={() => setPositionSizingOpen(true)} />

            {user?.role === "ADMIN" ? (
              <NavLink to="/admin">
                {({ isActive }) => (
                  <span className="ui-sidebar-link" data-active={isActive || location.pathname.startsWith("/admin")}>
                    <span className={(isActive || location.pathname.startsWith("/admin")) ? "text-mint" : "text-white/42"}>
                      <NavIcon path="M12 3l7 4v10l-7 4-7-4V7l7-4zm0 5v4m0 4h.01" />
                    </span>
                    <span>Admin</span>
                  </span>
                )}
              </NavLink>
            ) : null}
          </nav>

          <div className="mt-8 space-y-3 px-2">
            <button
              type="button"
              onClick={() => navigate("/trades?mode=import")}
              className="ui-button-solid w-full justify-center px-4 py-2.5 text-sm"
            >
              Import Trades
            </button>
            <div className="rounded-[6px] border border-[var(--line)] bg-black px-4 py-3">
              <p className="text-sm font-medium text-white">{user?.name}</p>
              <p className="mt-1 truncate text-xs text-[var(--text-muted)]">{user?.email}</p>
              <div className="mt-3 border-t border-[var(--line)] pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                    Account
                  </span>
                  <span className={`text-[10px] font-semibold ${isLiveAccount ? "text-mint" : "text-white/60"}`}>
                    {accountLabel}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isLiveAccount}
                  aria-label="Switch active account"
                  disabled={isSwitchingAccount || isFinishingDay}
                  onClick={handleAccountScopeToggle}
                  className="relative grid h-9 w-full grid-cols-2 overflow-hidden rounded-[6px] border border-[var(--line)] bg-white/[0.04] p-1 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60"
                >
                  <span
                    className={`absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-[5px] border transition-all duration-200 ${
                      isLiveAccount
                        ? "left-[calc(50%+0px)] border-mint/40 bg-mint/18"
                        : "left-1 border-white/14 bg-white"
                    }`}
                  />
                  <span className={`relative z-10 flex items-center justify-center transition ${isLiveAccount ? "text-white/45" : "text-black"}`}>
                    Simulator
                  </span>
                  <span className={`relative z-10 flex items-center justify-center transition ${isLiveAccount ? "text-mint" : "text-white/45"}`}>
                    Live
                  </span>
                </button>
              </div>
            </div>
            <FinishDayButton onClick={handleFinishDay} sending={isFinishingDay} disabled={isSwitchingAccount} />
            <button
              type="button"
              onClick={logout}
              className="rounded-[6px] border border-[var(--line)] bg-black px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f1f1f] w-full justify-center"
            >
              Logout
            </button>
          </div>
        </aside>

        <div className="ui-content">
          <header className="top-status">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  className="ui-button hidden h-11 w-11 shrink-0 items-center justify-center p-0 xl:inline-flex"
                  aria-label={desktopMenuOpen ? "Collapse navigation" : "Expand navigation"}
                  title={desktopMenuOpen ? "Collapse navigation" : "Expand navigation"}
                  aria-expanded={desktopMenuOpen}
                  aria-controls="desktop-workspace-navigation"
                  onClick={toggleDesktopMenu}
                >
                  <NavIcon path="M4 5h16v14H4zM9 5v14" />
                </button>
                <div className="min-w-0 flex-1">
                  {pageMeta.title ? (
                    <HeaderTitle className="text-[1.05rem] font-semibold tracking-[-0.03em] text-white">{pageMeta.title}</HeaderTitle>
                  ) : null}
                  {pageMeta.description ? (
                    <p className="mt-1 text-sm text-white/36">{pageMeta.description}</p>
                  ) : null}
                </div>
                <button type="button" className="ui-button min-h-11 shrink-0 px-3 text-sm xl:hidden"
                  aria-expanded={mobileMenuOpen} aria-controls="mobile-workspace-navigation"
                  onClick={() => setMobileMenuKey(mobileMenuOpen ? null : location.key)}>
                  {mobileMenuOpen ? "Close navigation" : "Navigation"}
                </button>
              </div>

              <nav id="mobile-workspace-navigation" aria-label="Main navigation"
                className={`${mobileMenuOpen ? "flex" : "hidden"} flex-wrap items-center gap-2 xl:hidden`}>
                {navigationItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuKey(null)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2 text-sm ${
                        isActive
                          ? "rounded-[6px] border border-[var(--line)] bg-[#1f1f1f] text-white"
                          : "ui-button text-white/74"
                      }`
                    }
                  >
                    <span className={location.pathname.startsWith(item.path) ? "text-white" : "text-white/42"}>
                      <NavIcon path={item.icon} />
                    </span>
                    {item.label}
                  </NavLink>
                ))}
                <PositionSizingButton className="ui-button flex min-h-11 items-center gap-2 px-3 text-sm"
                  onClick={() => setPositionSizingOpen(true)} />
                {user?.role === "ADMIN" ? (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileMenuKey(null)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2 text-sm ${
                        isActive
                          ? "rounded-[6px] border border-[var(--line)] bg-[#1f1f1f] text-white"
                          : "ui-button text-white/74"
                      }`
                    }
                  >
                    <span className={location.pathname.startsWith("/admin") ? "text-white" : "text-white/42"}>
                      <NavIcon path="M12 3l7 4v10l-7 4-7-4V7l7-4zm0 5v4m0 4h.01" />
                    </span>
                    Admin
                  </NavLink>
                ) : null}
                <button
                  type="button"
                  onClick={() => navigate("/trades?mode=import")}
                  className="ui-button-solid px-4 py-2.5 text-sm xl:hidden"
                >
                  Import Trades
                </button>
                <div className="flex w-full flex-col gap-2">
                  <FinishDayButton onClick={handleFinishDay} sending={isFinishingDay} disabled={isSwitchingAccount} />
                  <button
                    type="button"
                    onClick={logout}
                    className="rounded-[6px] border border-[var(--line)] bg-black px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f1f1f]"
                  >
                    Logout
                  </button>
                </div>
              </nav>
            </div>
          </header>

          <main className="ui-content-body min-h-0">
            <Outlet />
          </main>
        </div>
      </div>
      {positionSizingOpen && <PositionSizingDialog rules={user?.positionSizing ?? undefined} onDismiss={() => setPositionSizingOpen(false)} />}
    </div>
  );
}

export default AppShell;
