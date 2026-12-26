import { type DynamicModule, Module } from "@nestjs/common";
import { DealWonMail } from "./deal-won.mail.tsx";
import { InvitationMail } from "./invitation.mail.tsx";

const mailables = [InvitationMail, DealWonMail];

@Module({})
export class MailablesModule {
	static forRoot({ webUrl }: { webUrl: string }): DynamicModule {
		return {
			module: MailablesModule,
			providers: mailables.map((Mailable) => ({ provide: Mailable, useValue: new Mailable(webUrl) })),
		};
	}
}
