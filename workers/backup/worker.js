export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    if (request.method === "GET" && env.BACKUP_TRIGGER_PATH && requestUrl.pathname === "/run-once/" + env.BACKUP_TRIGGER_PATH) {
      try {
        const result = await runBackup(env);
        return Response.json(result);
      } catch (error) {
        await recordFailure(env, error);
        return Response.json({ok:false,error:String(error?.message||"Backup failed").slice(0,500)}, {status:500});
      }
    }
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/run") return new Response("Not found", { status: 404 });
    if (!env.BACKUP_RUN_KEY || request.headers.get("Authorization") !== `Bearer ${env.BACKUP_RUN_KEY}`) return new Response("Unauthorized", { status: 401 });
    try {
      const result = await runBackup(env);
      return Response.json(result);
    } catch (error) {
      await recordFailure(env, error);
      return Response.json({ok:false,error:String(error?.message||"Backup failed").slice(0,500)}, {status:500});
    }
  },
  async scheduled(controller, env, ctx) { ctx.waitUntil(runBackup(env).catch(error => recordFailure(env, error))); }
};
async function runBackup(env) {
  if (!env.CF_D1_API_TOKEN) throw new Error("CF_D1_API_TOKEN secret is not configured");
  const base = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/d1/database/${env.D1_DATABASE_ID}/export`;
  const headers = { Authorization: `Bearer ${env.CF_D1_API_TOKEN}`, "Content-Type": "application/json" };
  let response = await fetch(base, { method:"POST", headers, body:JSON.stringify({output_format:"polling"}) });
  let data = await response.json();
  if (!response.ok || !data.success) throw new Error("D1 export request failed: HTTP " + response.status + " " + JSON.stringify(data.errors || []).slice(0,400));
  for (let i=0; data.result?.status !== "complete" && i < 60; i++) {
    if (data.result?.status === "error") throw new Error("D1 export failed");
    await new Promise(resolve => setTimeout(resolve, 5000));
    response = await fetch(base, { method:"POST", headers, body:JSON.stringify({output_format:"polling", current_bookmark:data.result?.at_bookmark || data.result?.current_bookmark}) });
    data = await response.json();
    if (!response.ok || !data.success) throw new Error("D1 export polling failed: HTTP " + response.status + " " + JSON.stringify(data.errors || []).slice(0,400));
  }
  if (data.result?.status !== "complete") throw new Error("D1 export polling timed out");
  const details = data.result?.result || data.result;
  const fileUrl = details.signed_url || details.url;
  const filename = details.filename;
  if (!fileUrl || !filename) throw new Error("Completed export did not include download details");
  const download = await fetch(fileUrl);
  if (!download.ok) throw new Error("SQL export download failed: HTTP " + download.status);
  const bytes = await download.arrayBuffer();
  if (!bytes.byteLength) throw new Error("SQL export was empty");
  const key = "d1/" + new Date().toISOString().replace(/[:.]/g,"-") + "/" + filename;
  await env.BACKUPS.put(key, bytes, { httpMetadata:{contentType:"application/sql"}, customMetadata:{database:env.D1_DATABASE_ID, bytes:String(bytes.byteLength)} });
  console.log("D1 backup stored", key, bytes.byteLength);
  return {ok:true,key,bytes:bytes.byteLength,status:"stored"};
}
async function recordFailure(env, error) {
  const timestamp = new Date().toISOString();
  const record = {
    ok:false,
    timestamp,
    database:env.D1_DATABASE_ID || "unknown",
    error:String(error?.message || error || "Unknown backup error").slice(0,500)
  };
  console.error("D1 backup failed", record.error);
  try {
    const key = "errors/" + timestamp.replace(/[:.]/g,"-") + ".json";
    await env.BACKUPS.put(key, JSON.stringify(record), {httpMetadata:{contentType:"application/json"}});
  } catch (writeError) {
    console.error("Could not persist D1 backup failure record", String(writeError?.message||writeError).slice(0,300));
  }
}
