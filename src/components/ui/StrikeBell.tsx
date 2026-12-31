import { Bell, type LucideProps } from "lucide-react";

export function StrikeBell(props: LucideProps) {
  return (
    <Bell {...props} data-motion="strike">
      <path d="m2 2 20 20" data-strike />
    </Bell>
  );
}
