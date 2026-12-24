import { type Debugger, Session, url } from "node:inspector";
import { isMainThread, Worker, workerData } from "node:worker_threads";
import { logger } from "./logger.ts";

const HEARTBEAT_MS = 200;
const BLOCKED_MS = 1_000;
const NEXT_STACK_MS = 5_000;

const log = logger.child({ context: "EventLoop" });

const now = () => process.hrtime.bigint() / 1_000_000n;

export function watchEventLoop(): void {
	// With a debugger attached, a breakpoint would look like a block.
	if (url()) {
		return;
	}

	const heartbeat = new BigInt64Array(new SharedArrayBuffer(BigInt64Array.BYTES_PER_ELEMENT));

	const beat = () => Atomics.store(heartbeat, 0, now());

	beat();
	setInterval(beat, HEARTBEAT_MS).unref();

	new Worker(new URL(import.meta.url), { workerData: { heartbeat }, execArgv: [] }).unref();
}

function watch(heartbeat: BigInt64Array): void {
	let blocked = false;
	let nextStackAt = 0;
	let longest = 0;

	setInterval(() => {
		const silentMs = Number(now() - Atomics.load(heartbeat, 0));

		if (silentMs >= BLOCKED_MS) {
			longest = silentMs;

			if (!blocked || silentMs >= nextStackAt) {
				blocked = true;
				nextStackAt = silentMs + NEXT_STACK_MS;

				logStack(silentMs);
			}
		} else if (blocked) {
			blocked = false;

			log.warn(`Event loop free again, after about ${longest} ms`);
		}
	}, HEARTBEAT_MS);
}

function logStack(blockedMs: number): void {
	const session = new Session();
	const scripts = new Map<string, string>();

	session.connectToMainThread();
	session.on("Debugger.scriptParsed", ({ params }) => scripts.set(params.scriptId, params.url));
	session.on("Debugger.paused", ({ params }) => {
		log.error(`Event loop blocked for ${blockedMs} ms\n${params.callFrames.slice(0, 30).map(line).join("\n")}`);
		session.post("Debugger.resume", () => session.disconnect());
	});

	const line = ({ functionName, location }: Debugger.CallFrame) =>
		`    at ${functionName || "<anonymous>"} (${scripts.get(location.scriptId)}:${location.lineNumber + 1})`;

	session.post("Debugger.enable", () => session.post("Debugger.pause"));
}

if (!isMainThread && workerData?.heartbeat) {
	watch(workerData.heartbeat);
}
