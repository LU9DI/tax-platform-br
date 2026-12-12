import { randomUUID } from "node:crypto";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { dasMeiDueDate } from "../domain/businessCalendar.js";
import { initDb } from "../core/db.js";
import { runObligationAutomation } from "../services/obligationAutomationService.js";
import { parseAlertsQuery, buildObligationAlerts } from "../services/obligationAlertsService.js";
import { MAX_OBLIGATIONS } from "../domain/alertasObrigacoes.js";
const router=Router();
// Automatic calendar sweep (specs/015): the scheduler runs it daily for all
// companies; this authenticated, user-scoped trigger is the manual
// reprocess/exception path. Idempotent — running it twice duplicates nothing.
router.post("/automation/run",requireAuth,async(req,res)=>{
  try{
    const result=await runObligationAutomation(initDb() as any,{userId:String((req as any).userId)});
    res.status(result.status==="busy"?409:200).json(result);
  }catch{res.status(500).json({error:"failed to run obligation automation"});}
});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const parseLimit=(v:unknown)=>{const n=Number(v??20);return Number.isInteger(n)&&n>=1&&n<=100?n:20;};
const parseOffset=(v:unknown)=>{const n=Number(v??0);return Number.isInteger(n)&&n>=0&&n<=100000?n:0;};
router.post("/:companyId",requireAuth,async(req,res)=>{try{const {code,name,dueDate,notes}=req.body||{};if(!UUID.test(String(req.params.companyId))||typeof code!=="string"||!code.trim()||code.trim().length>100||typeof name!=="string"||!name.trim()||name.trim().length>200||typeof dueDate!=="string"||!DATE.test(dueDate)||typeof notes!=="undefined"&&notes!==null&&(typeof notes!=="string"||notes.length>5000))return res.status(400).json({error:"invalid obligation data"});const db=await import("../core/db.js").then(m=>m.initDb());const c=await db.query("SELECT id FROM tax_companies WHERE id=$1 AND user_id=$2",[req.params.companyId,(req as any).userId]);if(!c.rowCount)return res.status(404).json({error:"company not found"});const id=randomUUID();const r=await db.query("INSERT INTO tax_obligations (id,company_id,code,name,due_date,status,notes) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(company_id,code,due_date) DO UPDATE SET name=EXCLUDED.name,notes=EXCLUDED.notes RETURNING id",[id,req.params.companyId,code.trim(),name.trim(),dueDate,dueDate<new Date().toISOString().slice(0,10)?"overdue":"pending",notes??null]);res.status(201).json({id:r.rows[0].id});}catch{res.status(400).json({error:"failed to create obligation"});}});
router.post("/:companyId/generate-mei",requireAuth,async(req,res)=>{let client:any;try{const db=(await import("../core/db.js")).initDb();const userId=(req as any).userId;if(!UUID.test(String(req.params.companyId)))return res.status(400).json({error:"invalid company id"});const company=await db.query("SELECT id,regime FROM tax_companies WHERE id=$1 AND user_id=$2",[req.params.companyId,userId]);if(!company.rowCount)return res.status(404).json({error:"company not found"});if(company.rows[0].regime!=="mei")return res.status(409).json({error:"company is not MEI"});const year=Number(req.body?.year||new Date().getUTCFullYear());if(!Number.isInteger(year)||year<2020||year>2100)return res.status(400).json({error:"invalid year"});client=await db.connect();await client.query("BEGIN");await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[String(company.rows[0].id)+":mei:"+year]);for(let month=1;month<=12;month++){const due=dasMeiDueDate(year,month);const code="DAS-MEI-"+year+"-"+String(month).padStart(2,"0");await client.query("INSERT INTO tax_obligations (id,company_id,code,name,due_date,status) VALUES ($1,$2,$3,'DAS-MEI',$4,$5) ON CONFLICT(company_id,code,due_date) DO NOTHING",[randomUUID(),company.rows[0].id,code,due,due<new Date().toISOString().slice(0,10)?"overdue":"pending"]);}const annual=new Date(Date.UTC(year+1,4,31)).toISOString().slice(0,10);await client.query("INSERT INTO tax_obligations (id,company_id,code,name,due_date,status) VALUES ($1,$2,'DASN-SIMEI','DASN-SIMEI',$3,$4) ON CONFLICT(company_id,code,due_date) DO NOTHING",[randomUUID(),company.rows[0].id,annual,annual<new Date().toISOString().slice(0,10)?"overdue":"pending"]);const count=await client.query("SELECT COUNT(*)::int count FROM tax_obligations WHERE company_id=$1 AND code LIKE $2",[company.rows[0].id,"DAS-MEI-"+year+"-%"]);await client.query("COMMIT");res.status(201).json({generated:true,year,monthlyDas:Number(count.rows[0].count),annualDASNSimeiDue:annual});}catch{if(client)await client.query("ROLLBACK").catch(()=>{});res.status(400).json({error:"failed to generate obligations"});}finally{client?.release();}});
router.get("/:companyId",requireAuth,async(req,res)=>{try{if(!UUID.test(String(req.params.companyId)))return res.status(400).json({error:"invalid company id"});const db=await import("../core/db.js").then(m=>m.initDb());const c=await db.query("SELECT id FROM tax_companies WHERE id=$1 AND user_id=$2",[req.params.companyId,(req as any).userId]);if(!c.rowCount)return res.status(404).json({error:"company not found"});const limit=parseLimit(req.query.limit),offset=parseOffset(req.query.offset);const r=await db.query("SELECT id,code,name,due_date,status,notes FROM tax_obligations WHERE company_id=$1 ORDER BY due_date LIMIT $2 OFFSET $3",[req.params.companyId,limit,offset]);const count=await db.query("SELECT COUNT(*)::int count FROM tax_obligations WHERE company_id=$1",[req.params.companyId]);res.json({obligations:r.rows,pagination:{limit,offset,total:Number(count.rows[0].count),hasMore:offset+r.rows.length<Number(count.rows[0].count)}});}catch{res.status(500).json({error:"failed to load obligations"});}});
router.patch("/:companyId/:id",requireAuth,async(req,res)=>{try{if(!UUID.test(String(req.params.companyId))||!UUID.test(String(req.params.id)))return res.status(400).json({error:"invalid id"});const hasStatus=Object.prototype.hasOwnProperty.call(req.body||{},"status");const status=String(req.body?.status??"");if(hasStatus&&!["pending","done","overdue"].includes(status))return res.status(400).json({error:"invalid status"});const notes=req.body?.notes;if(notes!==undefined&&notes!==null&&(typeof notes!=="string"||notes.length>5000))return res.status(400).json({error:"invalid notes"});const r=await (await import("../core/db.js")).initDb().query("UPDATE tax_obligations o SET status=COALESCE($1,o.status),notes=COALESCE($2,o.notes) FROM tax_companies c WHERE o.id=$3 AND o.company_id=c.id AND o.company_id=$4 AND c.user_id=$5 RETURNING o.id,o.status,o.notes",[hasStatus?status:null,notes??null,req.params.id,req.params.companyId,(req as any).userId]);if(!r.rowCount)return res.status(404).json({error:"obligation not found"});res.json({obligation:r.rows[0]});}catch{res.status(400).json({error:"failed to update obligation"});}});

// Spec 137: alertas de leitura (spec 135) com isolamento por empresa do
// usuário autenticado. referenceDate/windowDays explícitos, sem padrão.
router.get("/:companyId/alerts", requireAuth, async (req, res) => {
  if (!UUID.test(String(req.params.companyId))) return res.status(400).json({ error: "invalid company id" });
  let parsed: { referenceDate: string; alertWindowDays: number };
  try { parsed = parseAlertsQuery(req.query as Record<string, unknown>); }
  catch { return res.status(400).json({ error: "invalid alerts query: expected referenceDate=YYYY-MM-DD&windowDays=0..365" }); }
  try {
    const db = await import("../core/db.js").then(m => m.initDb());
    const c = await db.query("SELECT id FROM tax_companies WHERE id=$1 AND user_id=$2", [req.params.companyId, (req as any).userId]);
    if (!c.rowCount) return res.status(404).json({ error: "company not found" });
    const r = await db.query(
      "SELECT id,name,to_char(due_date,'YYYY-MM-DD') AS due_date,status FROM tax_obligations WHERE company_id=$1 ORDER BY due_date,id LIMIT $2",
      [req.params.companyId, MAX_OBLIGATIONS + 1]);
    if (r.rows.length > MAX_OBLIGATIONS) return res.status(413).json({ error: "too many obligations" });
    res.json(buildObligationAlerts(r.rows, parsed.referenceDate, parsed.alertWindowDays));
  } catch { res.status(500).json({ error: "failed to load obligation alerts" }); }
});
export default router;
