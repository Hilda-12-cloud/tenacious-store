const { test, expect } = require("@playwright/test");

const CHAT_URL = "https://tenacious-hilda-ai.hildaocran3.workers.dev/chat";

async function enterStorefront(page) {
  const entrance = page.locator("#maison-entry");
  if (await entrance.count()) {
    const door = entrance.locator(".maison-entry__door-link");
    if (await door.isVisible()) await door.click();
  }
}

function hildaCorsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Content-Type",
    "access-control-max-age": "86400"
  };
}

async function mockHilda(page, onMessage) {
  await page.route(CHAT_URL, async route => {
    const request = route.request();
    const origin = request.headers().origin || "http://127.0.0.1:4173";
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: hildaCorsHeaders(origin)
      });
      return;
    }

    const body = request.postDataJSON();
    const response = await onMessage(body);
    await route.fulfill({
      status: response.status || 200,
      headers: {
        ...hildaCorsHeaders(origin),
        "content-type": "application/json"
      },
      body: JSON.stringify(response.body)
    });
  });
}

test("Hilda guides visitors directly to the Atelier Journal", async ({ page }) => {
  let apiCalled = false;
  await page.route(CHAT_URL, async route => {
    apiCalled = true;
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ reply: "This should not be needed." }) });
  });

  await page.goto("/maison-house.html", { waitUntil: "domcontentloaded" });
  await page.locator(".hilda-launcher").first().evaluate(button => button.click());
  await page.locator(".hilda-input").first().fill("Hilda, please take me to the Atelier Journal.");
  await page.locator(".hilda-send").first().click();

  const journalLink = page.getByRole("link", { name: "Open the Atelier Journal" });
  await expect(journalLink).toBeVisible();
  await expect(journalLink).toHaveAttribute("href", /\/index\.html#journal$/);
  await expect(page.locator(".hilda-message-assistant").last()).toContainText("stories beyond the garment");
  expect(apiCalled).toBe(false);

  await journalLink.click();
  await expect(page).toHaveURL(/\/index\.html#journal$/);
});

test("Hilda is available on customer pages and keeps recent conversation context", async ({ page }) => {
  const requests = [];
  await mockHilda(page, async body => {
    requests.push(body);
    await new Promise(resolve => setTimeout(resolve, 180));
    return {
      body: {
        reply: requests.length === 1 ? "Welcome. What would you like to know?" : "I can help with that.",
        assistant: "Hilda",
        model: "test-model"
      }
    };
  });

  await page.goto("/hoodie.html", { waitUntil: "domcontentloaded" });
  const launcher = page.getByRole("button", { name: "Open Hilda concierge" }).first();
  await expect(launcher).toBeVisible();
  await expect(launcher).toContainText("Speak with Hilda");
  await launcher.click();

  const panel = page.getByRole("dialog", { name: "Hilda — Your Maison Guide" });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(
    "Welcome to Maison Tenacious. I’m Hilda, your Maison Guide."
  );
  await expect(panel.locator(".hilda-support")).toContainText(
    "For further assistance, please contact our dedicated support team at support@maisontenacious.com. Our team handles customer enquiries through email."
  );
  await expect(panel.locator(".hilda-support-email")).toHaveAttribute(
    "href",
    "mailto:support@maisontenacious.com"
  );
  await page.locator(".hilda-input").fill("Hello Hilda");
  await page.locator(".hilda-send").click();
  await expect(page.locator(".hilda-typing")).toBeVisible();
  await expect(page.getByText("Welcome. What would you like to know?")).toBeVisible();

  await page.locator(".hilda-input").fill("Can you recommend a hoodie?");
  await page.locator(".hilda-send").click();
  await expect(page.getByText("I can help with that.")).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({
    language: "en",
    pageContext: "/hoodie.html",
    messages: [{ role: "user", content: "Hello Hilda" }]
  });
  expect(requests[1].messages).toEqual([
    { role: "user", content: "Hello Hilda" },
    { role: "assistant", content: "Welcome. What would you like to know?" },
    { role: "user", content: "Can you recommend a hoodie?" }
  ]);

  await page.goto("/stories/beanie.html", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Open Hilda concierge" }).first()).toBeVisible();
});

test("Hilda follows French and Arabic language selection and can clear session context", async ({ page }) => {
  const requests = [];
  await mockHilda(page, async body => {
    requests.push(body);
    return { body: { reply: "A helpful answer.", assistant: "Hilda", model: "test-model" } };
  });

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  const languageSelector = page.locator("#tenacious-language");
  const languageLabels = {
    en: "Open Hilda concierge",
    fr: "Ouvrir la conciergerie Hilda",
    es: "Abrir el servicio de conserjería de Hilda",
    de: "Hilda-Concierge öffnen",
    pt: "Abrir a concierge Hilda",
    ar: "افتحي خدمة هيلدا"
  };
  for (const [code, label] of Object.entries(languageLabels)) {
    await languageSelector.selectOption(code);
    await expect(page.locator(".hilda-launcher").first()).toHaveAttribute("aria-label", label);
    await expect(page.locator("#hilda-panel")).toHaveAttribute(
      "dir",
      code === "ar" ? "rtl" : "ltr"
    );
  }
  await languageSelector.selectOption("fr");
  await page.getByRole("button", { name: "Ouvrir la conciergerie Hilda" }).first().click();
  await page.locator(".hilda-input").fill("Bonjour, aide-moi s’il te plaît.");
  await page.locator(".hilda-send").click();
  await expect(page.getByText("A helpful answer.")).toBeVisible();

  await languageSelector.selectOption("ar");
  const panel = page.locator("#hilda-panel");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(panel).toHaveAttribute("dir", "rtl");
  await page.locator(".hilda-input").fill("هل يمكنك مساعدتي؟");
  await page.locator(".hilda-send").click();
  await expect(page.locator(".hilda-message-assistant").last()).toHaveText("A helpful answer.");

  expect(requests.map(request => request.language)).toEqual(["fr", "ar"]);
  expect(requests[1].messages).toEqual([
    { role: "user", content: "Bonjour, aide-moi s’il te plaît." },
    { role: "assistant", content: "A helpful answer." },
    { role: "user", content: "هل يمكنك مساعدتي؟" }
  ]);

  await page.getByRole("button", { name: "امسحي المحادثة" }).click();
  await expect(page.locator(".hilda-message-user")).toHaveCount(0);
  await page.locator(".hilda-input").fill("مرحبا");
  await page.locator(".hilda-send").click();
  await expect(page.getByText("A helpful answer.")).toBeVisible();
  expect(requests[2].messages).toEqual([{ role: "user", content: "مرحبا" }]);
});

test("Hilda sends the exact selected code for every currently available locale", async ({ page }) => {
  const requests = [];
  await mockHilda(page, async body => {
    requests.push(body);
    return { body: { reply: "Test response", assistant: "Hilda" } };
  });

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.locator(".hilda-launcher").first().click();
  const selector = page.locator("#tenacious-language");
  const codes = ["en", "fr", "es", "pt", "ar", "de"];

  for (const code of codes) {
    await selector.selectOption(code);
    await expect(page.locator("html")).toHaveAttribute("lang", code);
    await page.locator(".hilda-input").fill(`Code check ${code}`);
    await page.locator(".hilda-send").click();
    await expect(page.locator(".hilda-message-assistant").last()).toHaveText("Test response");
  }

  expect(requests.map(request => request.language)).toEqual(codes);
  for (const [index, code] of codes.entries()) {
    expect(requests[index].messages.at(-1)).toEqual({
      role: "user",
      content: `Code check ${code}`
    });
  }
});

test("Hilda preserves conversation and invalidates an in-flight reply after a language change", async ({ page }) => {
  const requests = [];
  await page.route(CHAT_URL, async route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    if (requests.length === 1) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    try {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ reply: `Reply ${requests.length}`, assistant: "Hilda" })
      });
    } catch (error) {
      if (!/abort|closed|handled/i.test(String(error))) throw error;
    }
  });

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.locator(".hilda-launcher").first().click();
  await page.locator(".hilda-input").fill("Question in English");
  await page.locator(".hilda-send").click();
  await expect(page.locator(".hilda-typing")).toBeVisible();
  await page.locator("#tenacious-language").selectOption("fr");
  await expect(page.locator(".hilda-typing")).toBeHidden();
  await page.waitForTimeout(600);
  await expect(page.locator(".hilda-message-assistant")).toHaveCount(0);
  await expect(page.locator(".hilda-message-user")).toHaveText("Question in English");

  await page.locator(".hilda-input").fill("Question en français");
  await page.locator(".hilda-send").click();
  await expect(page.locator(".hilda-message-assistant")).toHaveText("Reply 2");
  expect(requests.map(request => request.language)).toEqual(["en", "fr"]);
  expect(requests[0].messages).toEqual([
    { role: "user", content: "Question in English" }
  ]);
  expect(requests[1].messages).toEqual([
    { role: "user", content: "Question in English" },
    { role: "user", content: "Question en français" }
  ]);
});

test("Hilda shows a translated error when the AI service is unavailable", async ({ page }) => {
  await mockHilda(page, async () => ({
    status: 503,
    body: { error: "service unavailable" }
  }));

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.locator("#tenacious-language").selectOption("fr");
  await page.getByRole("button", { name: "Ouvrir la conciergerie Hilda" }).first().click();
  await expect(page.locator(".hilda-launcher").first()).toContainText("Parler avec Hilda");
  await page.locator(".hilda-input").fill("Bonjour");
  await page.locator(".hilda-send").click();
  await expect(page.getByText(
    "Hilda ne peut pas se connecter pour le moment. Réessayez. Pour obtenir de l’aide, veuillez utiliser l’adresse d’assistance ci-dessous."
  )).toBeVisible();
});

test("Hilda replaces unsafe direct-contact details with the official email escalation", async ({ page }) => {
  const unsafeReplies = [
    "You can call 055 339 3529.",
    "Contact us on WhatsApp.",
    "Write to the owner's private email at owner@example.com."
  ];
  await mockHilda(page, async () => ({
    body: {
      reply: unsafeReplies.shift(),
      assistant: "Hilda",
      model: "test-model"
    }
  }));

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  await enterStorefront(page);
  await page.getByRole("button", { name: "Open Hilda concierge" }).first().click();
  const escalation =
    "For further assistance, please contact our dedicated support team at support@maisontenacious.com. Our team handles customer enquiries through email.";
  const assistantReplies = page.locator(".hilda-message-assistant");
  for (const [index, prompt] of [
    "How can I reach a person?",
    "Can I use WhatsApp?",
    "May I email the owner?"
  ].entries()) {
    await page.locator(".hilda-input").fill(prompt);
    await page.locator(".hilda-send").click();
    await expect(assistantReplies).toHaveCount(index + 1);
    await expect(assistantReplies.nth(index)).toHaveText(escalation);
  }
  await expect(assistantReplies).toHaveText([
    escalation,
    escalation,
    escalation
  ]);
});
