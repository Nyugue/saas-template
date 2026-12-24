import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

const { getComputedStyle } = window;

window.getComputedStyle = (element) => getComputedStyle(element);
window.HTMLElement.prototype.scrollIntoView = () => undefined;
window.HTMLElement.prototype.scrollTo = () => undefined;

window.matchMedia = vi.fn((query: string) => ({
	matches: false,
	media: query,
	onchange: null,
	addListener: vi.fn(),
	removeListener: vi.fn(),
	addEventListener: vi.fn(),
	removeEventListener: vi.fn(),
	dispatchEvent: vi.fn(),
}));

window.ResizeObserver = class {
	observe() {}
	unobserve() {}
	disconnect() {}
};

afterEach(cleanup);
