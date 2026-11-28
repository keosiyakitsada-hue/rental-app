import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import * as Tooltip from "@radix-ui/react-tooltip";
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
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { sb } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { canAccess, useWorkspace } from "../lib/workspace";
import { readPreference, writePreference } from "../lib/preferences";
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
  const [collapsed, setCollapsed] = useState(
      () => readPreference("side", "0") === "1",
    ),
    [open, setOpen] = useState(false),
    [error, setError] = useState<unknown>(null);
  const sidebar = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(
    () => window.matchMedia?.("(max-width:899px)").matches ?? false,
  );
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(max-width:899px)");
    const change = () => setMobile(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!open || !mobile) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),select:not([disabled]),[tabindex="0"]',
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
      const items = focusable();
      const first = items[0],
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
  const items = navigation
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => canAccess(i.path, w.role, w.isAdmin)),
    }))
    .filter((g) => g.items.length);
  return (
    <Tooltip.Provider delayDuration={150}>
      <div
        className={`shell ${collapsed ? "collapsed" : ""} ${open ? "mobile-open" : ""}`}
      >
        <a className="skip" href="#main">
          {t("Overview")}
        </a>
        {open && (
          <button
            className="scrim"
            aria-label={t("Close menu")}
            onClick={() => setOpen(false)}
          />
        )}
        <aside
          ref={sidebar}
          className="sidebar"
          role={mobile ? "dialog" : undefined}
          aria-modal={mobile && open ? true : undefined}
          inert={mobile && !open}
          aria-hidden={mobile && !open ? true : undefined}
          aria-label={t("Open menu")}
        >
          <div className="sidebar-brand">
            <Brand />
            <Button
              className="mobile-only"
              variant="ghost"
              size="icon"
              aria-label={t("Close menu")}
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </Button>
          </div>
          <div className="org-switch">
            <span className="org-avatar">{w.orgName.slice(0, 1)}</span>
            <label className="side-label">
              <small>{t("Organization")}</small>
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
            </label>
          </div>
          <nav className="side-nav">
            {items.map((g) => (
              <div key={g.group} className="nav-group">
                <h2 className="side-label">{t(g.group)}</h2>
                {g.items.map((i) => (
                  <Tooltip.Root key={i.path}>
                    <Tooltip.Trigger asChild>
                      <NavLink
                        to={"/" + i.path}
                        aria-label={t(i.name)}
                        className={({ isActive }) =>
                          "nav-item " + (isActive ? "active" : "")
                        }
                      >
                        <i.icon size={19} />
                        <span className="side-label">{t(i.name)}</span>
                      </NavLink>
                    </Tooltip.Trigger>
                    {collapsed && (
                      <Tooltip.Portal>
                        <Tooltip.Content
                          className="tooltip"
                          side="right"
                          sideOffset={12}
                        >
                          {t(i.name)}
                          <Tooltip.Arrow />
                        </Tooltip.Content>
                      </Tooltip.Portal>
                    )}
                  </Tooltip.Root>
                ))}
              </div>
            ))}
          </nav>
          <div className="side-footer">
            <Button
              variant="ghost"
              className="collapse-button"
              aria-label={t(collapsed ? "Expand sidebar" : "Collapse sidebar")}
              onClick={() => {
                setCollapsed(!collapsed);
                writePreference("side", collapsed ? "0" : "1");
              }}
            >
              {collapsed ? (
                <PanelLeftOpen size={19} />
              ) : (
                <PanelLeftClose size={19} />
              )}
              <span className="side-label">{t("Collapse sidebar")}</span>
            </Button>
            <div className="user-row">
              <span className="user-avatar">
                {(
                  session?.user.user_metadata.full_name ||
                  session?.user.email ||
                  "?"
                ).slice(0, 1)}
              </span>
              <div className="side-label">
                <b>
                  {session?.user.user_metadata.full_name || session?.user.email}
                </b>
                <small>{t(w.role)}</small>
              </div>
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
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <Button
              className="mobile-only"
              variant="ghost"
              size="icon"
              aria-label={t("Open menu")}
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </Button>
            <div className="breadcrumb">
              HOMORA <ChevronRight size={14} />
              <strong>{t(current?.name || "Dashboard")}</strong>
            </div>
            <div className="topbar-right">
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
              <Language />
            </div>
          </header>
          <main id="main" className="content">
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
          </main>
          <nav className="mobile-bottom">
            {items
              .flatMap((g) => g.items)
              .filter((i) =>
                ["dashboard", "rooms", "tenants", "billing"].includes(i.path),
              )
              .map((i) => (
                <NavLink key={i.path} to={"/" + i.path}>
                  <i.icon size={19} />
                  <small>{t(i.name)}</small>
                </NavLink>
              ))}
            <button aria-label={t("Open menu")} onClick={() => setOpen(true)}>
              <Menu size={19} />
              <small>{t("Open menu")}</small>
            </button>
          </nav>
        </div>
      </div>
    </Tooltip.Provider>
  );
}
