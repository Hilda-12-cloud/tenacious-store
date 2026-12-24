(function () {
  "use strict";
  const API = "https://tenacious-payments.hildaocran3.workers.dev";
  const SESSION = "tenaciousCustomerSession";
  const $ = id => document.getElementById(id);
  const names = {
    "Embroidered Premium Sherpa Blanket":"The Serein — Embroidered Throw",
    "Laptop Sleeve":"The Folio — Protective Sleeve",
    "All-Over Print Recycled Unisex Hoodie":"The Aurelian — Recycled Hoodie",
    "Unisex Oversized Tie-Dye T-Shirt":"The Chromatique — Oversized Tee",
    "All-Over-Print Neck Gaiter":"The Veil — Convertible Gaiter",
    "Unisex Urban Sweatpants":"The Continuance — Fleece Trouser",
    "Organic Ribbed Beanie":"The Ruelle — Ribbed Beanie",
    "All-Over Print Large Tote Bag":"The Vesper — Signature Carryall",
    "Travel Mug with Handle":"The Passage — Travel Vessel",
    "Women's Columbia Fleece Vest":"The Altitude — Fleece Gilet",
    "Unisex Organic Raglan Sweatshirt":"The Héritage — Organic Sweatshirt",
    "Round Mouse Pad":"The Meridian — Circular Desk Mat",
    "Toddler Pullover Fleece Hoodie":"The Petit Atelier — Fleece Hoodie",
    "Women's Pajama Shorts":"The Nocturne — Lounge Short",
    "Youth Cotton Crew Neck T-Shirt":"The Petite Form — Cotton Tee",
    "Classic Dad Hat":"The Insignia — Cotton Cap",
    "Snap Case":"The Étoile — Signature Case",
    "Recycled Long Sleeve Crop Top":"The Forme — Sculpted Crop",
    "Recycled High-Waisted Bikini":"The Néréide — High-Waist Bikini",
    "Men's Rash Guard":"The Tidal — Men's Swim Layer",
    "Women's Rash Guard":"The Selene — Women's Swim Layer",
    "White Glossy Mug":"The Stillpoint — Ceramic Cup"
  };
  const productLinks = {
    "All-Over Print Recycled Unisex Hoodie":"hoodie.html",
    "Unisex Oversized Tie-Dye T-Shirt":"tie-dye-t-shirt.html",
    "All-Over Print Recycled Long Sleeve Crop Top":"all-over-print-recycled-long-sleeve-crop-top.html",
    "Women's Pajama Shorts":"all-over-print-womens-pajama-shorts.html",
    "Youth Cotton Crew Neck T-Shirt":"all-over-print-youth-cotton-crew-neck-t-shirt.html",
    "Unisex Organic Raglan Sweatshirt":"unisex-organic-raglan-sweatshirt.html",
    "Unisex Urban Sweatpants":"urban-sweatpants.html",
    "Men's Rash Guard":"mens-rash-guard.html",
    "Women's Rash Guard":"womens-rash-guard.html",
    "All-Over Print Large Tote Bag":"all-over-print-large-tote-bag.html",
    "Laptop Sleeve":"laptop-sleeve.html",
    "Organic Ribbed Beanie":"organic-ribbed-beanie.html",
    "Classic Dad Hat":"classic-dad-hat.html",
    "Snap Case":"iphone-snap-case.html",
    "All-Over-Print Neck Gaiter":"neck-gaiter.html",
    "Recycled High-Waisted Bikini":"high-waisted-bikini.html",
    "Women's Columbia Fleece Vest":"womens-columbia-fleece-vest.html",
    "Embroidered Premium Sherpa Blanket":"blanket.html",
    "White Glossy Mug":"white-glossy-mug.html",
    "Travel Mug with Handle":"travel-mug-with-a-handle.html",
    "Round Mouse Pad":"round-mouse-pad.html",
    "Toddler Pullover Fleece Hoodie":"toddler-pullover-fleece-hoodie.html"
  };
  function token(){try{return sessionStorage.getItem(SESSION)||"";}catch(_){return "";}}
  function headers(){return {"Content-Type":"application/json","Authorization":"Bearer "+token()};}
  async function api(path, options){
    const response=await fetch(API+path,Object.assign({headers:headers(),cache:"no-store"},options||{}));
    const parsed=await response.json().catch(()=>({}));
    const data=parsed&&parsed.data&&typeof parsed.data==="object"?parsed.data:parsed;
    if(!response.ok) throw new Error(data.message||data.error||("Request failed ("+response.status+")"));
    return data;
  }
  function status(id,message){$(id).textContent=message||"";}
  function addBubble(role,message){const node=document.createElement("div");node.className="bubble "+role;node.textContent=message; $("chat-log").appendChild(node);$("chat-log").scrollTop=$("chat-log").scrollHeight;}
  function money(min,max,currency){const fmt=n=>new Intl.NumberFormat(undefined,{style:"currency",currency:currency||"USD",maximumFractionDigits:2}).format(Number(n||0)/100);return min===max?fmt(min):fmt(min)+" – "+fmt(max);}
  function renderProducts(target,products){
    target.replaceChildren();
    (products||[]).forEach(item=>{
      const card=document.createElement("div");card.className="result";
      const rawName=item.product_name||item.name||"Maison catalogue selection";
      const displayName=names[rawName]||rawName;
      const href=item.href||productLinks[rawName]||productLinks[displayName];
      const title=document.createElement(href?"a":"strong");title.textContent=displayName;
      if(href&&/^[a-z0-9-]+\\.html$/.test(href)){title.href=href;title.setAttribute("aria-label","View "+displayName);title.className="product-result-link";}
      const small=document.createElement("small");
      const min=item.min_price_minor??(item.price_range&&item.price_range.min_minor);
      const max=item.max_price_minor??(item.price_range&&item.price_range.max_minor);
      const currency=item.currency||(item.price_range&&item.price_range.currency)||"USD";
      small.textContent=(min!==undefined&&max!==undefined?money(min,max,currency):"Catalogue selection")+(Array.isArray(item.variants)?" · "+item.variants.length+" listed variants":(typeof item.variants==="number"?" · "+item.variants+" listed variants":""));
      card.append(title,small);
      if(item.facts){const detail=document.createElement("p");detail.className="result-facts";detail.textContent=item.facts;card.appendChild(detail);}
      target.appendChild(card);
    });
    if(!products||!products.length){const p=document.createElement("p");p.className="sub";p.textContent="No clear catalogue matches yet. Try another category or tell the Concierge a little more.";target.appendChild(p);}
  }
  function selectedCategories(){return Array.from($("categories").querySelectorAll("input[name=categories]:checked")).map(o=>o.value);}
  function currentPreferences(){
    const sizes={};$("sizes").value.split(",").forEach(part=>{const pair=part.split(":");if(pair.length>1&&pair[0].trim())sizes[pair[0].trim().toLowerCase()]=pair.slice(1).join(":").trim();});
    return {
      preferred_categories:selectedCategories(),
      preferred_colours:$("colours").value.split(",").map(x=>x.trim()).filter(Boolean),
      usual_sizes:sizes,
      style_notes:$("notes").value,
      budget_min_minor:$("budget-min").value===""?null:Math.round(Number($("budget-min").value)*100),
      budget_max_minor:$("budget-max").value===""?null:Math.round(Number($("budget-max").value)*100),
      currency:$("currency").value
    };
  }
  async function askConcierge(message, requestType){
    if(window.MAISON_PREVIEW_DEMO){
      const response=await fetch("https://tenacious-concierge-preview.hildaocran3.workers.dev/recommend",{
        method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",
        body:JSON.stringify({message,request_type:requestType,preferences:currentPreferences()})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||data.error||("Concierge request failed ("+response.status+")"));
      return data;
    }
    return api("/customer/concierge/ask",{method:"POST",body:JSON.stringify({message,request_type:requestType})});
  }
  async function loadProfile(){
    const data=await api("/customer/style-mirror");
    const p=data.profile||{};
    Array.from($("categories").querySelectorAll("input[name=categories]")).forEach(o=>o.checked=(p.preferred_categories||[]).includes(o.value));
    $("colours").value=(p.preferred_colours||[]).join(", ");
    $("currency").value=(p.budget&&p.budget.currency)||"USD";
    $("budget-min").value=p.budget&&p.budget.min_minor!=null?(p.budget.min_minor/100):"";
    $("budget-max").value=p.budget&&p.budget.max_minor!=null?(p.budget.max_minor/100):"";
    $("sizes").value=Object.entries(p.usual_sizes||{}).map(([k,v])=>k+": "+v).join(", ");
    $("notes").value=p.style_notes||"";
  }
  $("preferences-form").addEventListener("submit",async event=>{
    event.preventDefault();status("profile-status","Saving your preferences…");
    try{
      const sizes={};$("sizes").value.split(",").forEach(part=>{const pair=part.split(":");if(pair.length>1&&pair[0].trim())sizes[pair[0].trim().toLowerCase()]=pair.slice(1).join(":").trim();});
      const min=$("budget-min").value===""?null:Math.round(Number($("budget-min").value)*100);
      const max=$("budget-max").value===""?null:Math.round(Number($("budget-max").value)*100);
      if(min!==null&&min<0||max!==null&&max<0){status("profile-status","Budget amounts cannot be negative.");return;}
      if(min!==null&&max!==null&&min>max){status("profile-status","Your maximum budget must be at least your minimum budget.");return;}
      const data=await api("/customer/style-mirror",{method:"PATCH",body:JSON.stringify({preferred_categories:selectedCategories(),preferred_colours:$("colours").value.split(",").map(x=>x.trim()).filter(Boolean),usual_sizes:sizes,style_notes:$("notes").value,budget_min_minor:min,budget_max_minor:max,currency:$("currency").value})});
      status("profile-status",data.notice||"Your preferences have been saved.");
    }catch(error){status("profile-status",error.message);}
  });
  $("clear-preferences").addEventListener("click",async()=>{
    status("profile-status","Clearing your preferences…");
    try{await api("/customer/style-mirror",{method:"PATCH",body:JSON.stringify({preferred_categories:[],preferred_colours:[],usual_sizes:{},style_notes:"",budget_min_minor:null,budget_max_minor:null,currency:$("currency").value})});$("preferences-form").reset();status("profile-status","Your saved preferences have been cleared.");}
    catch(error){status("profile-status",error.message);}
  });
  $("build-wardrobe").addEventListener("click",async()=>{
    status("wardrobe-status","Curating a catalogue edit…");
    try{const data=await api("/customer/wardrobe-architect?category="+encodeURIComponent($("wardrobe-category").value));const w=data.wardrobe||{};renderProducts($("wardrobe-results"),(w.products||[]).map(p=>({name:p.name,price_range:p.price_range,variants:p.available_variants})));status("wardrobe-status",w.note||"Your catalogue edit is ready.");}
    catch(error){status("wardrobe-status",error.message);}
  });
  $("concierge-form").addEventListener("submit",async event=>{
    event.preventDefault();const message=$("message").value.trim();if(message.length<3)return;
    addBubble("user",message);$("message").value="";$("ask-concierge").disabled=true;status("chat-status","Your Concierge is considering the request…");$("recommendations").replaceChildren();
    try{const data=await api("/customer/concierge/ask",{method:"POST",body:JSON.stringify({message,request_type:$("request-type").value})});addBubble("assistant",data.answer||"I’m here to help you explore the Maison.");renderProducts($("recommendations"),data.recommendations||[]);if(data.follow_up_question)addBubble("assistant",data.follow_up_question);status("chat-status",data.note|| (String(data.basis||"").startsWith("preview_")?"AI-assisted preview using a sample catalogue. Live availability is not confirmed.":"Recommendations are based on the active Maison catalogue."));}
    catch(error){status("chat-status",error.message);addBubble("assistant","I couldn’t complete that request just now. Please try again shortly.");}
    finally{$("ask-concierge").disabled=false;}
  });
  $("clear-chat").addEventListener("click",async()=>{
    try{await api("/customer/concierge/history",{method:"DELETE"});$("chat-log").replaceChildren();$("recommendations").replaceChildren();addBubble("assistant","Your Concierge conversation has been cleared.");status("chat-status","Conversation cleared.");}
    catch(error){status("chat-status",error.message);}
  });
  async function start(){
    if(!token()){location.href="account.html?return=personal-concierge.html";return;}
    try{await loadProfile();status("profile-status","Your private Style Mirror is ready.");}
    catch(error){status("profile-status",error.message);}
  }
  start();
})();