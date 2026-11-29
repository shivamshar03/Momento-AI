import { timingSafeEqual } from "node:crypto";
import { isManaged, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { processJobs } from "@/lib/server/jobs";
export const maxDuration = 60;
export function POST(req: Request) {
  return handle(async ({ requestId }) => {
    const secret = process.env.MEMENTO_JOB_SECRET;
    const actual = Buffer.from(req.headers.get("authorization") || ""),
      wanted = Buffer.from("Bearer " + secret);
    if (
      !isManaged() ||
      !secret ||
      actual.length !== wanted.length ||
      !timingSafeEqual(actual, wanted)
    )
      throw new HttpError(401, "Unauthorized.");
    return processJobs(requestId);
  }, req);
}
