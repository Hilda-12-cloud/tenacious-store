(function () {
  "use strict";

  const API_BASE_URL = "https://tenacious-hilda-ai.hildaocran3.workers.dev";
  const PREVIEW_API_BASE_URL = "https://tenacious-hilda-preview.hildaocran3.workers.dev";
  const PREVIEW_SITE = "feature-maison-house-passpor.tenacious-store.pages.dev";
  const SUPPORT_EMAIL = "support@maisontenacious.com";
  const ESCALATION_COPY =
    "For further assistance, please contact our dedicated support team at {email}. Our team handles customer enquiries through email.";
  const MAX_MESSAGE_LENGTH = 1200;
  const HISTORY_LIMIT = 8;
  const history = [];
  let controller = null;
  let requestNumber = 0;
  let sending = false;

  if (!window.TenaciousLanguage || !document.body) {
    console.error("Hilda requires the Tenacious language controls and page body.");
    return;
  }

  function translate(key, values) {
    return window.TenaciousLanguage.translate(key, values);
  }

  function element(tagName, className, text) {
    const node = document.createElement(tagName);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function loadStylesheet() {
    const currentScript = document.currentScript;
    if (!currentScript || !currentScript.src) return;
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = new URL("hilda.css", currentScript.src).href;
    document.head.appendChild(stylesheet);
  }

  const launcher = element("button", "hilda-launcher");
  launcher.type = "button";
  launcher.setAttribute("aria-expanded", "false");
  launcher.setAttribute("aria-controls", "hilda-panel");
  const launcherMark = element("span", "hilda-launcher-mark", "H");
  launcherMark.setAttribute("aria-hidden", "true");
  const launcherLabel = element("span", "hilda-launcher-label", "HILDA");
  const launcherInvitation = element("span", "hilda-launcher-invitation");
  launcher.append(launcherMark, launcherLabel, launcherInvitation);

  const panel = element("section", "hilda-panel");
  panel.id = "hilda-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.hidden = true;

  const header = element("header", "hilda-header");
  const identity = element("div", "hilda-identity");
  const monogram = element("span", "hilda-monogram", "H");
  monogram.setAttribute("aria-hidden", "true");
  const identityText = element("div", "hilda-identity-text");
  const title = element("strong", "hilda-title", "HILDA");
  const subtitle = element("span", "hilda-subtitle");
  identityText.append(title, subtitle);
  identity.append(monogram, identityText);

  const controls = element("div", "hilda-controls");
  const clearButton = element("button", "hilda-icon-button");
  clearButton.type = "button";
  const closeButton = element("button", "hilda-icon-button");
  closeButton.type = "button";
  controls.append(clearButton, closeButton);
  header.append(identity, controls);

  const conversation = element("div", "hilda-conversation");
  conversation.setAttribute("role", "log");
  conversation.setAttribute("aria-live", "polite");
  conversation.setAttribute("aria-relevant", "additions text");

  const welcome = element("p", "hilda-message-copy hilda-welcome");
  welcome.dataset.noTranslate = "";
  const typing = element("div", "hilda-typing");
  typing.setAttribute("role", "status");
  typing.setAttribute("aria-live", "polite");
  typing.hidden = true;
  const typingText = element("span", "", "");
  typing.append(
    element("span", "hilda-typing-dot"),
    element("span", "hilda-typing-dot"),
    element("span", "hilda-typing-dot"),
    typingText
  );
  conversation.append(welcome, typing);

  const suggestions = element("div", "hilda-suggestions");
  const suggestionKeys = [
    "Show me around the Maison.",
    "What makes Maison Tenacious different?",
    "How can I get personal style recommendations?"
  ];
  const suggestionButtons = suggestionKeys.map(function (key) {
    const button = element("button", "hilda-suggestion");
    button.type = "button";
    button.addEventListener("click", function () {
      sendMessage(key);
    });
    suggestions.appendChild(button);
    return { key: key, button: button };
  });

  const privacyNote = element("p", "hilda-privacy");
  const supportHint = element("p", "hilda-support");
  supportHint.dataset.noTranslate = "";
  const supportEmail = element("a", "hilda-support-email", SUPPORT_EMAIL);
  supportEmail.href = "mailto:" + SUPPORT_EMAIL;
  const supportPrefix = document.createTextNode("");
  const supportSuffix = document.createTextNode("");
  supportHint.append(supportPrefix, supportEmail, supportSuffix);
  const form = element("form", "hilda-form");
  const input = element("input", "hilda-input");
  input.type = "text";
  input.maxLength = MAX_MESSAGE_LENGTH;
  input.autocomplete = "off";
  const sendButton = element("button", "hilda-send");
  sendButton.type = "submit";
  form.append(input, sendButton);

  panel.append(header, conversation, suggestions, privacyNote, supportHint, form);
  document.body.append(launcher, panel);

  function renderLanguage() {
    const language = window.TenaciousLanguage.getLanguage();
    const rtl = language === "ar";
    panel.dir = rtl ? "rtl" : "ltr";
    launcher.title = translate("Open Hilda concierge");
    launcher.setAttribute("aria-label", translate("Open Hilda concierge"));
    launcherInvitation.textContent = translate("Speak with Hilda");
    panel.setAttribute("aria-label", translate("Hilda — Your Maison Guide"));
    subtitle.textContent = translate("Your guide to Maison Tenacious");
    clearButton.textContent = translate("Clear chat");
    clearButton.setAttribute("aria-label", translate("Clear chat"));
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", translate("Close Hilda concierge"));
    welcome.textContent = translate(
      "Welcome to Maison Tenacious. I’m Hilda, your Maison Guide. I can help you discover the rooms, understand the Maison, and find your way around."
    );
    suggestionButtons.forEach(function (item) {
      item.button.textContent = translate(item.key);
    });
    privacyNote.textContent = translate(
      "Your messages are sent to Hilda's AI service to generate replies. Please do not share passwords or payment card details."
    );
    const escalation = translate(ESCALATION_COPY).split("{email}");
    supportPrefix.nodeValue = escalation[0] || "";
    supportSuffix.nodeValue = escalation[1] || "";
    input.placeholder = translate("Ask Hilda a question...");
    input.setAttribute("aria-label", translate("Ask Hilda a question..."));
    sendButton.textContent = translate("Send");
    typingText.textContent = translate("Hilda is thinking...");
  }

  function setSending(value) {
    sending = value;
    input.disabled = value;
    sendButton.disabled = value;
    typing.hidden = !value;
    suggestions.hidden = value || history.length > 0;
  }

  function addMessage(role, content) {
    const bubble = element("div", "hilda-message hilda-message-" + role);
    const copy = element("p", "hilda-message-copy", content);
    copy.dataset.noTranslate = "";
    bubble.appendChild(copy);
    conversation.insertBefore(bubble, typing);
    conversation.scrollTop = conversation.scrollHeight;
  }

  function containsUnsafeContactDetails(reply) {
    const emailAddresses = reply.match(
      /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
    ) || [];
    if (emailAddresses.some(address => address.toLowerCase() !== SUPPORT_EMAIL)) {
      return true;
    }

    return /(?:\btel:\s*|\bwa\.me\b|\bwhatsapp\b|\btelegram\b|\bsms\s*:|\bsignal\.me\b|\bm\.me\/|\bmessenger\.com)/i.test(reply) ||
      /\b(?:call|phone|telephone|text|message)\s+(?:me|us|the owner|our team|support)\b|\b(?:contact|reach)\s+(?:me|the owner|the owner personally)\b|\b(?:my|our|personal|owner(?:'s)?)\s+(?:phone|telephone|number|email)\b|\bphone\s+number\b/i.test(reply) ||
      /\b(?:call|phone|telephone|text|message|number|line)\b.{0,30}\+?\d(?:[\s().-]*\d){6,}/i.test(reply) ||
      /(?:\+\s?\d{1,3}|00\s?\d{1,3})(?:[\s().-]*\d){7,}/.test(reply);
  }

  function addNavigationMessage(message, label, destination) {
    const bubble = element("div", "hilda-message hilda-message-assistant");
    const copy = element("p", "hilda-message-copy", message);
    copy.dataset.noTranslate = "";
    const link = element("a", "hilda-suggestion hilda-navigation-link", label);
    link.href = destination;
    link.setAttribute("data-hilda-navigation", "atelier-journal");
    bubble.append(copy, link);
    conversation.insertBefore(bubble, typing);
    conversation.scrollTop = conversation.scrollHeight;
  }

  function getMaisonNavigationRequest(message) {
    const asksForJournal = /\\b(?:atelier\\s+)?journal\\b|\\bnotes?\\s+from\\s+the\\s+maison\\b|\\beditorial\\s+stories\\b/i.test(message);
    if (!asksForJournal) return null;
    return {
      reply: "Of course. The Atelier Journal is where Maison Tenacious shares stories beyond the garment — reflections on resilience, creativity, culture and personal expression. Let me take you there.",
      label: "Open the Atelier Journal",
      href: new URL("/index.html#journal", window.location.origin).href
    };
  }

  async function sendMessage(rawMessage) {
    if (sending) return;
    const content = String(rawMessage || "").trim();
    if (!content) {
      addMessage("error", translate("Please enter a message."));
      return;
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      addMessage("error", translate("Please keep your message to 1,200 characters or fewer."));
      return;
    }

    history.push({ role: "user", content: content });
    addMessage("user", content);
    input.value = "";
    setSending(true);

    const navigation = getMaisonNavigationRequest(content);
    if (navigation) {
      history.push({ role: "assistant", content: navigation.reply });
      addNavigationMessage(navigation.reply, navigation.label, navigation.href);
      setSending(false);
      input.focus();
      return;
    }

    const currentRequest = ++requestNumber;
    const language = window.TenaciousLanguage.getLanguage();
    const requestController = new AbortController();
    controller = requestController;
    const timeout = window.setTimeout(function () {
      requestController.abort();
    }, 35000);

    try {
      const previewSimulation = window.MAISON_PREVIEW_DEMO === true && window.location.hostname !== PREVIEW_SITE;
      const serviceUrl = window.MAISON_PREVIEW_DEMO ? PREVIEW_API_BASE_URL : API_BASE_URL;
      const response = previewSimulation
        ? new Response(JSON.stringify({ reply: /house|show me around|discover|door/i.test(content) ? "Welcome to Maison Tenacious. No address. It finds you. One elegant doorway opens into the existing Maison storefront, where you can explore the collections, Maison Living, Pairing Atelier and the Atelier Journal." : /personal|style|wardrobe|recommend/i.test(content) ? "For recommendations shaped around your preferences, open the Personal Concierge. It can use the preferences you choose to share and the current Maison catalogue. Your choices remain under your control." : /different|maison|brand/i.test(content) ? "Maison Tenacious brings considered design and distinctive expression together under the line Resilient by Choice. We believe the smallest detail deserves consideration." : "I can help you explore Maison Tenacious, understand how the store works, and find the right place to continue. For personal product recommendations, the Personal Concierge is available separately." }), { status: 200, headers: { "Content-Type": "application/json" } })
        : await fetch(serviceUrl + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: requestController.signal,
        body: JSON.stringify({
          language: language,
          messages: history.slice(-HISTORY_LIMIT).map(function (message) {
            return {
              role: message.role,
              content: message.content.slice(0, 1800)
            };
          }),
          pageContext: window.location.pathname
        })
      });
      if (!response.ok) throw new Error("Hilda service returned HTTP " + response.status + ".");
      const result = await response.json();
      if (!result || typeof result.reply !== "string" || !result.reply.trim()) {
        throw new Error("Hilda service returned an invalid response.");
      }
      if (currentRequest !== requestNumber) return;
      const reply = containsUnsafeContactDetails(result.reply)
        ? translate(ESCALATION_COPY, { email: SUPPORT_EMAIL })
        : result.reply;
      history.push({ role: "assistant", content: reply });
      addMessage("assistant", reply);
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      console.warn("Hilda could not complete the conversation request:", error);
      addMessage(
        "error",
        translate("Hilda could not connect right now. Please try again. For further assistance, please use the support email below.")
      );
    } finally {
      window.clearTimeout(timeout);
      if (currentRequest === requestNumber) {
        controller = null;
        setSending(false);
      }
    }
  }

  function clearConversation() {
    requestNumber += 1;
    if (controller) controller.abort();
    controller = null;
    history.length = 0;
    setSending(false);
    conversation.replaceChildren(welcome, typing);
    renderLanguage();
    input.focus();
  }

  function resetForLanguageChange() {
    requestNumber += 1;
    if (controller) controller.abort();
    controller = null;
    setSending(false);
    renderLanguage();
  }

  launcher.addEventListener("click", function () {
    const opening = panel.hidden;
    panel.hidden = !opening;
    launcher.setAttribute("aria-expanded", String(opening));
    if (opening) input.focus();
  });
  closeButton.addEventListener("click", function () {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  });
  clearButton.addEventListener("click", clearConversation);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    sendMessage(input.value);
  });
  window.addEventListener("tenaciouslanguagechange", resetForLanguageChange);

  loadStylesheet();
  renderLanguage();
})();
