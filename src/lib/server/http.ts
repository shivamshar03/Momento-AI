import { ZodError } from "zod";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function handle(fn: () => Promise<unknown>) {
  try {
    return Response.json(await fn(), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    const status =
      e instanceof HttpError
        ? e.status
        : e instanceof ZodError || e instanceof SyntaxError
          ? 400
          : 500;
    const error =
      e instanceof HttpError
        ? e.message
        : e instanceof ZodError
          ? e.issues[0]?.message
          : status === 400
            ? "Invalid JSON."
            : "The request could not be completed.";
    return Response.json(
      { error },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export function protectMutation(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return;
  // Next can use an internal hostname for req.url. Host identifies the
  // browser-facing authority, including the port on a self-hosted deployment.
  const target = new URL(req.url);
  const host = req.headers.get("host") || target.host;
  if (origin === "https://" + host) return;
  if (target.protocol === "http:" && origin === "http://" + host) return;
  throw new HttpError(403, "Invalid request origin.");
}
