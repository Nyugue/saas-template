import type { Mailable } from "@nestjs/mail";
import { render, Text } from "@react-email/components";
import { MailButton, MailLayout } from "./layout.tsx";

export interface InvitationMailData {
	organizationId: string;
	organization: string;
	inviterName: string | null;
	inviterEmail: string;
	email: string;
	token: string;
}

export class InvitationMail implements Mailable<InvitationMailData> {
	constructor(private readonly webUrl: string) {}

	async render({ organizationId, organization, inviterName, inviterEmail, email, token }: InvitationMailData) {
		const url = new URL(`/invitations/${organizationId}/${token}`, this.webUrl).href;

		return {
			subject: `Join ${organization}`,
			html: await render(
				<MailLayout>
					<Text>
						{inviterName ? `${inviterName} (${inviterEmail})` : inviterEmail} invited you to join {organization}.
					</Text>

					<MailButton href={url}>See the invitation</MailButton>

					<Text style={{ fontSize: 13, color: "#5f6b7a" }}>
						The link works for a week, for {email} only. If you did not expect it, ignore this email.
					</Text>
				</MailLayout>,
			),
		};
	}
}
