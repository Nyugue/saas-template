import { STATUS_CODES } from "node:http";
import {
	type ArgumentMetadata,
	type ArgumentsHost,
	Catch,
	type ExceptionFilter,
	HttpException,
	Logger,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { type ApiError, errorSchema, problemTypes, serverErrorSchema } from "@saas/contracts";
import { createZodDto, createZodValidationPipe, ZodValidationException } from "nestjs-zod";
import type { ZodError } from "zod";

export class ErrorDto extends createZodDto(errorSchema) {}
export class ServerErrorDto extends createZodDto(serverErrorSchema) {}

const StrictZodValidationPipe = createZodValidationPipe({ strictSchemaDeclaration: true });

export class ValidationPipe extends StrictZodValidationPipe {
	override transform(value: unknown, metadata: ArgumentMetadata) {
		return metadata.type === "custom" ? value : super.transform(value, metadata);
	}
}

const typeByStatus: Record<number, ApiError["type"]> = problemTypes;

@Catch()
export class ErrorFilter implements ExceptionFilter {
	private readonly logger = new Logger(ErrorFilter.name);

	constructor(private readonly adapterHost: HttpAdapterHost) {}

	catch(exception: unknown, host: ArgumentsHost) {
		const { httpAdapter } = this.adapterHost;

		const response = host.switchToHttp().getResponse();
		const status = exception instanceof HttpException ? exception.getStatus() : 500;

		const body: ApiError = {
			type: typeByStatus[status] ?? problemTypes[status < 500 ? 400 : 500],
			status,
			title: STATUS_CODES[status] ?? "Error",
		};

		if (status >= 500) {
			this.logger.error(exception);
		} else if (exception instanceof ZodValidationException) {
			body.errors = (exception.getZodError() as ZodError).issues.map((issue) => ({
				path: issue.path.join("."),
				type: issue.code,
				message: issue.message,
			}));
		} else if (exception instanceof HttpException && exception.message !== body.title) {
			body.detail = exception.message;
		}

		httpAdapter.setHeader(response, "Content-Type", "application/problem+json");
		httpAdapter.reply(response, body, status);
	}
}
