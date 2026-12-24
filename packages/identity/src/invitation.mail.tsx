import type { Mailable } from "@nestjs/mail";
import { Body, Button, Container, Html, render, Text } from "@react-email/components";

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
				<Html lang="en">
					<Body style={{ fontFamily: "system-ui, sans-serif", fontSize: 16, color: "#1f2933" }}>
						<Container>
							<Text>
								{inviterName ? `${inviterName} (${inviterEmail})` : inviterEmail} invited you to join {organization}.
							</Text>

							<Button
								href={url}
								style={{ padding: "10px 20px", borderRadius: 6, background: "#1c4fd6", color: "#ffffff" }}
							>
								See the invitation
							</Button>

							<Text style={{ fontSize: 13, color: "#5f6b7a" }}>
								The link works for a week, for {email} only. If you did not expect it, ignore this email.
							</Text>
						</Container>
					</Body>
				</Html>,
			),
		};
	}
}
