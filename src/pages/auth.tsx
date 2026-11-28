import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, ShieldCheck, ArrowRight, Check } from "lucide-react";
import { sb, rpc } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { queryKeys, useCapabilities } from "../lib/workspace";
import { Brand, Language, ErrorBox, Notice } from "../components/common";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
import type { Onboarding } from "../lib/schema";
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="auth-shell">
      <aside className="auth-story">
        <Brand />
        <div>
          <span className="eyebrow">HOMORA</span>
          <h1>{t("Your properties. One clear view.")}</h1>
          <p>{t("Manage your properties with clarity.")}</p>
          <div className="house-art">
            <Building2 size={180} strokeWidth={0.7} />
          </div>
          <span className="trust">
            <ShieldCheck size={18} />
            {t("Eligible owners receive the existing 14-day trial.")}
          </span>
        </div>
        <small>HOMORA · PROPERTY MANAGEMENT</small>
      </aside>
      <main className="auth-main">
        <header>
          <div className="mobile-brand">
            <Brand />
          </div>
          <Language />
        </header>
        <div className="auth-form">{children}</div>
      </main>
    </div>
  );
}
export function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: ReactNode;
  error?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-labelledby": id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? id + "-error" : undefined,
      })
    : children;
  return (
    <label className="field">
      <span id={id}>{t(label)}</span>
      {control}
      {error && (
        <small id={id + "-error"} className="field-error" role="alert">
          {t(error)}
        </small>
      )}
    </label>
  );
}

export function AuthPage({
  mode = "login",
}: {
  mode?: "login" | "forgot" | "reset" | "invite";
}) {
  const { t } = useTranslation();
  const { finishRecovery } = useAuth();
  const [params] = useSearchParams();
  const [error, setError] = useState<unknown>(null),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [register, setRegister] = useState(false);
  const schema = z
    .object({
      email: mode === "reset" ? z.string() : z.email("Invalid value"),
      password:
        mode === "forgot"
          ? z.string()
          : z
              .string()
              .min(
                register || mode === "reset" ? 8 : 1,
                register || mode === "reset"
                  ? "Minimum 8 characters"
                  : "Required",
              ),
      confirm: z.string(),
    })
    .refine((v) => mode !== "reset" || v.password === v.confirm, {
      path: ["confirm"],
      message: "Passwords do not match",
    });
  const {
    register: input,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", confirm: "" },
  });
  const submit = handleSubmit(async (v) => {
    setPending(true);
    setError(null);
    setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(v.email, {
          redirectTo: location.origin + import.meta.env.BASE_URL + "reset",
        });
        if (error) throw error;
        setMessage("If the account exists, a reset link has been sent.");
      } else if (mode === "reset") {
        const { error } = await sb.auth.updateUser({ password: v.password });
        if (error) throw error;
        finishRecovery();
        location.replace(import.meta.env.BASE_URL);
      } else if (register && mode === "invite") {
        const { error } = await sb.auth.signUp({
          email: v.email,
          password: v.password,
          options: {
            emailRedirectTo:
              location.origin +
              import.meta.env.BASE_URL +
              "invite?token=" +
              encodeURIComponent(params.get("token") || ""),
          },
        });
        if (error) throw error;
        setMessage("Confirm your email and sign in to accept the invitation.");
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: v.email,
          password: v.password,
        });
        if (error) throw error;
      }
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  });
  const title =
    mode === "forgot"
      ? "Reset password"
      : mode === "reset"
        ? "New password"
        : register
          ? "Create account"
          : "Sign in";
  return (
    <AuthLayout>
      <span className="eyebrow">HOMORA</span>
      <h1>{t(title)}</h1>
      <p className="muted">
        {t(
          mode === "invite"
            ? "Invite-only account"
            : "Manage your properties with clarity.",
        )}
      </p>
      {error != null && <ErrorBox error={error} />}
      <form onSubmit={submit}>
        {mode !== "reset" && (
          <Field label="Email" error={errors.email?.message}>
            <input type="email" autoComplete="email" {...input("email")} />
          </Field>
        )}
        {mode !== "forgot" && (
          <Field
            label={mode === "reset" ? "New password" : "Password"}
            error={errors.password?.message}
          >
            <input
              type="password"
              autoComplete={
                register || mode === "reset"
                  ? "new-password"
                  : "current-password"
              }
              {...input("password")}
            />
          </Field>
        )}
        {mode === "reset" && (
          <Field label="Confirm password" error={errors.confirm?.message}>
            <input
              type="password"
              autoComplete="new-password"
              {...input("confirm")}
            />
          </Field>
        )}
        {mode === "login" && (
          <Link className="forgot" to="/forgot">
            {t("Forgot password?")}
          </Link>
        )}
        <Button className="full" disabled={pending}>
          {t(
            mode === "forgot"
              ? "Send reset link"
              : mode === "reset"
                ? "Save"
                : title,
          )}
          <ArrowRight size={16} />
        </Button>
      </form>
      {message && (
        <p role="status" className="success">
          {t(message)}
        </p>
      )}
      <div className="auth-links">
        {mode === "login" ? (
          <Link to="/register">{t("Create account")}</Link>
        ) : mode === "invite" ? (
          <Button variant="ghost" onClick={() => setRegister(!register)}>
            {t(register ? "Sign in" : "Create account")}
          </Button>
        ) : (
          <Link to="/">{t("Back")}</Link>
        )}
      </div>
    </AuthLayout>
  );
}
const registrationSchema = z.object({
  full_name: z.string().trim().min(1, "Required").max(120),
  phone: z.string().trim().min(5, "Invalid value").max(30),
  email: z.email("Invalid value"),
  password: z.string().min(8, "Minimum 8 characters"),
  role: z.enum(["owner", "staff", "tenant"]),
  property_name: z.string().trim().min(1, "Required").max(160),
  country: z.string().min(1, "Required"),
  province: z.string().trim().min(1, "Required"),
  district: z.string().trim().min(1, "Required"),
  property_type: z.enum(["apartment", "dormitory", "house", "commercial"]),
  planned_rooms: z.number().int().min(1).max(100000),
  property_status: z.enum(["operating", "construction"]),
  terms: z.boolean().refine(Boolean, "Required"),
});
type Registration = z.infer<typeof registrationSchema>;
export function LegalText({ kind }: { kind: "terms" | "privacy" }) {
  const { t } = useTranslation();
  return (
    <>
      <Notice>
        {t(
          "Draft legal text: operator review required before commercial release.",
        )}
      </Notice>
      <p>
        {t(
          kind === "terms"
            ? "Use HOMORA only for properties you are authorized to manage. Keep your account secure. Subscription terms and support contacts must be provided by the operator."
            : "HOMORA stores account, property, tenant and billing information in Supabase. Access depends on organization permissions. The operator must publish retention periods, contact details and applicable privacy rights before release.",
        )}
      </p>
    </>
  );
}
export function RegistrationPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0),
    [pending, setPending] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [error, setError] = useState<unknown>(null),
    [legal, setLegal] = useState<"terms" | "privacy" | null>(null);
  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors },
  } = useForm<Registration>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      full_name: "",
      phone: "",
      email: "",
      password: "",
      role: "owner",
      property_name: "",
      country: "Laos",
      province: "",
      district: "",
      property_type: "dormitory",
      planned_rooms: 1,
      property_status: "operating",
      terms: false,
    },
  });
  const values = watch();
  const submit = handleSubmit(async (v) => {
    setPending(true);
    setError(null);
    try {
      if (v.role !== "owner") throw new Error(t("Invitation required"));
      const { password, email, terms: accepted, role, ...onboarding } = v;
      void role;
      void accepted;
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: location.origin + import.meta.env.BASE_URL,
          data: {
            full_name: v.full_name,
            phone: v.phone,
            onboarding: { ...onboarding, terms_accepted: true },
          },
        },
      });
      if (error) throw error;
      setConfirmed(true);
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  });
  const fields = ["full_name", "phone", "email", "password", "role"] as const;
  return (
    <AuthLayout>
      <h1>{t("Create account")}</h1>
      <div className="steps">
        {[
          "Account information",
          "Property information",
          "Review and confirm",
        ].map((s, i) => (
          <div
            key={s}
            className={i === step ? "current" : i < step ? "done" : ""}
          >
            <span>{i < step ? <Check size={14} /> : i + 1}</span>
            <small>{t(s)}</small>
          </div>
        ))}
      </div>
      {confirmed ? (
        <Notice>
          {t("Check your email to confirm your account.")}{" "}
          <Link to="/">{t("Sign in")}</Link>
        </Notice>
      ) : (
        <form onSubmit={submit}>
          {error != null && <ErrorBox error={error} />}
          {step === 0 && (
            <>
              {fields.slice(0, 4).map((name) => (
                <Field
                  key={name}
                  label={
                    {
                      full_name: "Full name",
                      phone: "Phone",
                      email: "Email",
                      password: "Password",
                      role: "Role",
                    }[name]
                  }
                  error={errors[name]?.message}
                >
                  <input
                    {...register(name)}
                    type={
                      name === "password"
                        ? "password"
                        : name === "email"
                          ? "email"
                          : name === "phone"
                            ? "tel"
                            : "text"
                    }
                    autoComplete={
                      name === "password"
                        ? "new-password"
                        : name === "full_name"
                          ? "name"
                          : name === "phone"
                            ? "tel"
                            : "email"
                    }
                  />
                </Field>
              ))}
              <Field label="Role">
                <select {...register("role")}>
                  {["owner", "staff", "tenant"].map((r) => (
                    <option key={r} value={r}>
                      {t(r)}
                    </option>
                  ))}
                </select>
              </Field>
              {values.role !== "owner" && (
                <Notice>
                  {t(
                    "Staff and tenants must use a secure invitation from the property owner.",
                  )}
                </Notice>
              )}
            </>
          )}
          {step === 1 && (
            <>
              {(
                ["property_name", "country", "province", "district"] as const
              ).map((name) => (
                <Field
                  key={name}
                  label={
                    {
                      property_name: "Property name",
                      country: "Country",
                      province: "Province",
                      district: "District",
                    }[name]
                  }
                  error={errors[name]?.message}
                >
                  <input {...register(name)} />
                </Field>
              ))}
              <div className="form-grid">
                <Field label="Property type">
                  <select {...register("property_type")}>
                    {["dormitory", "apartment", "house", "commercial"].map(
                      (v) => (
                        <option key={v} value={v}>
                          {t(v)}
                        </option>
                      ),
                    )}
                  </select>
                </Field>
                <Field
                  label="Number of rooms"
                  error={errors.planned_rooms?.message}
                >
                  <input
                    type="number"
                    min="1"
                    {...register("planned_rooms", { valueAsNumber: true })}
                  />
                </Field>
              </div>
              <Field label="Property status">
                <select {...register("property_status")}>
                  {["operating", "construction"].map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {step === 2 && (
            <>
              <dl className="review">
                {Object.entries(values)
                  .filter(([k]) => !["password", "terms"].includes(k))
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>
                        {t(
                          (
                            {
                              full_name: "Full name",
                              phone: "Phone",
                              email: "Email",
                              role: "Role",
                              property_name: "Property name",
                              country: "Country",
                              province: "Province",
                              district: "District",
                              property_type: "Property type",
                              planned_rooms: "Number of rooms",
                              property_status: "Property status",
                            } as Record<string, string>
                          )[k],
                        )}
                      </dt>
                      <dd>{t(String(v))}</dd>
                    </div>
                  ))}
              </dl>
              <p className="muted">
                {t("Eligible owners receive the existing 14-day trial.")}
              </p>
              <div className="legal-links">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setLegal("terms")}
                >
                  {t("Terms and conditions")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setLegal("privacy")}
                >
                  {t("Privacy policy")}
                </Button>
              </div>
              <label className="check">
                <input type="checkbox" {...register("terms")} />
                {t("I accept the terms and privacy policy.")}
              </label>
              {errors.terms && <p className="field-error">{t("Required")}</p>}
            </>
          )}
          <div className="actions">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(step - 1)}
              >
                {t("Back")}
              </Button>
            )}
            {step < 2 ? (
              <Button
                type="button"
                disabled={values.role !== "owner"}
                onClick={async () => {
                  if (
                    await trigger(
                      step === 0
                        ? [...fields]
                        : [
                            "property_name",
                            "country",
                            "province",
                            "district",
                            "property_type",
                            "planned_rooms",
                            "property_status",
                          ],
                    )
                  )
                    setStep(step + 1);
                }}
              >
                {t("Next")}
                <ArrowRight size={16} />
              </Button>
            ) : (
              <Button disabled={pending}>{t("Create account")}</Button>
            )}
          </div>
        </form>
      )}
      <div className="auth-links">
        <Link to="/">{t("Sign in")}</Link>
      </div>
      <Dialog
        open={!!legal}
        onOpenChange={() => setLegal(null)}
        title={t(legal === "terms" ? "Terms and conditions" : "Privacy policy")}
      >
        <LegalText kind={legal || "terms"} />
      </Dialog>
    </AuthLayout>
  );
}
export function OnboardingPage() {
  const cache = useQueryClient();
  const { t } = useTranslation();
  const { session } = useAuth();
  const cap = useCapabilities();
  const [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState(false);
  const draft = session?.user.user_metadata.onboarding as
    Partial<Onboarding> | undefined;
  const { register, handleSubmit } = useForm<Onboarding>({
    defaultValues: {
      terms_accepted: false,
      full_name: session?.user.user_metadata.full_name || "",
      phone: session?.user.user_metadata.phone || "",
      property_name: "",
      country: "Laos",
      province: "",
      district: "",
      property_type: "dormitory",
      planned_rooms: 1,
      property_status: "operating",
      ...draft,
    },
  });
  return (
    <AuthLayout>
      <h1>{t("Complete setup")}</h1>
      {!cap.data && (
        <Notice>
          {t(
            "Backend update required for this feature. Existing records remain available.",
          )}
        </Notice>
      )}
      {error != null && <ErrorBox error={error} />}
      <form
        onSubmit={handleSubmit(async (v) => {
          setPending(true);
          setError(null);
          try {
            await rpc("complete_onboarding", { p_details: v });
            await cache.invalidateQueries({
              queryKey: queryKeys.members(session!.user.id),
            });
          } catch (e) {
            setError(e);
          } finally {
            setPending(false);
          }
        })}
      >
        {(
          [
            "full_name",
            "phone",
            "property_name",
            "country",
            "province",
            "district",
          ] as const
        ).map((k) => (
          <Field
            key={k}
            label={
              {
                full_name: "Full name",
                phone: "Phone",
                property_name: "Property name",
                country: "Country",
                province: "Province",
                district: "District",
              }[k]
            }
          >
            <input required {...register(k)} />
          </Field>
        ))}
        <label className="check">
          <input type="checkbox" required {...register("terms_accepted")} />
          {t("I accept the terms and privacy policy.")}
        </label>
        <LegalText kind="terms" />
        <LegalText kind="privacy" />
        <Button disabled={pending || !cap.data}>{t("Complete setup")}</Button>
      </form>
      <Button variant="ghost" onClick={() => void sb.auth.signOut()}>
        {t("Sign out")}
      </Button>
    </AuthLayout>
  );
}
