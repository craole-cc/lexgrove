import type { WordEntry } from "../../generated/content/types";
import { editDistance, normalizeAnswer } from "./answers";
import { COPY, fill } from "@/typescript/lib/content/copy";

const UNCOUNTABLE = new Set([
	"advice",
	"information",
	"knowledge",
	"music",
	"health",
	"education",
	"energy",
	"money",
	"water",
	"food",
	"progress",
	"practice",
	"stress",
	"pressure",
	"confidence",
	"research",
	"traffic",
	"equipment",
]);

const COMMON = new Set(
	"the a an and or but if then else when while today tomorrow yesterday morning evening night day week month year time people person man woman child children friend family school work study learn english language word words sentence practice daily every good better best more most very really quite often always never sometimes usually please thank you hello yes no not is are was were be been have has had do does did will would can could should may might must i you he she it we they me him her us them my your his its our their this that these those here there where what who how why because so than too also just like want need try make take get go come see know think feel look use find give tell become leave put mean keep let begin seem help talk turn start show hear play run move live believe bring happen write sit stand lose pay meet include continue set learn change lead understand watch follow stop create speak read allow add spend grow open walk win teach offer remember love consider appear wait serve die send expect build stay fall cut reach kill remain suggest raise pass sell require report decide pull".split(
		" ",
	),
);

function articleFor(word: string): string {
	if (UNCOUNTABLE.has(word.toLowerCase())) return "";
	return /^[aeiou]/i.test(word) ? "an" : "a";
}

export function fallbackExplain(word: WordEntry, level: string): string {
	const tip =
		word.type === "phrasal"
			? word.separable
				? fill(COPY.ai_fallback.separable_template, {
						first: word.headword.split(" ")[0] ?? "",
						rest: word.headword.split(" ").slice(1).join(" "),
					})
				: COPY.ai_fallback.inseparable_tip
			: word.type === "idiom"
				? COPY.ai_fallback.idiom_tip
				: COPY.ai_fallback.sentence_tip;
	return fill(COPY.ai_fallback.explain_template, {
		headword: word.headword,
		pos: word.pos,
		cefr: word.cefr,
		definition: word.definition,
		level,
		example: word.examples[0] ?? "",
		tip,
		usageNote: word.usageNote,
	});
}

export function fallbackSentence(word: WordEntry, level: string): string {
	if (word.type === "idiom")
		return (
			word.examples[0] ??
			fill(COPY.ai_fallback.idiom_fallback_template, {
				headword: word.headword,
			})
		);
	if (word.type === "phrasal") {
		const parts = word.headword.split(" ");
		if (word.transitive === "intransitive" && !word.separable) {
			return level === "A1" || level === "A2"
				? fill(COPY.ai_fallback.sentence_intransitive_early, {
						headword: word.headword,
					})
				: fill(COPY.ai_fallback.sentence_intransitive_late, {
						headword: word.headword,
					});
		}
		if (word.separable && parts.length >= 2) {
			const rebuilt = `${parts[0]} it ${parts.slice(1).join(" ")}`;
			return level === "A1" || level === "A2"
				? fill(COPY.ai_fallback.sentence_separable_early, { rebuilt })
				: fill(COPY.ai_fallback.sentence_separable_late, { rebuilt });
		}
		return level === "A1" || level === "A2"
			? fill(COPY.ai_fallback.sentence_phrasal_early, {
					headword: word.headword,
				})
			: fill(COPY.ai_fallback.sentence_phrasal_late, {
					headword: word.headword,
				});
	}
	if (word.pos === "verb" || word.pos === "modal verb")
		return fill(COPY.ai_fallback.sentence_verb_template, {
			headword: word.headword,
		});
	if (word.pos === "adjective")
		return fill(COPY.ai_fallback.sentence_adjective_template, {
			headword: word.headword,
		});
	if (word.pos === "adverb")
		return fill(COPY.ai_fallback.sentence_adverb_template, {
			headword: word.headword,
		});
	const art = articleFor(word.headword);
	return fill(COPY.ai_fallback.sentence_noun_template, {
		article: art ? `${art} ` : "",
		headword: word.headword,
	});
}

export function fallbackExtraExample(word: WordEntry): string {
	return fallbackSentence(word, "B1");
}

export function fallbackCorrect(
	sentence: string,
	targetPhrase?: string,
): { corrected: string; feedback: string } {
	const notes: string[] = [];
	let corrected = sentence.trim().replace(/\s+/g, " ");
	if (!corrected)
		return {
			corrected,
			feedback: COPY.ai_fallback.empty_sentence_feedback,
		};
	if (/^\s/.test(sentence)) notes.push(COPY.ai_fallback.trimmed_spaces);
	if (/\s{2,}/.test(sentence)) notes.push(COPY.ai_fallback.double_spaces);

	const replacements: [RegExp, string, string][] = [
		[/\bi am\b/g, "I am", COPY.ai_fallback.apostrophe_i],
		[/\bdont\b/g, "don't", COPY.ai_fallback.apostrophe_dont],
		[/\bcant\b/g, "can't", COPY.ai_fallback.apostrophe_cant],
		[/\bwont\b/g, "won't", COPY.ai_fallback.apostrophe_wont],
		[/\bdidnt\b/g, "didn't", COPY.ai_fallback.apostrophe_didnt],
		[/\balot\b/g, "a lot", COPY.ai_fallback.a_lot_note],
		[/\ba ([aeiouAEIOU])/g, "an $1", COPY.ai_fallback.an_note],
		[/\bAn ([aeiouAEIOU])/g, "an $1", COPY.ai_fallback.an_note],
	];
	for (const [re, rep, msg] of replacements) {
		if (re.test(corrected)) {
			corrected = corrected.replace(re, rep as string);
			if (!notes.includes(msg)) notes.push(msg);
		}
	}

	// Possible spelling: token not in common set, but close to a common word.
	const tokens = corrected
		.toLowerCase()
		.replace(/[^a-z' ]/g, "")
		.split(/\s+/)
		.filter(Boolean);
	const suggestions = new Set<string>();
	for (const tok of tokens) {
		const clean = tok.replace(/'/g, "");
		if (clean.length < 4 || COMMON.has(clean) || suggestions.size >= 2)
			continue;
		let best = "";
		let bestD = 99;
		for (const c of COMMON) {
			if (Math.abs(c.length - clean.length) > 2) continue;
			const d = editDistance(clean, c);
			if (d < bestD) {
				bestD = d;
				best = c;
			}
		}
		if (bestD === 1)
			suggestions.add(fill(COPY.ai_fallback.spelling_template, { tok, best }));
	}
	notes.push(...suggestions);

	if (
		targetPhrase &&
		!normalizeAnswer(corrected).includes(normalizeAnswer(targetPhrase))
	) {
		notes.push(
			fill(COPY.ai_fallback.target_phrase_template, { phrase: targetPhrase }),
		);
	}
	if (corrected && corrected[0] !== corrected[0].toUpperCase()) {
		corrected = corrected[0].toUpperCase() + corrected.slice(1);
		notes.push(COPY.ai_fallback.capital_note);
	}
	if (corrected && !/[.!?]$/.test(corrected)) {
		corrected += ".";
		notes.push(COPY.ai_fallback.fullstop_note);
	}
	if (notes.length === 0) {
		notes.push(COPY.ai_fallback.correct_note);
	} else {
		notes.unshift(COPY.ai_fallback.polished_prefix);
	}
	return { corrected, feedback: notes.join(" ") };
}
