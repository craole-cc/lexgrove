import { ImageResponse } from "next/og";
import { COPY } from "@/typescript/lib/content/copy";

export const alt = COPY.og_image.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "center",
				padding: 72,
				background: "#F6F1E3",
				color: "#1E3325",
				fontFamily: "Georgia, serif",
			}}
		>
			<div
				style={{
					fontSize: 28,
					letterSpacing: 4,
					color: "#3F7D4A",
					textTransform: "uppercase",
				}}
			>
				{COPY.og_image.brand}
			</div>
			<div
				style={{
					fontSize: 72,
					lineHeight: 1.05,
					marginTop: 18,
					maxWidth: 900,
				}}
			>
				{COPY.og_image.tagline}
			</div>
			<div
				style={{
					fontSize: 30,
					marginTop: 24,
					color: "#5F7261",
					fontFamily: "Helvetica, Arial, sans-serif",
				}}
			>
				{COPY.og_image.subline}
			</div>
			<div style={{ display: "flex", gap: 12, marginTop: 36 }}>
				{COPY.og_image.chips.map((w) => (
					<div
						key={w}
						style={{
							fontSize: 24,
							padding: "10px 18px",
							borderRadius: 999,
							background: "#FFFDF6",
							border: "2px solid #EFE7D2",
						}}
					>
						{w}
					</div>
				))}
			</div>
		</div>,
		size,
	);
}

export const dynamic = "force-dynamic";
