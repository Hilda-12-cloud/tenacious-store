import collections
import json
import re
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
IGNORED_PAGES = {"admin-customers.html", "admin/index.html"}
IGNORED_NAMES = {
    "@TENACIOUS",
    "@TENACIOUS.",
    "@Tenacious",
    "TENACIOUS",
    "Maison",
    "Email:",
    "FAQ",
    "Ⓐ",
    "Tenacious Circle",
    "Resilient by Choice",
    "Resilient by Choice.",
    "RESILIENT BY CHOICE",
    "RESILIENT BY CHOICE.",
    "@TENACIOUS | Resilient by Choice",
    "@TENACIOUS · RESILIENT BY CHOICE",
    "@TENACIOUS — RESILIENT BY CHOICE.",
    "Messages | @TENACIOUS",
    "Tenacious Circle | @TENACIOUS",
    "BUILT TO ENDURE",
    "BUILT TO",
    "ENDURE.",
    "Burro",
    "Black",
    "Burgundy",
    "Cranberry",
    "Charcoal Melange",
    "GOLD, POWER & THE ART OF CONTRAST",
    "Heather",
    "Kelly",
    "Khaki",
    "Navy",
    "Pebble Blue",
    "Pistachio",
    "Pink",
    "Raspberry",
    "Royal",
    "Sherbet Rainbow",
    "Spruce",
    "Stone",
    "Camo",
    "Australia",
    "Belgium",
    "Canada",
    "Denmark",
    "France",
    "Germany",
    "Ghana",
    "Ireland",
    "Italy",
    "Japan",
    "Netherlands",
    "New Zealand",
    "Nigeria",
    "Norway",
    "Portugal",
    "South Africa",
    "Spain",
    "Sweden",
    "Switzerland",
    "United Kingdom",
    "United States",
    "United Arab Emirates",
    "USD",
    "GHS",
    "GBP",
    "EUR",
    "TOTAL",
    "↑",
    "∞",
    "◈",
    "☰",
    "↗",
    "🌍",
    "Facebook",
    "Instagram",
    "Pinterest",
    "TikTok",
    "MAISON D'ARTISANAT & ECOSYSTEM",
    "@TENACIOUS — MAISON D'ARTISANAT & ECOSYSTEM",
    "MAISON TENACIOUS · RESILIENT BY CHOICE",
    "Enter the House",
    "Enter the House →",
    "Maison Passport",
    "MAISON",
    "MAISON TENACIOUS · BUILT TO ENDURE · RESILIENT BY CHOICE",
    "MAISON TENACIOUS · STORIES BEYOND THE GARMENT",
    "Atelier Journal",
    "Concierge",
    "After Care",
    "Before Care",
    "Maison After Care",
    "Maison After Care — Maison Tenacious",
    "Maison Before Care",
    "Maison Tenacious",
    "Maison Tenacious — No Address. It Finds You.",
    "Maison Tenacious | Resilient by Choice",
    "Maison Before Care — Maison Tenacious",
    "Maison Fit Confidence",
    "Maison Gift Planner",
    "Maison Support",
    "Notes from the Maison / 001",
    "Notes from the Maison · Editorial 001",
    "Personal Concierge",
    "The Personal Concierge",
    "The Personal Concierge — Maison Tenacious",
    "The Style Mirror",
    "Your Style Mirror",
    "Wardrobe Architect",
    "Snap Case",
    "Snap Case for iPhone",
    "Snap Case iPhone 14 Plus",
    "Snap Case iPhone 14 Pro",
    "Snap Case iPhone 16 Plus",
    "Snap Case iPhone 16 Pro Max",
    "Snap Case iPhone 16 Pro Max Right",
    "Snap Case iPhone 16 Pro Max View",
    "The Étoile — Signature Case, iPhone 14 Plus",
    "The Étoile — Signature Case, iPhone 14 Pro",
    "The Étoile — Signature Case, iPhone 16 Plus",
    "The Étoile — Signature Case, iPhone 16 Pro Max",
    "© 2026 Maison Tenacious. ALL RIGHTS RESERVED.",
    "MAISON TENACIOUS",
    "Maison Tenacious — enter the house",
    "Maison Tenacious — Enter the House",
    "Winter Silk",
    "Two-Moon Night",
    "Orbit",
    "Phoenix Room",
    "Pairing Atelier",
    "Recycled Unisex Hoodie",
    "The Serein — Embroidered Throw",
    "The Vesper — Signature Carryall",
    "The Folio — Protective Sleeve",
    "The Altitude — Fleece Gilet",
    "The Altitude — Fleece Gilet | Maison Tenacious",
    "The Aurelian — Recycled Hoodie",
    "The Aurelian — Recycled Hoodie | Maison Tenacious",
    "The Chromatique — Oversized Tee",
    "The Chromatique — Oversized Tee | Maison Tenacious",
    "The Continuance — Fleece Trouser",
    "The Continuance — Fleece Trouser | Maison Tenacious",
    "The Folio — Protective Sleeve",
    "The Folio — Protective Sleeve | Maison Tenacious",
    "The Forme — Sculpted Crop",
    "The Forme — Sculpted Crop | Maison Tenacious",
    "The Héritage — Organic Sweatshirt",
    "The Héritage — Organic Sweatshirt | Maison Tenacious",
    "The Insignia — Cotton Cap",
    "The Insignia — Cotton Cap | Maison Tenacious",
    "The Meridian — Circular Desk Mat",
    "The Meridian — Circular Desk Mat | Maison Tenacious",
    "The Nocturne — Lounge Short",
    "The Nocturne — Lounge Short | Maison Tenacious",
    "The Néréide — High-Waist Bikini",
    "The Néréide — High-Waist Bikini | Maison Tenacious",
    "The Passage — Travel Vessel",
    "The Passage — Travel Vessel | Maison Tenacious",
    "The Petit Atelier — Fleece Hoodie",
    "The Petit Atelier — Fleece Hoodie | Maison Tenacious",
    "The Petite Form — Cotton Tee",
    "The Petite Form — Cotton Tee | Maison Tenacious",
    "The Ruelle — Ribbed Beanie",
    "The Ruelle — Ribbed Beanie | Maison Tenacious",
    "The Selene — Women's Swim Layer",
    "The Selene — Women's Swim Layer | Maison Tenacious",
    "The Serein — Embroidered Throw",
    "The Serein — Embroidered Throw | Maison Tenacious",
    "The Stillpoint — Ceramic Cup",
    "The Stillpoint — Ceramic Cup | Maison Tenacious",
    "The Tidal — Men's Swim Layer",
    "The Tidal — Men's Swim Layer | Maison Tenacious",
    "The Veil — Convertible Gaiter",
    "The Veil — Convertible Gaiter | Maison Tenacious",
    "The Vesper — Signature Carryall",
    "The Vesper — Signature Carryall | Maison Tenacious",
    "The Étoile — Signature Case",
    "The Étoile — Signature Case | Maison Tenacious",
    "Product: The Folio — Protective Sleeve.",
    "Product: The Serein — Embroidered Throw.",
    "Product: The Vesper — Signature Carryall.",
    "I",
    "II",
    "III",
    "IV",
}
VOID_ELEMENTS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
}


def normalize(value):
    return re.sub(r"\s+", " ", value).strip()


def language_independent(value):
    if value in IGNORED_NAMES:
        return True
    if re.fullmatch(r"(?:USD|GHS|GBP|EUR)(?: —)? [$€£₵]", value):
        return True
    if re.fullmatch(r"(?:USD|GHS|GBP|EUR) — [A-Za-z ]+", value):
        return True
    if re.fullmatch(r"(?:XXS|XS|S|M|L|XL|2XL|3XL|4XL)(?: — [$€£₵][\d,.]+)", value):
        return True
    if re.fullmatch(r"(?:XXS|XS|S|M|L|XL|\d+XL|\d+XS|\d+T)(?: — [$€£₵][\d,.]+)", value):
        return True
    if re.fullmatch(r"\d+[″′′] — [$€£₵][\d,.]+", value):
        return True
    if re.fullmatch(r"\d+T", value):
        return True
    if re.fullmatch(r"\d+(?:\.\d+)?\s*oz", value, re.I):
        return True
    if re.fullmatch(r"\d+(?: — [$€£₵][\d,.]+)", value):
        return True
    if re.fullmatch(r"\d+\s*/\s*[\d,.]+", value):
        return True
    if re.search(r"\b(?:Burro|Heather|Kelly|Royal|Navy|Raspberry|Red|Pink|Burgundy|Cranberry|Charcoal|Spruce|Pebble|Khaki|Pistachio|Burnt Orange)\b.*\b(?:Hoodie|Beanie|Dad Hat|T-Shirt|Sweatshirt|Vest)\b", value, re.I):
        return True
    if re.search(r"\b(?:iPhone|Snap Case|MacBook|Pixel)\b.*—\s[$€£₵][\d,.]+", value, re.I):
        return True
    if re.search(r"\bUPF\s*50\+", value, re.I):
        return True
    if re.search(r"^[^@\s]+@[^\s]+$", value):
        return True
    if value in {"+233...", "+233"}:
        return True
    if re.fullmatch(r"-?[$€£₵]?[\d,.]+", value):
        return True
    return bool(re.fullmatch(r"[\s@×✦•✓✅←→…—–\-+%$€£₵]+", value))


def dynamic_customer_strings():
    names = {
        "messages.js",
        "customer-account.js",
        "cart-access.js",
        "language.js",
    }
    customer_methods = (
        "textContent", "setAttribute", "innerHTML", "alert(", "confirm(",
        "prompt(", "placeholder", "emptyState(", "actionButton(",
        "setStatus(", "showSignIn(", "element(",
    )
    strings = set()
    for name in names:
        path = ROOT / name
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            if not any(method in line for method in customer_methods):
                continue
            for match in re.findall(r"""["']([^"'\\]{3,})["']""", line):
                value = normalize(match)
                if (
                    value
                    and not language_independent(value)
                    and not re.match(r"^(?:https?://|[a-z][a-z0-9_-]*$)", value, re.I)
                    and not value.startswith((",", ".", "/"))
                    and "<" not in value
                    and ">" not in value
                    and not re.fullmatch(r"(?:aria-[\w-]+|class|type|role|id)=", value, re.I)
                    and not re.search(r"[\[\]()]|,\s|\b(?:sender|timestamp|title|element|value)\b", value, re.I)
                ):
                    strings.add(value)
    return strings


def hilda_customer_strings():
    path = ROOT / "hilda.js"
    if not path.exists():
        return set()
    source = path.read_text(encoding="utf-8", errors="replace")
    strings = set(re.findall(r"""translate\(\s*["'](.*?)["']\s*\)""", source, re.S))
    suggestions = re.search(r"const suggestionKeys = \[(.*?)\];", source, re.S)
    if suggestions:
        strings.update(re.findall(r"""["']([^"']+)["']""", suggestions.group(1)))
    return {normalize(value) for value in strings if normalize(value)}


class CustomerCopy(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.strings = []

    def handle_starttag(self, tag, raw_attributes):
        attributes = dict(raw_attributes)
        classes = set((attributes.get("class") or "").split())
        blocked = (
            tag in {"script", "style", "noscript"}
            or "data-no-translate" in attributes
            or "data-admin-shortcut" in attributes
            or bool(classes & {"message-body", "order-ref"})
            or attributes.get("id") in {"welcome-name", "welcome-email"}
        )
        self.stack.append((tag, blocked))

        for name in ("alt", "title", "placeholder", "aria-label", "aria-description"):
            value = normalize(attributes.get(name) or "")
            if value:
                self.strings.append(value)
        if tag == "meta" and attributes.get("name", "").lower() == "description":
            value = normalize(attributes.get("content") or "")
            if value:
                self.strings.append(value)

    def handle_startendtag(self, tag, attributes):
        self.handle_starttag(tag, attributes)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break

    def handle_data(self, data):
        if any(blocked for _, blocked in self.stack):
            return
        value = normalize(data)
        if value:
            self.strings.append(value)


def main():
    source = json.loads((ROOT / "locales" / "en.json").read_text(encoding="utf-8"))
    locale_codes = ("fr", "es", "de", "pt", "tw", "ar")
    locales = {
        code: json.loads(
            (ROOT / "locales" / f"{code}.json").read_text(encoding="utf-8")
        )
        for code in locale_codes
    }
    catalog_coverage = {}
    source_keys = set(source)
    for code, locale in locales.items():
        locale_keys = set(locale)
        missing_keys = sorted(source_keys - locale_keys)
        extra_keys = sorted(locale_keys - source_keys)
        empty_values = [
            key for key, value in locale.items()
            if not isinstance(value, str) or not value.strip()
        ]
        placeholder_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or sorted(re.findall(r"\{([^}]+)\}", key))
            != sorted(re.findall(r"\{([^}]+)\}", locale[key]))
        ]
        html_tag_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or sorted(re.findall(r"</?[A-Za-z][^>]*>", key))
            != sorted(re.findall(r"</?[A-Za-z][^>]*>", locale[key]))
        ]
        formatting_token_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or sorted(re.findall(r"%(?:\d+\$)?[sdif]", key))
            != sorted(re.findall(r"%(?:\d+\$)?[sdif]", locale[key]))
        ]
        numeric_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or re.findall(r"\d+(?:[,.]\d+)*", key)
            != re.findall(r"\d+(?:[,.]\d+)*", locale[key])
        ]
        measurement_symbol_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or collections.Counter(re.findall(r"[²³″′]", key))
            != collections.Counter(re.findall(r"[²³″′]", locale[key]))
        ]
        currency_mismatches = [
            key for key in source_keys & locale_keys
            if not isinstance(locale[key], str)
            or re.findall(r"[$€£₵]\s*[\d,.]+|\b(?:GHS|USD|GBP|EUR)\b", key)
            != re.findall(
                r"[$€£₵]\s*[\d,.]+|\b(?:GHS|USD|GBP|EUR)\b",
                locale[key],
            )
        ]
        untranslated_keys = sorted(
            key for key in source_keys & locale_keys
            if isinstance(locale[key], str)
            and locale[key] == key
            and not language_independent(key)
        )
        catalog_coverage[code] = {
            "sourceKeyCount": len(source_keys),
            "localeKeyCount": len(locale_keys),
            "missingKeyCount": len(missing_keys),
            "missingKeyExamples": missing_keys[:10],
            "extraKeyCount": len(extra_keys),
            "emptyValueCount": len(empty_values),
            "placeholderMismatchCount": len(placeholder_mismatches),
            "htmlTagMismatchCount": len(html_tag_mismatches),
            "formattingTokenMismatchCount": len(formatting_token_mismatches),
            "numericMismatchCount": len(numeric_mismatches),
            "measurementSymbolMismatchCount": len(measurement_symbol_mismatches),
            "currencyMismatchCount": len(currency_mismatches),
            "untranslatedKeyCount": len(untranslated_keys),
            "untranslatedKeyExamples": untranslated_keys[:10],
        }
    occurrences = []
    pages = []
    page_coverage = []
    all_strings = collections.defaultdict(lambda: {
        "occurrenceCount": 0,
        "pages": collections.Counter(),
    })
    for path in sorted(ROOT.rglob("*.html")):
        relative = path.relative_to(ROOT)
        if (
            path.name in IGNORED_PAGES
            or relative.as_posix() in IGNORED_PAGES
            or any(
                part in {"node_modules", ".git", "playwright-report", "test-results"}
                for part in relative.parts
            )
        ):
            continue
        parser = CustomerCopy()
        parser.feed(path.read_text(encoding="utf-8", errors="replace"))
        pages.append(relative.as_posix())
        occurrences.extend((relative.as_posix(), value) for value in parser.strings)
        customer_copy = [
            value for value in parser.strings if not language_independent(value)
        ]
        for value in customer_copy:
            all_strings[value]["occurrenceCount"] += 1
            all_strings[value]["pages"][relative.as_posix()] += 1
        locale_coverage = {}
        for code in locale_codes:
            untranslated = collections.Counter(
                value for value in customer_copy
                if value not in locales[code] or locales[code][value] == value
            )
            distinct_copy = set(customer_copy)
            locale_coverage[code] = {
                "translatedOccurrenceCount": len(customer_copy) - sum(untranslated.values()),
                "translatedDistinctCount": len({
                    value for value in distinct_copy
                    if value in locales[code] and locales[code][value] != value
                }),
                "coveragePercent": round(
                    100 * (len(distinct_copy) - len(untranslated)) /
                    max(1, len(distinct_copy)),
                    1,
                ),
                "missingDistinctCount": len(untranslated),
            }
        page_coverage.append({
            "page": relative.as_posix(),
            "occurrenceCount": len(customer_copy),
            "distinctStringCount": len(set(customer_copy)),
            "indexedOccurrenceCount": sum(1 for value in customer_copy if value in source),
            "indexedDistinctCount": len(set(customer_copy) & source.keys()),
            "localeCoverage": locale_coverage,
        })

    missing = collections.Counter(
        value for _, value in occurrences
        if value not in source and not language_independent(value)
    )
    examples = []
    for value, count in missing.most_common(20):
        page = next(page for page, candidate in occurrences if candidate == value)
        examples.append({"page": page, "count": count, "text": value[:180]})

    customer_occurrences = [
        value for _, value in occurrences if not language_independent(value)
    ]
    customer_distinct = set(customer_occurrences)
    language_coverage = {}
    for code in locale_codes:
        untranslated = {
            value for value in customer_distinct
            if value not in locales[code] or locales[code][value] == value
        }
        translated_distinct = {
            value for value in customer_distinct
            if value in locales[code] and locales[code][value] != value
        }
        language_coverage[code] = {
            "translatedOccurrenceCount": sum(
                1 for value in customer_occurrences
                if value in locales[code] and locales[code][value] != value
            ),
            "occurrenceCount": len(customer_occurrences),
            "translatedDistinctCount": len(translated_distinct),
            "distinctStringCount": len(customer_distinct),
            "untranslatedDistinctCount": len(untranslated),
            "untranslatedExamples": sorted(untranslated)[:500],
            "untranslatedOccurrenceCount": sum(
                1 for value in customer_occurrences
                if value not in locales[code] or locales[code][value] == value
            ),
            "coveragePercent": round(
                100 * len(translated_distinct) / max(1, len(customer_distinct)),
                1,
            ),
        }
    exact_missing = [
        {
            "text": value,
            "occurrenceCount": details["occurrenceCount"],
            "missingLanguages": [
                code for code in locale_codes
                if value not in locales[code] or locales[code][value] == value
            ],
            "pages": [
                {"page": page, "occurrenceCount": count}
                for page, count in sorted(details["pages"].items())
            ],
        }
        for value, details in sorted(
            all_strings.items(),
            key=lambda item: (-item[1]["occurrenceCount"], item[0]),
        )
        if any(
            value not in locales[code] or locales[code][value] == value
            for code in locale_codes
        )
    ]
    hilda_strings = hilda_customer_strings()
    dynamic_strings = dynamic_customer_strings() | hilda_strings
    hilda_locale_coverage = {}
    for code in ("en", *locale_codes):
        locale = source if code == "en" else locales[code]
        untranslated = sorted(
            value for value in hilda_strings
            if value not in locale
            or not isinstance(locale[value], str)
            or not locale[value].strip()
            or (code != "en" and locale[value] == value)
        )
        hilda_locale_coverage[code] = {
            "translatedStringCount": len(hilda_strings) - len(untranslated),
            "stringCount": len(hilda_strings),
            "missingStrings": untranslated,
        }
    dynamic_missing = [
        {
            "text": value,
            "missingLanguages": [
                code for code in locale_codes
                if value not in locales[code] or locales[code][value] == value
            ],
        }
        for value in sorted(dynamic_strings)
        if any(
            value not in locales[code] or locales[code][value] == value
            for code in locale_codes
        )
    ]

    print(json.dumps({
        "catalogCoverage": catalog_coverage,
        "pageCount": len(pages),
        "occurrenceCount": len(occurrences),
        "distinctStringCount": len(set(value for _, value in occurrences)),
        "indexedOccurrenceCount": sum(1 for _, value in occurrences if value in source),
        "indexedDistinctCount": len({
            value for _, value in occurrences if value in source
        }),
        "unindexedDistinctCount": len(missing),
        "unindexedOccurrenceCount": sum(missing.values()),
        "pageCoverage": page_coverage,
        "languageCoverage": language_coverage,
        "missingStrings": exact_missing,
        "dynamicMissingStrings": dynamic_missing,
        "hildaLocaleCoverage": hilda_locale_coverage,
        "examples": examples,
    }))


if __name__ == "__main__":
    main()
