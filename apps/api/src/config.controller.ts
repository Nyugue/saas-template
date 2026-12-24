import { Controller, Get } from "@nestjs/common";
import { publicConfigSchema } from "@saas/contracts";
import { Public } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";

export class PublicConfig extends createZodDto(publicConfigSchema) {}

@Controller("config")
export class ConfigController {
	constructor(private readonly config: PublicConfig) {}

	@Get()
	@Public()
	@ZodResponse({ status: 200, type: PublicConfig })
	get() {
		return this.config;
	}
}
