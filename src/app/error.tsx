"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ServerOff, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FullPageStatus } from "@/components/ui/FullPageStatus";

function isDatabaseUnreachable(error: Error) {
  const message = error.message.toLowerCase();
  return (
    message.includes("can't reach database server") ||
    message.includes("prismaclientinitializationerror") ||
    message.includes("econnrefused") ||
    message.includes("server has closed the connection") ||
    message.includes("connection terminated") ||
    message.includes("connect etimedout")
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const dbUnreachable = isDatabaseUnreachable(error);
  const reference = error.digest ? ` Quote reference ${error.digest} if you contact the center.` : "";

  const retry = <Button onClick={reset}>Try Again</Button>;
  const backHome = (
    <Link href="/">
      <Button variant="secondary">Back to Dashboard</Button>
    </Link>
  );

  if (dbUnreachable) {
    return (
      <FullPageStatus
        icon={ServerOff}
        tone="warning"
        title="Can't Reach the Database"
        description={`The app can't reach its database right now. This is usually temporary — wait a moment and try again. Your data is unchanged.${reference}`}
        primaryAction={retry}
        secondaryAction={backHome}
      />
    );
  }

  return (
    <FullPageStatus
      icon={TriangleAlert}
      tone="error"
      title="This Page Could Not Load"
      description={`The server hit an error while building this screen. Your data is unchanged.${reference}`}
      primaryAction={retry}
      secondaryAction={backHome}
    />
  );
}
