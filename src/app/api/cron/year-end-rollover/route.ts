import { runYearEndRollover } from "@/services/rollover";
import { createBranchedCronRoute } from "@/lib/tenancy/cronRoute";

const handler = createBranchedCronRoute({
  name: "year-end-rollover",
  work: () => runYearEndRollover(),
  changed: (result) => result.ran,
});

export const GET = handler;
export const POST = handler;
