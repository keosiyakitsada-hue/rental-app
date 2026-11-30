import { useTranslation } from "react-i18next";
import { LoaderCircle, Inbox, AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./ui/button";
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <img
          src={import.meta.env.BASE_URL + "logo.svg"}
          alt=""
          width={40}
          height={40}
        />
      </span>
      <span className="brand-text">
        HOMORA<small>PROPERTY MANAGEMENT</small>
      </span>
    </div>
  );
}
export function Language() {
  const { i18n } = useTranslation();
  return (
    <div className="language" aria-label="Language">
      <button
        aria-pressed={i18n.language === "lo"}
        onClick={() => void i18n.changeLanguage("lo")}
      >
        ລາວ
      </button>
      <button
        aria-pressed={i18n.language === "en"}
        onClick={() => void i18n.changeLanguage("en")}
      >
        EN
      </button>
    </div>
  );
}
export function Loading() {
  const { t } = useTranslation();
  return (
    <div className="empty" role="status">
      <LoaderCircle className="spin" />
      {t("loading")}
    </div>
  );
}
export function ErrorBox({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="error">
      <AlertCircle size={18} />
      <div>
        {t("loadError")}
        <p>
          {error instanceof Error
            ? error.message
            : String((error as { message?: string })?.message || error)}
        </p>
        {retry && (
          <Button variant="outline" onClick={retry}>
            {t("retry")}
          </Button>
        )}
      </div>
    </div>
  );
}
export function Empty() {
  const { t } = useTranslation();
  return (
    <div className="empty">
      <Inbox size={30} />
      <p>{t("empty")}</p>
    </div>
  );
}
export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice">{children}</div>;
}
