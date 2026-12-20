(function () {
  "use strict";
  const API = "https://tenacious-payments.hildaocran3.workers.dev";
  const SESSION_KEY = "tenaciousCustomerSession";
  const nav = document.querySelector(".account-tabs");
  const host = document.getElementById("account-content");
  const status = document.getElementById("dashboard-status");
  if (!nav || !host) return;

  const modules = [
    ["growth", "Growth & Passport"],
    ["style", "Style & Wardrobe"],
    ["archive", "Maison Archive"],
    ["keepsakes", "Keepsakes & Discovery"],
    ["concierge", "Personal Concierge"],
    ["gifting", "Gifting"],
    ["journal", "Atelier Journal"],
    ["membership", "Membership & Access"],
    ["memory", "Maison Memory"],
    ["settings", "Preferences & Addresses"],
    ["beforecare", "Product Before-Care"]
  ];

  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined && value !== null) node.textContent = String(value);
    return node;
  };
  const token = () => sessionStorage.getItem(SESSION_KEY) || "";
  const safeDate = value => value ? new Intl.DateTimeFormat(undefined, {dateStyle:"medium"}).format(new Date(value)) : "—";
  const money = (minor, currency) => {
    if (minor === null || minor === undefined) return "—";
    const amount = Number(minor) / 100;
    try { return new Intl.NumberFormat(undefined,{style:"currency",currency:currency || "GHS"}).format(amount); }
    catch { return amount.toFixed(2) + " " + (currency || ""); }
  };
  async function api(path, options) {
    if (location.hostname.endsWith(".pages.dev")) throw new Error("Staging account actions are paused until a separate staging backend is connected. Production customer data is protected.");
    const response = await fetch(API + path, Object.assign({}, options || {}, {
      headers: Object.assign({}, options && options.headers || {}, {Authorization:"Bearer " + token()})
    }));
    let body = {};
    try { body = await response.json(); } catch {}
    if (!response.ok) throw new Error(body.error || body.message || "The request could not be completed.");
    return body.data && typeof body.data === "object" ? body.data : body;
  }
  function setStatus(message, kind) {
    if (!status) return;
    status.textContent = message || "";
    status.className = "status" + (kind ? " " + kind : "");
  }
  function section(title, subtitle) {
    const p = el("section","panel");
    p.append(el("p","eyebrow","Maison services"),el("h2","",title));
    if (subtitle) p.append(el("p","muted",subtitle));
    return p;
  }
  function card(parent, title, description) {
    const c = el("section","growth-card");
    c.append(el("h3","",title));
    if (description) c.append(el("p","growth-muted",description));
    parent.append(c);
    return c;
  }
  function showData(parent, data) {
    const wrap = el("div","feature-data");
    function add(value, depth) {
      if (value === null || value === undefined || value === "") return el("span","growth-muted","—");
      if (Array.isArray(value)) {
        const list = el("ul","feature-list");
        if (!value.length) list.append(el("li","growth-muted","Nothing recorded yet."));
        value.forEach(v => { const li=el("li"); li.append(add(v,depth+1)); list.append(li); });
        return list;
      }
      if (typeof value === "object") {
        const box = el("div","feature-object");
        Object.entries(value).forEach(([k,v]) => {
          const row=el("div","feature-row");
          row.append(el("span","feature-key",k.replace(/_/g," ")),add(v,depth+1));
          box.append(row);
        });
        return box;
      }
      return el("span","",typeof value==="boolean"?(value?"Yes":"No"):String(value));
    }
    wrap.append(add(data,0));
    parent.append(wrap);
  }
  function makeForm(parent, fields, submitText, handler) {
    const form=el("form","feature-form");
    const controls={};
    fields.forEach(f=>{
      const label=el("label","",f.label);
      let input;
      if(f.type==="textarea") input=el("textarea");
      else if(f.type==="select") {
        input=el("select");
        (f.options||[]).forEach(o=>{const op=el("option","",o.label);op.value=o.value;input.append(op);});
      } else { input=el("input"); input.type=f.type||"text"; }
      input.name=f.name;
      if(f.required) input.required=true;
      if(f.placeholder) input.placeholder=f.placeholder;
      if(f.maxLength) input.maxLength=f.maxLength;
      if(f.value!==undefined) input.value=f.value;
      if(f.type==="checkbox") input.checked=!!f.value;
      label.append(input); form.append(label); controls[f.name]=input;
    });
    const button=el("button","button growth-save",submitText);button.type="submit";
    const note=el("p","growth-muted");note.setAttribute("role","status");
    form.append(button,note);
    form.addEventListener("submit",async e=>{
      e.preventDefault();button.disabled=true;note.textContent="Saving…";
      try { await handler(controls,note); }
      catch(err){note.textContent=err.message||"This action could not be completed.";}
      finally{button.disabled=false;}
    });
    parent.append(form);
    return controls;
  }
  async function loadMany(paths) {
    const results=await Promise.allSettled(paths.map(p=>api(p)));
    return results.map((r,i)=>({path:paths[i],ok:r.status==="fulfilled",data:r.status==="fulfilled"?r.value:null,error:r.status==="rejected"?r.reason.message:""}));
  }
  function renderResults(parent, results) {
    results.forEach(r=>{
      const c=card(parent,r.path.replace("/customer/","").replace(/\//g," · "));
      if(r.ok) showData(c,r.data);
      else c.append(el("p","status error",r.error));
    });
  }
  function post(path, body, method) {
    return api(path,{method:method||"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  }

  async function growthView() {
    const p=section("Growth, achievements & Maison Passport","Your verified progress, milestones and optional public leaderboard profile.");
    const data=await loadMany(["/customer/growth","/customer/achievements","/customer/passport","/customer/growth-profile","/customer/leaderboard","/customer/loyalty"]);
    renderResults(p,data);
    const c=card(p,"Leaderboard privacy","Participation is optional. Only your chosen alias and points are shown.");
    makeForm(c,[
      {name:"display_alias",label:"Public display alias",maxLength:24,placeholder:"2–24 characters"},
      {name:"leaderboard_opt_in",label:"Join the public leaderboard",type:"checkbox",value:false}
    ],"Save leaderboard settings",async (v,n)=>{
      await post("/customer/growth-profile",{display_alias:v.display_alias.value.trim()||null,leaderboard_opt_in:v.leaderboard_opt_in.checked},"PATCH");
      n.textContent="Settings saved.";
    });
    return p;
  }
  async function styleView() {
    const p=section("Style Mirror & Wardrobe Architect","Save preferences to help Hilda make more relevant recommendations. These preferences never change prices or checkout totals.");
    renderResults(p,await loadMany(["/customer/style-mirror","/customer/before-care/fit-confidence","/customer/wardrobe-architect?category=apparel"]));
    const c=card(p,"Update your Style Mirror");
    makeForm(c,[
      {name:"preferred_categories",label:"Categories (comma-separated)",placeholder:"apparel, accessories, home, lifestyle"},
      {name:"preferred_colours",label:"Preferred colours (comma-separated)"},
      {name:"usual_sizes",label:"Usual sizes (e.g. apparel:M, footwear:40)"},
      {name:"style_notes",label:"Style notes",type:"textarea",maxLength:500},
      {name:"currency",label:"Preference currency",type:"select",options:["GHS","USD","GBP","EUR"].map(x=>({label:x,value:x})),value:"GHS"},
      {name:"budget_min",label:"Minimum budget (major currency units)",type:"number"},
      {name:"budget_max",label:"Maximum budget (major currency units)",type:"number"}
    ],"Save style preferences",async(v,n)=>{
      const sizes={};v.usual_sizes.value.split(",").forEach(x=>{const a=x.split(":");if(a.length===2)sizes[a[0].trim()]=a[1].trim();});
      const currency=v.currency.value;
      await post("/customer/style-mirror",{preferred_categories:v.preferred_categories.value.split(",").map(x=>x.trim()).filter(Boolean),preferred_colours:v.preferred_colours.value.split(",").map(x=>x.trim()).filter(Boolean),usual_sizes:sizes,style_notes:v.style_notes.value,currency,budget_min_minor:v.budget_min.value?Math.round(Number(v.budget_min.value)*100):null,budget_max_minor:v.budget_max.value?Math.round(Number(v.budget_max.value)*100):null},"PATCH");
      n.textContent="Style preferences saved.";
    });
    return p;
  }
  async function archiveView() {
    const p=section("Maison Archive & Aftercare","A private record of eligible purchases, gifts, fulfilment and shipment updates.");
    const results=await loadMany(["/customer/maison-archive","/customer/arrival-ritual","/customer/aftercare/orders","/customer/orders"]);
    renderResults(p,results);
    const ordersResult=results.find(x=>x.path==="/customer/orders"&&x.ok);
    if(ordersResult&&Array.isArray(ordersResult.data.orders)){
      const c=card(p,"Invoices & receipts","Invoices are available for paid orders.");
      ordersResult.data.orders.filter(o=>["paid","fulfilling","fulfilled"].includes(o.status)).forEach(o=>{
        const row=el("div","growth-row");row.append(el("span","",o.order_ref+" · "+o.status));
        const link=el("button","text-button","Open invoice");
        link.addEventListener("click",async()=>{
          try{
            if(location.hostname.endsWith(".pages.dev")) throw new Error("Staging account actions are paused until a separate staging backend is connected.");
            const response=await fetch(API+"/customer/orders/"+encodeURIComponent(o.order_ref)+"/invoice",{headers:{Authorization:"Bearer "+token()}});
            if(!response.ok)throw new Error("Invoice unavailable.");
            const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement("a");
            link.href=url;link.target="_blank";link.rel="noopener noreferrer";document.body.append(link);link.click();link.remove();
            window.setTimeout(()=>URL.revokeObjectURL(url),60000);
          }catch(e){setStatus(e.message,"error");}
        });
        row.append(link);c.append(row);
      });
    }
    return p;
  }
  async function keepsakesView() {
    const p=section("Time Capsules & Discovery Passport","Save a message for a future date and keep a record of the Maison experiences you explore. Discovery records do not award loyalty points.");
    const results=await loadMany(["/customer/time-capsules","/customer/discovery-passport"]);
    renderResults(p,results);
    const capsuleResult=results.find(x=>x.path==="/customer/time-capsules"&&x.ok);
    if(capsuleResult&&Array.isArray(capsuleResult.data.capsules)){
      const c=card(p,"Your sealed messages");
      capsuleResult.data.capsules.forEach(item=>{
        const row=el("div","growth-row");row.append(el("span","",item.title+" · opens "+safeDate(item.open_at)+" · "+item.status));
        if(item.status==="sealed"&&item.ready_to_open){
          const open=el("button","text-button","Open capsule");
          open.addEventListener("click",async()=>{try{const r=await post("/customer/time-capsules/"+encodeURIComponent(item.id)+"/open",{});row.append(el("p","growth-muted",r.capsule&&r.capsule.message||"Capsule opened."));open.remove();}catch(e){setStatus(e.message,"error");}});
          row.append(open);
        } else if(item.status==="sealed"){
          const cancel=el("button","text-button","Cancel capsule");
          cancel.addEventListener("click",async()=>{if(!confirm("Cancel this sealed capsule?"))return;try{await api("/customer/time-capsules/"+encodeURIComponent(item.id),{method:"DELETE"});row.remove();}catch(e){setStatus(e.message,"error");}});
          row.append(cancel);
        }
        c.append(row);
      });
    }
    const discovery=card(p,"Record a discovery","You can record a journal, collection, category or design-story visit. This does not award points.");
    makeForm(discovery,[{name:"event_type",label:"Discovery type",type:"select",options:["journal_read","collection_explored","category_explored","preview_interest","design_story_read"].map(x=>({label:x.replace(/_/g," "),value:x}))},{name:"reference_key",label:"Page, collection or story reference",maxLength:120}], "Record discovery",async(v,n)=>{await post("/customer/discovery-passport/events",{event_type:v.event_type.value,reference_key:v.reference_key.value});n.textContent="Discovery recorded.";});
    const c=card(p,"Create a time capsule","You can create up to 20 sealed capsules. A capsule can only be opened after its scheduled date.");
    makeForm(c,[
      {name:"title",label:"Capsule title",required:true,maxLength:100},
      {name:"message",label:"Your message",type:"textarea",required:true,maxLength:2000},
      {name:"open_at",label:"Open date and time",type:"datetime-local",required:true}
    ],"Seal time capsule",async(v,n)=>{
      const date=new Date(v.open_at.value);
      if(!v.open_at.value||Number.isNaN(date.getTime()))throw new Error("Choose a valid future date.");
      await post("/customer/time-capsules",{title:v.title.value,message:v.message.value,open_at:date.toISOString()});
      n.textContent="Your capsule has been sealed.";
    });
    return p;
  }
  async function conciergeView() {
    const p=section("Hilda — Personal Shopping Concierge","Ask for product advice, styling ideas or gift suggestions based on the active catalogue and your saved preferences.");
    renderResults(p,await loadMany(["/customer/concierge/profile","/customer/concierge/history","/customer/concierge/requests"]));
    const c=card(p,"Ask Hilda","A daily usage limit applies. Hilda's recommendations are based on verified catalogue information.");
    makeForm(c,[
      {name:"request_type",label:"What can Hilda help with?",type:"select",options:[{label:"Product advice",value:"product_advice"},{label:"Styling",value:"styling"},{label:"Gift advice",value:"gift_advice"}]},
      {name:"message",label:"Your question",type:"textarea",required:true,maxLength:1200,placeholder:"Tell Hilda what you are looking for…"}
    ],"Send to Hilda",async(v,n)=>{
      const result=await post("/customer/concierge/ask",{request_type:v.request_type.value,message:v.message.value});
      n.textContent=result.answer||"Hilda has replied.";
      if(result.recommendations)showData(c,result.recommendations);
    });
    const clear=el("button","text-button","Clear my Concierge conversation");
    clear.addEventListener("click",async()=>{if(!confirm("Clear your saved Concierge conversation?"))return;try{await api("/customer/concierge/history",{method:"DELETE"});setStatus("Concierge history cleared.","success");}catch(e){setStatus(e.message,"error");}});
    c.append(clear);
    const requestCard=card(p,"Contact the Maison team","For an enquiry that needs a human response, use the official support mailbox.");
    requestCard.append(el("p","growth-muted","support@maisontenacious.com"));
    makeForm(requestCard,[
      {name:"request_type",label:"Enquiry type",type:"select",options:["product_advice","styling","gift_advice","order_help","other"].map(x=>({label:x.replace(/_/g," "),value:x}))},
      {name:"message",label:"Your enquiry",type:"textarea",required:true,maxLength:2000}
    ],"Submit enquiry",async(v,n)=>{const result=await post("/customer/concierge/requests",{request_type:v.request_type.value,message:v.message.value});n.textContent="Enquiry recorded: "+result.status;});
    return p;
  }
  async function giftingView() {
    const p=section("Gift Experiences","Record gift presentation details for an eligible paid order, or ask Hilda to draft a message for you to review.");
    renderResults(p,await loadMany(["/customer/gifting/experience","/customer/maison-archive"]));
    const suggest=card(p,"Gift-message studio","AI suggestions are drafts only. Review and edit the message before using it.");
    makeForm(suggest,[
      {name:"recipient_name",label:"Recipient name"},
      {name:"occasion",label:"Occasion",required:true},
      {name:"tone",label:"Tone",type:"select",options:["warm","elegant","playful","heartfelt","formal"].map(x=>({label:x,value:x}))},
      {name:"sentiment",label:"What would you like to express?",type:"textarea",maxLength:300}
    ],"Draft a gift message",async(v,n)=>{
      const r=await post("/customer/gifting/suggest-message",{recipient_name:v.recipient_name.value,occasion:v.occasion.value,tone:v.tone.value,sentiment:v.sentiment.value});
      n.textContent=r.draft||"Draft ready for your review.";
    });
    const record=card(p,"Record gift details","Only paid, fulfilling or fulfilled orders can be linked to a gift experience. One gift record is allowed per order.");
    makeForm(record,[
      {name:"order_ref",label:"Order reference",required:true},
      {name:"recipient_name",label:"Recipient name",required:true,maxLength:120},
      {name:"recipient_email",label:"Recipient email",type:"email"},
      {name:"occasion",label:"Occasion"},
      {name:"gift_message",label:"Gift message",type:"textarea",maxLength:500},
      {name:"gift_wrap",label:"Gift wrap requested",type:"checkbox",value:false},
      {name:"send_anonymously",label:"Send anonymously",type:"checkbox",value:false}
    ],"Save gift details",async(v,n)=>{
      const r=await post("/customer/gifting/experience",{order_ref:v.order_ref.value,recipient_name:v.recipient_name.value,recipient_email:v.recipient_email.value,occasion:v.occasion.value,gift_message:v.gift_message.value,gift_wrap:v.gift_wrap.checked,send_anonymously:v.send_anonymously.checked});
      n.textContent="Gift details saved: "+r.status;
    });
    return p;
  }
  async function journalView() {
    const p=section("Atelier Journal","Explore published Maison stories and design notes.");
    const data=await api("/customer/atelier-journal");
    const entries=Array.isArray(data.entries)?data.entries:[];
    const list=card(p,"Published stories");
    if(!entries.length)list.append(el("p","growth-muted","No published journal entries are available yet."));
    entries.forEach(entry=>{
      const item=el("article","growth-row");
      const info=el("div");info.append(el("strong","",entry.title),el("p","growth-muted",entry.excerpt||""));
      const open=el("button","text-button","Read story");
      open.addEventListener("click",async()=>{
        try{
          const detail=await api("/customer/atelier-journal/"+encodeURIComponent(entry.slug));
          const article=detail.entry||{};
          const view=card(p,article.title||entry.title);
          view.append(el("p","growth-muted",article.body||article.excerpt||""));
          await post("/customer/discovery-passport/events",{event_type:"journal_read",reference_key:entry.slug});
        }catch(e){setStatus(e.message,"error");}
      });
      item.append(info,open);list.append(item);
    });
    return p;
  }
  async function memoryView() {
    const p=section("Maison Memory","You control whether Maison Memory is enabled. Turning it off erases saved preferences and disables occasion reminders.");
    const result=await api("/customer/maison-memory");
    showData(card(p,"Current memory settings"),result);
    makeForm(card(p,"Manage Maison Memory"),[
      {name:"memory_enabled",label:"Enable Maison Memory",type:"checkbox",value:!!result.memory_enabled},
      {name:"occasion_reminders_enabled",label:"Enable occasion reminders",type:"checkbox",value:!!result.occasion_reminders_enabled},
      {name:"preferred_categories",label:"Preferred categories (comma-separated)",value:(result.preferences&&result.preferences.preferred_categories||[]).join(", ")},
      {name:"preferred_colors",label:"Preferred colours (comma-separated)",value:(result.preferences&&result.preferences.preferred_colors||[]).join(", ")},
      {name:"preferred_sizes",label:"Usual sizes (category:size, comma-separated)",value:Object.entries(result.preferences&&result.preferences.preferred_sizes||{}).map(x=>x.join(":")).join(", ")},
      {name:"style_notes",label:"Style notes",type:"textarea",maxLength:500,value:result.preferences&&result.preferences.style_notes||""}
    ],"Save Maison Memory",async(v,n)=>{
      const sizes={};v.preferred_sizes.value.split(",").forEach(x=>{const a=x.split(":");if(a.length===2)sizes[a[0].trim()]=a[1].trim();});
      await post("/customer/maison-memory",{memory_enabled:v.memory_enabled.checked,occasion_reminders_enabled:v.occasion_reminders_enabled.checked,preferences:{preferred_categories:v.preferred_categories.value.split(",").map(x=>x.trim()).filter(Boolean),preferred_colors:v.preferred_colors.value.split(",").map(x=>x.trim()).filter(Boolean),preferred_sizes:sizes,style_notes:v.style_notes.value}});
      n.textContent=v.memory_enabled.checked?"Maison Memory settings saved.":"Maison Memory disabled and saved preferences erased.";
    });
    return p;
  }
  async function membershipView() {
    const p=section("Membership & First Access","Inner Circle is invitation-only and separate from VIP status, growth points and badges.");
    renderResults(p,await loadMany(["/customer/inner-circle","/customer/first-access","/customer/loyalty"]));
    const c=card(p,"Accept an invitation","Use the secure invitation token sent to the email address registered to your account.");
    makeForm(c,[{name:"token",label:"Invitation token",required:true,maxLength:128}], "Accept invitation",async(v,n)=>{
      const r=await post("/customer/inner-circle/accept",{token:v.token.value.trim()});
      n.textContent=r.membership?"Your Inner Circle membership is active.":"Invitation accepted.";
    });
    return p;
  }
  async function settingsView() {
    const p=section("Communication Preferences & Address Book","Manage your customer updates, birthday preference and saved delivery addresses.");
    const settingResults=await loadMany(["/customer/preferences","/customer/addresses"]);
    renderResults(p,settingResults);
    const addressResult=settingResults.find(x=>x.path==="/customer/addresses"&&x.ok);
    if(addressResult&&Array.isArray(addressResult.data.addresses)){
      const addressCard=card(p,"Manage saved addresses");
      addressResult.data.addresses.forEach(a=>{
        const row=el("div","growth-row");
        row.append(el("span","",((a.label||"Address")+" · "+a.recipient_name+" · "+a.city+" · "+a.country_name)+(a.is_default?" · Default":"")));
        const remove=el("button","text-button","Remove");
        remove.addEventListener("click",async()=>{if(!confirm("Remove this saved address?"))return;try{await api("/customer/addresses/"+encodeURIComponent(a.id),{method:"DELETE"});row.remove();}catch(e){setStatus(e.message,"error");}});
        row.append(remove);addressCard.append(row);
      });
    }
    const prefs=card(p,"Communication preferences");
    makeForm(prefs,[
      {name:"subscribed_updates",label:"Receive Maison updates",type:"checkbox",value:false},
      {name:"birthday",label:"Birthday (optional)",type:"date"}
    ],"Save preferences",async(v,n)=>{
      const r=await post("/customer/preferences",{subscribed_updates:v.subscribed_updates.checked?1:0,birthday:v.birthday.value||null},"PATCH");
      n.textContent="Preferences saved.";
    });
    const address=card(p,"Add a delivery address","You can save up to 10 addresses. Your first address becomes the default.");
    makeForm(address,[
      {name:"label",label:"Address label",placeholder:"Home, Work…"},
      {name:"recipient_name",label:"Recipient name",required:true},
      {name:"phone",label:"Phone (delivery use)"},
      {name:"address1",label:"Address line 1",required:true},
      {name:"address2",label:"Address line 2"},
      {name:"city",label:"City",required:true},
      {name:"state_region",label:"State / region"},
      {name:"postal_code",label:"Postal code"},
      {name:"country_code",label:"Two-letter country code",required:true,maxLength:2},
      {name:"country_name",label:"Country name",required:true},
      {name:"is_default",label:"Make this the default address",type:"checkbox",value:false}
    ],"Save address",async(v,n)=>{
      await post("/customer/addresses",{label:v.label.value,recipient_name:v.recipient_name.value,phone:v.phone.value,address1:v.address1.value,address2:v.address2.value,city:v.city.value,state_region:v.state_region.value,postal_code:v.postal_code.value,country_code:v.country_code.value,country_name:v.country_name.value,is_default:v.is_default.checked});
      n.textContent="Address saved.";
    });
    return p;
  }
  async function beforeCareView() {
    const p=section("Product Before-Care","Check active catalogue variants and item-price previews before checkout. These previews exclude shipping, taxes and discounts; catalogue data does not confirm stock, fit or delivery dates.");
    const search=card(p,"Find a product");
    makeForm(search,[{name:"q",label:"Search catalogue",placeholder:"Product name"}],"Search catalogue",async(v,n)=>{
      const d=await api("/customer/before-care/catalogue?q="+encodeURIComponent(v.q.value));
      n.textContent=(d.count||0)+" matching catalogue products.";
      const list=card(p,"Catalogue matches");
      (d.products||[]).forEach(item=>{
        const row=el("div","growth-row");
        row.append(el("span","",item.product_name+" · "+item.variant_count+" variants · "+money(item.price_range&&item.price_range.min_minor,item.price_range&&item.price_range.currency)));
        const details=el("button","text-button","View variants");
        details.addEventListener("click",async()=>{
          try{
            const detail=await api("/customer/before-care/catalogue/"+encodeURIComponent(item.product_key));
            const product=detail.product||{},box=card(p,product.product_name||item.product_name);
            box.append(el("p","growth-muted",(detail.fit_guidance&&detail.fit_guidance.message)||""));
            box.append(el("p","growth-muted",(detail.product_facts&&detail.product_facts.message)||""));
            const variants=product.variants||[];
            if(!variants.length){box.append(el("p","growth-muted","No active variants found."));return;}
            const form=el("form","feature-form"),select=el("select"),qty=el("input"),submit=el("button","button growth-save","Preview item price"),note=el("p","growth-muted");
            variants.forEach(v=>{const o=el("option","",(v.size||"One size")+" · "+(v.color||"Default")+" · "+money(v.price_minor,v.currency));o.value=v.variant_id;select.append(o);});
            qty.type="number";qty.min="1";qty.max="10";qty.value="1";qty.required=true;
            form.append(el("label","","Variant"),select,el("label","","Quantity"),qty,submit,note);
            form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;try{const result=await post("/customer/before-care/price-preview",{variant_id:Number(select.value),quantity:Number(qty.value)});note.textContent=(result.preview.product_name||"Item")+" · "+money(result.preview.subtotal_minor,result.preview.currency)+" · "+result.checkout_disclosure;}catch(err){note.textContent=err.message;}finally{submit.disabled=false;}});
            box.append(form);
          }catch(e){setStatus(e.message,"error");}
        });
        row.append(details);list.append(row);
      });
    });
    return p;
  }

  const renderers={growth:growthView,style:styleView,archive:archiveView,keepsakes:keepsakesView,concierge:conciergeView,gifting:giftingView,journal:journalView,membership:membershipView,memory:memoryView,settings:settingsView,beforecare:beforeCareView};
  modules.forEach(([id,label])=>{
    if(nav.querySelector('[data-view="'+id+'"]'))return;
    const b=el("button","",label);b.type="button";b.setAttribute("role","tab");b.dataset.view=id;b.setAttribute("aria-selected","false");nav.append(b);
  });

  async function openView(id) {
    if(!renderers[id])return;
    nav.querySelectorAll('[role="tab"]').forEach(t=>t.setAttribute("aria-selected",String(t.dataset.view===id)));
    host.replaceChildren();
    const loading=section("Loading "+(modules.find(x=>x[0]===id)?.[1]||"Maison service"),"Retrieving information linked to your authenticated customer account.");
    host.append(loading);
    try {
      const panel=await renderers[id]();
      host.replaceChildren(panel);
      setStatus("");
    } catch(error) {
      host.replaceChildren(section("This section is temporarily unavailable",error.message||"Please try again later."));
      setStatus(error.message||"Unable to load this section.","error");
    }
  }
  nav.addEventListener("click",event=>{
    const tab=event.target.closest('[role="tab"]');
    if(!tab||!renderers[tab.dataset.view])return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    openView(tab.dataset.view);
  },true);

  const style=document.createElement("style");
  style.textContent=".feature-data{margin-top:12px;overflow-wrap:anywhere}.feature-object{display:grid;gap:8px}.feature-row{display:grid;grid-template-columns:minmax(110px,1fr) 2fr;gap:10px;padding:8px 0;border-top:1px solid rgba(245,243,239,.1);font-size:11px}.feature-key{text-transform:capitalize;color:#a9a59e}.feature-list{padding-left:20px;font-size:11px;color:#ddd8ce}.feature-list li{margin:6px 0}.feature-form{display:grid;gap:10px;margin-top:12px}.feature-form label{display:grid;gap:6px}.feature-form input,.feature-form textarea,.feature-form select{width:100%;min-height:42px;padding:10px;background:#090909;color:#f5f3ef;border:1px solid #393630}.feature-form textarea{min-height:90px}.feature-form input[type=checkbox]{width:18px;min-height:18px}.feature-form button{justify-self:start}@media(max-width:600px){.feature-row{grid-template-columns:1fr;gap:3px}}";
  document.head.append(style);
})();