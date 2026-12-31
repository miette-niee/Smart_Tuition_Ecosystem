import { CreditCard, Mail, MapPin, Phone } from "lucide-react";

export function ContactLines({
  phone,
  email,
  icNumber,
  address,
}: {
  phone: string | null;
  email: string;
  icNumber: string | null;
  address: string | null;
}) {
  return (
    <div className="mt-2 flex flex-col gap-1.5 text-sm">
      {phone && (
        <a
          href={`tel:${phone.replace(/\s/g, "")}`}
          className="flex items-center gap-1.5 text-primary hover:underline"
        >
          <Phone className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
          {phone}
        </a>
      )}
      <a
        href={`mailto:${email}`}
        className="flex items-center gap-1.5 truncate text-primary hover:underline"
      >
        <Mail className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
        {email}
      </a>
      {icNumber && (
        <p className="flex items-center gap-1.5 text-secondary">
          <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {icNumber}
        </p>
      )}
      {address && (
        <p className="flex items-start gap-1.5 text-secondary">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>{address}</span>
        </p>
      )}
    </div>
  );
}
