import type { Mailable } from "@nestjs/mail";
import { render, Text } from "@react-email/components";
import { DEAL_CURRENCY } from "@saas/contracts";
import { MailButton, MailLayout } from "./layout.tsx";

export interface DealWonMailData {
	organizationId: string;
	organization: string;
	deal: string;
	amount: number;
}

const money = new Intl.NumberFormat("en", { style: "currency", currency: DEAL_CURRENCY });

export class DealWonMail implements Mailable<DealWonMailData> {
	constructor(private readonly webUrl: string) {}

	async render({ organizationId, organization, deal, amount }: DealWonMailData) {
		const url = new URL(`/organizations/${organizationId}/deals`, this.webUrl).href;

		return {
			subject: `Deal won: ${deal}`,
			html: await render(
				<MailLayout>
					<Text>
						{deal}, worth {money.format(amount / 100)}, was marked as won in {organization}.
					</Text>

					<MailButton href={url}>See the deals</MailButton>
				</MailLayout>,
			),
		};
	}
}
