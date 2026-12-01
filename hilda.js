(function () {
  "use strict";

  const API_BASE_URL = "https://tenacious-hilda-ai.hildaocran3.workers.dev";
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

  function translate(key) {
    return window.TenaciousLanguage.translate(key);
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
    "What makes Maison Tenacious different?",
    "Can you recommend a product?",
    "Tell me about shipping and returns."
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
  const form = element("form", "hilda-form");
  const input = element("input", "hilda-input");
  input.type = "text";
  input.maxLength = MAX_MESSAGE_LENGTH;
  input.autocomplete = "off";
  const sendButton = element("button", "hilda-send");
  sendButton.type = "submit";
  form.append(input, sendButton);

  panel.append(header, conversation, suggestions, privacyNote, form);
  document.body.append(launcher, panel);

  function renderLanguage() {
    const language = window.TenaciousLanguage.getLanguage();
    const rtl = language === "ar";
    panel.dir = rtl ? "rtl" : "ltr";
    launcher.title = translate("Open Hilda concierge");
    launcher.setAttribute("aria-label", translate("Open Hilda concierge"));
    launcherInvitation.textContent = translate("Speak with Hilda");
    panel.setAttribute("aria-label", translate("HILDA — The @TENACIOUS AI Concierge"));
    subtitle.textContent = translate("The @TENACIOUS AI Concierge");
    clearButton.textContent = translate("Clear chat");
    clearButton.setAttribute("aria-label", translate("Clear chat"));
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", translate("Close Hilda concierge"));
    welcome.textContent = translate(
      "Welcome to Maison Tenacious. I am Hilda, your personal @Tenacious AI Concierge. How may I make your experience exceptional today?"
    );
    suggestionButtons.forEach(function (item) {
      item.button.textContent = translate(item.key);
    });
    privacyNote.textContent = translate(
      "Your messages are sent to Hilda's AI service to generate replies. Please do not share passwords or payment card details."
    );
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

    const currentRequest = ++requestNumber;
    const requestController = new AbortController();
    controller = requestController;
    const timeout = window.setTimeout(function () {
      requestController.abort();
    }, 35000);

    try {
      const response = await fetch(API_BASE_URL + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: requestController.signal,
        body: JSON.stringify({
          language: window.TenaciousLanguage.getLanguage(),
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
      history.push({ role: "assistant", content: result.reply });
      addMessage("assistant", result.reply);
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      console.warn("Hilda could not complete the conversation request:", error);
      addMessage(
        "error",
        translate("Hilda could not connect right now. Please try again, or email support@maisontenacious.com.")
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
  window.addEventListener("tenaciouslanguagechange", renderLanguage);

  loadStylesheet();
  renderLanguage();
})();
