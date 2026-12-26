import type { SidebarNavSection } from "mantine-blocks";
import type { RouteObject } from "react-router";

export interface Domain {
	routes: RouteObject[];
	nav: (root: string) => SidebarNavSection;
}
