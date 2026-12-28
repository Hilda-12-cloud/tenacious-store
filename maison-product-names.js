/* Maison Tenacious approved customer-facing product naming layer.
   Presentation only: supplier names, product IDs, variants, SKUs and order payloads remain unchanged. */
(function () {
  "use strict";
  const names = {
  "All-Over Print Large Tote Bag w/ Pocket": "The Vesper — Signature Carryall",
  "All-Over Print Large Tote Bag": "The Vesper — Signature Carryall",
  "Large Tote Bag": "The Vesper — Signature Carryall",
  "All-Over Print Recycled Long Sleeve Crop Top": "The Forme — Sculpted Crop",
  "Recycled Long Sleeve Crop Top": "The Forme — Sculpted Crop",
  "All-Over Print Women's Pajama Shorts": "The Nocturne — Lounge Short",
  "All-Over Print Women’s Pajama Shorts": "The Nocturne — Lounge Short",
  "Women's Pajama Shorts": "The Nocturne — Lounge Short",
  "All-Over Print Youth Cotton Crew Neck T-Shirt": "The Petite Form — Cotton Tee",
  "Youth Cotton Crew Neck T-Shirt": "The Petite Form — Cotton Tee",
  "Embroidered Premium Sherpa Blanket": "The Serein — Embroidered Throw",
  "Sherpa Blanket": "The Serein — Embroidered Throw",
  "Classic Dad Hat": "The Insignia — Cotton Cap",
  "All-Over Print Recycled High-Waisted Bikini": "The Néréide — High-Waist Bikini",
  "Recycled High-Waisted Bikini": "The Néréide — High-Waist Bikini",
  "All-Over Print Recycled Unisex Hoodie": "The Aurelian — Recycled Hoodie",
  "Snap Case for iPhone": "The Étoile — Signature Case",
  "Snap Case": "The Étoile — Signature Case",
  "Laptop Sleeve": "The Folio — Protective Sleeve",
  "All-Over Print Men's Rash Guard": "The Tidal — Men's Swim Layer",
  "All-Over Print Men’s Rash Guard": "The Tidal — Men's Swim Layer",
  "Men's Rash Guard": "The Tidal — Men's Swim Layer",
  "All-Over Print Neck Gaiter": "The Veil — Convertible Gaiter",
  "All-Over-Print Neck Gaiter": "The Veil — Convertible Gaiter",
  "Organic Ribbed Beanie": "The Ruelle — Ribbed Beanie",
  "Round Mouse Pad": "The Meridian — Circular Desk Mat",
  "Unisex Oversized Tie-Dye T-Shirt": "The Chromatique — Oversized Tee",
  "Toddler Pullover Fleece Hoodie": "The Petit Atelier — Fleece Hoodie",
  "Travel Mug with a Handle": "The Passage — Travel Vessel",
  "Travel Mug with Handle": "The Passage — Travel Vessel",
  "Unisex Organic Raglan Sweatshirt": "The Héritage — Organic Sweatshirt",
  "Unisex Urban Sweatpants": "The Continuance — Fleece Trouser",
  "White Glossy Mug": "The Stillpoint — Ceramic Cup",
  "Women's Columbia Fleece Vest": "The Altitude — Fleece Gilet",
  "Women’s Columbia Fleece Vest": "The Altitude — Fleece Gilet",
  "All-Over Print Women's Rash Guard": "The Selene — Women's Swim Layer",
  "All-Over Print Women’s Rash Guard": "The Selene — Women's Swim Layer",
  "Women's Rash Guard": "The Selene — Women's Swim Layer"
};
  function displayName(source) { const key=String(source||"").trim(); return names[key]||key; }
  const aliases=Object.entries(names).sort((a,b)=>b[0].length-a[0].length);
  function displayText(value) {
    let result=String(value||"");
    aliases.forEach(function(entry){
      const escaped=entry[0].replace(/[.*+?^${}()|[\\]\\]/g,"\\$&").replace(/[’']/g,"[’']");
      const pattern=new RegExp("(^|[^\\p{L}\\p{N}])(?:(?:the|our|a|an)\\s+)?" + escaped + "(?=$|[^\\p{L}\\p{N}])","giu");
      result=result.replace(pattern,function(_,prefix){return prefix+entry[1];});
    });
    return result;
  }
  window.MaisonProductNames=Object.freeze({displayName,displayText,count:22});
  function applyProductPageName(){
    document.querySelectorAll(".product-info h1,.product-info h1 a,h1.product-title").forEach(function(node){const next=displayName(node.textContent);if(next!==node.textContent.trim())node.textContent=next;});
    const title=document.querySelector("title");if(title)title.textContent=displayText(title.textContent).replace(/\\s*\\|\\s*@Tenacious/i," | Maison Tenacious");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",applyProductPageName,{once:true});else applyProductPageName();
})();