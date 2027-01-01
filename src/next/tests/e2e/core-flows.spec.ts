import { expect, type Page, test } from "@playwright/test";

async function signUpDemo(
	page: Page,
	name = "Test Learner",
	email = `learner-${Date.now()}@example.com`,
) {
	await page.goto("/signup");
	await page.waitForLoadState("networkidle").catch(() => {});
	await page.getByLabel(/your name/i).fill(name);
	await page.getByLabel(/email/i).fill(email);
	await page.getByRole("button", { name: /create account/i }).click();
	await expect(page).toHaveURL(/\/dashboard/);
	await expect(
		page
			.getByText(/finish setting up|good (morning|afternoon|evening)/i)
			.first(),
	).toBeVisible();
}

test("sign-up, onboarding, study a session, dashboard updates", async ({
	page,
}) => {
	await signUpDemo(page);

	// Onboarding (via the dashboard banner)
	await page.getByRole("button", { name: /set up my plan/i }).click();
	await expect(
		page.getByRole("heading", { name: /what is your goal/i }),
	).toBeVisible();
	await page.getByRole("button", { name: /pass an exam/i }).click();
	await page.getByRole("button", { name: /continue/i }).click();

	await page.getByRole("button", { name: /spanish/i }).click();
	await page.getByRole("button", { name: /continue/i }).click();

	await page.getByRole("button", { name: /B1 — intermediate/i }).click();
	await page.getByRole("button", { name: /continue/i }).click();

	await page.getByRole("button", { name: /10 min/i }).click();
	await page.getByRole("button", { name: /build my collection/i }).click();
	await expect(page).toHaveURL(/\/dashboard/);

	// Study one card end-to-end
	await page
		.getByRole("link", { name: /^study$/i })
		.first()
		.click();
	await expect(page.getByText(/today’s session/i)).toBeVisible();
	await page.getByRole("button", { name: /start today’s session/i }).click();
	await expect(page.getByText(/card 1 of/i)).toBeVisible();

	// Whatever the first card type is, answer it: flip → Good; otherwise click first option.
	const good = page.getByRole("button", { name: /^good/i });
	if (await good.isVisible().catch(() => false)) {
		await page
			.getByRole("button", { name: /reveal answer/i })
			.click()
			.catch(() => {});
		await good.click();
	} else {
		const reveal = page.getByRole("button", { name: /reveal answer/i });
		if (await reveal.isVisible().catch(() => false)) {
			await reveal.click();
			await page.getByRole("button", { name: /^good/i }).click();
		} else {
			// MCQ / fill / builder / listen: click the first enabled option or check a typed answer.
			const listenInput = page.getByPlaceholder(/type the phrase/i);
			if (await listenInput.isVisible().catch(() => false)) {
				await listenInput.fill("test");
				await page.getByRole("button", { name: /^check$/i }).click();
			} else {
				const options = page
					.locator(
						'main button:not([aria-label*="Listen" i]):not([aria-label*="Play audio" i])',
					)
					.filter({ hasNotText: /end & save|reveal/i });
				await options.first().click();
				const check = page.getByRole("button", { name: /check sentence/i });
				if (await check.isVisible().catch(() => false)) await check.click();
			}
		}
	}
	await expect(page.getByText(/next/i).first()).toBeVisible();
	await page.getByRole("button", { name: /^next$/i }).click();
	await expect(
		page.getByText(/card 2 of|session complete/i).first(),
	).toBeVisible();

	// Dashboard should now show at least one reviewed word.
	await page
		.getByRole("link", { name: /dashboard/i })
		.first()
		.click();
	await expect(page.getByText(/words learned/i)).toBeVisible();
	await expect(page.locator("main")).toContainText(
		/[1-9]\d* total reviews|words learned \(reviewed\)/,
	);
});

test("changing settings persists theme, accent and daily goal", async ({
	page,
}) => {
	await signUpDemo(
		page,
		"Settings Tester",
		`settings-${Date.now()}@example.com`,
	);
	await page
		.getByRole("link", { name: /settings/i })
		.first()
		.click();
	await expect(page.getByText(/learning profile/i)).toBeVisible();

	await page.getByRole("button", { name: /^dark$/i }).click();
	await expect(page.locator("html")).toHaveClass(/dark/);

	await page.getByRole("button", { name: /accent ocean/i }).click();
	const primary = await page.evaluate(() =>
		getComputedStyle(document.documentElement)
			.getPropertyValue("--primary")
			.trim(),
	);
	expect(primary.toLowerCase()).toContain("0369a1");

	await page.getByRole("button", { name: /^5 min$/i }).click();
	await expect(page.getByRole("button", { name: /^5 min$/i })).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	await page.reload();
	await expect(page.locator("html")).toHaveClass(/dark/);
	await expect(page.getByRole("button", { name: /^5 min$/i })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
});

test("daily challenge can be completed and shows a result card", async ({
	page,
}) => {
	await signUpDemo(page, "Daily Tester", `daily-${Date.now()}@example.com`);
	await page.goto("/practice");
	await page.getByRole("button", { name: /play today’s challenge/i }).click();
	await expect(page.getByText(/daily challenge/i).first()).toBeVisible();
	await page.getByRole("button", { name: /start challenge/i }).click();

	for (let i = 0; i < 5; i++) {
		await expect(page.getByText(new RegExp(`Q${i + 1}/5`))).toBeVisible();
		// Click the first answer option in the question card.
		// Options are the large buttons inside the card; pick by evaluating enabled buttons after the progress bar.
		const clicked = await page.evaluate(() => {
			const buttons = [...document.querySelectorAll("main button")].filter(
				(b) =>
					!(b as HTMLButtonElement).disabled &&
					b.getBoundingClientRect().height >= 40 &&
					!/quit|back|listen|play audio|search/i.test(
						(b.textContent ?? "") + " " + (b.getAttribute("aria-label") ?? ""),
					),
			);
			const target = buttons.find(
				(b) =>
					b.textContent &&
					b.textContent.trim().length > 1 &&
					!/^score/i.test(b.textContent.trim()),
			);
			if (target) {
				(target as HTMLButtonElement).click();
				return target.textContent;
			}
			return null;
		});
		expect(clicked).toBeTruthy();
		await page.waitForTimeout(1300);
	}

	await expect(page.getByText(/Lexgrove Daily Challenge/i)).toBeVisible({
		timeout: 15_000,
	});
	await expect(
		page.getByRole("button", { name: /copy result/i }),
	).toBeVisible();
});

test("dictionary lookup shows the Plant it, Grow it and Reap it encounter", async ({
	page,
}) => {
	await page.goto("/dictionary?q=look%20after");
	await page.waitForLoadState("networkidle").catch(() => {});
	await expect(page.getByRole("tab", { name: /1 · Plant it/i })).toBeVisible();
	await expect(page.getByText(/Grandma/i).first()).toBeVisible();

	await page
		.getByRole("button", { name: /looks after/i })
		.first()
		.click();
	await expect(
		page.getByText(/take care of someone or something/i).first(),
	).toBeVisible();

	await page.getByRole("tab", { name: /2 · Grow it/i }).click();
	await expect(
		page.getByRole("button", { name: /take care of/i }).first(),
	).toBeVisible();
	await expect(page.getByText(/Below the surface · its roots/i)).toBeVisible();

	await page.getByRole("tab", { name: /3 · Reap it/i }).click();
	await expect(page.getByText(/look after my dog/i)).toBeVisible();
	await expect(page.getByRole("link", { name: /youglish/i })).toBeVisible();
});
