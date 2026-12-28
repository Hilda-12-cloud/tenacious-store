(function(){
"use strict";
const $=id=>document.getElementById(id);
const form=$("preferences-form"),chat=$("concierge-form"),log=$("chat-log");
const catalogue={
 apparel:["The Aurelian — Recycled Hoodie","The Chromatique — Oversized Tee","The Continuance — Fleece Trouser"],
 accessories:["The Vesper — Signature Carryall","The Insignia — Cotton Cap","The Folio — Protective Sleeve"],
 home:["The Serein — Embroidered Throw","The Meridian — Circular Desk Mat","The Stillpoint — Ceramic Cup"],
 lifestyle:["The Passage — Travel Vessel","The Ruelle — Ribbed Beanie","The Altitude — Fleece Gilet"]
};
function status(id,msg){const n=$(id);if(n)n.textContent=msg;}
function bubble(role,msg){const n=document.createElement("div");n.className="bubble "+role;n.textContent=msg;log.appendChild(n);log.scrollTop=log.scrollHeight;}
form?.addEventListener("submit",e=>{e.preventDefault();status("profile-status","Your preferences are saved for this preview session only. No account or production data has been changed.");});
$("clear-preferences")?.addEventListener("click",()=>{form?.reset();status("profile-status","Preview preferences cleared.");});
$("build-wardrobe")?.addEventListener("click",()=>{
 const category=$("wardrobe-category")?.value||"apparel",host=$("wardrobe-results");if(!host)return;
 host.replaceChildren();(catalogue[category]||catalogue.apparel).forEach(name=>{const card=document.createElement("div");card.className="result";const title=document.createElement("strong");title.textContent=name;const small=document.createElement("small");small.textContent="Illustrative Maison catalogue selection · preview only";card.append(title,small);host.appendChild(card);});
 status("wardrobe-status","A sample edit has been prepared. Product availability and prices are not live in this preview.");
});
chat?.addEventListener("submit",e=>{
 e.preventDefault();const message=$("message")?.value.trim();if(!message)return;
 bubble("user",message);$("message").value="";
 const lower=message.toLowerCase();let reply="I can help you explore the Maison, understand the four rooms, and consider pieces from the catalogue. Tell me what you have in mind.";
 if(lower.includes("order")||lower.includes("track"))reply="I can guide you to Orders & tracking in the private preview. Shipment stages shown there are illustrative samples, not live carrier events.";
 else if(lower.includes("gift"))reply="For a thoughtful gift, consider the recipient’s daily rituals, preferred colours and the occasion. I can help narrow the Maison catalogue by category.";
 else if(lower.includes("house")||lower.includes("room"))reply="The Maison House has four rooms: Winter Silk, Two-Moon Night, Orbit and Phoenix Room. Each offers a different way to discover the collection.";
 else if(lower.includes("passport"))reply="Your Maison Passport is the personal record of your Maison journey, achievements and milestones. Open the Passport section in the main preview to explore the concept.";
 bubble("assistant","Hilda · Maison Concierge (preview): "+reply);
 status("chat-status","Sample response generated locally. This is not a live AI conversation.");
});
$("clear-chat")?.addEventListener("click",()=>{if(log){log.replaceChildren();bubble("assistant","Welcome. I’m Hilda, your Maison Concierge preview. How may I help you explore the Maison?");}status("chat-status","This preview conversation has been cleared.");});
})();