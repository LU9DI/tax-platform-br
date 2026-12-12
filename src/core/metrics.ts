import { createHash, timingSafeEqual } from "node:crypto";
type B={count:number;errors:number;conflicts:number;rate_limited:number;sumMs:number;samples:number[]};
const g:B={count:0,errors:0,conflicts:0,rate_limited:0,sumMs:0,samples:[]};
const routes=new Map<string,B>();
const max=200;
const MAX_ROUTES=200;
const OVERFLOW_ROUTE="__other__";
/**
 * Route keys come from the request path, so attacker-chosen paths could
 * grow this map without bound. Id-like segments collapse to ":id" and
 * distinct keys are hard-capped, with overflow counted under "__other__".
 */
export function metricsRouteKey(path:string):string{
 const normalized=String(path||"/").split("/").map(seg=>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg)||/^\d+$/.test(seg)?":id":seg
 ).join("/").slice(0,200);
 if(routes.has(normalized)||routes.size<MAX_ROUTES)return normalized;
 return OVERFLOW_ROUTE;
}
function b(p:string){const key=metricsRouteKey(p);let x=routes.get(key);if(!x){x={count:0,errors:0,conflicts:0,rate_limited:0,sumMs:0,samples:[]};routes.set(key,x)}return x}
export function metricsMiddleware(req:any,res:any,next:any){
 const st=Date.now();
 res.on("finish",()=>{
  const ms=Date.now()-st;
  for(const x of [g,b(req.path)]){
   x.count++;x.sumMs+=ms;x.samples.push(ms);
   if(x.samples.length>max)x.samples.shift();
   if(res.statusCode>=400)x.errors++;
   if(res.statusCode===409)x.conflicts++;
   if(res.statusCode===429)x.rate_limited++;
  }
 });
 next();
}
function v(x:B){
 const s=[...x.samples].sort((a,b)=>a-b);
 return{count:x.count,errors:x.errors,idempotency_conflicts:x.conflicts,rate_limited:x.rate_limited,avg_ms:x.count?Math.round(x.sumMs/x.count):0,p95_ms:s.length?s[Math.min(s.length-1,Math.ceil(s.length*.95)-1)]:null}
}
export function metricsSnapshot(){return{uptime_s:Math.floor(process.uptime()),timestamp:new Date().toISOString(),global:v(g),routes:Object.fromEntries([...routes].map(([k,x])=>[k,v(x)]))}}

/**
 * Whether a request may read /api/metrics.
 *
 * Outside production the endpoint stays open for local development. In
 * production it fails closed: when METRICS_TOKEN is unset or empty nobody
 * is authorized (previously an absent header compared equal to the unset
 * env var and the endpoint was public). The comparison hashes both sides
 * first so timingSafeEqual never leaks the token length.
 */
export function isMetricsRequestAuthorized(
  env: { NODE_ENV?: string; METRICS_TOKEN?: string },
  presentedToken: string | undefined,
): boolean {
  if (env.NODE_ENV !== "production") return true;
  const expected = env.METRICS_TOKEN?.trim();
  if (!expected || !presentedToken) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(presentedToken), digest(expected));
}
