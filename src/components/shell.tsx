import { LegalLinks } from "../pages/legal";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  LayoutDashboard,
  Building2,
  DoorOpen,
  Users,
  FileSignature,
  CalendarDays,
  Shield,
  Receipt,
  CreditCard,
  Wallet,
  BarChart3,
  Wrench,
  UserCog,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { sb } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { canAccess, useWorkspace } from "../lib/workspace";
import { subscriptionActive } from "../lib/utils";
import { Brand, Language, Notice, ErrorBox } from "./common";
import { Button } from "./ui/button";
export const navigation = [
  {
    group: "Overview",
    items: [{ path: "dashboard", name: "Dashboard", icon: LayoutDashboard }],
  },
  {
    group: "Operations",
    items: [
      { path: "properties", name: "Properties", icon: Building2 },
      { path: "rooms", name: "Rooms", icon: DoorOpen },
      { path: "tenants", name: "Tenants", icon: Users },
      { path: "contracts", name: "Contracts", icon: FileSignature },
      { path: "reservations", name: "Reservations", icon: CalendarDays },
      { path: "maintenance", name: "Maintenance", icon: Wrench },
    ],
  },
  {
    group: "Finance",
    items: [
      { path: "deposits", name: "Deposits", icon: Shield },
      { path: "billing", name: "Billing", icon: Receipt },
      { path: "payments", name: "Payments", icon: Wallet },
      { path: "expenses", name: "Expenses", icon: CreditCard },
      { path: "reports", name: "Reports", icon: BarChart3 },
    ],
  },
  {
    group: "Account",
    items: [
      { path: "staff", name: "Staff", icon: UserCog },
      { path: "notifications", name: "Notifications", icon: Bell },
      { path: "subscription", name: "Subscription", icon: CreditCard },
      { path: "settings", name: "Settings", icon: Settings },
      { path: "admin", name: "Administration", icon: Shield },
    ],
  },
];
export function Shell() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const { session } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const menu = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(
    () => window.matchMedia?.("(max-width:1099px)").matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(max-width:1099px)");
    if (!media) return;
    const change = () => setMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    setOpen(false);
    setActiveGroup(null);
  }, [location.pathname, mobile]);
  useEffect(() => {
    if (!activeGroup) return;
    const dismiss = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setActiveGroup(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const trigger = menu.current?.querySelector<HTMLButtonElement>(
          'button[aria-expanded="true"]',
        );
        setActiveGroup(null);
        trigger?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [activeGroup]);
  useEffect(() => {
    if (!open || !mobile) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        menu.current?.querySelectorAll<HTMLElement>(
          "a[href],button:not([disabled])",
        ) || [],
      ).filter((el) => el.getClientRects().length > 0);
    focusable()[0]?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable(),
        first = items[0],
        last = items[items.length - 1];
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, mobile]);
  const current = navigation
    .flatMap((g) => g.items)
    .find((i) => location.pathname.endsWith("/" + i.path));
  const permitted = navigation
    .flatMap((group) => group.items)
    .filter((item) => canAccess(item.path, w.role, w.isAdmin));
  const primaryPaths = [
    "dashboard",
    "properties",
    "rooms",
    "tenants",
    "billing",
    "payments",
    "reports",
  ];
  const primary = primaryPaths.flatMap((path) =>
    permitted.filter((item) => item.path === path),
  );
  const secondary = permitted.filter(
    (item) => !primaryPaths.includes(item.path),
  );
  const username =
    session?.user.user_metadata.full_name || session?.user.email || "?";
  const links = (items: (typeof navigation)[number]["items"]) =>
    items.map((i) => (
      <NavLink
        key={i.path}
        to={"/" + i.path}
        aria-label={t(i.name)}
        className="nav-item"
        onClick={() => {
          setOpen(false);
          setActiveGroup(null);
        }}
      >
        <i.icon size={18} />
        <span>{t(i.name)}</span>
      </NavLink>
    ));
  return (
    <div
      className={`shell top-navigation ${open ? "mobile-open" : ""}`}
      data-page={current?.path}
    >
      <a className="skip" href="#main">
        {t("Overview")}
      </a>
      <header className="workspace-header">
        <NavLink to="/dashboard" className="brand-home" aria-label="HOMORA">
          <Brand />
        </NavLink>
        <div className="context-switches">
          <select
            aria-label={t("Organization")}
            value={w.orgId}
            onChange={(e) => w.setOrgId(e.target.value)}
          >
            {w.members.map((m) => (
              <option key={m.org_id} value={m.org_id}>
                {m.organizations?.name}
              </option>
            ))}
          </select>
          <select
            className="property-switch"
            aria-label={t("Properties")}
            value={w.propertyId}
            onChange={(e) => w.setPropertyId(e.target.value)}
          >
            <option value="">{t("All properties")}</option>
            {w.properties.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="header-account">
          <Language />
          <span className="header-user" title={username}>
            <span className="user-avatar">{username.slice(0, 1)}</span>
            <span>{username}</span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Sign out")}
            onClick={async () => {
              const { error } = await sb.auth.signOut();
              if (error) setError(error);
            }}
          >
            <LogOut size={18} />
          </Button>
        </div>
      </header>
      <div className="primary-navigation">
        {open && (
          <button
            className="scrim"
            aria-label={t("Close menu")}
            onClick={() => setOpen(false)}
          />
        )}
        <nav
          className="primary-links side-nav"
          aria-label={t("Main navigation")}
        >
          {links(primary)}
        </nav>
        <aside
          ref={menu}
          className="workspace-navigation"
          role={mobile ? "dialog" : undefined}
          aria-modal={mobile && open ? true : undefined}
          inert={mobile && !open}
          aria-hidden={mobile && !open ? true : undefined}
          aria-label={t("More")}
        >
          <div className="mobile-menu-heading">
            <Brand />
            <Button
              variant="ghost"
              size="icon"
              aria-label={t("Close menu")}
              onClick={() => setOpen(false)}
            >
              <X size={20} />
            </Button>
          </div>
          <nav className="top-nav" aria-label={t("More")}>
            <div className="top-nav-group">
              <button
                className={
                  "top-nav-trigger " +
                  (secondary.some((item) => item.path === current?.path)
                    ? "current-group"
                    : "")
                }
                aria-expanded={activeGroup === "more"}
                aria-controls="more-navigation"
                onClick={() => setActiveGroup(activeGroup ? null : "more")}
              >
                {t("More")}
                <ChevronDown size={15} />
              </button>
              <div
                className="top-dropdown"
                id="more-navigation"
                hidden={!mobile && activeGroup !== "more"}
                onBlur={(event) => {
                  if (
                    !mobile &&
                    !event.currentTarget.parentElement?.contains(
                      event.relatedTarget as Node,
                    )
                  )
                    setActiveGroup(null);
                }}
              >
                {links(secondary)}
              </div>
            </div>
          </nav>
        </aside>
        {mobile && (
          <Button
            className="top-mobile-toggle"
            variant="ghost"
            aria-label={t("More")}
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
            <span>{t("More")}</span>
          </Button>
        )}
      </div>
      <div className="main-shell">
        <main id="main" className="content" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <span className="eyebrow">{w.orgName}</span>
              <h1>{t(current?.name || "Dashboard")}</h1>
            </div>
            <span
              className={
                "subscription-chip " +
                (subscriptionActive(w.subscription) ? "" : "warning")
              }
            >
              {t(
                subscriptionActive(w.subscription)
                  ? "Subscription active"
                  : "Read-only access",
              )}
            </span>
          </div>
          {error != null && <ErrorBox error={error} />}
          {!subscriptionActive(w.subscription) && (
            <Notice>
              {t("Subscription inactive; renew to make changes.")}
            </Notice>
          )}
          <Outlet key={w.orgId + ":" + w.propertyId} />
          <footer className="workspace-legal-footer">
            <LegalLinks />
          </footer>
        </main>
      </div>
    </div>
  );
}
