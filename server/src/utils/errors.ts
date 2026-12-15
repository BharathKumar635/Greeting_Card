export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 400,
    code = 'BAD_REQUEST',
    isOperational = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, code = 'VALIDATION_ERROR') {
    super(message, 400, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, code = 'NOT_FOUND') {
    super(message, 404, code);
  }
}

export class RoomFullError extends AppError {
  constructor(message = 'This room is already full (2/2 players).') {
    super(message, 409, 'ROOM_FULL');
  }
}

export class RoomUnavailableError extends AppError {
  constructor(message = 'This room is no longer available.') {
    super(message, 410, 'ROOM_UNAVAILABLE');
  }
}

export class TurnError extends AppError {
  constructor(message = 'It is not your turn to draw a card.') {
    super(message, 409, 'NOT_YOUR_TURN');
  }
}

export class EmptyPackError extends AppError {
  constructor(message = 'Your card pack is empty.') {
    super(message, 409, 'EMPTY_PACK');
  }
}

export class InvalidActionError extends AppError {
  constructor(message: string, code = 'INVALID_ACTION') {
    super(message, 409, code);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required.', code = 'UNAUTHORIZED') {
    super(message, 401, code);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden.', code = 'FORBIDDEN') {
    super(message, 403, code);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict.', code = 'CONFLICT') {
    super(message, 409, code);
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many requests. Please try again later.', code = 'RATE_LIMITED') {
    super(message, 429, code);
  }
}

export class EmailDeliveryError extends AppError {
  public readonly details?: Record<string, unknown>;

  constructor(
    message = 'Unable to send verification email. Please try again.',
    code = 'EMAIL_DELIVERY_FAILED',
    statusCode = 502,
    details?: Record<string, unknown>
  ) {
    super(message, statusCode, code);
    this.details = details;
  }
}
