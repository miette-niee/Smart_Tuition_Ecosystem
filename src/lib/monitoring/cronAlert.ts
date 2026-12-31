async function post(url: string, body: unknown): Promise<void> {
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
  }
}

export async function notifyCronFailure(job: string, error: unknown): Promise<void> {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  const message = error instanceof Error ? error.message : String(error);
  await post(url, { text: `🔴 ${job} cron failed: ${message}` });
}

export async function pingCronHeartbeat(): Promise<void> {
  const url = process.env.HEALTHCHECK_URL;
  if (!url) return;
  try {
    await fetch(url, { signal: AbortSignal.timeout(5000) });
  } catch {
  }
}
