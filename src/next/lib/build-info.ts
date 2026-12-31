import pkg from "../../../package.json";

/** App version from package.json — shown in the footer build tag. */
export const APP_VERSION: string = pkg.version;

/** Trim a full SHA / rev string down to its short display form. */
export function shortRevision(rev: string | undefined | null): string {
	const clean = (rev ?? "").trim();
	return clean ? clean.slice(0, 7) : "";
}
