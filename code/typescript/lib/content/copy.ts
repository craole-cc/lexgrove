/**
 * Site copy accessors. The wording itself lives in content/site/<locale>/<group>/*.toml
 * and is generated into generated/content/copy.ts by the content
 * generator; this hand-written module re-exports it and provides the
 * {placeholder} interpolation used by templated strings, so components
 * never hardcode copy.
 */
import { COPY } from "../../generated/content/copy";

export { COPY };
export type { Copy } from "../../generated/content/copy";

/**
 * Fill {name} placeholders in a copy template from `values`. Unknown
 * placeholders are left untouched so a missing value is visible rather
 * than silently blank.
 */
export function fill(
	template: string,
	values: Record<string, string | number>,
): string {
	return template.replace(/\{(\w+)\}/g, (match: string, key: string) =>
		key in values ? String(values[key]) : match,
	);
}
