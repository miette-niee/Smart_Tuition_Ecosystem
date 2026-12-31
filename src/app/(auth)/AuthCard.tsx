import { Card } from "@/components/ui/Card";

export function AuthCard({ children }: { children: React.ReactNode }) {
  return <Card className="p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">{children}</Card>;
}
