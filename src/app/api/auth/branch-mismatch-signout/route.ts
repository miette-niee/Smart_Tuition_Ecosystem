import { endSession } from "../endSession";

export async function GET(): Promise<Response> {
  return endSession();
}
