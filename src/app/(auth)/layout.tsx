import Image from "next/image";
import { AuroraBackground } from "./AuroraBackground";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center px-4 pt-16 pb-12 md:bg-surface">
      <AuroraBackground />
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-4 flex justify-center">
          <Image
            src="/logo.png"
            alt="Bright Path Tuition"
            width={355}
            height={280}
            className="h-24 w-auto max-w-full object-contain"
            priority
          />
        </div>
        {children}
      </div>
    </div>
  );
}
