export const TEST_PAGE = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Maison Tenacious · Passkey Preproduction</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#111;color:#f5f2ec}
body{max-width:680px;margin:0 auto;padding:28px 18px}
main{border:1px solid #514632;border-radius:18px;padding:24px;background:#1a1917}
h1{font-family:Georgia,serif;font-weight:500;letter-spacing:.04em}
p{color:#c8c2b8;line-height:1.55}
label{display:block;margin:18px 0 7px;color:#d7c9ad}
input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #75684f;border-radius:8px;background:#0e0e0e;color:white}
button{margin:12px 8px 0 0;padding:12px 16px;border:0;border-radius:8px;background:#c5a059;color:#17130b;font-weight:700}
button:disabled{opacity:.45}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0c0c0c;padding:14px;border-radius:8px;min-height:70px;color:#ddd}
small{color:#b9a77f}
</style>
</head>
<body>
<main>
<small>MAISON TENACIOUS · ISOLATED TEST ENVIRONMENT</small>
<h1>Passkey preproduction laboratory</h1>
<p>This is a preproduction-only test page. It is not connected to the live storefront or production customer accounts. Use only a temporary preproduction bearer session created within the last 10 minutes.</p>
<label for="session">Temporary preproduction session token</label>
<input id="session" type="password" autocomplete="off" placeholder="Paste temporary preproduction token">
<label for="name">Passkey label (registration only)</label>
<input id="name" maxlength="60" value="My test device">
<div>
<button id="register">Register this device</button>
<button id="signin">Sign in with passkey</button>
<button id="check">Check protected session</button>
<button id="logout">Log out</button>
</div>
<p id="status" role="status">Waiting for a test action.</p>
<pre id="output">Results will appear here.</pre>
</main>
<script>
const $=id=>document.getElementById(id);
const statusEl=$("status"), output=$("output");\nlet lastSessionToken = "";
function say(s,data){statusEl.textContent=s;if(data!==undefined)output.textContent=typeof data==="string"?data:JSON.stringify(data,null,2)}
function decode(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
function encode(buf){return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
function prepareOptions(o){o.challenge=decode(o.challenge);if(o.user)o.user.id=decode(o.user.id);if(o.excludeCredentials)o.excludeCredentials=o.excludeCredentials.map(c=>({...c,id:decode(c.id)}));if(o.allowCredentials)o.allowCredentials=o.allowCredentials.map(c=>({...c,id:decode(c.id)}));return o}
function credentialJSON(c){const r=c.response,base={id:c.id,rawId:encode(c.rawId),type:c.type,clientExtensionResults:c.getClientExtensionResults(),authenticatorAttachment:c.authenticatorAttachment,response:{clientDataJSON:encode(r.clientDataJSON)}};if(r.attestationObject){base.response.attestationObject=encode(r.attestationObject);base.response.transports=r.getTransports?r.getTransports():[]}else{base.response.authenticatorData=encode(r.authenticatorData);base.response.signature=encode(r.signature);base.response.userHandle=r.userHandle?encode(r.userHandle):null}return base}
async function post(path,body,auth=true){const headers={"Content-Type":"application/json"};if(auth)headers.Authorization="Bearer "+$("session").value.trim();const r=await fetch(path,{method:"POST",headers,body:JSON.stringify(body)});const j=await r.json().catch(()=>({error:"non_json_response"}));if(!r.ok)throw new Error(j.error||("HTTP "+r.status));return j}
$("register").onclick=async()=>{try{if(!window.PublicKeyCredential)throw new Error("This browser does not support WebAuthn.");if(!$("session").value.trim())throw new Error("Enter the temporary preproduction session token first.");say("Requesting registration options…");const a=await post("/customer/passkeys/register/options",{});const cred=await navigator.credentials.create({publicKey:prepareOptions(a.options)});if(!cred)throw new Error("Registration was cancelled.");say("Verifying registration…");const result=await post("/customer/passkeys/register/verify",{response:credentialJSON(cred),name:$("name").value});say("Passkey registered successfully.",result)}catch(e){say("Registration failed: "+e.message)}};
$("signin").onclick=async()=>{try{if(!window.PublicKeyCredential)throw new Error("This browser does not support WebAuthn.");say("Requesting authentication challenge…");const a=await post("/customer/passkeys/authenticate/options",{},false);const cred=await navigator.credentials.get({publicKey:prepareOptions(a.options)});if(!cred)throw new Error("Sign-in was cancelled.");say("Verifying your passkey…");const result=await post("/customer/passkeys/authenticate/verify",{response:credentialJSON(cred)},false);if(!result.token)throw new Error("The Worker did not return a bearer session token.");lastSessionToken=result.token;$("session").value=result.token;say("Passkey sign-in successful. A new bearer session was issued for this isolated test.",{verified:result.verified,expiresIn:result.expiresIn})}catch(e){say("Sign-in failed: "+e.message)}};
$("check").onclick=async()=>{try{const token=$("session").value.trim()||lastSessionToken;if(!token)throw new Error("No bearer token is available.");say("Checking the protected bearer session…");const r=await fetch("/customer/session",{cache:"no-store",headers:{Authorization:"Bearer "+token}});const j=await r.json();if(!r.ok)throw new Error(j.error||"The bearer session is not valid.");say("Bearer token accepted by the Worker.",j)}catch(e){say("Session check failed: "+e.message)}};
$("logout").onclick=async()=>{try{const token=$("session").value.trim()||lastSessionToken;if(!token)throw new Error("No bearer token is available.");say("Revoking this preproduction bearer session…");const r=await fetch("/customer/logout",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"});const j=await r.json();if(!r.ok)throw new Error(j.error||"Logout failed.");$("session").value="";lastSessionToken=token;const replay=await fetch("/customer/session",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const replayBody=await replay.json().catch(()=>({}));if(replay.status!==401)throw new Error("Logout replay check failed: the old bearer token was still accepted.");say("Server-side revocation confirmed: the old bearer token now receives HTTP 401.",{logout:j,replayStatus:replay.status,replay:replayBody})}catch(e){say("Logout failed: "+e.message)}};
</script>
</body></html>`;