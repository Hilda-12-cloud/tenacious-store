import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from "@simplewebauthn/server";

interface Env { DB: D1Database; RP_ID?: string; ALLOWED_ORIGINS?: string; }

const now=()=>new Date().toISOString();
const id=(n=24)=>{const b=crypto.getRandomValues(new Uint8Array(n));return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");};
const hex=(b:ArrayBuffer)=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const sha=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const json=(v:unknown,status=200,origin?:string)=>new Response(JSON.stringify(v),{status,headers:{
 "content-type":"application/json; charset=utf-8","cache-control":"no-store","pragma":"no-cache",
 "x-content-type-options":"nosniff","referrer-policy":"no-referrer",
 ...(origin?{"access-control-allow-origin":origin,"access-control-allow-credentials":"false","vary":"Origin"}:{})
}});
const origins=(env:Env)=>new Set((env.ALLOWED_ORIGINS||"https://maisontenacious.com,https://www.maisontenacious.com").split(",").map(x=>x.trim()).filter(Boolean));
function bearer(req:Request){const h=req.headers.get("Authorization")||"";return h.toLowerCase().startsWith("bearer ")?h.slice(7).trim():"";}
async function customer(req:Request,env:Env){
 const token=bearer(req);if(token.length<32||token.length>128)return null;
 return env.DB.prepare("SELECT c.id,c.email,c.full_name,c.phone,c.created_at,c.total_orders,c.total_spent_minor,c.loyalty_tier,c.subscribed_updates,c.birthday FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?")
 .bind(await sha(token),now()).first<any>();
}
async function limit(env:Env,key:string,max:number){
 const stamp=Date.now(),windowStart=new Date(stamp-15*60_000).toISOString(),at=new Date(stamp).toISOString(),hash=await sha(key);
 const row=await env.DB.prepare(`INSERT INTO passkey_rate_limits(key_hash,window_started_at,request_count,updated_at) VALUES(?,?,1,?)
 ON CONFLICT(key_hash) DO UPDATE SET request_count=CASE WHEN passkey_rate_limits.window_started_at<=? THEN 1 ELSE passkey_rate_limits.request_count+1 END,
 window_started_at=CASE WHEN passkey_rate_limits.window_started_at<=? THEN excluded.window_started_at ELSE passkey_rate_limits.window_started_at END,
 updated_at=excluded.updated_at RETURNING request_count`).bind(hash,at,at,windowStart,windowStart).first<{request_count:number}>();
 return (row?.request_count??max+1)<=max;
}
async function body(req:Request){if(req.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()!=="application/json")throw new Error("content_type");const b=await req.arrayBuffer();if(b.byteLength>65536)throw new Error("size");return JSON.parse(new TextDecoder().decode(b));}
async function saveChallenge(env:Env,challenge:string,cid:string|null,purpose:"registration"|"authentication"){
 await env.DB.prepare("INSERT INTO passkey_challenges(id,challenge,customer_id,purpose,expires_at,created_at) VALUES(?,?,?,?,?,?)")
 .bind(id(),challenge,cid,purpose,new Date(Date.now()+5*60_000).toISOString(),now()).run();
}
async function consume(env:Env,challenge:string,purpose:"registration"|"authentication"){
 const row=await env.DB.prepare("SELECT id,customer_id FROM passkey_challenges WHERE challenge=? AND purpose=? AND consumed_at IS NULL AND expires_at>?").bind(challenge,purpose,now()).first<any>();
 if(!row)return null;
 const result=await env.DB.prepare("UPDATE passkey_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>?").bind(now(),row.id,now()).run();
 return result.meta?.changes===1?row:null;
}
function decodeClientData(encoded:string){
 const s=encoded.replace(/-/g,"+").replace(/_/g,"/");const raw=atob(s);return JSON.parse(raw);
}
async function registrationOptions(req:Request,env:Env){
 const c=await customer(req,env);if(!c)return json({error:"unauthorized"},401);
 const rpID=env.RP_ID||"maisontenacious.com";
 let handle=await env.DB.prepare("SELECT user_handle FROM passkey_user_handles WHERE customer_id=?").bind(c.id).first<{user_handle:string}>();
 if(!handle){const userHandle=id(32);await env.DB.prepare("INSERT INTO passkey_user_handles(customer_id,user_handle,created_at) VALUES(?,?,?)").bind(c.id,userHandle,now()).run();handle={user_handle:userHandle};}
 const rows=await env.DB.prepare("SELECT credential_id,transports_json FROM passkey_credentials WHERE customer_id=? AND revoked_at IS NULL").bind(c.id).all<any>();
 const options=await generateRegistrationOptions({rpName:"Maison Tenacious",rpID,userID:new TextEncoder().encode(handle.user_handle),userName:c.email,userDisplayName:c.full_name||c.email,attestationType:"none",authenticatorSelection:{residentKey:"required",userVerification:"required"},excludeCredentials:(rows.results||[]).map(x=>({id:x.credential_id,transports:JSON.parse(x.transports_json||"[]")}))});
 await saveChallenge(env,options.challenge,c.id,"registration");return json({options});
}
async function registrationVerify(req:Request,env:Env){
 const c=await customer(req,env);if(!c)return json({error:"unauthorized"},401);
 let b:any;try{b=await body(req);}catch{return json({error:"invalid_request"},400);}
 const response=b?.response,client=response?.response?.clientDataJSON;if(typeof client!=="string")return json({error:"invalid_response"},400);
 let data:any;try{data=decodeClientData(client);}catch{return json({error:"invalid_client_data"},400);}
 const ch=await consume(env,data.challenge,"registration");if(!ch||ch.customer_id!==c.id)return json({error:"challenge_expired_or_invalid"},400);
 try{
  const v=await verifyRegistrationResponse({response,expectedChallenge:data.challenge,expectedOrigin:data.origin,expectedRPID:env.RP_ID||"maisontenacious.com",requireUserVerification:true});
  if(!v.verified||!v.registrationInfo)return json({error:"passkey_not_verified"},400);
  const cr=v.registrationInfo.credential;
  const handle=await env.DB.prepare("SELECT user_handle FROM passkey_user_handles WHERE customer_id=?").bind(c.id).first<{user_handle:string}>();
  if(!handle)return json({error:"user_handle_missing"},409);
  await env.DB.prepare("INSERT INTO passkey_credentials(credential_id,customer_id,user_handle,public_key,sign_count,transports_json,device_type,backed_up,credential_name,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)")
   .bind(cr.id,c.id,handle.user_handle,btoa(String.fromCharCode(...cr.publicKey)),cr.counter,JSON.stringify(cr.transports||[]),v.registrationInfo.credentialDeviceType,v.registrationInfo.credentialBackedUp?1:0,String(b.name||"My passkey").slice(0,60),now()).run();
  await env.DB.prepare("INSERT INTO passkey_audit_events(id,customer_id,event_type,credential_id,created_at) VALUES(?,?,?,?,?)").bind(id(),"passkey_registered",c.id,cr.id,now()).run();
  return json({verified:true});
 }catch{return json({error:"passkey_registration_failed"},400);}
}
async function authenticationOptions(env:Env){
 const options=await generateAuthenticationOptions({rpID:env.RP_ID||"maisontenacious.com",userVerification:"required"});
 await saveChallenge(env,options.challenge,null,"authentication");return json({options});
}
async function authenticationVerify(req:Request,env:Env){
 let b:any;try{b=await body(req);}catch{return json({error:"invalid_request"},400);}
 const response=b?.response,credentialId=response?.id,client=response?.response?.clientDataJSON;
 if(typeof credentialId!=="string"||credentialId.length>1024||typeof client!=="string")return json({error:"invalid_response"},400);
 if(!(await limit(env,"credential:"+credentialId,10)))return json({error:"rate_limited"},429);
 let data:any;try{data=decodeClientData(client);}catch{return json({error:"invalid_client_data"},400);}
 const ch=await consume(env,data.challenge,"authentication");if(!ch)return json({error:"challenge_expired_or_invalid"},400);
 const cr=await env.DB.prepare("SELECT credential_id,customer_id,public_key,sign_count,transports_json FROM passkey_credentials WHERE credential_id=? AND revoked_at IS NULL").bind(credentialId).first<any>();
 if(!cr)return json({error:"passkey_not_found"},401);
 try{
  const v=await verifyAuthenticationResponse({response,expectedChallenge:data.challenge,expectedOrigin:data.origin,expectedRPID:env.RP_ID||"maisontenacious.com",credential:{id:cr.credential_id,publicKey:Uint8Array.from(atob(cr.public_key),c=>c.charCodeAt(0)),counter:cr.sign_count,transports:JSON.parse(cr.transports_json||"[]")},requireUserVerification:true});
  if(!v.verified)return json({error:"passkey_not_verified"},401);
  await env.DB.prepare("UPDATE passkey_credentials SET sign_count=?,last_used_at=? WHERE credential_id=?").bind(v.authenticationInfo.newCounter,now(),credentialId).run();
  const token=id(32),expires=new Date(Date.now()+30*86400_000).toISOString();
  await env.DB.prepare("INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(id(),cr.customer_id,await sha(token),expires,now()).run();
  const c=await env.DB.prepare("SELECT id,email,full_name,phone,created_at,total_orders,total_spent_minor,loyalty_tier,subscribed_updates,birthday FROM customers WHERE id=?").bind(cr.customer_id).first<any>();
  if(!c)return json({error:"customer_not_found"},401);
  await env.DB.prepare("INSERT INTO passkey_audit_events(id,customer_id,event_type,credential_id,created_at) VALUES(?,?,?,?,?)").bind(id(),c.id,"passkey_authenticated",credentialId,now()).run();
  return json({ok:true,token,expires_in:2592000,customer:c});
 }catch{return json({error:"passkey_authentication_failed"},401);}
}
export default {async fetch(req:Request,env:Env){
 const origin=req.headers.get("Origin")||"",allowed=origins(env),cors=allowed.has(origin)?origin:undefined,url=new URL(req.url);
 if(req.method==="GET"&&url.pathname==="/health")return json({status:"ok",service:"maison-tenacious-passkeys"},200,cors);
 if(!cors)return json({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"access-control-allow-origin":cors,"access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"Authorization,Content-Type","access-control-max-age":"600","vary":"Origin"}});
 if(req.method==="POST"&&!(await limit(env,"ip:"+ (req.headers.get("CF-Connecting-IP")||"unknown"),40)))return json({error:"rate_limited"},429,cors);
 try{
  if(url.pathname==="/customer/passkeys/register/options"&&req.method==="POST")return registrationOptions(req,env);
  if(url.pathname==="/customer/passkeys/register/verify"&&req.method==="POST")return registrationVerify(req,env);
  if(url.pathname==="/customer/passkeys/authenticate/options"&&req.method==="POST")return authenticationOptions(env);
  if(url.pathname==="/customer/passkeys/authenticate/verify"&&req.method==="POST")return authenticationVerify(req,env);
  return json({error:"not_found"},404,cors);
 }catch{return json({error:"internal_error"},500,cors);}
}};
