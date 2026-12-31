import { MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { relativeTime } from "@/lib/format";

export function DriverLocationMap({
  lat,
  lng,
  timestamp,
  minutesAgo,
  driverName,
  onDuty,
}: {
  lat: number | null;
  lng: number | null;
  timestamp: Date | null;
  minutesAgo: number;
  driverName: string;
  onDuty: boolean;
}) {
  if (lat === null || lng === null || !timestamp) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-medium text-primary">
          No location shared right now
        </p>
        <p className="mt-1 text-sm text-secondary">
          {driverName} shares a location only while on duty with the app open.
          Contact the center if you need to reach them.
        </p>
      </div>
    );
  }

  const delta = 0.008;
  const bbox = [lng - delta, lat - delta / 2, lng + delta, lat + delta / 2].join(
    "%2C",
  );
  const embedSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lng}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-primary">
          <MapPin className="h-4 w-4 text-secondary" aria-hidden />
          {driverName}
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={onDuty ? "success" : "neutral"}>
            {onDuty ? "On duty" : "Off duty"}
          </Badge>
          <Badge tone={minutesAgo > 10 ? "warning" : "neutral"}>
            Updated {relativeTime(timestamp)}
          </Badge>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <iframe
          title={`Last known location of ${driverName}`}
          src={embedSrc}
          className="block h-64 w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>

      <p className="text-xs text-secondary">
        Last known position, not live tracking — it only refreshes while the
        driver has the app open in front of them.{" "}
        <a
          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          Open in maps
        </a>
      </p>
    </div>
  );
}
