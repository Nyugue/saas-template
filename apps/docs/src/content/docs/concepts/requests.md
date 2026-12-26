---
title: Requests and jobs
description: One transaction per request, and how slow or outside work leaves it.
---

A request does all its database work in one transaction. Work that is slow, or that leaves the database, such as an email, is written down in that transaction and done afterwards, as a job.

## A request is one transaction

An interceptor opens a transaction before the handler and commits it after. Everything the request writes, including its audit entry, lands together or not at all.

Query through `Database.tx()`, which returns the request's transaction:

```ts title="apps/api/src/domains/crm/companies.service.ts"
@Injectable()
export class CompaniesService {
	constructor(private readonly database: Database) {}

	private get db() {
		return this.database.tx<CrmTables>();
	}
}
```

A query made on another connection would not see the request's own writes, and would not have its tenant.

## Outside services go in a job

Sending an email or calling an API inside the request would hold the transaction, and its database connection, open for as long as the other side takes. If the request then failed, the email would already be sent.

So the request only writes down that the work is due, in the same transaction as the change that causes it:

```ts title="apps/api/src/domains/crm/deals.service.ts"
await this.outbox.add(this.database.tx(), {
	topic: "crm.deal.won",
	payload: { organizationId, dealId: id },
});
```

If the request rolls back, the message was never written. If it commits, the message is there, and a handler runs it afterwards. This one, shortened from the `crm` domain, emails the owner of a deal:

```ts title="apps/api/src/domains/crm/deals.service.ts"
@OnOutboxMessage("crm.deal.won", { consumer: "deal-won-mail" })
async sendWonMail(
	{ organizationId, dealId }: Payload,
	{ signal }: OutboxHandlerContext,
) {
	const deal = await this.database.asTenant(organizationId, () =>
		this.db
			.selectFrom("crm_deals as deal")
			.innerJoin("identity_users as owner", "owner.id", "deal.owner_id")
			.select(["deal.name as deal", "owner.email"])
			.where("deal.id", "=", dealId)
			.executeTakeFirst(),
	);

	if (!deal) {
		return;
	}

	await this.mailer.send(DealWonMail, {
		to: deal.email,
		data: deal,
		signal,
	});
}
```

Every handler works this way:

- It starts with no transaction and no tenant, and opens one with `Database.asTenant`.
- It has 10 seconds, and runs again after a failure. Write it so that running twice is harmless.
- Its payload carries ids, not data. It reads the rows again when it runs, so it never acts on a stale copy.

The API process runs the jobs itself. There is no separate worker to deploy.

## Emails

An email is a class in `packages/mail`, in a `.mail.tsx` file, built with React Email on the shared `MailLayout`:

```tsx title="packages/mail/src/deal-won.mail.tsx"
export class DealWonMail implements Mailable<DealWonMailData> {
	constructor(private readonly webUrl: string) {}

	async render({ organizationId, organization, deal }: DealWonMailData) {
		const path = `/organizations/${organizationId}/deals`;
		const url = new URL(path, this.webUrl).href;

		return {
			subject: `Deal won: ${deal}`,
			html: await render(
				<MailLayout>
					<Text>
						{deal} was marked as won in {organization}.
					</Text>

					<MailButton href={url}>See the deals</MailButton>
				</MailLayout>,
			),
		};
	}
}
```

List it in `MailablesModule`, and send it from a job with `Mailer.send`. Locally, every email lands in Mailpit at http://localhost:8025.

## Work that finishes later

An operation that ends after the request, such as an export or a payment, keeps its state in a column of its own row (`pending`, `done`, `failed`). The page reads that column, so the state survives a restart.
