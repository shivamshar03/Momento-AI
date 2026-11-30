import "server-only";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public category = "request",
  ) {
    super(message);
  }
}

class OperationError extends Error {
  constructor(
    public operation: string,
    cause: unknown,
  ) {
    super("Server operation failed", { cause });
  }
}

export async function inStage<T>(
  operation: string,
  work: () => T | Promise<T>,
) {
  try {
    return await work();
  } catch (error) {
    throw new OperationError(operation, error);
  }
}

function failureDetails(error: unknown) {
  let cause = error;
  let operation: string | undefined;
  let expected: HttpError | undefined;
  const seen = new Set<unknown>();
  while (cause instanceof Error && !seen.has(cause)) {
    seen.add(cause);
    if (cause instanceof OperationError) operation = cause.operation;
    if (cause instanceof HttpError) expected = cause;
    if (!cause.cause) break;
    cause = cause.cause;
  }
  const code =
    cause && typeof cause === "object" && "code" in cause
      ? String(cause.code)
      : "";
  const postgresCode = /^[0-9A-Z]{5}$/.test(code) ? code : undefined;
  let category = expected?.category || "unexpected";
  const descriptions: Record<string, string> = {
    configuration: "A required server setting is missing or invalid.",
    account_provisioning:
      "The verified Auth user could not be matched to a workspace account.",
    auth_service: "The authentication service is temporarily unavailable.",
  };
  let message =
    descriptions[category] || "An unexpected server operation failed.";
  let status = expected?.status || 500;
  let publicMessage =
    expected?.message || "The request could not be completed.";
  if (["42P01", "42703", "42883", "3F000"].includes(code)) {
    category = "database_schema";
    message =
      "A required database relation, column, schema, or function is missing.";
    status = 503;
    publicMessage =
      "Workspace setup is incomplete. Contact your administrator.";
  } else if (["28P01", "28000", "42501"].includes(code)) {
    category = "database_access";
    message = "Database authentication or permissions rejected the operation.";
    status = 503;
    publicMessage =
      "Workspace database access is unavailable. Contact your administrator.";
  } else if (
    code.startsWith("08") ||
    [
      "53300",
      "57P01",
      "CONNECT_TIMEOUT",
      "CONNECTION_CLOSED",
      "CONNECTION_ENDED",
      "ETIMEDOUT",
      "ECONNRESET",
      "ECONNREFUSED",
      "ENOTFOUND",
      "EAI_AGAIN",
    ].includes(code)
  ) {
    category = "database_connection";
    message = "The database connection is unavailable or timed out.";
    status = 503;
    publicMessage =
      "The workspace database is temporarily unavailable. Please retry.";
  } else if (
    [
      "CERT_HAS_EXPIRED",
      "DEPTH_ZERO_SELF_SIGNED_CERT",
      "SELF_SIGNED_CERT_IN_CHAIN",
      "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
    ].includes(code)
  ) {
    category = "database_tls";
    message = "Database TLS certificate validation failed.";
    status = 503;
    publicMessage =
      "Workspace database access is unavailable. Contact your administrator.";
  } else if (cause instanceof ZodError) {
    category = operation ? "stored_data_validation" : "request_validation";
    message = "Data did not match the expected schema.";
    status = operation ? 500 : 400;
    publicMessage = operation
      ? "Workspace settings could not be loaded. Contact your administrator."
      : cause.issues[0]?.message || "Invalid request data.";
  } else if (cause instanceof SyntaxError && !operation) {
    status = 400;
    category = "request_validation";
    publicMessage = "Invalid JSON.";
  } else if (postgresCode) {
    category = "database";
    message = "A database operation failed.";
  }
  return {
    cause,
    operation,
    category,
    message,
    status,
    publicMessage,
    postgresCode,
  };
}

// Only static application source names and numeric locations enter logs.
// Exception messages, SQL, parameters, headers, and stack function names may contain user data.
function safeStack(error: unknown) {
  if (!(error instanceof Error)) return [];
  const sources = [
    "src/lib/server/auth.ts",
    "src/lib/server/db.ts",
    "src/lib/server/accounts.ts",
    "src/lib/server/http.ts",
    "src/lib/server/providers.ts",
    "src/lib/server/repository.ts",
    "src/lib/server/jobs.ts",
    "src/app/api/session/route.ts",
    "src/app/actions.ts",
  ];
  return (error.stack || "")
    .split("\n")
    .slice(1)
    .flatMap((line) => {
      for (const source of sources) {
        const position = line.indexOf(source + ":");
        if (position < 0) continue;
        const location = line
          .slice(position + source.length + 1)
          .match(/^\d+:\d+/);
        if (location) return [source + ":" + location[0]];
      }
      const compiled = line.match(/\.next\/server\/chunks\/(\d+\.js:\d+:\d+)/);
      return compiled ? [".next/server/chunks/" + compiled[1]] : [];
    })
    .slice(0, 6);
}

function endpoint(req?: Request) {
  const path = req && new URL(req.url).pathname;
  if (path === "/auth/confirm") return path;
  if (
    path &&
    /^\/api\/(session|admin|settings|push(?:\/test)?|assistant|search|notifications|jobs\/index|memories)$/.test(
      path,
    )
  )
    return path;
  if (path && /^\/api\/memories\/[^/]+\/file$/.test(path))
    return "/api/memories/[id]/file";
  if (path && /^\/api\/memories\/[^/]+$/.test(path))
    return "/api/memories/[id]";
  return "server";
}

export function logFailure(
  error: unknown,
  context: { requestId: string; endpoint: string; operation: string },
) {
  const details = failureDetails(error);
  console.error(
    JSON.stringify({
      event: "memento.server_error",
      requestId: context.requestId,
      endpoint: context.endpoint,
      operation: details.operation || context.operation,
      category: details.category,
      message: details.message,
      postgresCode: details.postgresCode,
      stack: safeStack(details.cause),
    }),
  );
}

export async function handle(
  fn: (context: { requestId: string }) => Promise<unknown>,
  req?: Request,
) {
  const requestId = randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-ID": requestId,
  };
  try {
    const result = await fn({ requestId });
    if (result instanceof Response) {
      for (const [name, value] of Object.entries(headers))
        result.headers.set(name, value);
      return result;
    }
    return Response.json(result, { headers });
  } catch (e) {
    const { status, publicMessage, category } = failureDetails(e);
    if (status >= 500)
      logFailure(e, {
        requestId,
        endpoint: endpoint(req),
        operation: "request.execute",
      });
    return Response.json(
      { error: publicMessage, code: category, requestId },
      { status, headers },
    );
  }
}

export async function runAction<T>(
  operation: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const requestId = randomUUID();
    logFailure(error, { requestId, endpoint: "server-action", operation });
    throw new Error(
      failureDetails(error).publicMessage + " Reference " + requestId + ".",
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
