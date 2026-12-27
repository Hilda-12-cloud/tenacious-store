(function () {
  "use strict";

  const languages = {
    en: "English",
    fr: "Français",
    es: "Español",
    tw: "Twi / Akan",
    pt: "Português",
    ar: "العربية",
    de: "Deutsch"
  };
  const languageKey = "tenaciousLanguage";
  const translations = {};
  const sourceForText = new WeakMap();
  const sourceForAttribute = new WeakMap();
  let activeLanguage = "en";
  let activeDictionary = {};
  let reverseDictionary = {};
  let languageRequest = 0;

  // Customer-facing Maison names are presentation-only; technical cart identity stays intact.
  const maisonProductNameEntries = [
    [["All-Over Print Large Tote Bag w/ Pocket","All-Over Print Large Tote Bag","Large Tote Bag"], "The Porte — Signature Carryall"],
    [["All-Over Print Recycled Long Sleeve Crop Top","Recycled Long Sleeve Crop Top"], "The Élan — Sculpted Crop"],
    [["All-Over Print Women's Pajama Shorts","All-Over Print Women’s Pajama Shorts","Women's Pajama Shorts"], "The Reverie — Lounge Short"],
    [["All-Over Print Youth Cotton Crew Neck T-Shirt","Youth Cotton Crew Neck T-Shirt"], "The Petit Maison — Cotton Tee"],
    [["Embroidered Premium Sherpa Blanket","Sherpa Blanket"], "The Solenne — Embroidered Throw"],
    [["Classic Dad Hat"], "The Signature — Cotton Cap"],
    [["All-Over Print Recycled High-Waisted Bikini","Recycled High-Waisted Bikini"], "The Ondine — High-Waist Bikini"],
    [["All-Over Print Recycled Unisex Hoodie"], "The Aurel — Recycled Hoodie"],
    [["Snap Case for iPhone","Snap Case"], "The Aster — Signature Case"],
    [["Laptop Sleeve"], "The Atelier — Protective Folio"],
    [["All-Over Print Men's Rash Guard","All-Over Print Men’s Rash Guard","Men's Rash Guard"], "The Meridian — Men's Swim Layer"],
    [["All-Over Print Neck Gaiter","All-Over-Print Neck Gaiter"], "The Serein — Convertible Gaiter"],
    [["Organic Ribbed Beanie"], "The Rive — Ribbed Beanie"],
    [["Round Mouse Pad"], "The Orbit — Circular Desk Mat"],
    [["Unisex Oversized Tie-Dye T-Shirt"], "The Chromatique — Oversized Tee"],
    [["Toddler Pullover Fleece Hoodie"], "The Petit Élan — Fleece Hoodie"],
    [["Travel Mug with a Handle","Travel Mug with Handle"], "The Voyageur — Travel Vessel"],
    [["Unisex Organic Raglan Sweatshirt"], "The Héritage — Organic Sweatshirt"],
    [["Unisex Urban Sweatpants"], "The Continuum — Fleece Trouser"],
    [["White Glossy Mug"], "The Ritual — Ceramic Mug"],
    [["Women's Columbia Fleece Vest","Women’s Columbia Fleece Vest"], "The Alpine — Columbia Fleece Gilet"],
    [["All-Over Print Women's Rash Guard","All-Over Print Women’s Rash Guard","Women's Rash Guard"], "The Selene — Women's Swim Layer"]
  ];
  function normalizeMaisonProductName(value) {
    return String(value || "").normalize("NFKC").toLocaleLowerCase("en")
      .replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  const maisonProductNames = new Map();
  maisonProductNameEntries.forEach(function (entry) {
    entry[0].forEach(function (alias) {
      maisonProductNames.set(normalizeMaisonProductName(alias), entry[1]);
    });
  });
  function maisonDisplayName(value) {
    return maisonProductNames.get(normalizeMaisonProductName(value)) || value;
  }
  const maisonAliases = maisonProductNameEntries
    .flatMap(function (entry) {
      return entry[0].map(function (alias) { return { alias: alias, display: entry[1] }; });
    })
    .sort(function (a, b) { return b.alias.length - a.alias.length; });
  function maisonDisplayText(value) {
    let result = String(value || "");
    maisonAliases.forEach(function (entry) {
      const escaped = entry.alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[’']/g, "[’']");
      const pattern = new RegExp("(^|[^\\p{L}\\p{N}])(?:(?:the|our|a|an)\\s+)?" + escaped + "(?=$|[^\\p{L}\\p{N}])", "giu");
      result = result.replace(pattern, function (_, prefix) { return prefix + entry.display; });
    });
    return result;
  }
  function renameMaisonTextTree(root) {
    if (!root) return;
    const renameText = function (node) {
      if (!node || !node.parentElement || /^(SCRIPT|STYLE|NOSCRIPT)$/i.test(node.parentElement.tagName)) return;
      const original = node.nodeValue || "";
      const trimmed = original.trim();
      const replacement = maisonDisplayName(trimmed);
      if (replacement !== trimmed) node.nodeValue = original.replace(trimmed, replacement);
    };").replace(/[’']/g, "[’']");
      const pattern = new RegExp("(^|[^\\p{L}\\p{N}])(?:(?:the|our|a|an)\\s+)?" + escaped + "(?=$|[^\\p{L}\\p{N}])", "giu");
      result = result.replace(pattern, function (_, prefix) { return prefix + entry.display; });
    });
    return result;
  }
  function renameMaisonTextTree(root) {
    if (!root) return;
    const renameText = function (node) {
      if (!node || !node.parentElement || /^(SCRIPT|STYLE|NOSCRIPT)$/i.test(node.parentElement.tagName)) return;
      const original = node.nodeValue || "";
      const replacement = maisonDisplayText(original);
      if (replacement !== original) node.nodeValue = replacement;
    };
    if (root.nodeType === Node.TEXT_NODE) {
      renameText(root);
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) renameText(walker.currentNode);
    if (root.querySelectorAll) {
      root.querySelectorAll("[alt], [title], [aria-label]").forEach(function (element) {
        ["alt", "title", "aria-label"].forEach(function (attribute) {
          const value = element.getAttribute(attribute);
          const replacement = maisonDisplayText(value);
          if (replacement !== value) element.setAttribute(attribute, replacement);
        });
      });
    }
  }
  window.MaisonProductNames = Object.freeze({
    displayName: maisonDisplayName,
    displayText: maisonDisplayText,
    count: maisonProductNameEntries.length
  });


  function readSavedLanguage() {
    try {
      const saved = localStorage.getItem(languageKey);
      if (Object.prototype.hasOwnProperty.call(languages, saved)) return saved;
    } catch (error) {
      console.warn("Could not read the saved language preference:", error);
    }
    try {
      const saved = sessionStorage.getItem(languageKey);
      if (Object.prototype.hasOwnProperty.call(languages, saved)) return saved;
    } catch (error) {
      console.warn("Could not read the session language preference:", error);
    }
    return "en";
  }

  function setDocumentLanguage(language) {
    activeLanguage = language;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }

  function normalize(value) {
    return value.replace(/\s+/g, " ").trim();
  }

  function buildReverseDictionary(dictionary) {
    const reverse = {};
    Object.keys(dictionary).forEach(function (source) {
      const translated = normalize(String(dictionary[source]));
      if (translated && !Object.prototype.hasOwnProperty.call(reverse, translated)) {
        reverse[translated] = source;
      }
    });
    return reverse;
  }

  function sourceText(value) {
    const normalized = normalize(value);
    return Object.prototype.hasOwnProperty.call(reverseDictionary, normalized)
      ? reverseDictionary[normalized]
      : normalized;
  }

  function translate(key, values) {
    const source = String(key);
    let result = activeDictionary[source];
    if (!result) {
      const template = Object.keys(activeDictionary).find(function (candidate) {
        return candidate.includes("{") && new RegExp(
          "^" + candidate
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\\\{[^}]+\\\}/g, "(.+?)") + "$"
        ).test(source);
      });
      if (template) {
        const pattern = new RegExp(
          "^" + template
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\\\{[^}]+\\\}/g, "(.+?)") + "$"
        );
        const matches = source.match(pattern);
        const placeholderNames = Array.from(template.matchAll(/\{([^}]+)\}/g)).map(function (match) {
          return match[1];
        });
        result = activeDictionary[template].replace(/\{([^}]+)\}/g, function (_, name) {
          return matches[placeholderNames.indexOf(name) + 1] || "";
        });
      }
    }
    result = result || source;
    if (values && typeof values === "object") {
      Object.keys(values).forEach(function (name) {
        result = result.replaceAll("{" + name + "}", String(values[name]));
      });
    }
    return result;
  }

  window.t = translate;
  const nativeAlert = window.alert.bind(window);
  const nativeConfirm = window.confirm.bind(window);
  const nativePrompt = window.prompt.bind(window);

  // Maison notifications stay quiet: one non-blocking message at a time.
  // Confirmation and input dialogs remain native because they require a decision.
  let maisonNoticeTimer = null;
  function showMaisonNotice(message) {
    const render = function () {
      let notice = document.getElementById("maison-notice");
      if (!notice) {
        notice = document.createElement("div");
        notice.id = "maison-notice";
        notice.className = "maison-notice";
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        notice.setAttribute("aria-atomic", "true");
        notice.innerHTML = '<span class="maison-notice__text"></span><button class="maison-notice__close" type="button" aria-label="Dismiss notification">×</button>';
        const style = document.createElement("style");
        style.textContent = ".maison-notice{position:fixed;z-index:100000;right:18px;bottom:18px;display:flex;align-items:center;gap:14px;width:min(420px,calc(100vw - 36px));padding:13px 15px;background:#171614;color:#f5f1e9;border:1px solid rgba(197,160,89,.55);box-shadow:0 12px 36px rgba(0,0,0,.28);font:12px/1.55 Montserrat,Arial,sans-serif;opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease}.maison-notice.is-visible{opacity:1;transform:translateY(0)}.maison-notice__text{flex:1}.maison-notice__close{border:0;background:transparent;color:#c5a059;font:22px/1 Arial,sans-serif;cursor:pointer;padding:2px 4px}@media(prefers-reduced-motion:reduce){.maison-notice{transition:none}}";
        (document.head || document.documentElement).appendChild(style);
        (document.body || document.documentElement).appendChild(notice);
        notice.querySelector("button").addEventListener("click", function () {
          window.clearTimeout(maisonNoticeTimer);
          notice.classList.remove("is-visible");
          window.setTimeout(function () { notice.hidden = true; }, 220);
        });
      }
      notice.hidden = false;
      notice.querySelector(".maison-notice__text").textContent = translate(String(message));
      window.clearTimeout(maisonNoticeTimer);
      requestAnimationFrame(function () { notice.classList.add("is-visible"); });
      maisonNoticeTimer = window.setTimeout(function () {
        notice.classList.remove("is-visible");
        window.setTimeout(function () { notice.hidden = true; }, 220);
      }, 5200);
    };
    if (document.body) render();
    else document.addEventListener("DOMContentLoaded", render, { once: true });
  }

  window.alert = function (message) {
    showMaisonNotice(message);
  };
  window.confirm = function (message) {
    return nativeConfirm(translate(String(message)));
  };
  window.prompt = function (message, defaultValue) {
    return nativePrompt(translate(String(message)), defaultValue);
  };
  window.TenaciousLanguage = {
    getLanguage: function () { return activeLanguage; },
    getLanguages: function () { return Object.assign({}, languages); },
    setLanguage: selectLanguage,
    translate: translate
  };

  function translateTextNode(node) {
    if (!node.nodeValue || !node.nodeValue.trim()) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(
      "script, style, noscript, [data-no-translate], .message-body, .order-ref, #welcome-name, #welcome-email"
    )) return;
    const original = sourceForText.has(node)
      ? sourceForText.get(node)
      : sourceText(node.nodeValue);
    sourceForText.set(node, original);
    const translated = translate(original);
    if (translated && normalize(node.nodeValue) !== normalize(translated)) {
      const leading = node.nodeValue.match(/^\s*/)[0];
      const trailing = node.nodeValue.match(/\s*$/)[0];
      node.nodeValue = leading + translated + trailing;
    }
  }

  function translateElement(element) {
    if (element.matches(
      "script, style, noscript, [data-no-translate], .message-body, .order-ref, #welcome-name, #welcome-email"
    )) return;
    const translatableAttributes = ["placeholder", "aria-label", "aria-description", "title", "alt"];
    if (element.matches('meta[name="description"], meta[property="og:description"]')) {
      translatableAttributes.push("content");
    }
    translatableAttributes.forEach(function (attribute) {
      if (!element.hasAttribute(attribute)) return;
      let saved = sourceForAttribute.get(element);
      if (!saved) {
        saved = {};
        sourceForAttribute.set(element, saved);
      }
      const source = Object.prototype.hasOwnProperty.call(saved, attribute)
        ? saved[attribute]
        : sourceText(element.getAttribute(attribute));
      saved[attribute] = source;
      const translated = translate(source);
      if (translated !== source) {
        if (element.getAttribute(attribute) !== translated) {
          element.setAttribute(attribute, translated);
        }
      } else if (element.getAttribute(attribute) !== source) {
        element.setAttribute(attribute, source);
      }
    });
    if (element.hasAttribute("data-i18n")) {
      const key = element.getAttribute("data-i18n");
      if (element.hasAttribute("data-i18n-attribute")) {
        const attribute = element.getAttribute("data-i18n-attribute");
        if (element.hasAttribute(attribute)) {
          const translated = translate(key);
          if (element.getAttribute(attribute) !== translated) {
            element.setAttribute(attribute, translated);
          }
        }
      } else if (!element.children.length) {
        const translated = translate(key);
        if (element.textContent !== translated) element.textContent = translated;
      }
    }
  }

  function translateTree(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root !== document) return;
    if (root.nodeType === Node.ELEMENT_NODE) translateElement(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) translateTextNode(node);
    if (root.querySelectorAll) root.querySelectorAll("*").forEach(translateElement);
  }

  function attachSelector() {
    if (document.getElementById("tenacious-language")) return;
    const wrapper = document.createElement("div");
    wrapper.className = "tenacious-language-control";

    const label = document.createElement("span");
    label.className = "tenacious-language-label";
    label.id = "tenacious-language-label";
    label.textContent = translate("Language");

    const selector = document.createElement("select");
    selector.id = "tenacious-language";
    selector.dataset.noTranslate = "";
    selector.setAttribute("aria-label", translate("Choose language"));
    selector.setAttribute("aria-labelledby", label.id);
    Object.keys(languages).forEach(function (code) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = languages[code];
      selector.appendChild(option);
    });
    selector.value = activeLanguage;
    const status = document.createElement("span");
    status.className = "tenacious-language-status";
    status.id = "tenacious-language-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.hidden = true;
    selector.addEventListener("change", function () {
      selectLanguage(selector.value);
    });
    wrapper.append(label, selector, status);

    const currencyControl = document.querySelector(
      ".currency-selector, .cart-currency select, #productCurrencySelector, #blanketCurrency"
    );
    const navigation = document.querySelector(".navbar, header nav, .toplinks");
    const navControls = currencyControl && currencyControl.closest(".nav-right");
    const cartCurrency = currencyControl && currencyControl.closest(".cart-currency");
    if (navControls) {
      navControls.appendChild(wrapper);
    } else if (cartCurrency) {
      cartCurrency.appendChild(wrapper);
    } else if (currencyControl && currencyControl.closest("nav")) {
      currencyControl.closest("nav").appendChild(wrapper);
    } else if (currencyControl && currencyControl.parentElement) {
      currencyControl.parentElement.insertAdjacentElement("afterend", wrapper);
    } else if (navigation) {
      navigation.appendChild(wrapper);
    } else if (document.querySelector("header")) {
      document.querySelector("header").appendChild(wrapper);
    } else {
      wrapper.classList.add("tenacious-language-floating");
      document.body.appendChild(wrapper);
    }

    const style = document.createElement("style");
    style.textContent = `
      .tenacious-language-control{display:inline-flex;align-items:center;gap:7px;color:#c5a059;font:600 10px/1.3 Montserrat,Arial,sans-serif;letter-spacing:.06em}
      .tenacious-language-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
      .tenacious-language-control select{max-width:122px;min-height:34px;padding:6px 24px 6px 9px;border:1px solid #49402f;border-radius:2px;background:#111;color:#f5f3ef;font:inherit;letter-spacing:normal;cursor:pointer}
      .tenacious-language-status{position:absolute;inset-block-start:100%;inset-inline-end:0;max-width:min(280px,90vw);padding:7px 10px;background:#111;color:#f5f3ef;border:1px solid #c5a059;font:500 12px/1.4 Arial,sans-serif;letter-spacing:normal}
      .tenacious-language-control select:focus-visible{outline:2px solid #c5a059;outline-offset:2px}
      .tenacious-language-floating{position:fixed;z-index:1000;inset-block-start:12px;inset-inline-end:14px;padding:6px 8px;background:rgba(8,8,8,.94);border:1px solid rgba(197,160,89,.35)}
      .tenacious-language-control select option{background:#111;color:#f5f3ef}
      html[dir="rtl"] body{text-align:start;font-family:Tahoma,Arial,sans-serif}
      html[dir="rtl"] input:not([type="email"]):not([type="tel"]):not([type="url"]):not([inputmode="numeric"]),html[dir="rtl"] textarea,html[dir="rtl"] select{text-align:start}
      html[dir="rtl"] input[type="email"],html[dir="rtl"] input[type="tel"],html[dir="rtl"] input[type="url"],html[dir="rtl"] input[inputmode="numeric"],html[dir="rtl"] [dir="ltr"],html[dir="rtl"] .price,html[dir="rtl"] .currency,html[dir="rtl"] .brand,html[dir="rtl"] .logo{direction:ltr;unicode-bidi:isolate}
      html[dir="rtl"] #cart-total,html[dir="rtl"] #summary-subtotal,html[dir="rtl"] #quote-total-ghs,html[dir="rtl"] #quote-total-display,html[dir="rtl"] #quote-rate,html[dir="rtl"] .quote-total-amounts,html[dir="rtl"] .item-price,html[dir="rtl"] .item-subtotal,html[dir="rtl"] .summary-item>span:last-child,html[dir="rtl"] .summary-breakdown-row span:last-child{direction:ltr;unicode-bidi:isolate}
      html[dir="rtl"] .tenacious-language-control select{padding-inline:9px 24px}
      @media(max-width:700px){.tenacious-language-control select{max-width:112px;min-height:32px}.tenacious-language-floating{inset-block-start:8px;inset-inline-end:8px}}
    `;
    document.head.appendChild(style);
  }

  async function fetchLocale(language) {
    const script = document.currentScript || document.querySelector('script[src$="language.js"]');
    const base = script && script.src ? script.src : new URL("language.js", document.baseURI).href;
    const response = await fetch(new URL("locales/" + language + ".json", base));
    if (!response.ok) {
      throw new Error("Could not load the " + language + " language file (" + response.status + ").");
    }
    const dictionary = await response.json();
    if (!dictionary || typeof dictionary !== "object" || Array.isArray(dictionary)) {
      throw new Error("The " + language + " language file is invalid.");
    }
    return dictionary;
  }

  function placeholderSignature(value) {
    return Array.from(value.matchAll(/\{([^}]+)\}/g), function (match) {
      return match[1];
    }).sort().join("\u0000");
  }

  async function loadLocale(language) {
    if (translations[language]) return translations[language];
    const dictionary = await fetchLocale(language);
    for (const [key, value] of Object.entries(dictionary)) {
      if (typeof value !== "string" || !value.trim() ||
          placeholderSignature(key) !== placeholderSignature(value)) {
        throw new Error("The " + language + " language file contains an invalid entry: " + key);
      }
    }
    if (language !== "en") {
      const source = translations.en || await fetchLocale("en");
      const sourceKeys = Object.keys(source).sort();
      const localeKeys = Object.keys(dictionary).sort();
      if (JSON.stringify(sourceKeys) !== JSON.stringify(localeKeys)) {
        throw new Error("The " + language + " language file does not match the English catalog.");
      }
      translations.en = source;
    }
    translations[language] = dictionary;
    return dictionary;
  }

  function saveLanguagePreference(language) {
    try {
      localStorage.setItem(languageKey, language);
    } catch (error) {
      console.warn("Could not save the language preference:", error);
    }
    try {
      sessionStorage.setItem(languageKey, language);
    } catch (error) {
      console.warn("Could not save the session language preference:", error);
    }
  }

  async function selectLanguage(language) {
    if (!Object.prototype.hasOwnProperty.call(languages, language)) {
      console.error("Unsupported language selected:", language);
      return;
    }
    if (language === activeLanguage) {
      const currentSelector = document.getElementById("tenacious-language");
      if (currentSelector) currentSelector.value = activeLanguage;
      saveLanguagePreference(language);
      return;
    }
    const request = ++languageRequest;
    const selector = document.getElementById("tenacious-language");
    const status = document.getElementById("tenacious-language-status");

    try {
      const dictionary = language === "en" ? {} : await loadLocale(language);
      if (request !== languageRequest) return;
      setDocumentLanguage(language);
      activeDictionary = dictionary;
      reverseDictionary = buildReverseDictionary(activeDictionary);
      if (document.head) translateTree(document.head);
      if (document.body) translateTree(document.body);
      if (selector) selector.value = language;
      if (status) {
        status.hidden = true;
        status.textContent = "";
      }
      saveLanguagePreference(language);
      const visibleLabel = document.querySelector(".tenacious-language-label");
      if (visibleLabel) visibleLabel.textContent = translate("Language");
      if (selector) selector.setAttribute("aria-label", translate("Choose language"));
      window.dispatchEvent(new CustomEvent("tenaciouslanguagechange", {
        detail: { language: language }
      }));
    } catch (error) {
      if (request !== languageRequest) return;
      if (selector) selector.value = activeLanguage;
      if (status) {
        status.textContent = translate("The request could not be completed.");
        status.hidden = false;
      }
      console.error("Language translation could not be loaded:", error);
    }
  }

  function start() {
    renameMaisonTextTree(document.body);
    const titleParts = document.title.split(/\s+\|\s+/);
    if (titleParts.length > 1) {
      const renamedTitle = maisonDisplayName(titleParts[0]);
      if (renamedTitle !== titleParts[0]) document.title = renamedTitle + " | " + titleParts.slice(1).join(" | ");
    }
    attachSelector();
    loadHilda();
    const observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.type === "characterData") {
          translateTextNode(record.target);
        } else {
          record.addedNodes.forEach(function (node) { renameMaisonTextTree(node); translateTree(node); });
          if (record.type === "attributes") translateElement(record.target);
        }
      });
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "aria-description", "title", "alt"]
    });
    selectLanguage(readSavedLanguage());
  }

  function loadHilda() {
    if (document.querySelector("script[data-tenacious-hilda]")) return;
    const languageScript = document.querySelector('script[src$="language.js"]');
    if (!languageScript || !languageScript.src) return;
    const script = document.createElement("script");
    script.src = new URL("hilda.js", languageScript.src).href;
    script.dataset.tenaciousHilda = "";
    script.onerror = function () {
      console.error("Hilda concierge could not be loaded.");
    };
    document.head.appendChild(script);
  }

  setDocumentLanguage("en");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
