import {
  monthlyWeeks,
  weekdays,
  patternLabel,
} from "../../shared/lib/monthly-schedule";

export function MonthlyPatternField({
  week,
  weekday,
  onWeek,
  onWeekday,
  disabled,
}: {
  week: string;
  weekday: string;
  onWeek: (value: string) => void;
  onWeekday: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="stack" disabled={disabled}>
      <legend>Monthly visit preference</legend>
      <div className="form-grid">
        <label>
          Week of the month
          <select
            value={week}
            required
            onChange={(event) => onWeek(event.target.value)}
          >
            <option value="">Choose a week</option>
            {monthlyWeeks.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Day of the week
          <select
            value={weekday}
            required
            onChange={(event) => onWeekday(event.target.value)}
          >
            <option value="">Choose a weekday</option>
            {weekdays.map((day, index) => (
              <option key={day} value={index + 1}>
                {day}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted">
        {week && weekday
          ? `${patternLabel(Number(week), Number(weekday))} of the month.`
          : "For example, the third Friday of every month."}{" "}
        Your doctor and appointment time are confirmed separately.
      </p>
    </fieldset>
  );
}
