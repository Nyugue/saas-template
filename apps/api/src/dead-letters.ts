import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { OutboxEvents } from "@nestjs/outbox";

@Injectable()
export class DeadLetterReporter implements OnModuleInit {
	private readonly logger = new Logger(DeadLetterReporter.name);

	constructor(private readonly events: OutboxEvents) {}

	onModuleInit() {
		this.events.events$.subscribe((event) => {
			if (event.type !== "dead-lettered") {
				return;
			}

			this.logger.error(event.error);
		});
	}
}
