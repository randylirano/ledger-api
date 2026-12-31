import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

/** Stable error codes clients can branch on. Tests assert these, never messages. */
export enum ProblemCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  NOT_FOUND = 'NOT_FOUND',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

/** Throw from anywhere; ProblemFilter renders it as application/problem+json. */
export class ProblemError extends Error {
  constructor(
    readonly code: ProblemCode,
    readonly status: number,
    readonly detail?: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(detail ?? code);
  }
}

function codeForStatus(status: number): ProblemCode {
  if (status >= 500) return ProblemCode.INTERNAL_ERROR;
  if (status === 401) return ProblemCode.UNAUTHORIZED;
  if (status === 404) return ProblemCode.NOT_FOUND;
  return ProblemCode.VALIDATION_ERROR;
}

/** Maps every error to RFC 9457 problem+json with a `code` field. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const problem = this.toProblem(error);
    if (problem.status >= 500) this.logger.error(error);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(problem.status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: problem.code,
        status: problem.status,
        code: problem.code,
        ...(problem.detail && { detail: problem.detail }),
        ...problem.extra,
      });
  }

  private toProblem(error: unknown): ProblemError {
    if (error instanceof ProblemError) return error;
    if (error instanceof HttpException) {
      const status = error.getStatus();
      return new ProblemError(codeForStatus(status), status, error.message);
    }
    return new ProblemError(ProblemCode.INTERNAL_ERROR, 500);
  }
}
