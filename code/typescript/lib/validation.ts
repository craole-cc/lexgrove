import { z } from "zod";
import { COPY } from "@/typescript/lib/content/copy";

export const contactSchema = z.object({
	name: z.string().min(2, COPY.validation.name_required).max(80),
	email: z.string().email(COPY.validation.email_required),
	message: z.string().min(10, COPY.validation.message_required).max(2000),
});

export const aiRequestSchema = z.object({
	mode: z.enum(["explain", "sentence", "correct", "extra-example"]),
	word: z.string().min(1).max(80).optional(),
	headword: z.string().min(1).max(80).optional(),
	definition: z.string().max(500).optional(),
	pos: z.string().max(40).optional(),
	examples: z.array(z.string().max(300)).max(3).optional(),
	level: z.enum(["A1", "A2", "B1", "B2", "C1"]).optional(),
	sentence: z.string().min(1).max(500).optional(),
	separable: z.boolean().optional(),
	transitive: z.enum(["transitive", "intransitive", "both"]).optional(),
	type: z.enum(["phrasal", "vocab", "idiom"]).optional(),
	targetPhrase: z.string().max(80).optional(),
});

export const onboardingSchema = z.object({
	goal: z.enum(["exam", "work", "travel", "general"]),
	nativeLanguage: z.string().min(2),
	level: z.enum(["A1", "A2", "B1", "B2", "C1"]),
	dailyMinutes: z.union([z.literal(5), z.literal(10), z.literal(20)]),
});

export const adminWordSchema = z.object({
	headword: z.string().min(1, COPY.validation.headword_required).max(80),
	type: z.enum(["phrasal", "vocab", "idiom"]),
	ipa: z.string().max(80).optional(),
	pos: z.string().min(1).max(40),
	definition: z.string().min(3, COPY.validation.definition_required).max(500),
	cefr: z.enum(["A1", "A2", "B1", "B2", "C1"]),
	topic: z.string().min(1).max(60),
	example: z.string().min(3).max(400),
	published: z.boolean(),
});

export const settingsSchema = z.object({
	dailyMinutes: z.union([z.literal(5), z.literal(10), z.literal(20)]),
	reminderTime: z.string().regex(/^\d{2}:\d{2}$/, COPY.validation.time_format),
	nativeLanguage: z.string().min(2),
	voiceRate: z.number().min(0.6).max(1.4),
});

export function validateCsvRow(row: Record<string, string>): string[] {
	const errors: string[] = [];
	if (!row.headword?.trim()) errors.push(COPY.validation.csv_headword);
	if (!row.definition?.trim()) errors.push(COPY.validation.csv_definition);
	if (
		row.cefr &&
		!["A1", "A2", "B1", "B2", "C1"].includes(row.cefr.trim().toUpperCase())
	)
		errors.push(COPY.validation.csv_cefr);
	if (row.example && row.example.trim().length < 3)
		errors.push(COPY.validation.csv_example);
	return errors;
}
