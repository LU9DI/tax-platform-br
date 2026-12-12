import acquisitionAutomationRoutes from "./src/routes/acquisitionAutomationRoutes.js";
import authRoutes from "./src/routes/authRoutes.js";
import platformRoutes from "./src/routes/platformRoutes.js";
import taxRoutes from "./src/routes/taxRoutes.js";
import companyRoutes from "./src/routes/companyRoutes.js";
import revenueRoutes from "./src/routes/revenueRoutes.js";
import paymentRoutes from "./src/routes/paymentRoutes.js";
import dashboardRoutes from "./src/routes/dashboardRoutes.js";
import obligationRoutes from "./src/routes/obligationRoutes.js";
import fiscalDocumentRoutes from "./src/routes/fiscalDocumentRoutes.js";
import express from "express";
import acquisitionRoutes from "./src/routes/acquisitionRoutes.js";
import cors from "cors";
import { initDb, closeDb } from "./src/core/db.js";
import { isMetricsRequestAuthorized, metricsMiddleware, metricsSnapshot } from "./src/core/metrics.js";
import { requestId } from "./src/middleware/requestId.js";
import { rateLimit } from "./src/middleware/rateLimit.js";
import { errorHandler } from "./src/middleware/errorHandler.js";
import { sentinelIntegrationMiddleware } from "./src/integrations/sentinel.js";
import { parseCorsOrigins } from "./src/core/corsOrigins.js";
import { PUBLIC_PAGES, escapeHtml, publicBase, renderPrivacy, renderPrivateApp, renderSite } from "./src/ui.js";
import { startObligationAutomationScheduler } from "./src/services/obligationAutomationService.js";

const app = express();
const port = Number(process.env.PORT || 3000);
const origins = parseCorsOrigins(process.env.CORS_ORIGIN);
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(requestId);
app.use(rateLimit);
app.use(cors(origins.length ? { origin: origins, credentials: true } : { origin: false }));
app.use(express.json({ limit: "1mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use(metricsMiddleware);
app.use(sentinelIntegrationMiddleware);

app.use("/api/auth", authRoutes);
app.use("/api/platform", platformRoutes);
app.use("/api/tax", taxRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/revenue", revenueRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/obligations", obligationRoutes);
app.use("/api/fiscal-documents", fiscalDocumentRoutes);


app.get("/robots.txt", (req, res) => {
  const base = publicBase(req);
  res.type("text/plain").send(`User-agent: *
Allow: /
Disallow: /api/
Disallow: /login
Disallow: /app
Disallow: /dashboard
Disallow: /admin
Sitemap: ${base}/sitemap.xml
`);
});
app.get("/sitemap.xml", (req, res) => {
  const base = publicBase(req);
  const urls = ["/", ...PUBLIC_PAGES.map(([path]) => path), "/politica-de-privacidade"];
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${escapeHtml(base + (path === "/" ? "" : path))}</loc></url>`).join("")}</urlset>`);
});


app.get(["/login","/cadastro","/app","/dashboard","/admin"], (req, res) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.type("html").send(renderPrivateApp(req, req.path));
});
app.get("/politica-de-privacidade", (_req,res)=>res.type("html").send(renderPrivacy()));
app.get("/", (req,res)=>res.type("html").send(renderSite(req,"/","Tax Platform BR","Organize obrigações, informações e rotinas tributárias em uma experiência profissional.")));
for (const [path, pageTitle, description] of PUBLIC_PAGES) app.get(path,(req,res)=>res.type("html").send(renderSite(req,path,pageTitle,description)));

app.use("/api/acquisition/automation", acquisitionAutomationRoutes);
app.use("/api/acquisition", acquisitionRoutes);

app.get("/api/health", async (_req, res) => {
  const started = Date.now();
  try {
    await initDb().query("SELECT 1");
    res.json({ ok: true, service: "tax-platform-br", database: "ok", db_latency_ms: Date.now() - started, uptime_s: Math.floor(process.uptime()) });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(JSON.stringify({ event: "health.db_error", name: err.name, message: err.message, code: (error as { code?: string })?.code || null }));
    res.status(503).json({ ok: false, service: "tax-platform-br", database: "error", db_latency_ms: Date.now() - started });
  }
});
app.get("/api/metrics", (req, res) => {
  if (!isMetricsRequestAuthorized(process.env, req.header("x-metrics-token"))) return res.status(401).json({ error: "unauthorized" });
  res.json(metricsSnapshot());
});

app.use(errorHandler);
const server = app.listen(port, () => console.log("tax-platform-br API listening on " + port));
// Automatic obligation calendar sweep (specs/015): daily, idempotent,
// advisory-locked; OBLIGATION_AUTOMATION_DISABLED=1 is the kill-switch.
const obligationAutomationTimer = process.env.DATABASE_URL ? startObligationAutomationScheduler(initDb() as any) : null;
let shuttingDown = false;
const shutdown = () => { if (shuttingDown) return; shuttingDown = true; if (obligationAutomationTimer) clearInterval(obligationAutomationTimer); server.close(async () => { try { await closeDb(); } finally { process.exit(0); } }); };
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);