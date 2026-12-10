import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * API error envelope (spec section 9): `{ error: { code, message } }`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const unauthorized = (message = "Sign in to continue.") =>
  new ApiError(401, "unauthorized", message);

export const forbidden = (message = "You do not have access to this resource.") =>
  new ApiError(403, "forbidden", message);

/** Non-admins get a 404 at /admin so the panel is not advertised (spec 12.1). */
export const notFound = (message = "Not found.") => new ApiError(404, "not_found", message);

export const badRequest = (message = "That request is not valid.", details?: unknown) =>
  new ApiError(400, "bad_request", message, details);

export const conflict = (message = "That already exists.", details?: unknown) =>
  new ApiError(409, "conflict", message, details);

export const unprocessable = (message = "That request could not be processed.") =>
  new ApiError(422, "unprocessable", message);

export const serverError = (message = "Something went wrong on our side.") =>
  new ApiError(500, "server_error", message);

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonCreated<T>(data: T): NextResponse {
  return NextResponse.json(data, { status: 201 });
}

export function jsonNoContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details } },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "validation_error",
          message: "Some fields need attention.",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 400 },
    );
  }
  console.error("[api] unhandled error", error);
  return NextResponse.json(
    { error: { code: "server_error", message: "Something went wrong on our side." } },
    { status: 500 },
  );
}

/** Wrap a route handler so thrown ApiError/ZodError become the JSON envelope. */
export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
