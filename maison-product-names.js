/* Maison Tenacious customer-facing product naming layer.
   Keeps supplier/cart/order identifiers unchanged; only presentation text is replaced. */
(function () {
  "use strict";
  const names = {
  "Embroidered Premium Sherpa Blanket": "The Serein — Embroidered Throw",
  "Sherpa Blanket": "The Serein — Embroidered Throw",
  "Laptop Sleeve": "The Folio — Protective Sleeve",
  "All-Over Print Recycled Unisex Hoodie": "The Aurelian — Recycled Hoodie",
  "Unisex Oversized Tie-Dye T-Shirt": "The Chromatique — Oversized Tee",
  "All-Over-Print Neck Gaiter": "The Veil — Convertible Gaiter",
  "Unisex Urban Sweatpants": "The Continuance — Fleece Trouser",
  "Organic Ribbed Beanie": "The Ruelle — Ribbed Beanie",
  "All-Over Print Large Tote Bag": "The Vesper — Signature Carryall",
  "Large Tote Bag": "The Vesper — Signature Carryall",
  "Travel Mug with Handle": "The Passage — Travel Vessel",
  "Women's Columbia Fleece Vest": "The Altitude — Fleece Gilet",
  "Unisex Organic Raglan Sweatshirt": "The Héritage — Organic Sweatshirt",
  "Round Mouse Pad": "The Meridian — Circular Desk Mat",
  "Toddler Pullover Fleece Hoodie": "The Petit Atelier — Fleece Hoodie",
  "Women's Pajama Shorts": "The Nocturne — Lounge Short",
  "Youth Cotton Crew Neck T-Shirt": "The Petite Form — Cotton Tee",
  "Classic Dad Hat": "The Insignia — Cotton Cap",
  "Snap Case": "The Étoile — Signature Case",
  "Recycled Long Sleeve Crop Top": "The Forme — Sculpted Crop",
  "Recycled High-Waisted Bikini": "The Néréide — High-Waist Bikini",
  "Men's Rash Guard": "The Tidal — Men's Swim Layer",
  "Women's Rash Guard": "The Selene — Women's Swim Layer",
  "White Glossy Mug": "The Stillpoint — Ceramic Cup",
  "All-Over Print Recycled Long Sleeve Crop Top": "The Forme — Sculpted Crop",
  "All-Over Print Women's Pajama Shorts": "The Nocturne — Lounge Short",
  "All-Over Print Youth Cotton Crew Neck T-Shirt": "The Petite Form — Cotton Tee",
  "All-Over Print Recycled High-Waisted Bikini": "The Néréide — High-Waist Bikini",
  "Snap Case for iPhone": "The Étoile — Signature Case",
  "All-Over Print Men's Rash Guard": "The Tidal — Men's Swim Layer",
  "All-Over Print Neck Gaiter": "The Veil — Convertible Gaiter",
  "Travel Mug with a Handle": "The Passage — Travel Vessel",
  "All-Over Print Women's Rash Guard": "The Selene — Women's Swim Layer",
  "All-Over Print Large Tote Bag w/ Pocket": "The Vesper — Signature Carryall"
};
  function displayName(source) {
    const key = String(source || "").trim();
    return names[key] || key;
  }
  const existingMaisonNames = window.MaisonProductNames || {};
  window.MaisonProductNames = Object.freeze({
    displayName,
    displayText: typeof existingMaisonNames.displayText === "function"
      ? existingMaisonNames.displayText
      : function (value) { return String(value || ""); },
    count: 22
  });
  function applyProductPageName() {
    const candidates = document.querySelectorAll(".product-info h1, .product-info h1 a, h1.product-title");
    candidates.forEach(function (node) {
      const current = node.textContent.trim();
      const next = displayName(current);
      if (next !== current) node.textContent = next;
    });
    const title = document.querySelector("title");
    if (title) {
      const current = title.textContent;
      for (const [source, target] of Object.entries(names)) {
        if (current.includes(source)) {
          title.textContent = current.replace(source, target).replace(/\s*\|\s*@Tenacious/i, " | Maison Tenacious");
          break;
        }
      }
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyProductPageName, { once: true });
  } else {
    applyProductPageName();
  }
})();