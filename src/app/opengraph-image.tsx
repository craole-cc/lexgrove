import { ImageResponse } from "next/og";

export const alt = "Lexgrove — Grow your words.";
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
				Lexgrove
			</div>
			<div
				style={{
					fontSize: 72,
					lineHeight: 1.05,
					marginTop: 18,
					maxWidth: 900,
				}}
			>
				Grow your words.
			</div>
			<div
				style={{
					fontSize: 30,
					marginTop: 24,
					color: "#5F7261",
					fontFamily: "Helvetica, Arial, sans-serif",
				}}
			>
				Phrasal verbs · Vocabulary · Spaced repetition · A1–C1
			</div>
			<div style={{ display: "flex", gap: 12, marginTop: 36 }}>
				{["look after", "come up with", "put off"].map((w) => (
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
