import { Body, Controller, Get, Patch } from "@nestjs/common";
import { updateProfileSchema, userSchema } from "@saas/contracts";
import { CurrentUser, type UserRow, UsersService } from "@saas/identity";
import { createZodDto, ZodResponse } from "nestjs-zod";

class UserDto extends createZodDto(userSchema, { codec: true }) {}
class UpdateProfileDto extends createZodDto(updateProfileSchema) {}

@Controller("me")
export class MeController {
	constructor(private readonly users: UsersService) {}

	@Get()
	@ZodResponse({ status: 200, type: UserDto })
	get(@CurrentUser() user: UserRow) {
		return user;
	}

	@Patch()
	@ZodResponse({ status: 200, type: UserDto })
	update(@CurrentUser() user: UserRow, @Body() body: UpdateProfileDto) {
		return this.users.updateProfile(user.id, body);
	}
}
