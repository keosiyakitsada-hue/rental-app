import { readiness } from "../lib/operator";
import { SupportInformation, SubscriptionPaymentInformation } from "./legal";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useWorkspace, useTenants } from "../lib/workspace";
import { useAuth } from "../lib/auth";
import { result, sb, rpc } from "../lib/supabase";
import { money } from "../lib/utils";
import type { Row } from "../lib/schema";
import {
  Panel,
  ErrorBox,
  Loading,
  Empty,
  Notice,
  Language,
  Brand,
} from "../components/common";
import { DataForm } from "../components/data-form";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
export function SubscriptionPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const uploadRef = useRef<{ file: File; planId: string; path: string } | null>(
    null,
  );
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null),
    [plan, setPlan] = useState(""),
    [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState(false),
    [recipientChecked, setRecipientChecked] = useState(false);
  const plans = useQuery({
    queryKey: ["plans", w.userId],
    queryFn: () => result(sb.from("plans").select("*").order("price_lak")),
  });
  const history = useQuery({
    queryKey: ["payment_submissions", w.userId, w.orgId],
    queryFn: () =>
      result(
        sb
          .from("payment_submissions")
          .select("*,plans(name)")
          .eq("org_id", w.orgId)
          .order("created_at", { ascending: false }),
      ),
  });
  if (plans.isPending || history.isPending) return <Loading />;
  if (plans.error || history.error)
    return <ErrorBox error={plans.error || history.error} />;
  const paid = (plans.data || []).filter((p) => p.price_lak > 0),
    selected = paid.find((p) => p.id === plan) || paid[0];
  return (
    <>
      <Panel title={t("Subscription")}>
        <dl className="review">
          <div>
            <dt>{t("Status")}</dt>
            <dd>{t(w.subscription?.status || "—")}</dd>
          </div>
          <div>
            <dt>{t("End date")}</dt>
            <dd>
              {(w.subscription?.status === "trial"
                ? w.subscription?.trial_ends_at
                : w.subscription?.current_period_end
              )?.slice(0, 10) || "—"}
            </dd>
          </div>
        </dl>
        <div className="plan-grid">
          {(plans.data || []).map((p) => (
            <article
              key={p.id}
              className={
                "plan-card " +
                (p.id === w.subscription?.plan_id ? "selected" : "")
              }
            >
              <h3>{p.name}</h3>
              <strong>
                {money(p.price_lak)} <small>{t("LAK")}</small>
              </strong>
              {p.price_lak > 0 && <p>{t("30-day renewal per approval")}</p>}
              <p>
                {p.max_rooms
                  ? `${p.max_rooms} ${t("Rooms")}`
                  : t("Unlimited rooms")}
              </p>
            </article>
          ))}
        </div>
      </Panel>
      <Panel title={t("Submit slip")}>
        <SubscriptionPaymentInformation />
        {error != null && <ErrorBox error={error} />}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            if (!file || !selected || !readiness.payments || !recipientChecked)
              return;
            setPending(true);
            try {
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(
                  file.type,
                ) ||
                file.size > 5 * 1024 * 1024
              )
                throw new Error(
                  t("Only JPEG, PNG or WebP images up to 5 MB are allowed."),
                );
              const ext = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp",
              }[file.type as "image/jpeg"];
              let path =
                uploadRef.current?.file === file &&
                uploadRef.current.planId === selected.id
                  ? uploadRef.current.path
                  : "";
              if (!path) {
                path = w.orgId + "/" + crypto.randomUUID() + "." + ext;
                await result(
                  sb.storage.from("slips").upload(path, file, {
                    contentType: file.type,
                    upsert: false,
                  }),
                );
                uploadRef.current = { file, planId: selected.id, path };
              }
              const { error } = await sb.from("payment_submissions").insert({
                org_id: w.orgId,
                plan_id: selected.id,
                amount_lak: selected.price_lak,
                slip_path: path,
              });
              if (error) {
                const existing = await result<Pick<
                  Row<"payment_submissions">,
                  "id" | "plan_id" | "amount_lak"
                > | null>(
                  sb
                    .from("payment_submissions")
                    .select("id,plan_id,amount_lak")
                    .eq("org_id", w.orgId)
                    .eq("slip_path", path)
                    .maybeSingle(),
                );
                if (
                  !existing ||
                  existing.plan_id !== selected.id ||
                  existing.amount_lak !== selected.price_lak
                )
                  throw new Error(error.message + " (slip: " + path + ")");
              }
              uploadRef.current = null;
              if (fileInput.current) fileInput.current.value = "";
              setFile(null);
              setRecipientChecked(false);
              w.refresh();
            } catch (e) {
              setError(e);
            } finally {
              setPending(false);
            }
          }}
        >
          <label className="field">
            <span>{t("Choose plan")}</span>
            <select
              disabled={pending || !paid.length || !readiness.payments}
              value={selected?.id || ""}
              onChange={(e) => {
                setPlan(e.target.value);
                setRecipientChecked(false);
              }}
            >
              {paid.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {money(p.price_lak)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t("Payment slip")}</span>
            <input
              ref={fileInput}
              type="file"
              disabled={!readiness.payments || pending}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setRecipientChecked(false);
              }}
            />
          </label>
          {readiness.payments && (
            <label className="consent-check">
              <input
                type="checkbox"
                disabled={pending}
                checked={recipientChecked}
                onChange={(event) => setRecipientChecked(event.target.checked)}
                required
              />
              {t(
                "I checked the recipient and selected amount, and read the service and refund terms.",
              )}
            </label>
          )}
          <Button
            disabled={
              pending ||
              !file ||
              !readiness.payments ||
              !selected ||
              !recipientChecked
            }
          >
            {t("Submit slip")}
          </Button>
        </form>
      </Panel>
      <Panel title={t("Payment history")}>
        {history.data?.length ? (
          history.data.map((p) => (
            <div className="list-row" key={p.id}>
              <div>
                <b>{p.plans?.name}</b>
                <small>{new Date(p.created_at).toLocaleDateString()}</small>
              </div>
              <strong>
                {money(p.amount_lak)} {t("LAK")}
              </strong>
              <span className="badge">{t(p.status)}</span>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </Panel>
    </>
  );
}
export function AdminPage() {
  const w = useWorkspace();
  return <SubscriptionReview scope={w} />;
}
export function PlatformAdminPortal() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const cache = useQueryClient();
  const [error, setError] = useState<unknown>(null);
  return (
    <div className="portal">
      <header className="topbar">
        <Brand />
        <Language />
        <Button
          variant="outline"
          onClick={async () => {
            const { error } = await sb.auth.signOut();
            if (error) setError(error);
          }}
        >
          {t("Sign out")}
        </Button>
      </header>
      <main className="content">
        <h1>{t("Administration")}</h1>
        {error != null && <ErrorBox error={error} />}
        <SubscriptionReview
          scope={{
            userId: session!.user.id,
            isAdmin: true,
            refresh: () => {
              void cache.invalidateQueries();
            },
          }}
        />
      </main>
    </div>
  );
}
function SubscriptionReview({
  scope: w,
}: {
  scope: { userId: string; isAdmin: boolean; refresh: () => void };
}) {
  const { t } = useTranslation();
  const [slips, setSlips] = useState<Record<string, string>>({});
  const [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState("");
  const q = useQuery({
    queryKey: ["admin_submissions", w.userId],
    queryFn: () =>
      result(
        sb
          .from("payment_submissions")
          .select("*,plans(name),organizations(name)")
          .eq("status", "pending")
          .order("created_at"),
      ),
    enabled: w.isAdmin,
  });
  if (!w.isAdmin)
    return (
      <Notice>{t("You do not have permission to view this page.")}</Notice>
    );
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return (
    <Panel title={t("Administration")}>
      {error != null && <ErrorBox error={error} />}
      <div>
        {q.data?.map((p) => (
          <div key={p.id} className="admin-submission">
            <div>
              <h3>{p.organizations?.name || p.org_id}</h3>
              <p>
                {p.plans?.name} · {money(p.amount_lak)} {t("LAK")}
              </p>
            </div>
            <div className="actions">
              {slips[p.id] ? (
                <a
                  className="btn btn-outline"
                  href={slips[p.id]}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("View slip")}
                </a>
              ) : (
                <Button
                  variant="outline"
                  disabled={!!pending}
                  onClick={async () => {
                    setPending(p.id);
                    try {
                      const r = await result(
                        sb.storage
                          .from("slips")
                          .createSignedUrl(p.slip_path, 600),
                      );
                      setSlips((current) => ({
                        ...current,
                        [p.id]: r.signedUrl,
                      }));
                    } catch (e) {
                      setError(e);
                    } finally {
                      setPending("");
                    }
                  }}
                >
                  {t("View slip")}
                </Button>
              )}
              {["Approve", "Reject"].map((action) => (
                <Button
                  key={action}
                  variant={action === "Reject" ? "destructive" : "default"}
                  disabled={!!pending}
                  onClick={async () => {
                    setPending(p.id);
                    setError(null);
                    try {
                      await rpc(
                        action === "Approve"
                          ? "approve_payment"
                          : "reject_payment",
                        { p_submission: p.id },
                      );
                      w.refresh();
                    } catch (e) {
                      setError(e);
                    } finally {
                      setPending("");
                    }
                  }}
                >
                  {t(action)}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!q.data?.length && <Empty />}
    </Panel>
  );
}
export function StaffPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const tenants = useTenants();
  const [memberError, setMemberError] = useState<unknown>(null);
  const [revoke, setRevoke] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(""),
    [copied, setCopied] = useState(false);
  const members = useQuery({
    queryKey: ["staff", w.userId, w.orgId, w.upgraded],
    queryFn: async () =>
      w.upgraded
        ? rpc<
            {
              user_id: string;
              role: string;
              email: string;
              full_name: string;
            }[]
          >("list_staff", { p_org: w.orgId })
        : (
            await result(
              sb.from("org_members").select("*").eq("org_id", w.orgId),
            )
          ).map((m) => ({ ...m, email: "", full_name: "" })),
  });
  const invitations = useQuery({
    queryKey: ["invitations", w.userId, w.orgId],
    queryFn: () =>
      result(
        sb
          .from("invitations")
          .select("*")
          .eq("org_id", w.orgId)
          .order("created_at", { ascending: false }),
      ),
    enabled: w.upgraded,
  });
  return (
    <>
      <Dialog
        open={!!revoke}
        onOpenChange={() => setRevoke(null)}
        title={t("Confirm revoke access?")}
      >
        <div className="actions">
          <Button variant="outline" onClick={() => setRevoke(null)}>
            {t("Cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await rpc("manage_member", {
                  p_org: w.orgId,
                  p_user: revoke,
                  p_role: null,
                });
                setRevoke(null);
                w.refresh();
              } catch (e) {
                setMemberError(e);
                setRevoke(null);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("Revoke access")}
          </Button>
        </div>
      </Dialog>
      <Panel title={t("Staff")}>
        {memberError != null && <ErrorBox error={memberError} />}
        {members.isPending ? (
          <Loading />
        ) : members.error ? (
          <ErrorBox error={members.error} />
        ) : (
          members.data?.map((m) => (
            <div className="list-row" key={m.user_id}>
              <div>
                {m.full_name || m.email || (
                  <span className="mono">{m.user_id}</span>
                )}
                {m.full_name && <small>{m.email}</small>}
              </div>
              {w.upgraded && m.role !== "owner" ? (
                <div className="row-actions">
                  <select
                    aria-label={t("Role") + " " + (m.email || m.user_id)}
                    value={m.role}
                    disabled={busy || !w.canWrite}
                    onChange={async (e) => {
                      setBusy(true);
                      setMemberError(null);
                      try {
                        await rpc("manage_member", {
                          p_org: w.orgId,
                          p_user: m.user_id,
                          p_role: e.target.value,
                        });
                        w.refresh();
                      } catch (e) {
                        setMemberError(e);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {["manager", "staff"].map((role) => (
                      <option key={role} value={role}>
                        {t(role)}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRevoke(m.user_id)}
                  >
                    {t("Revoke access")}
                  </Button>
                </div>
              ) : (
                <span className="badge">{t(m.role)}</span>
              )}
            </div>
          ))
        )}
      </Panel>
      {!w.upgraded ? (
        <Notice>
          {t(
            "Backend update required for this feature. Existing records remain available.",
          )}
        </Notice>
      ) : (
        <>
          <Panel title={t("Create invitation")}>
            {w.canWrite && (
              <DataForm
                fields={[
                  { name: "email", label: "Email", type: "email" },
                  {
                    name: "role",
                    label: "Role",
                    type: "select",
                    options: ["manager", "staff", "tenant"].map((x) => ({
                      value: x,
                      label: x,
                    })),
                    defaultValue: "staff",
                  },
                  {
                    name: "tenant_id",
                    label: "Tenants",
                    type: "select",
                    required: false,
                    options: (tenants.data || [])
                      .filter((x) => x.active)
                      .map((x) => ({
                        value: x.id,
                        label: x.name + " · " + x.rooms.room_no,
                      })),
                  },
                ]}
                submitLabel="Create invitation"
                onSubmit={async (v) => {
                  const token = await rpc<string>("create_invitation", {
                    p_org: w.orgId,
                    p_email: v.email,
                    p_role: v.role,
                    p_tenant: v.role === "tenant" ? v.tenant_id || null : null,
                  });
                  setLink(
                    location.origin +
                      import.meta.env.BASE_URL +
                      "invite?token=" +
                      encodeURIComponent(token),
                  );
                  setCopied(false);
                  w.refresh();
                }}
              />
            )}
            {link && (
              <div className="notice">
                <label className="field">
                  <span>{t("Invitation link")}</span>
                  <input readOnly value={link} />
                </label>
                <Button
                  onClick={async () => {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                  }}
                >
                  {t(copied ? "Copied" : "Copy")}
                </Button>
              </div>
            )}
          </Panel>
          <Panel title={t("Invitation")}>
            {invitations.isPending ? (
              <Loading />
            ) : invitations.error ? (
              <ErrorBox error={invitations.error} />
            ) : invitations.data?.length ? (
              invitations.data.map((i) => (
                <div className="list-row" key={i.id}>
                  <div>
                    {i.email}
                    <small>
                      {t(i.role)} · {i.expires_at.slice(0, 10)}
                    </small>
                  </div>
                  <span className="badge">
                    {t(
                      i.accepted_at
                        ? "completed"
                        : Date.parse(i.expires_at) <= Date.now()
                          ? "expired"
                          : "pending",
                    )}
                  </span>
                  {!i.accepted_at && Date.parse(i.expires_at) > Date.now() && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await rpc("revoke_invitation", {
                            p_org: w.orgId,
                            p_invitation: i.id,
                          });
                          w.refresh();
                        } catch (e) {
                          setMemberError(e);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t("Revoke invitation")}
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <Empty />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
export function NotificationsPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const [error, setError] = useState<unknown>(null);
  const q = useQuery({
    queryKey: ["notifications", w.userId, w.orgId],
    queryFn: () =>
      result(
        sb
          .from("notifications")
          .select("*")
          .eq("org_id", w.orgId)
          .eq("user_id", w.userId)
          .order("created_at", { ascending: false }),
      ),
    enabled: w.upgraded,
  });
  if (!w.upgraded)
    return (
      <Notice>
        {t(
          "Backend update required for this feature. Existing records remain available.",
        )}
      </Notice>
    );
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  return (
    <Panel title={t("Notifications")}>
      {error != null && <ErrorBox error={error} />}{" "}
      {q.data?.map((n) => (
        <div className="list-row" key={n.id}>
          <div>
            <b>{n.title}</b>
            <small>{n.body}</small>
          </div>
          {!n.read_at && (
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await result(
                    sb
                      .from("notifications")
                      .update({ read_at: new Date().toISOString() })
                      .eq("id", n.id)
                      .eq("org_id", w.orgId)
                      .eq("user_id", w.userId)
                      .select()
                      .single(),
                  );
                  w.refresh();
                } catch (e) {
                  setError(e);
                }
              }}
            >
              {t("Mark as read")}
            </Button>
          )}
        </div>
      ))}
      {!q.data?.length && <Empty />}
    </Panel>
  );
}
export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const w = useWorkspace();
  const { session } = useAuth();
  const [saved, setSaved] = useState(false);
  return (
    <>
      <SupportInformation />
      <Panel title={t("Profile")}>
        <p>{session?.user.email}</p>
        <DataForm
          fields={[
            { name: "full_name", label: "Full name" },
            { name: "phone", label: "Phone", type: "tel", required: false },
          ]}
          initial={{
            full_name: session?.user.user_metadata.full_name || "",
            phone: session?.user.user_metadata.phone || "",
          }}
          onSubmit={async (v) => {
            const { error } = await sb.auth.updateUser({
              data: {
                full_name: v.full_name,
                phone: v.phone,
                language: i18n.language,
              },
            });
            if (error) throw error;
            setSaved(true);
          }}
        />
        {saved && <p role="status">{t("Saved")}</p>}
        <Language />
      </Panel>
      <Panel title={t("Security")}>
        <a href={import.meta.env.BASE_URL + "forgot"}>{t("Reset password")}</a>
      </Panel>
      {w.role === "owner" && (
        <Panel title={t("Create organization")}>
          <DataForm
            fields={[{ name: "name", label: "Organization" }]}
            submitLabel="Create organization"
            onSubmit={async (v) => {
              const org = await rpc<string>("create_organization", {
                p_name: v.name,
              });
              w.setOrgId(org);
              w.refresh();
            }}
          />
        </Panel>
      )}
    </>
  );
}
