import { ProgressBar, RingChart } from "@/components/ui/Chart";

export interface SubjectAttendance {
  name: string;
  present: number;
  total: number;
}

export function AttendanceBySubject({
  entries,
  view,
}: {
  entries: SubjectAttendance[];
  view: "bar" | "ring";
}) {
  if (view === "ring") {
    return (
      <div className="flex flex-wrap justify-around gap-6 py-2">
        {entries.map((entry) => (
          <RingChart
            key={entry.name}
            label={entry.name}
            percent={Math.round((entry.present / entry.total) * 100)}
            detail={`${entry.present}/${entry.total}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {entries.map((entry) => (
        <ProgressBar
          key={entry.name}
          label={entry.name}
          percent={Math.round((entry.present / entry.total) * 100)}
          detail={`${entry.present} of ${entry.total} attended`}
        />
      ))}
    </div>
  );
}
