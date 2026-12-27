import { handle } from "../../../core/api";
import type { Runtime } from "../../../core/model";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
function respond(request: Request) {
  return handle(request, process.env as Runtime);
}
export { respond as GET, respond as POST };
