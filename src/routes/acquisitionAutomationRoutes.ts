import { Router } from "express";
import { initDb } from "../core/db.js";
import { requireAuth } from "../middleware/auth.js";
import { generateOutreach, sendEmail, fingerprint, integrationStatus } from "../services/acquisitionProvider.js";
import { githubOidcAuthorized, isCronSecretAuthorized } from "../core/cronAuth.js";

const router=Router();
const PRODUCT="tax-platform-br", MAX_BATCH=20, COOLDOWN_DAYS=7;
const text=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
const batch=(v:unknown)=>{const n=Number(v??10);return Number.isInteger(n)&&n>=1&&n<=MAX_BATCH?n:10;};
const mode=()=>String(process.env.ACQUISITION_AUTOMATION_MODE||"queue").toLowerCase();

async function runForOwner(owner:string,limit:number,runMode:string,requestedKey:string){
 const db=initDb(),client=await db.connect(),items:any[]=[];
 try{
  await client.query("BEGIN");
  const lock=await client.query("SELECT pg_try_advisory_xact_lock(hashtext($1)) locked",["acquisition:"+PRODUCT+":"+owner]);
  if(!lock.rows[0].locked){await client.query("ROLLBACK");return {status:"busy",sent:0,queued:0};}
  const existing=await client.query("SELECT id FROM acquisition_events WHERE owner_id=$1 AND type='automation_run' AND idempotency_key=$2 LIMIT 1",[owner,requestedKey]);
  if(existing.rowCount){await client.query("ROLLBACK");return {status:"duplicate",runId:existing.rows[0].id,sent:0,queued:0};}
  const leads=await client.query("SELECT l.id,l.email,l.name,l.company,l.country,l.language,l.score FROM acquisition_leads l WHERE l.owner_id=$1 AND l.status IN ('researched','selected') AND l.email IS NOT NULL AND l.email<>'' AND (l.last_contact_at IS NULL OR l.last_contact_at<NOW()-INTERVAL '7 days') AND NOT EXISTS (SELECT 1 FROM acquisition_events s WHERE s.owner_id=$1 AND s.lead_id=l.id AND s.type IN ('unsubscribe','email_bounced','email_complained','suppressed')) AND NOT EXISTS (SELECT 1 FROM acquisition_events q WHERE q.owner_id=$1 AND q.lead_id=l.id AND q.type='outreach_queued' AND q.created_at>NOW()-INTERVAL '7 days') ORDER BY COALESCE(l.score,0) DESC,l.created_at ASC LIMIT $2 FOR UPDATE OF l SKIP LOCKED",[owner,limit]);
  const runId=(await client.query("INSERT INTO acquisition_events(id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),'automation_run',$1,$2,$3) RETURNING id",[JSON.stringify({product:PRODUCT,mode:runMode,requestedAt:new Date().toISOString(),limit}),owner,requestedKey])).rows[0].id;
  await client.query("COMMIT");
  for(const lead of leads.rows){
   let draft:any=null,fp="";
   try{
    draft=await generateOutreach(lead); fp=fingerprint(lead,draft.text); const key="outreach:"+lead.id+":"+fp;
    const claim=await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'outreach_queued',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING RETURNING id",[lead.id,JSON.stringify({product:PRODUCT,mode:runMode,channel:"email",email:lead.email,company:lead.company,name:lead.name,country:lead.country,language:lead.language,score:lead.score,subject:draft.subject,body:draft.text,provider:draft.provider,fingerprint:fp,runId}),owner,key]);
    if(!claim.rowCount)continue;
    if(runMode!=="live"){items.push({leadId:lead.id,status:"queued",provider:draft.provider});continue;}
    const sent=await sendEmail(lead.email,draft.subject,draft.text,draft.html,fp);
    if(sent.sent){
     await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'outreach_sent',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[lead.id,JSON.stringify({product:PRODUCT,channel:"email",provider:sent.provider,providerId:sent.id,subject:draft.subject,fingerprint:fp,runId}),owner,"sent:"+key]);
     await db.query("UPDATE acquisition_leads SET last_contact_at=NOW(),status='executed' WHERE id=$1 AND owner_id=$2",[lead.id,owner]);
     items.push({leadId:lead.id,status:"sent",provider:sent.provider});
    }else items.push({leadId:lead.id,status:"provider-gated"});
   }catch(e){
    try{await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'outreach_failed',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[lead.id,JSON.stringify({product:PRODUCT,channel:"email",retryable:true,attempt:0,nextRetryAt:new Date(Date.now()+60*60*1000).toISOString(),subject:draft?.subject||"",body:draft?.text||"",fingerprint:fp||"",reason:"processing_failed"}),owner,"failed:"+lead.id+":"+String(fp||"unknown")]);}catch{}
    items.push({leadId:lead.id,status:"failed"});}
  }
  return {status:"ok",runId,queued:items.length,sent:items.filter(x=>x.status==="sent").length,items};
 }catch(e){try{await client.query("ROLLBACK")}catch{};return {status:"failed",error:"acquisition run failed",queued:0,sent:0};}
 finally{client.release();}
}

async function recoverForOwner(owner:string,limit:number,runMode:string){
 const db=initDb(),client=await db.connect(),items:any[]=[];
 try{
  await client.query("BEGIN");
  const lock=await client.query("SELECT pg_try_advisory_xact_lock(hashtext($1)) locked",["acquisition-recovery:"+PRODUCT+":"+owner]);
  if(!lock.rows[0].locked){await client.query("ROLLBACK");return {status:"busy",recovered:0};}
  const failed=await client.query("SELECT e.id,e.lead_id,e.metadata,l.email FROM acquisition_events e JOIN acquisition_leads l ON l.id=e.lead_id AND l.owner_id=e.owner_id WHERE e.owner_id=$1 AND e.type='outreach_failed' AND e.id IN (SELECT DISTINCT ON (lead_id) id FROM acquisition_events WHERE owner_id=$1 AND type='outreach_failed' ORDER BY lead_id,created_at DESC) AND COALESCE((e.metadata->>'retryable')::boolean,false)=true AND COALESCE((e.metadata->>'attempt')::int,0)<3 AND COALESCE((e.metadata->>'nextRetryAt')::timestamptz,NOW())<=NOW() AND NOT EXISTS (SELECT 1 FROM acquisition_events s WHERE s.owner_id=e.owner_id AND s.lead_id=e.lead_id AND s.type='outreach_sent') ORDER BY e.created_at ASC LIMIT $2 FOR UPDATE OF e SKIP LOCKED",[owner,limit]);
  await client.query("COMMIT");
  for(const row of failed.rows){
   const m:any=row.metadata||{},attempt=Number(m.attempt||0)+1,retryKey="retry:"+row.id+":"+attempt;
   try{
    const claim=await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'retry_scheduled',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING RETURNING id",[row.lead_id,JSON.stringify({product:PRODUCT,attempt,failedEventId:row.id,scheduledAt:new Date().toISOString()}),owner,retryKey]);
    if(!claim.rowCount)continue;
    if(runMode!=="live"){items.push({leadId:row.lead_id,status:"retry-queued",attempt});continue;}
    const body=String(m.body||"");
    const html="<p>"+body.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+"</p>";
    const sent=await sendEmail(String(row.email),String(m.subject||""),body,html,"sent:"+retryKey);
    if(!sent.sent)throw new Error("provider-gated");
    await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'outreach_sent',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[row.lead_id,JSON.stringify({product:PRODUCT,channel:"email",provider:sent.provider,providerId:sent.id,subject:m.subject||"",fingerprint:m.fingerprint||"",retryAttempt:attempt,failedEventId:row.id}),owner,"sent:"+retryKey]);
    await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'retry_succeeded',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[row.lead_id,JSON.stringify({attempt,failedEventId:row.id}),owner,"retry-success:"+retryKey]);
    await db.query("UPDATE acquisition_leads SET last_contact_at=NOW(),status='executed' WHERE id=$1 AND owner_id=$2",[row.lead_id,owner]);
    items.push({leadId:row.lead_id,status:"retry-succeeded",attempt});
   }catch{
    const exhausted=attempt>=3,delayHours=attempt===1?1:4;
    await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'outreach_failed',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[row.lead_id,JSON.stringify({product:PRODUCT,channel:"email",retryable:!exhausted,attempt,nextRetryAt:new Date(Date.now()+delayHours*60*60*1000).toISOString(),subject:m.subject||"",body:m.body||"",fingerprint:m.fingerprint||"",reason:"retry_failed"}),owner,"failed-retry:"+retryKey]);
    if(exhausted)await db.query("INSERT INTO acquisition_events(id,lead_id,type,metadata,owner_id,idempotency_key) VALUES(gen_random_uuid(),$1,'retry_exhausted',$2,$3,$4) ON CONFLICT(owner_id,idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",[row.lead_id,JSON.stringify({attempt,failedEventId:row.id}),owner,"retry-exhausted:"+retryKey]);
    items.push({leadId:row.lead_id,status:exhausted?"retry-exhausted":"retry-failed",attempt});
   }
  }
  return {status:"ok",recovered:items.filter(x=>x.status==="retry-succeeded").length,items};
 }catch{try{await client.query("ROLLBACK")}catch{};return {status:"failed",recovered:0,items:[]};}finally{client.release();}
}

router.get("/status",requireAuth,async(_req,res)=>res.json({product:PRODUCT,mode:mode(),integrations:integrationStatus(),safety:{cooldownDays:COOLDOWN_DAYS,maxBatch:MAX_BATCH,realSendingRequiresConfiguredProvider:true}}));

router.post("/run",requireAuth,async(req:any,res)=>{
 const owner=String(req.userId||""),key=text(req.get("Idempotency-Key")||req.body?.idempotencyKey,160);
 if(!key)return res.status(400).json({error:"Idempotency-Key is required"});
 const result=await runForOwner(owner,batch(req.body?.limit),mode(),key);
 res.status(result.status==="failed"?500:result.status==="busy"?409:200).json({ok:result.status!=="failed",product:PRODUCT,mode:mode(),...result});
});

router.post("/cron",async(req,res)=>{
 if(await githubOidcAuthorized(req.get("Authorization"))){
  const owners=(await initDb().query("SELECT DISTINCT owner_id FROM acquisition_leads WHERE owner_id IS NOT NULL LIMIT 100")).rows.map((r:any)=>String(r.owner_id));
  const results=[];
  for(const owner of owners){const key="cron:"+new Date().toISOString().slice(0,13);const main=await runForOwner(owner,MAX_BATCH,mode(),key);const recovery=await recoverForOwner(owner,MAX_BATCH,mode());results.push({owner,...main,recovery});}
  return res.json({ok:true,product:PRODUCT,owners:owners.length,results,generatedAt:new Date().toISOString()});
 }
 if(isCronSecretAuthorized(req.get("X-Acquisition-Cron-Secret"))){
  const owners=(await initDb().query("SELECT DISTINCT owner_id FROM acquisition_leads WHERE owner_id IS NOT NULL LIMIT 100")).rows.map((r:any)=>String(r.owner_id));
  const results=[];
  // Same two passes as the GitHub OIDC path: main run plus retry recovery.
  // Without recovery here, failed outreach would never retry (or exhaust
  // into the retry_exhausted dead-letter marker) on secret-triggered crons.
  for(const owner of owners){const key="cron:"+new Date().toISOString().slice(0,13);const main=await runForOwner(owner,MAX_BATCH,mode(),key);const recovery=await recoverForOwner(owner,MAX_BATCH,mode());results.push({owner,...main,recovery});}
  return res.json({ok:true,product:PRODUCT,owners:owners.length,results,generatedAt:new Date().toISOString()});
 }
 return res.status(401).json({error:"unauthorized"});
});
export default router;
