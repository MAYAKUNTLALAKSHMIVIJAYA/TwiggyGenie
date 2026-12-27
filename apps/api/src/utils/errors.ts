import { ERROR_CODES, type ErrorCode } from '@twiggy/shared';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode | string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: ErrorCode | string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(401, ERROR_CODES.UNAUTHORIZED, message);
  }

  static forbidden(message = 'Access denied') {
    return new AppError(403, ERROR_CODES.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, ERROR_CODES.NOT_FOUND, message);
  }

  static badRequest(code: ErrorCode | string, message: string, details?: unknown) {
    return new AppError(400, code, message, details);
  }

  static conflict(code: ErrorCode | string, message: string, details?: unknown) {
    return new AppError(409, code, message, details);
  }
}
