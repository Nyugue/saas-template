import { Body, Button, Container, Html } from "@react-email/components";
import type { ReactNode } from "react";

export function MailLayout({ children }: { children: ReactNode }) {
	return (
		<Html lang="en">
			<Body style={{ fontFamily: "system-ui, sans-serif", fontSize: 16, color: "#1f2933" }}>
				<Container>{children}</Container>
			</Body>
		</Html>
	);
}

export function MailButton({ href, children }: { href: string; children: ReactNode }) {
	return (
		<Button href={href} style={{ padding: "10px 20px", borderRadius: 6, background: "#1c4fd6", color: "#ffffff" }}>
			{children}
		</Button>
	);
}
