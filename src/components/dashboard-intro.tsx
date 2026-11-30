import { ArrowUpRight, DoorOpen, Receipt } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export function DashboardIntro({ finance }: { finance: boolean }) {
  const { t } = useTranslation();
  return (
    <section
      className="dashboard-intro"
      aria-label={t("Your property workspace")}
    >
      <div>
        <h2>{t("Your property workspace")}</h2>
        <p>{t("A clear view of your rooms, tenants and rental income.")}</p>
      </div>
      <div className="dashboard-quick-links">
        <Link to="/rooms">
          <DoorOpen size={16} />
          <span>{t("Rooms")}</span>
          <ArrowUpRight size={14} />
        </Link>
        {finance && (
          <Link to="/billing">
            <Receipt size={16} />
            <span>{t("Billing")}</span>
            <ArrowUpRight size={14} />
          </Link>
        )}
      </div>
    </section>
  );
}
