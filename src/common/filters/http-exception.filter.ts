import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();
    const message = this.extractMessage(exceptionResponse, status);

    this.logger.error(`[${request.method}] ${request.url} → ${status}: ${message}`);
    response.status(status).json({ success: false, message, data: null });
  }

  private extractMessage(exceptionResponse: string | object, status: number): string {
    if (typeof exceptionResponse === 'string') return exceptionResponse;
    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const res = exceptionResponse as Record<string, unknown>;
      if (Array.isArray(res['message'])) return (res['message'] as string[]).join('; ');
      if (typeof res['message'] === 'string') return res['message'];
      if (typeof res['error'] === 'string') return res['error'];
    }
    return HttpStatus[status] ?? 'An unexpected error occurred';
  }
}
