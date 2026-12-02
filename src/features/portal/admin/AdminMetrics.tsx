import {
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileText,
  Heart,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Dashboard } from "../../../shared/api/client";
import { TextLink } from "../../../shared/ui/TextLink";
import { usePortalPath } from "../navigation";
import { canAdmin } from "../permissions";

type Metric = {
  label: string;
  value: number;
  path?: string;
  detail?: string;
  icon: LucideIcon;
};
export function AdminMetrics({ data }: { data: Dashboard }) {
  const portalPath = usePortalPath();
  const totals = data.adminMetrics;
  if (!totals)
    return (
      <p className="feedback" role="status">
        Dashboard totals are unavailable right now. Refresh your dashboard to
        try again.
      </p>
    );
  const metrics: Metric[] = [];
  const population = canAdmin(data.account, "ENROLMENTS_MANAGE")
    ? totals.population
    : undefined;
  const number = (value: number) => value.toLocaleString("en-NG");
  if (population)
    metrics.push(
      {
        label: "Total users",
        value: population.totalUsers,
        detail:
          "Includes administrator accounts. Disabled accounts are excluded.",
        icon: Users,
      },
      {
        label: "Patients",
        value: population.patients,
        path: "enrolments?role=PATIENT",
        detail: `${number(population.approvedPatients)} approved · ${number(population.pendingPatients)} pending`,
        icon: Heart,
      },
      {
        label: "Doctors",
        value: population.doctors,
        path: "enrolments?role=DOCTOR",
        detail: `${number(population.approvedDoctors)} approved · ${number(population.pendingDoctors)} pending`,
        icon: Stethoscope,
      },
      {
        label: "Pending enrolments",
        value: population.pendingPatients + population.pendingDoctors,
        path: "enrolments?status=PENDING",
        detail: "Includes people still completing their enrolment.",
        icon: Users,
      },
      {
        label: "Registration incomplete",
        value: population.incompleteRegistrations,
        path: "enrolments?role=PATIENT&progress=INCOMPLETE",
        detail: "Patients who have not submitted all six steps.",
        icon: FileText,
      },
      {
        label: "Enrolment complete · unpaid",
        value: population.completedUnpaid,
        path: "enrolments?role=PATIENT&progress=UNPAID",
        detail: "Registration submitted; no confirmed enrolment payment.",
        icon: CreditCard,
      },
      {
        label: "Enrolment complete · paid",
        value: population.completedPaid,
        path: "enrolments?role=PATIENT&progress=PAID",
        detail: "Registration submitted and a payment confirmed.",
        icon: ClipboardCheck,
      },
    );
  if (
    (canAdmin(data.account, "VISITS_MANAGE") ||
      canAdmin(data.account, "SUMMARIES_PUBLISH")) &&
    totals.upcomingVisits !== undefined
  )
    metrics.push({
      label: "Upcoming visits",
      value: totals.upcomingVisits,
      path: "visits",
      detail: "Unfinished appointments from today onwards.",
      icon: CalendarDays,
    });
  if (
    canAdmin(data.account, "EXTRA_VISITS_MANAGE") &&
    totals.extraRequestsInReview !== undefined
  )
    metrics.push({
      label: "Extra requests in review",
      value: totals.extraRequestsInReview,
      path: "extra-requests",
      icon: ClipboardCheck,
    });
  if (!metrics.length) return null;
  return (
    <div className="three-columns" aria-label="Administrator dashboard totals">
      {metrics.map(({ label, value, path, detail, icon: Icon }) => (
        <article className="metric" key={label}>
          <span className="icon-box">
            <Icon size={22} aria-hidden="true" />
          </span>
          <strong>{number(value)}</strong>
          {path ? (
            <TextLink to={portalPath(path)}>{label}</TextLink>
          ) : (
            <span>{label}</span>
          )}
          {detail && <p className="muted">{detail}</p>}
        </article>
      ))}
    </div>
  );
}
