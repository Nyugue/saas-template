import { Controller, Get } from "@nestjs/common";
import { healthSchema } from "@saas/contracts";
import { Public } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";

class HealthDto extends createZodDto(healthSchema) {}

@Controller("health")
export class HealthController {
	@Get()
	@Public()
	@ZodResponse({ status: 200, type: HealthDto })
	get() {
		return { status: "ok" as const };
	}
}
