// Interface web servida pelo próprio servidor (páginas públicas + painel).
// Direção: profissional, simples e funcional — uma cor de destaque sóbria,
// bordas finas, raio contido (8px), sem gradiente, sem símbolo como ícone,
// WCAG 2.2 AA (foco visível com contraste, teclado, diálogo com foco preso).
import type express from "express";
import { publicBaseUrl } from "./core/publicSite.js";

export const PUBLIC_PAGES: Array<[string, string, string]> = [
  ["/produto", "Produto", "Empresas, receitas, obrigações e cálculos tributários com regra versionada e fonte oficial."],
  ["/recursos", "Recursos", "Calendário de obrigações, calculadoras auditáveis, exportação e alertas de vencimento."],
  ["/mei", "MEI", "Teto proporcional, DAS mensal e obrigações do MEI com vencimento ajustado por dias úteis."],
  ["/contadores", "Para contadores", "Centralize empresas e rotinas tributárias para atendimento contábil."],
  ["/guias", "Guias tributários", "Guias práticos para organizar rotinas e obrigações tributárias."],
  ["/calculadoras", "Calculadoras tributárias", "MEI, Simples Nacional, IRPF mensal e carnê-leão com a versão da regra registrada."],
  ["/faq", "Perguntas frequentes", "Perguntas frequentes sobre gestão tributária, MEI e contadores."],
];

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch));
export const publicBase = (req: express.Request) =>
  publicBaseUrl(process.env.PUBLIC_SITE_URL, req.protocol, req.get("host"));

// Tokens compartilhados (público e privado usam o mesmo sistema visual).
const TOKENS = `:root{--primary:#134e4a;--primary-hover:#0d3b38;--accent:#0f766e;--ink:#152033;--muted:#526078;--line:#d9e0ea;--soft:#f5f7fa;--surface:#fff;--danger:#b42318;--success:#067647;--warning:#b54708;--radius:8px}
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);line-height:1.55;font-variant-numeric:tabular-nums}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:4px}
a{color:var(--accent)}button,input,select,textarea{font:inherit}
.btn,button.primary{display:inline-block;background:var(--primary);color:#fff;border:1px solid var(--primary);border-radius:var(--radius);padding:11px 18px;font-weight:700;cursor:pointer;text-decoration:none}
.btn:hover,button.primary:hover{background:var(--primary-hover)}
.btn.secondary,button.ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line)}
button.ghost{border-radius:var(--radius);padding:10px 14px;font-weight:600;cursor:pointer}
button[disabled]{opacity:.6;cursor:wait}.muted{color:var(--muted)}.small{font-size:13px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

type PublicContent = { eyebrow: string; heading: string; intro: string; cards: Array<[string, string]> };
const PUBLIC_CONTENT: Record<string, PublicContent> = {
  "/": {
    eyebrow: "MEI E SIMPLES NACIONAL",
    heading: "Calma. Seus impostos em dia, sem susto.",
    intro: "Receitas, DAS, obrigações e cálculos do Simples Nacional com regra versionada e fonte oficial registrada em cada resultado.",
    cards: [
      ["Calendário de obrigações", "DAS no dia 20 ajustado por feriados e dias úteis, DASN-SIMEI e vencimentos por empresa."],
      ["Cálculo auditável", "Resultado com faixa, alíquota efetiva e versão da regra aplicada, para conferência posterior."],
      ["Sem promessa fiscal", "Valores conferidos em fonte oficial; a decisão tributária continua com o seu contador."],
    ],
  },
  "/produto": {
    eyebrow: "PRODUTO",
    heading: "Uma empresa, um painel, tudo conferível.",
    intro: "Cadastre a empresa, lance a receita do mês e acompanhe obrigações, indicadores e cálculos no mesmo lugar — cada resultado guarda a regra e a fonte usadas.",
    cards: [
      ["Empresas e receitas", "MEI ou Simples Nacional, com receita mensal registrada por competência."],
      ["Indicadores do período", "Receita, pagamentos e evolução mensal em reais, com período explícito."],
      ["Histórico auditável", "Cálculos salvos com entrada, resultado e versão da regra; exportação em CSV."],
    ],
  },
  "/recursos": {
    eyebrow: "RECURSOS",
    heading: "O que a plataforma faz hoje.",
    intro: "Recursos em funcionamento, sem promessa de funcionalidade futura: calendário, calculadoras, alertas e exportação.",
    cards: [
      ["Alertas de vencimento", "Notificações de obrigações próximas, visíveis no painel e nas configurações da conta."],
      ["Exportação CSV", "Indicadores e histórico de cálculos exportáveis para conferência e arquivo."],
      ["Conta e segurança", "Preferências, troca de senha e atividade recente da conta em um só lugar."],
    ],
  },
  "/mei": {
    eyebrow: "MEI",
    heading: "MEI sem perder o teto de vista.",
    intro: "Monitor do limite anual (proporcional no ano de abertura), DAS mensal por atividade e obrigações geradas com vencimento ajustado.",
    cards: [
      ["Teto proporcional", "Limite ajustado ao mês de abertura, com percentual usado e receita segura por mês."],
      ["DAS mensal", "Valor por atividade — comércio, serviços ou ambos — conforme a regra vigente do ano."],
      ["DASN-SIMEI", "Declaração anual no calendário, com vencimento e status acompanháveis."],
    ],
  },
  "/contadores": {
    eyebrow: "PARA CONTADORES",
    heading: "Rotina tributária dos clientes em um só lugar.",
    intro: "Empresas, receitas e obrigações centralizadas, com cálculo reproduzível: mesma entrada e mesma regra geram o mesmo resultado, sempre com a fonte registrada.",
    cards: [
      ["Várias empresas", "Troque de empresa no painel e veja indicadores e obrigações de cada uma."],
      ["Conferência rápida", "Faixa, alíquota efetiva e versão da regra em cada cálculo do Simples Nacional."],
      ["Arquivo do trabalho", "Exporte o histórico de cálculos em CSV para o dossiê do cliente."],
    ],
  },
  "/guias": {
    eyebrow: "GUIAS",
    heading: "Guias práticos, direto ao ponto.",
    intro: "Orientações curtas para organizar a rotina: vencimentos, receita mensal e conferência de cálculos. Guias não substituem orientação contábil.",
    cards: [
      ["Vencimento do DAS", "Dia 20 de cada mês, ajustado para o dia útil anterior quando cai em fim de semana ou feriado."],
      ["Receita do mês", "Lance por competência, não pela data do recebimento no banco, para o monitor bater com a declaração."],
      ["Conferir um cálculo", "Compare faixa e alíquota efetiva com a tabela do anexo e guarde a versão da regra usada."],
    ],
  },
  "/calculadoras": {
    eyebrow: "CALCULADORAS",
    heading: "Calcule com a regra certa para o período.",
    intro: "MEI, Simples Nacional (Anexos I e II e Fator R), IRPF mensal e carnê-leão. No painel, cada cálculo fica registrado com a versão da regra e a fonte oficial.",
    cards: [
      ["MEI", "Limite, percentual usado, DAS estimado e alertas de proximidade do teto."],
      ["Simples Nacional", "Receita de 12 meses e do mês entram; saem faixa, alíquota efetiva e valor do DAS."],
      ["IRPF e carnê-leão", "Tabela mensal progressiva com deduções e vencimento do DARF no último dia útil do mês seguinte."],
    ],
  },
  "/faq": {
    eyebrow: "PERGUNTAS FREQUENTES",
    heading: "Perguntas frequentes.",
    intro: "Respostas curtas sobre o que a plataforma faz — e o que ela não faz.",
    cards: [
      ["Substitui o contador?", "Não. A plataforma organiza dados e calcula com regra versionada; enquadramento e decisão tributária são do contador."],
      ["De onde vêm os valores?", "De regras tributárias versionadas com fonte oficial registrada; cada resultado mostra a versão usada."],
      ["Posso exportar meus dados?", "Sim. Indicadores e histórico de cálculos podem ser exportados em CSV pelo painel."],
    ],
  },
};

const NAV: Array<[string, string]> = [
  ["/produto", "Produto"],
  ["/recursos", "Recursos"],
  ["/mei", "MEI"],
  ["/calculadoras", "Calculadoras"],
  ["/guias", "Guias"],
  ["/faq", "FAQ"],
];

export const renderSite = (req: express.Request, path: string, pageTitle: string, description: string) => {
  const base = publicBase(req);
  const canonical = base + (path === "/" ? "" : path);
  const content = PUBLIC_CONTENT[path] || PUBLIC_CONTENT["/"];
  const title = path === "/" ? "Calma Fiscal — gestão tributária para MEI e Simples Nacional" : `${pageTitle} | Calma Fiscal`;
  const navLinks = NAV.map(
    ([href, label]) => `<a href="${href}"${href === path ? ' aria-current="page" class="current"' : ""}>${label}</a>`
  ).join("");
  const cards = content.cards
    .map(([h, p]) => `<article class="card"><h3>${escapeHtml(h)}</h3><p>${escapeHtml(p)}</p></article>`)
    .join("");
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonical)}">
<style>${TOKENS}
.wrap{max-width:1120px;margin:auto;padding:0 20px}
header.site{border-bottom:1px solid var(--line);background:var(--surface)}
.bar{display:flex;align-items:center;gap:24px;min-height:64px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;color:var(--ink);text-decoration:none}
.mark{width:28px;height:28px;border-radius:6px;background:var(--primary);flex:none}
nav.links{display:flex;gap:20px;margin-left:auto}
nav.links a{color:var(--muted);text-decoration:none;font-size:15px;padding:8px 2px}
nav.links a:hover{color:var(--ink)}nav.links a.current{color:var(--ink);font-weight:700}
.cta{margin-left:8px}.menu{display:none;margin-left:auto}
.hero{padding:56px 0 40px}.eyebrow{color:var(--accent);font-weight:800;font-size:13px;letter-spacing:.06em}
.hero h1{font-size:clamp(30px,4.5vw,44px);line-height:1.15;letter-spacing:-.5px;margin:12px 0;max-width:760px}
.hero p{font-size:18px;color:var(--muted);max-width:680px;margin:0 0 24px}
.actions{display:flex;gap:12px;flex-wrap:wrap}
.section{padding:16px 0 64px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.card{border:1px solid var(--line);border-radius:var(--radius);padding:20px;background:var(--surface)}
.card h3{margin:0 0 8px;font-size:17px}.card p{margin:0;color:var(--muted);font-size:15px}
footer.site{border-top:1px solid var(--line);padding:28px 0;color:var(--muted);font-size:14px}
.foot{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}
.foot nav{display:flex;gap:18px;flex-wrap:wrap}.foot a{color:var(--muted);text-decoration:none}
@media(max-width:860px){nav.links,.bar .cta{display:none}.menu{display:block;position:relative}
.menu summary{cursor:pointer;font-weight:700;padding:10px 14px;border:1px solid var(--line);border-radius:var(--radius);list-style:none}
.menu nav{position:absolute;right:0;top:calc(100% + 8px);background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:8px;display:grid;min-width:220px;z-index:20}
.menu nav a{color:var(--ink);text-decoration:none;padding:10px 12px;border-radius:6px}.menu nav a.current{font-weight:700;background:var(--soft)}
.cards{grid-template-columns:1fr}.hero{padding:36px 0 28px}}
</style>
</head>
<body>
<header class="site"><div class="wrap bar">
<a class="brand" href="/"><span class="mark" aria-hidden="true"></span>Calma <span style="color:var(--muted);font-weight:600">Fiscal</span></a>
<nav class="links" aria-label="Principal">${navLinks}</nav>
<a class="btn cta" href="/cadastro">Criar conta</a>
<details class="menu"><summary>Menu</summary><nav aria-label="Principal (móvel)">${navLinks}<a href="/login">Entrar</a><a href="/cadastro">Criar conta</a></nav></details>
</div></header>
<main>
<section class="hero"><div class="wrap">
<div class="eyebrow">${escapeHtml(content.eyebrow)}</div>
<h1>${escapeHtml(content.heading)}</h1>
<p>${escapeHtml(content.intro)}</p>
<div class="actions"><a class="btn" href="/cadastro">Criar conta</a><a class="btn secondary" href="/login">Entrar</a></div>
</div></section>
<section class="section"><div class="wrap"><div class="cards">${cards}</div></div></section>
</main>
<footer class="site"><div class="wrap foot">
<div><strong style="color:var(--ink)">Calma Fiscal</strong><br>Calma. Seus impostos em dia, sem susto. Gestão tributária para MEI e empresas do Simples Nacional.</div>
<nav aria-label="Rodapé">${navLinks}<a href="/politica-de-privacidade">Política de Privacidade</a></nav>
</div></footer>
</body>
</html>`;
};

export const renderPrivacy = () => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Política de Privacidade | Calma Fiscal</title>
<style>${TOKENS}main{max-width:760px;margin:0 auto;padding:32px 20px 64px}h1{font-size:30px}</style>
</head>
<body>
<main>
<a href="/">Voltar para a página inicial</a>
<h1>Política de Privacidade</h1>
<p>Esta página descreve o tratamento de informações na Calma Fiscal.</p>
<h2>Dados tratados</h2>
<p>Podemos tratar dados de conta, preferências e informações necessárias ao funcionamento do serviço.</p>
<h2>Uso e segurança</h2>
<p>As informações são usadas para autenticação, funcionamento, segurança e melhoria do produto, com medidas técnicas e organizacionais apropriadas.</p>
<h2>Compartilhamento</h2>
<p>Dados não são vendidos. Prestadores podem processar informações quando necessários para operar funcionalidades do serviço.</p>
</main>
</body>
</html>`;

// ---------------------------------------------------------------------------
// Área privada (login/cadastro/painel). O script do cliente é texto puro sem
// crases nem interpolação: qualquer escape errado aqui já quebrou o painel
// inteiro uma vez (join com quebra de linha literal = SyntaxError no browser).
// tests/ui.test.ts compila o script extraído para travar essa regressão.
// ---------------------------------------------------------------------------
const PRIVATE_CSS = `${TOKENS}
body{background:var(--soft)}
header.top{background:var(--surface);border-bottom:1px solid var(--line)}
.bar{max-width:1120px;margin:auto;padding:0 20px;display:flex;align-items:center;gap:20px;min-height:64px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;color:var(--ink);text-decoration:none}
.mark{width:28px;height:28px;border-radius:6px;background:var(--primary);flex:none}
nav.topnav{display:flex;gap:18px;align-items:center;margin-left:auto}
nav.topnav a{color:var(--muted);text-decoration:none;font-size:15px;padding:8px 2px}
nav.topnav a:hover{color:var(--ink)}
.menu{display:none;margin-left:auto;position:relative}
.menu summary{cursor:pointer;font-weight:700;padding:10px 14px;border:1px solid var(--line);border-radius:var(--radius);list-style:none;background:var(--surface)}
.menu nav{position:absolute;right:0;top:calc(100% + 8px);background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:8px;display:grid;min-width:220px;z-index:30}
.menu nav a,.menu nav button{color:var(--ink);text-decoration:none;padding:10px 12px;border-radius:6px;background:none;border:0;text-align:left;cursor:pointer;font-weight:600}
.shell{max-width:1120px;margin:auto;padding:28px 20px 64px}
.auth{min-height:calc(100dvh - 64px);display:grid;place-items:center;padding:24px 16px}
.box{width:min(430px,100%);background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:28px}
.box h1{font-size:26px;margin:0 0 8px}
label{display:block;font-size:14px;font-weight:600;margin:16px 0 6px}
input,select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--ink)}
.hint{font-size:13px;color:var(--muted);margin-top:6px}
.error{margin-top:14px;color:var(--danger);font-size:14px;font-weight:600}
.full{width:100%;margin-top:20px}
.pageHead{display:flex;justify-content:space-between;gap:20px;align-items:end;flex-wrap:wrap;margin-bottom:20px}
.pageHead h1{margin:0;font-size:30px;letter-spacing:-.4px}
.quickActions{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 20px}
.alertBanner{border:1px solid #f2c94c;background:#fff8e6;border-radius:var(--radius);padding:14px 16px;margin-bottom:20px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:center}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:20px}
.kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:16px;text-align:left;cursor:pointer;color:var(--ink);width:100%}
.kpi .label{color:var(--muted);font-size:13px;font-weight:600}
.kpi strong{display:block;font-size:24px;margin-top:4px}
.kpi .sub{color:var(--muted);font-size:13px}
.kpi[aria-pressed="true"]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:20px;margin-bottom:20px}
.panel h2{margin:0 0 6px;font-size:20px}
.controls{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:16px 0}
.controls .field{min-width:200px;flex:1}.controls label{margin-top:0}
.bars{display:flex;align-items:flex-end;gap:12px;height:190px;border-bottom:1px solid var(--line);padding-top:12px}
.barWrap{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%;min-width:34px}
.barValue{font-size:12px;color:var(--muted)}
.chartBar{width:100%;max-width:52px;background:var(--accent);border-radius:4px 4px 0 0;min-height:4px}
.barLabel{font-size:12px;color:var(--muted);text-align:center}
.chartCaption{color:var(--muted);font-size:13px;margin-top:10px}
.list{display:grid;gap:10px;margin-top:14px}
.row{border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap;background:var(--surface)}
.row .actions{display:flex;gap:8px;flex-wrap:wrap}
.pill{display:inline-block;border-radius:999px;padding:3px 10px;background:var(--soft);border:1px solid var(--line);font-size:13px;font-weight:600}
.pill.overdue{color:var(--danger);border-color:var(--danger)}
.pill.done{color:var(--success);border-color:var(--success)}
.empty{border:1px dashed var(--line);border-radius:var(--radius);padding:24px;text-align:center;color:var(--muted)}
.searchRow{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}.searchRow .field{flex:1;min-width:220px}
.calcGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 16px}
.result{margin-top:18px;border:1px solid var(--line);border-radius:var(--radius);padding:16px;background:var(--soft)}
.result dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px 20px;margin:0}
.result dt{color:var(--muted);font-size:13px;font-weight:600}.result dd{margin:2px 0 0;font-size:18px;font-weight:700}
.overlay{display:none;position:fixed;inset:0;background:rgba(21,32,51,.55);z-index:50;align-items:center;justify-content:center;padding:16px}
.overlay.on{display:flex}
.dialog{background:var(--surface);border-radius:var(--radius);padding:24px;width:min(520px,100%);max-height:calc(100dvh - 32px);overflow:auto}
.dialog h2{margin:0 0 8px;font-size:22px}
.dialogActions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}
button.danger{background:var(--danger);color:#fff;border:1px solid var(--danger);border-radius:var(--radius);padding:11px 18px;font-weight:700;cursor:pointer}
.drawerWrap{display:none;position:fixed;inset:0;background:rgba(21,32,51,.55);z-index:50;justify-content:flex-end}
.drawerWrap.on{display:flex}
.drawer{width:min(480px,100%);height:100dvh;background:var(--surface);padding:24px;overflow:auto}
.drawerHead{display:flex;justify-content:space-between;align-items:center;gap:16px}
.drawerHead h2{margin:0;font-size:22px}
.sectionTitle{font-size:13px;letter-spacing:.06em;font-weight:800;color:var(--muted);margin:26px 0 10px}
.item{border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;margin-top:10px}
.item.unread{background:#f2f8f7;border-color:var(--accent)}
.statusLine{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}
.toast{position:fixed;right:20px;bottom:20px;z-index:100;padding:13px 16px;border-radius:var(--radius);background:var(--ink);color:#fff;font-size:14px;max-width:min(420px,calc(100vw - 40px))}
.toast.errorToast{background:var(--danger)}
@media(max-width:860px){nav.topnav{display:none}.menu{display:block}.cards{grid-template-columns:repeat(2,1fr)}}
@media(max-width:520px){.cards{grid-template-columns:1fr}.shell{padding:20px 14px 48px}}`;

export const renderPrivateApp = (_req: express.Request, path: string) => {
  const mode = path === "/login" || path === "/cadastro" ? "auth" : "app";
  const isRegister = path === "/cadastro";
  const header =
    mode === "auth"
      ? `<header class="top"><div class="bar">
<a class="brand" href="/"><span class="mark" aria-hidden="true"></span>Calma <span style="color:var(--muted);font-weight:600">Fiscal</span></a>
<nav class="topnav" aria-label="Acesso"><a href="${isRegister ? "/login" : "/cadastro"}">${isRegister ? "Entrar" : "Criar conta"}</a></nav>
</div></header>`
      : `<header class="top"><div class="bar">
<a class="brand" href="/dashboard"><span class="mark" aria-hidden="true"></span>Calma <span style="color:var(--muted);font-weight:600">Fiscal</span></a>
<nav class="topnav" aria-label="Painel">
<a href="#empresas">Empresas</a><a href="#obrigacoes">Obrigações</a><a href="#calculadoras">Calculadoras</a>
<button class="ghost" id="openAccount" type="button">Configurações</button>
<button class="ghost" id="logout" type="button">Sair</button>
</nav>
<details class="menu"><summary>Menu</summary><nav aria-label="Painel (móvel)">
<a href="#empresas">Empresas</a><a href="#obrigacoes">Obrigações</a><a href="#calculadoras">Calculadoras</a>
<button id="openAccountMobile" type="button">Configurações</button>
<button id="logoutMobile" type="button">Sair</button>
</nav></details>
</div></header>`;
  const authMain = `<main class="auth"><section class="box" aria-labelledby="authTitle">
<h1 id="authTitle">${isRegister ? "Criar sua conta" : "Entrar"}</h1>
<p class="muted">Empresas, obrigações e cálculos tributários em um só lugar.</p>
<form id="authForm" novalidate>
<label for="email">E-mail</label>
<input id="email" name="email" type="email" autocomplete="email" required aria-describedby="msg">
<label for="password">Senha</label>
<input id="password" name="password" type="password" autocomplete="${isRegister ? "new-password" : "current-password"}" ${isRegister ? 'minlength="10" aria-describedby="passwordHint msg"' : 'aria-describedby="msg"'} required>
${isRegister ? '<p class="hint" id="passwordHint">Mínimo de 10 caracteres.</p><label for="password2">Confirmar senha</label><input id="password2" name="password2" type="password" autocomplete="new-password" minlength="10" required aria-describedby="msg">' : ""}
<div id="msg" class="error" role="alert"></div>
<button class="primary full" id="authSubmit" type="submit">${isRegister ? "Criar conta" : "Entrar"}</button>
</form>
<p class="small muted" style="margin-top:20px">${isRegister ? "Já tenho conta" : "Ainda não tenho conta"} · <a href="${isRegister ? "/login" : "/cadastro"}">${isRegister ? "Entrar" : "Criar cadastro"}</a></p>
</section></main>`;
  const appMain = `<main class="shell">
<div class="pageHead"><div><h1>Painel</h1><p class="muted" style="margin:6px 0 0">Empresas, obrigações e cálculos da sua operação.</p></div>
<button class="primary" id="newBtn" type="button">Nova empresa</button></div>
<div id="alertBanner"></div>
<nav class="quickActions" aria-label="Ações rápidas">
<button class="ghost" type="button" id="qaRevenue">Registrar receita</button>
<button class="ghost" type="button" id="qaCalc">Calcular imposto</button>
<a class="btn secondary" href="#obrigacoes">Ver obrigações</a>
<button class="ghost" type="button" id="qaExport">Exportar indicadores (CSV)</button>
<button class="ghost" type="button" id="qaExportAudits">Exportar cálculos (CSV)</button>
</nav>
<section aria-label="Indicadores"><div class="cards" id="kpiCards">
<div class="kpi"><span class="label">Empresas</span><strong id="count">—</strong><span class="sub">cadastradas na conta</span></div>
<div class="kpi"><span class="label">Receita no ano</span><strong id="kpiRevenue">—</strong><span class="sub" id="kpiRevenueSub">empresa selecionada</span></div>
<div class="kpi"><span class="label">Impostos pagos no ano</span><strong id="kpiTaxes">—</strong><span class="sub" id="kpiTaxesSub">empresa selecionada</span></div>
<div class="kpi"><span class="label">Próxima obrigação</span><strong id="kpiNext">—</strong><span class="sub" id="kpiNextSub">sem vencimento próximo</span></div>
</div></section>
<section class="panel" aria-labelledby="chartTitle">
<div class="statusLine"><div><h2 id="chartTitle">Receita mensal</h2><p class="muted small" style="margin:0">Valores em reais (R$), por mês de competência.</p></div>
<span class="pill" id="analyticsStatus">Carregando</span></div>
<div class="controls">
<div class="field"><label for="analyticsItemSelect">Empresa</label><select id="analyticsItemSelect"></select></div>
<div class="field"><label for="analyticsPeriod">Período</label><select id="analyticsPeriod">
<option value="7d">Últimos 7 dias</option><option value="30d">Últimos 30 dias</option>
<option value="90d">Últimos 90 dias</option><option value="12m" selected>Últimos 12 meses</option><option value="all">Todo o histórico</option>
</select></div>
<button class="ghost" type="button" id="dashRefresh">Atualizar</button>
</div>
<div id="dashChart" role="img" aria-label="Gráfico de barras da receita mensal em reais"></div>
<p class="chartCaption" id="dashChartCaption"></p>
</section>
<section class="panel" id="obrigacoes" aria-labelledby="obligationsTitle">
<div class="statusLine"><div><h2 id="obligationsTitle">Obrigações</h2><p class="muted small" style="margin:0">Vencimentos da empresa selecionada, do mais próximo ao mais distante.</p></div>
<button class="ghost" type="button" id="generateMei">Gerar obrigações do MEI</button></div>
<div id="obligationAlerts" aria-live="polite"></div>
<div class="list" id="obligationsList"><div class="empty">Carregando obrigações…</div></div>
</section>
<section class="panel" id="calculadoras" aria-labelledby="calcTitle">
<h2 id="calcTitle">Calculadoras</h2>
<p class="muted small" style="margin:0">O resultado mostra a versão da regra e a fonte oficial usadas. Cálculo não substitui o contador.</p>
<form id="calcForm">
<div class="calcGrid">
<div><label for="calcType">Tipo de cálculo</label><select id="calcType">
<option value="mei">MEI — limite e DAS</option>
<option value="simples-i">Simples Nacional — Anexo I</option>
<option value="simples-ii">Simples Nacional — Anexo II</option>
<option value="irpf">IRPF mensal</option>
<option value="carne-leao">Carnê-leão mensal</option>
</select></div>
<div><label for="calcYear">Ano</label><input id="calcYear" type="number" min="2020" max="2100" step="1" required></div>
<div><label for="calcMonth">Mês</label><input id="calcMonth" type="number" min="1" max="12" step="1" required></div>
</div>
<div class="calcGrid" id="calcFields"></div>
<div id="calcMsg" class="error" role="alert"></div>
<button class="primary" id="calcSubmit" type="submit" style="margin-top:18px">Calcular</button>
</form>
<div id="calcResult" aria-live="polite"></div>
</section>
<section class="panel" id="exportacao-contador" aria-labelledby="exportTitle">
<h2 id="exportTitle">Exportação para contador</h2>
<p class="muted small" style="margin:0">Um lançamento declarado por linha: data | descrição | categoria | documento | valor em centavos (inteiro, com sinal). A competência é o mês da data. Nada é inferido de receitas ou pagamentos.</p>
<form id="exportForm">
<label for="exportEntries">Lançamentos</label>
<textarea id="exportEntries" rows="5" placeholder="2026-12-05 | Receita declarada | receita | NF-1 | 150000"></textarea>
<div class="calcGrid">
<div><label for="exportDelimiter">Separador de colunas</label><select id="exportDelimiter"><option value=";">Ponto e vírgula (;)</option><option value=",">Vírgula (,)</option></select></div>
<div><label for="exportDecimal">Separador decimal</label><select id="exportDecimal"><option value=",">Vírgula (,)</option><option value=".">Ponto (.)</option></select></div>
<div><label for="exportLineEnding">Quebra de linha</label><select id="exportLineEnding"><option value="crlf">Windows (CRLF)</option><option value="lf">Unix (LF)</option></select></div>
<div><label for="exportTotals">Totais</label><select id="exportTotals"><option value="1">Incluir totais</option><option value="0">Sem totais</option></select></div>
</div>
<div id="exportMsg" class="error" role="alert"></div>
<button class="primary" id="exportDownload" type="submit" style="margin-top:18px">Baixar CSV para o contador</button>
</form>
</section>
<section class="panel" id="empresas" aria-labelledby="companiesTitle">
<h2 id="companiesTitle">Empresas</h2>
<div class="searchRow"><div class="field"><label for="globalSearch">Buscar empresa</label>
<input id="globalSearch" type="search" placeholder="Razão social, CNPJ ou UF"></div></div>
<div class="list" id="list"><div class="empty">Carregando empresas…</div></div>
</section>
</main>
<div class="overlay" id="modal"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
<form id="createForm"><h2 id="modalTitle">Nova empresa</h2>
<p class="muted small">Dados sintéticos ou reais da empresa; o regime define obrigações e calculadoras.</p>
<div id="fields"></div>
<div id="createMsg" class="error" role="alert"></div>
<div class="dialogActions"><button class="primary" id="createSubmit" type="submit">Salvar empresa</button>
<button class="ghost" type="button" id="close">Cancelar</button></div>
</form></div></div>
<div class="overlay" id="revenueModal"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="revenueTitle">
<form id="revenueForm"><h2 id="revenueTitle">Registrar receita</h2>
<p class="muted small">Receita do mês de competência da empresa selecionada.</p>
<label for="revenueMonth">Mês de competência</label><input id="revenueMonth" type="month" required>
<label for="revenueAmount">Valor da receita (R$)</label><input id="revenueAmount" type="number" min="0" step="0.01" inputmode="decimal" required>
<div id="revenueMsg" class="error" role="alert"></div>
<div class="dialogActions"><button class="primary" id="revenueSubmit" type="submit">Salvar receita</button>
<button class="ghost" type="button" id="revenueClose">Cancelar</button></div>
</form></div></div>
<div class="overlay" id="confirmModal"><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmText">
<h2 id="confirmTitle">Excluir empresa</h2>
<p id="confirmText"></p>
<div class="dialogActions"><button class="danger" id="confirmDelete" type="button">Excluir empresa</button>
<button class="ghost" id="confirmCancel" type="button">Cancelar</button></div>
</div></div>
<div class="drawerWrap" id="accountDrawer"><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle">
<div class="drawerHead"><h2 id="drawerTitle">Configurações da conta</h2>
<button class="ghost" type="button" id="closeAccount">Fechar</button></div>
<div id="accountState" class="muted" style="margin-top:14px">Carregando…</div>
<form id="accountForm">
<label for="displayName">Nome de exibição</label><input id="displayName" maxlength="120" autocomplete="name">
<label for="accountEmail">E-mail</label><input id="accountEmail" type="email" required autocomplete="email">
<label for="timezone">Fuso horário</label><input id="timezone" value="America/Sao_Paulo">
<label for="locale">Idioma</label><input id="locale" value="pt-BR">
<button class="primary full" type="submit">Salvar preferências</button>
</form>
<div class="sectionTitle">PLANO</div>
<div class="item"><div class="statusLine"><strong id="planName">Gratuito</strong><span class="pill" id="planStatus">Ativo</span></div></div>
<div class="sectionTitle">ALTERAR SENHA</div>
<form id="passwordForm">
<label for="currentPassword">Senha atual</label><input id="currentPassword" type="password" autocomplete="current-password" required>
<label for="newPassword">Nova senha</label><input id="newPassword" type="password" minlength="10" autocomplete="new-password" required aria-describedby="newPasswordHint">
<p class="hint" id="newPasswordHint">Mínimo de 10 caracteres.</p>
<button class="primary full" type="submit">Atualizar senha</button>
</form>
<div class="sectionTitle">NOTIFICAÇÕES</div>
<div id="notifications"><p class="muted">Carregando…</p></div>
<button type="button" class="ghost full" id="readAll">Marcar tudo como lido</button>
<div class="sectionTitle">ATIVIDADE RECENTE</div>
<div id="activity"><p class="muted">Carregando…</p></div>
</aside></div>`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${mode === "auth" ? (isRegister ? "Criar conta" : "Entrar") : "Painel"} | Calma Fiscal</title>
<meta name="robots" content="noindex,nofollow,noarchive">
<style>${PRIVATE_CSS}</style>
</head>
<body>
${header}
${mode === "auth" ? authMain : appMain}
<script>window.__taxPath=${JSON.stringify(path)};</script>
<script>${CLIENT_JS}</script>
</body>
</html>`;
};

const CLIENT_JS = `
(function(){
"use strict";
var path = window.__taxPath || location.pathname;
var token = null;
try { token = localStorage.getItem("token"); } catch (e) { token = null; }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(m){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]; }); }
function brl(v){ return Number(v || 0).toLocaleString("pt-BR", {style:"currency", currency:"BRL"}); }
function fmtDate(iso){
  if(!iso) return "sem data";
  var p = String(iso).slice(0,10).split("-");
  return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : String(iso);
}
function toast(message, isError){
  var t = $("toast");
  if(!t){ t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
  t.className = "toast" + (isError ? " errorToast" : "");
  t.setAttribute("role", isError ? "alert" : "status");
  t.textContent = message;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(function(){ t.remove(); }, 4200);
}
function setBusy(btn, busy, busyText){
  if(!btn) return;
  if(busy){ btn.dataset.label = btn.textContent; btn.textContent = busyText; btn.disabled = true; }
  else { btn.disabled = false; if(btn.dataset.label) btn.textContent = btn.dataset.label; }
}
// Diálogos: foco preso, Esc fecha, foco devolvido a quem abriu.
var openStack = [];
function openOverlay(el){
  if(!el) return;
  el.classList.add("on");
  openStack.push({el: el, opener: document.activeElement});
  var first = el.querySelector("input, select, textarea, button:not([disabled])");
  if(first) first.focus();
}
function closeOverlay(el){
  if(!el) return;
  el.classList.remove("on");
  for(var i = openStack.length - 1; i >= 0; i--){
    if(openStack[i].el === el){
      var opener = openStack[i].opener;
      openStack.splice(i, 1);
      if(opener && opener.focus) opener.focus();
      break;
    }
  }
}
document.addEventListener("keydown", function(e){
  if(!openStack.length) return;
  var top = openStack[openStack.length - 1].el;
  if(e.key === "Escape"){ e.preventDefault(); closeOverlay(top); return; }
  if(e.key !== "Tab") return;
  var focusables = Array.prototype.slice.call(top.querySelectorAll("a[href], button:not([disabled]), input, select, textarea, [tabindex]"))
    .filter(function(el){ return el.offsetParent !== null; });
  if(!focusables.length) return;
  var first = focusables[0], last = focusables[focusables.length - 1];
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
});
["modal","revenueModal","confirmModal","accountDrawer"].forEach(function(id){
  var el = $(id);
  if(el) el.addEventListener("mousedown", function(e){ if(e.target === el) closeOverlay(el); });
});

// ---- Autenticação ----
var authForm = $("authForm");
if(authForm){
  authForm.addEventListener("submit", function(e){
    e.preventDefault();
    var msg = $("msg"), btn = $("authSubmit");
    msg.textContent = "";
    var email = $("email").value.trim(), password = $("password").value;
    if(!email || email.indexOf("@") < 1){ msg.textContent = "Informe um e-mail válido."; $("email").focus(); return; }
    if(path === "/cadastro"){
      if(password.length < 10){ msg.textContent = "A senha precisa ter pelo menos 10 caracteres."; $("password").focus(); return; }
      if(password !== $("password2").value){ msg.textContent = "As senhas não conferem. Confira e tente de novo."; $("password2").focus(); return; }
    }
    setBusy(btn, true, path === "/cadastro" ? "Criando conta…" : "Entrando…");
    fetch(path === "/cadastro" ? "/api/auth/register" : "/api/auth/login", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({email: email, password: password})
    }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(d){ return {ok: r.ok, d: d}; }); })
    .then(function(res){
      if(!res.ok) throw new Error(res.d.error || "Não foi possível concluir. Confira os dados e tente de novo.");
      try { localStorage.setItem("token", res.d.token); } catch (err) {}
      location.href = "/dashboard";
    }).catch(function(err){
      msg.textContent = err.message;
      setBusy(btn, false);
    });
  });
  return;
}

// ---- Painel ----
if(!token){ location.href = "/login"; return; }
function api(url, options){
  options = options || {};
  options.headers = Object.assign({"Authorization":"Bearer " + token}, options.headers || {});
  if(options.body) options.headers["Content-Type"] = "application/json";
  return fetch(url, options).then(function(r){
    if(r.status === 401){ try { localStorage.removeItem("token"); } catch (e) {} location.href = "/login"; throw new Error("Sessão expirada."); }
    return r.json().catch(function(){ return {}; }).then(function(d){
      if(!r.ok) throw new Error(d.error || "Não foi possível concluir a operação.");
      return d;
    });
  });
}
function logout(){ try { localStorage.removeItem("token"); } catch (e) {} location.href = "/login"; }
if($("logout")) $("logout").addEventListener("click", logout);
if($("logoutMobile")) $("logoutMobile").addEventListener("click", logout);

var items = [], selectedId = null, dashboardData = null, obligations = [];
function selectedCompany(){ return items.filter(function(x){ return String(x.id) === String(selectedId); })[0] || items[0] || null; }
var REGIME = {mei:"MEI", simples:"Simples Nacional", other:"Outro regime"};
var STATUS = {pending:"Pendente", done:"Concluída", overdue:"Vencida"};

function renderCompanies(){
  $("count").textContent = items.length;
  var q = ($("globalSearch").value || "").toLowerCase().trim();
  var visible = items.filter(function(x){
    return !q || (String(x.legal_name || "") + " " + String(x.cnpj || "") + " " + String(x.state || "")).toLowerCase().indexOf(q) >= 0;
  });
  if(!items.length){
    $("list").innerHTML = '<div class="empty"><p>Nenhuma empresa cadastrada ainda.</p><button class="primary" type="button" id="emptyNew">Cadastrar primeira empresa</button></div>';
    $("emptyNew").addEventListener("click", function(){ openCompanyForm(null); });
    return;
  }
  if(!visible.length){ $("list").innerHTML = '<div class="empty">Nenhuma empresa encontrada para essa busca.</div>'; return; }
  $("list").innerHTML = visible.map(function(x){
    return '<div class="row"><div><strong>' + esc(x.legal_name || "Empresa") + '</strong>' +
      '<div class="muted small">' + esc(x.cnpj || "CNPJ não informado") + " · " + esc(x.state || "UF não informada") +
      (x.city ? " · " + esc(x.city) : "") + '</div></div>' +
      '<span class="pill">' + esc(REGIME[x.regime] || x.regime || "regime não informado") + '</span>' +
      '<div class="actions"><button class="ghost" type="button" data-edit="' + esc(x.id) + '">Editar</button>' +
      '<button class="ghost" type="button" data-delete="' + esc(x.id) + '">Excluir</button></div></div>';
  }).join("");
  Array.prototype.forEach.call($("list").querySelectorAll("[data-edit]"), function(b){
    b.addEventListener("click", function(){ openCompanyForm(b.getAttribute("data-edit")); });
  });
  Array.prototype.forEach.call($("list").querySelectorAll("[data-delete]"), function(b){
    b.addEventListener("click", function(){ askDelete(b.getAttribute("data-delete")); });
  });
}
$("globalSearch").addEventListener("input", renderCompanies);

function renderObligations(){
  if(!obligations.length){
    $("obligationsList").innerHTML = '<div class="empty">Nenhuma obrigação para a empresa selecionada. Se ela é MEI, use “Gerar obrigações do MEI”.</div>';
    $("kpiNext").textContent = "—"; $("kpiNextSub").textContent = "sem vencimento próximo";
    return;
  }
  var today = new Date(); today.setHours(0,0,0,0);
  var sorted = obligations.slice().sort(function(a,b){ return String(a.due_date).localeCompare(String(b.due_date)); });
  var next = sorted.filter(function(o){ return o.status !== "done"; })[0];
  if(next){ $("kpiNext").textContent = fmtDate(next.due_date); $("kpiNextSub").textContent = next.name || next.code || ""; }
  $("obligationsList").innerHTML = sorted.map(function(o){
    var due = o.due_date ? new Date(String(o.due_date).slice(0,10) + "T12:00:00") : null;
    var overdue = o.status !== "done" && due && due < today;
    var status = overdue ? "overdue" : (o.status || "pending");
    return '<div class="row"><div><strong>' + esc(o.name || o.code || "Obrigação") + '</strong>' +
      '<div class="muted small">' + esc(o.code || "") + " · vence em <strong>" + fmtDate(o.due_date) + "</strong></div></div>" +
      '<span class="pill' + (status === "overdue" ? " overdue" : status === "done" ? " done" : "") + '">' + esc(STATUS[status] || status) + "</span>" +
      (o.status !== "done" ? '<div class="actions"><button class="ghost" type="button" data-done="' + esc(o.id) + '">Marcar como concluída</button></div>' : "") +
      "</div>";
  }).join("");
  Array.prototype.forEach.call($("obligationsList").querySelectorAll("[data-done]"), function(b){
    b.addEventListener("click", function(){
      var company = selectedCompany(); if(!company) return;
      setBusy(b, true, "Salvando…");
      api("/api/obligations/" + encodeURIComponent(company.id) + "/" + encodeURIComponent(b.getAttribute("data-done")), {
        method: "PATCH", body: JSON.stringify({status: "done"})
      }).then(function(){ toast("Obrigação marcada como concluída."); return loadCompanyData(); })
      .catch(function(err){ toast(err.message, true); setBusy(b, false); });
    });
  });
}

function renderChart(monthly){
  var box = $("dashChart"), caption = $("dashChartCaption");
  if(!monthly || !monthly.length){
    box.innerHTML = '<div class="empty">Sem receita registrada no período. Use “Registrar receita” para lançar o mês.</div>';
    caption.textContent = "";
    return;
  }
  var max = Math.max.apply(null, monthly.map(function(x){ return Number(x.amount || 0); }).concat([1]));
  box.innerHTML = '<div class="bars">' + monthly.map(function(x){
    var amount = Number(x.amount || 0);
    var h = Math.max(3, Math.round(amount / max * 130));
    var label = String(x.reference_month).slice(0,7).split("-").reverse().join("/");
    return '<div class="barWrap" title="' + esc(label + ": " + brl(amount)) + '">' +
      '<span class="barValue">' + esc(brl(amount)) + '</span>' +
      '<div class="chartBar" style="height:' + h + 'px"></div>' +
      '<span class="barLabel">' + esc(label) + "</span></div>";
  }).join("") + "</div>";
  var total = monthly.reduce(function(s,x){ return s + Number(x.amount || 0); }, 0);
  caption.textContent = "Total do período: " + brl(total) + " em " + monthly.length + " mês(es) com registro. Eixo vertical em reais (R$).";
}

function loadCompanyData(){
  var company = selectedCompany();
  if(!company){
    $("analyticsStatus").textContent = "Sem empresa";
    renderChart([]); obligations = []; renderObligations();
    $("kpiRevenue").textContent = "—"; $("kpiTaxes").textContent = "—";
    return Promise.resolve();
  }
  selectedId = company.id;
  $("analyticsItemSelect").value = company.id;
  $("analyticsStatus").textContent = "Carregando";
  var period = $("analyticsPeriod").value;
  return Promise.all([
    api("/api/dashboard/" + encodeURIComponent(company.id)),
    api("/api/dashboard/" + encodeURIComponent(company.id) + "/analytics?period=" + encodeURIComponent(period))
  ]).then(function(res){
    var dash = res[0], analytics = res[1];
    dashboardData = {dash: dash, analytics: analytics, company: company};
    obligations = dash.obligations || analytics.obligations || [];
    $("kpiRevenue").textContent = brl(dash.revenueYearToDate);
    $("kpiRevenueSub").textContent = (company.legal_name || "empresa") + " · " + (dash.year || "");
    $("kpiTaxes").textContent = brl(dash.taxesPaidYearToDate);
    $("kpiTaxesSub").textContent = "carga de " + Number(dash.estimatedTaxLoadOnRevenue || 0).toLocaleString("pt-BR", {maximumFractionDigits:2}) + "% sobre a receita";
    renderChart(analytics.monthlyRevenue || []);
    renderObligations();
    loadObligationAlerts(company);
    $("analyticsStatus").textContent = "Atualizado";
  }).catch(function(err){
    $("analyticsStatus").textContent = "Indisponível";
    $("dashChart").innerHTML = '<div class="empty">Não foi possível carregar os indicadores agora. Tente “Atualizar” em instantes.</div>';
    toast(err.message, true);
  });
}

function loadAlerts(){
  return api("/api/platform/notifications?limit=12").then(function(d){
    var unread = (d.notifications || []).filter(function(n){ return !n.read_at; });
    if(!unread.length){ $("alertBanner").innerHTML = ""; return; }
    $("alertBanner").innerHTML = '<div class="alertBanner" role="status"><div><strong>' + unread.length +
      (unread.length === 1 ? " alerta não lido" : " alertas não lidos") + "</strong><div class='small'>" +
      esc(unread[0].title || "") + '</div></div><button class="ghost" type="button" id="openAlerts">Ver alertas</button></div>';
    $("openAlerts").addEventListener("click", openAccount);
  }).catch(function(){ /* alerta é complementar; o painel segue sem ele */ });
}

function load(){
  return api("/api/companies").then(function(d){
    items = d.companies || [];
    if(!selectedId && items[0]) selectedId = items[0].id;
    $("analyticsItemSelect").innerHTML = items.map(function(x){
      return '<option value="' + esc(x.id) + '">' + esc(x.legal_name || "Empresa") + "</option>";
    }).join("");
    renderCompanies();
    return Promise.all([loadCompanyData(), loadAlerts()]);
  }).catch(function(err){
    $("list").innerHTML = '<div class="empty">Não foi possível carregar as empresas agora. Recarregue a página para tentar de novo.</div>';
    toast(err.message, true);
  });
}
$("dashRefresh").addEventListener("click", loadCompanyData);
$("analyticsPeriod").addEventListener("change", loadCompanyData);
$("analyticsItemSelect").addEventListener("change", function(e){ selectedId = e.target.value; loadCompanyData(); });
$("generateMei").addEventListener("click", function(){
  var company = selectedCompany();
  if(!company){ toast("Cadastre uma empresa primeiro.", true); return; }
  if(company.regime !== "mei"){ toast("A empresa selecionada não está configurada como MEI.", true); return; }
  var btn = $("generateMei"); setBusy(btn, true, "Gerando…");
  api("/api/obligations/" + encodeURIComponent(company.id) + "/generate-mei", {
    method: "POST", body: JSON.stringify({year: new Date().getFullYear()})
  }).then(function(){ toast("Obrigações do MEI geradas."); return loadCompanyData(); })
  .catch(function(err){ toast(err.message, true); })
  .then(function(){ setBusy(btn, false); });
});

// ---- Empresa: criar/editar/excluir ----
var editingId = null;
function openCompanyForm(id){
  editingId = id || null;
  var x = id ? items.filter(function(v){ return String(v.id) === String(id); })[0] : null;
  $("modalTitle").textContent = x ? "Editar empresa" : "Nova empresa";
  $("createSubmit").textContent = x ? "Salvar alterações" : "Salvar empresa";
  $("createMsg").textContent = "";
  $("fields").innerHTML =
    '<label for="fLegalName">Razão social</label><input id="fLegalName" name="legalName" required autocomplete="organization" value="' + esc(x ? x.legal_name || "" : "") + '">' +
    '<label for="fCnpj">CNPJ</label><input id="fCnpj" name="cnpj" inputmode="numeric" autocomplete="off" placeholder="00.000.000/0000-00" value="' + esc(x ? x.cnpj || "" : "") + '">' +
    '<label for="fRegime">Regime</label><select id="fRegime" name="regime">' +
    '<option value="mei"' + (x && x.regime === "mei" ? " selected" : "") + ">MEI</option>" +
    '<option value="simples"' + (x && x.regime === "simples" ? " selected" : "") + ">Simples Nacional</option>" +
    '<option value="other"' + (x && x.regime === "other" ? " selected" : "") + ">Outro</option></select>" +
    '<label for="fState">UF</label><input id="fState" name="state" maxlength="2" autocomplete="address-level1" placeholder="GO" value="' + esc(x ? x.state || "" : "") + '">' +
    '<label for="fCity">Cidade</label><input id="fCity" name="city" maxlength="120" autocomplete="address-level2" value="' + esc(x ? x.city || "" : "") + '">' +
    '<label for="fActivity">Atividade</label><input id="fActivity" name="activity" maxlength="200" placeholder="comércio, serviços…" value="' + esc(x ? x.activity || "" : "") + '">';
  openOverlay($("modal"));
}
$("newBtn").addEventListener("click", function(){ openCompanyForm(null); });
$("close").addEventListener("click", function(){ closeOverlay($("modal")); });
$("createForm").addEventListener("submit", function(e){
  e.preventDefault();
  var btn = $("createSubmit"), msg = $("createMsg");
  msg.textContent = "";
  var body = {
    legalName: $("fLegalName").value.trim(), cnpj: $("fCnpj").value.trim(),
    regime: $("fRegime").value, state: $("fState").value.trim().toUpperCase(),
    city: $("fCity").value.trim(), activity: $("fActivity").value.trim()
  };
  if(!body.legalName){ msg.textContent = "Informe a razão social da empresa."; $("fLegalName").focus(); return; }
  setBusy(btn, true, "Salvando…");
  api(editingId ? "/api/companies/" + encodeURIComponent(editingId) : "/api/companies", {
    method: editingId ? "PATCH" : "POST", body: JSON.stringify(body)
  }).then(function(){
    closeOverlay($("modal"));
    toast(editingId ? "Empresa atualizada." : "Empresa cadastrada.");
    editingId = null;
    return load();
  }).catch(function(err){ msg.textContent = err.message; })
  .then(function(){ setBusy(btn, false); });
});
var pendingDeleteId = null;
function askDelete(id){
  var x = items.filter(function(v){ return String(v.id) === String(id); })[0];
  pendingDeleteId = id;
  $("confirmText").textContent = "Excluir “" + (x ? x.legal_name || "empresa" : "empresa") +
    "”? Receitas, obrigações e cálculos ligados a ela deixam de aparecer no painel. Essa ação não tem desfazer.";
  openOverlay($("confirmModal"));
  $("confirmCancel").focus();
}
$("confirmCancel").addEventListener("click", function(){ closeOverlay($("confirmModal")); });
$("confirmDelete").addEventListener("click", function(){
  if(!pendingDeleteId) return;
  var btn = $("confirmDelete"); setBusy(btn, true, "Excluindo…");
  api("/api/companies/" + encodeURIComponent(pendingDeleteId), {method: "DELETE"})
  .then(function(){
    closeOverlay($("confirmModal"));
    if(String(selectedId) === String(pendingDeleteId)) selectedId = null;
    pendingDeleteId = null;
    toast("Empresa excluída.");
    return load();
  }).catch(function(err){ toast(err.message, true); })
  .then(function(){ setBusy(btn, false); });
});

// ---- Receita ----
$("qaRevenue").addEventListener("click", function(){
  if(!selectedCompany()){ toast("Cadastre uma empresa antes de registrar receita.", true); return; }
  $("revenueMsg").textContent = "";
  var now = new Date();
  $("revenueMonth").value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  openOverlay($("revenueModal"));
});
$("revenueClose").addEventListener("click", function(){ closeOverlay($("revenueModal")); });
$("revenueForm").addEventListener("submit", function(e){
  e.preventDefault();
  var company = selectedCompany(); if(!company) return;
  var btn = $("revenueSubmit"), msg = $("revenueMsg");
  msg.textContent = "";
  var amount = Number($("revenueAmount").value);
  if(!$("revenueMonth").value){ msg.textContent = "Informe o mês de competência."; $("revenueMonth").focus(); return; }
  if(!isFinite(amount) || amount < 0){ msg.textContent = "Informe um valor de receita válido, maior ou igual a zero."; $("revenueAmount").focus(); return; }
  setBusy(btn, true, "Salvando…");
  api("/api/revenue/" + encodeURIComponent(company.id), {
    method: "POST", body: JSON.stringify({referenceMonth: $("revenueMonth").value, amount: amount})
  }).then(function(){
    closeOverlay($("revenueModal"));
    toast("Receita registrada.");
    return loadCompanyData();
  }).catch(function(err){ msg.textContent = err.message; })
  .then(function(){ setBusy(btn, false); });
});

// ---- Exportação ----
function downloadCsv(filename, text){
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type: "text/csv;charset=utf-8"}));
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
}
$("qaExport").addEventListener("click", function(){
  if(!dashboardData){ toast("Carregue uma empresa antes de exportar.", true); return; }
  var nl = String.fromCharCode(10);
  var rows = [["empresa","indicador","valor"],
    [dashboardData.company.legal_name || "", "receita_no_ano", dashboardData.dash.revenueYearToDate],
    [dashboardData.company.legal_name || "", "impostos_pagos_no_ano", dashboardData.dash.taxesPaidYearToDate]];
  (dashboardData.analytics.monthlyRevenue || []).forEach(function(x){
    rows.push([dashboardData.company.legal_name || "", "receita_" + String(x.reference_month).slice(0,7), x.amount]);
  });
  downloadCsv("indicadores.csv", rows.map(function(r){
    return r.map(function(v){ return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(";");
  }).join(nl));
  toast("Indicadores exportados em CSV.");
});
$("qaExportAudits").addEventListener("click", function(){
  var company = selectedCompany();
  if(!company){ toast("Cadastre uma empresa antes de exportar.", true); return; }
  var btn = $("qaExportAudits"); setBusy(btn, true, "Exportando…");
  fetch("/api/tax/calculation-audits/export?companyId=" + encodeURIComponent(company.id) + "&format=csv", {
    headers: {"Authorization":"Bearer " + token}
  }).then(function(r){
    if(!r.ok) throw new Error("Não foi possível exportar os cálculos agora.");
    return r.text();
  }).then(function(text){
    downloadCsv("calculos.csv", text);
    toast("Histórico de cálculos exportado em CSV.");
  }).catch(function(err){ toast(err.message, true); })
  .then(function(){ setBusy(btn, false); });
});
$("qaCalc").addEventListener("click", function(){
  $("calculadoras").scrollIntoView({behavior:"smooth", block:"start"});
  $("calcType").focus();
});

// ---- Calculadoras ----
var CALC_FIELDS = {
  "mei": [
    ["revenueYearToDate","Receita acumulada no ano (R$)","number"],
    ["activity","Atividade","select:services=Serviços,commerce=Comércio,commerce_services=Comércio e serviços"]
  ],
  "simples-i": [["revenue12m","Receita dos últimos 12 meses (R$)","number"],["monthlyRevenue","Receita do mês (R$)","number"]],
  "simples-ii": [["revenue12m","Receita dos últimos 12 meses (R$)","number"],["monthlyRevenue","Receita do mês (R$)","number"]],
  "irpf": [["grossIncome","Rendimento bruto do mês (R$)","number"],["dependents","Dependentes","int"],["otherDeductions","Outras deduções legais (R$)","number"]],
  "carne-leao": [
    ["incomeFromIndividuals","Rendimentos de pessoa física (R$)","number"],
    ["rentIncome","Aluguel recebido de pessoa física (R$)","number"],
    ["incomeFromAbroad","Rendimentos do exterior em R$","number"],
    ["livroCaixaExpenses","Despesas de livro-caixa (R$)","number"],
    ["officialSocialSecurity","Previdência oficial — INSS (R$)","number"],
    ["alimonyPaid","Pensão alimentícia (R$)","number"],
    ["dependents","Dependentes","int"]
  ]
};
var CALC_ENDPOINT = {
  "mei": "/api/tax/mei/load",
  "simples-i": "/api/tax/simples-nacional/anexo-i",
  "simples-ii": "/api/tax/simples-nacional/anexo-ii",
  "irpf": "/api/tax/irpf/monthly",
  "carne-leao": "/api/tax/irpf/carne-leao"
};
function renderCalcFields(){
  var type = $("calcType").value;
  $("calcFields").innerHTML = CALC_FIELDS[type].map(function(f){
    var id = "calc_" + f[0];
    if(f[2].indexOf("select:") === 0){
      var opts = f[2].slice(7).split(",").map(function(o){
        var p = o.split("=");
        return '<option value="' + esc(p[0]) + '">' + esc(p[1]) + "</option>";
      }).join("");
      return '<div><label for="' + id + '">' + esc(f[1]) + '</label><select id="' + id + '">' + opts + "</select></div>";
    }
    return '<div><label for="' + id + '">' + esc(f[1]) + '</label><input id="' + id + '" type="number" min="0" step="' +
      (f[2] === "int" ? "1" : "0.01") + '" inputmode="decimal" value="0" required></div>';
  }).join("");
}
$("calcType").addEventListener("change", renderCalcFields);
var nowDate = new Date();
$("calcYear").value = nowDate.getFullYear();
$("calcMonth").value = nowDate.getMonth() + 1;
renderCalcFields();
var RESULT_LABELS = {
  annualLimit:"Limite anual (R$)", revenueYearToDate:"Receita acumulada (R$)", remainingLimit:"Restante do limite (R$)",
  percentageUsed:"Limite usado (%)", estimatedDasMonthly:"DAS mensal estimado (R$)", projectedAnnualRevenue:"Projeção anual (R$)",
  monthlySafeRevenueToLimit:"Receita mensal segura (R$)", taxDue:"Imposto devido (R$)", taxableBase:"Base de cálculo (R$)",
  effectiveRate:"Alíquota efetiva (%)", grossIncome:"Rendimento bruto (R$)", deductionApplied:"Dedução aplicada (R$)",
  darfAmount:"DARF a pagar (R$)", carryToNextMonth:"Acumula para o mês seguinte (R$)", dueDate:"Vencimento do DARF",
  monthlyTax:"DAS do mês (R$)", taxAmount:"Valor do imposto (R$)", bracket:"Faixa", rate:"Alíquota (%)"
};
function renderCalcResult(d){
  var entries = Object.keys(RESULT_LABELS).filter(function(k){ return d[k] !== undefined && d[k] !== null; });
  var extra = "";
  if(d.alerts && d.alerts.length){
    var ALERTS = {
      revenue_above_80_percent_of_limit:"Receita acima de 80% do limite do MEI.",
      revenue_near_mei_limit:"Receita perto do limite do MEI.",
      projection_above_mei_limit:"A projeção anual passa do limite do MEI."
    };
    extra += '<p class="error" role="alert">' + d.alerts.map(function(a){ return esc(ALERTS[a] || a); }).join(" ") + "</p>";
  }
  if(d.disclaimer) extra += '<p class="muted small">' + esc(d.disclaimer) + "</p>";
  var rule = d.ruleVersion || {};
  var ruleText = rule.code ? "Regra " + rule.code + (rule.version ? " · versão " + rule.version : "") +
    (rule.sourceReference ? " · " + rule.sourceReference : "") : "";
  if(!entries.length){
    $("calcResult").innerHTML = '<div class="result"><p style="margin:0">Cálculo concluído.</p>' + extra +
      (ruleText ? '<p class="muted small">' + esc(ruleText) + "</p>" : "") + "</div>";
    return;
  }
  $("calcResult").innerHTML = '<div class="result"><dl>' + entries.map(function(k){
    var v = d[k];
    var text = k === "dueDate" ? fmtDate(v)
      : /limit|revenue|das|taxdue|taxableBase|grossIncome|deductionApplied|darfAmount|carryToNextMonth|monthlyTax|taxAmount/i.test(k) ? brl(v)
      : Number(v).toLocaleString("pt-BR", {maximumFractionDigits:2});
    return "<div><dt>" + esc(RESULT_LABELS[k]) + "</dt><dd>" + esc(text) + "</dd></div>";
  }).join("") + "</dl>" + extra +
  (ruleText ? '<p class="muted small" style="margin-bottom:0">' + esc(ruleText) + "</p>" : "") + "</div>";
}
$("calcForm").addEventListener("submit", function(e){
  e.preventDefault();
  var type = $("calcType").value, btn = $("calcSubmit"), msg = $("calcMsg");
  msg.textContent = "";
  var company = selectedCompany();
  if((type === "mei" || type.indexOf("simples") === 0) && !company){
    msg.textContent = "Cadastre e selecione uma empresa para este cálculo (ele fica registrado no histórico).";
    return;
  }
  var body = {year: Number($("calcYear").value), month: Number($("calcMonth").value)};
  if(company) body.companyId = company.id;
  CALC_FIELDS[type].forEach(function(f){
    var el = $("calc_" + f[0]);
    body[f[0]] = f[2].indexOf("select:") === 0 ? el.value : Number(el.value || 0);
  });
  setBusy(btn, true, "Calculando…");
  api(CALC_ENDPOINT[type], {method: "POST", body: JSON.stringify(body)})
  .then(function(d){ renderCalcResult(d); })
  .catch(function(err){ msg.textContent = err.message; $("calcResult").innerHTML = ""; })
  .then(function(){ setBusy(btn, false); });
});

// ---- Conta / configurações ----
function loadAccount(){
  return Promise.all([
    api("/api/platform/me"),
    api("/api/platform/notifications?limit=12"),
    api("/api/platform/activity?limit=12")
  ]).then(function(res){
    var u = res[0].user || {};
    $("accountState").innerHTML = '<div class="statusLine"><span>' + esc(u.email || "") +
      '</span><span class="pill">' + esc(u.locale || "pt-BR") + "</span></div>";
    $("displayName").value = u.display_name || "";
    $("accountEmail").value = u.email || "";
    $("timezone").value = u.timezone || "America/Sao_Paulo";
    $("locale").value = u.locale || "pt-BR";
    var plan = String(u.plan || "free").toLowerCase();
    $("planName").textContent = plan === "free" ? "Gratuito" : plan;
    $("planStatus").textContent = u.trial_ends_at ? "Período de teste" : "Ativo";
    var ns = res[1].notifications || [];
    $("notifications").innerHTML = ns.length ? ns.map(function(n){
      return '<div class="item' + (n.read_at ? "" : " unread") + '"><strong>' + esc(n.title || "") + "</strong>" +
        '<div class="muted small">' + esc(n.body || "") + "</div>" +
        '<div class="muted small">' + esc(new Date(n.created_at).toLocaleString("pt-BR")) + (n.read_at ? "" : " · nova") + "</div></div>";
    }).join("") : '<p class="muted">Nenhuma notificação.</p>';
    var ac = res[2].activity || [];
    $("activity").innerHTML = ac.length ? ac.map(function(a){
      return '<div class="item"><strong>' + esc(a.event_type || "") + '</strong><div class="muted small">' +
        esc(a.entity_type || "sistema") + " · " + esc(new Date(a.created_at).toLocaleString("pt-BR")) + "</div></div>";
    }).join("") : '<p class="muted">Nenhuma atividade registrada.</p>';
  }).catch(function(err){ $("accountState").textContent = err.message; });
}
function openAccount(){ openOverlay($("accountDrawer")); loadAccount(); }
if($("openAccount")) $("openAccount").addEventListener("click", openAccount);
if($("openAccountMobile")) $("openAccountMobile").addEventListener("click", openAccount);
$("closeAccount").addEventListener("click", function(){ closeOverlay($("accountDrawer")); });
$("accountForm").addEventListener("submit", function(e){
  e.preventDefault();
  api("/api/platform/me", {method: "PATCH", body: JSON.stringify({
    displayName: $("displayName").value, email: $("accountEmail").value,
    timezone: $("timezone").value, locale: $("locale").value
  })}).then(function(){ toast("Preferências salvas."); return loadAccount(); })
  .catch(function(err){ toast(err.message, true); });
});
$("passwordForm").addEventListener("submit", function(e){
  e.preventDefault();
  if($("newPassword").value.length < 10){ toast("A nova senha precisa ter pelo menos 10 caracteres.", true); $("newPassword").focus(); return; }
  api("/api/platform/password", {method: "POST", body: JSON.stringify({
    currentPassword: $("currentPassword").value, newPassword: $("newPassword").value
  })}).then(function(){ e.target.reset(); toast("Senha atualizada."); })
  .catch(function(err){ toast(err.message, true); });
});
$("readAll").addEventListener("click", function(){
  api("/api/platform/notifications/read-all", {method: "POST", body: JSON.stringify({})})
  .then(function(){ return Promise.all([loadAccount(), loadAlerts()]); })
  .catch(function(err){ toast(err.message, true); });
});

function loadObligationAlerts(company){
  var now = new Date();
  var pad = function(n){ return String(n).padStart(2, "0"); };
  var referenceDate = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
  api("/api/obligations/" + encodeURIComponent(company.id) + "/alerts?referenceDate=" + referenceDate + "&windowDays=30")
  .then(function(ad){
    var levels = {vencida:"Vencida", hoje:"Vence hoje", proxima:"Próxima"};
    var alerts = (ad.alerts || []).slice(0, 8);
    if(!alerts.length){ $("obligationAlerts").innerHTML = '<p class="muted small" style="margin-top:14px">Nenhum alerta nos próximos 30 dias.</p>'; return; }
    $("obligationAlerts").innerHTML = '<div class="alertBanner" role="status" style="margin-top:14px"><div><strong>Alertas de obrigações</strong>' +
      alerts.map(function(o){
        var days = Number(o.daysUntilDue);
        var when = days < 0 ? Math.abs(days) + " dia(s) de atraso" : days === 0 ? "vence hoje" : "em " + days + " dia(s)";
        return '<div class="small">' + esc(o.title || "") + " · " + esc(fmtDate(o.dueDate)) + " · " + esc(when) +
          " (" + esc(levels[o.level] || o.level || "") + ")</div>";
      }).join("") + "</div></div>";
  }).catch(function(){ $("obligationAlerts").innerHTML = '<p class="muted small" style="margin-top:14px">Não foi possível carregar os alertas agora.</p>'; });
}
$("exportForm").addEventListener("submit", function(e){
  e.preventDefault();
  var company = selectedCompany(), msg = $("exportMsg"), btn = $("exportDownload");
  msg.textContent = "";
  if(!company){ msg.textContent = "Cadastre e selecione uma empresa antes de exportar."; return; }
  var lines = $("exportEntries").value.split(/\\r?\\n/).map(function(x){ return x.trim(); }).filter(Boolean);
  if(!lines.length){ msg.textContent = "Informe ao menos um lançamento declarado."; $("exportEntries").focus(); return; }
  var entries = [];
  for(var i = 0; i < lines.length; i++){
    var parts = lines[i].split("|").map(function(x){ return x.trim(); });
    if(parts.length !== 5 || !/^\\d{4}-\\d{2}-\\d{2}$/.test(parts[0]) || !/^-?(0|[1-9]\\d*)$/.test(parts[4])){
      msg.textContent = "Linha " + (i + 1) + " inválida: use data AAAA-MM-DD | descrição | categoria | documento | centavos inteiros.";
      $("exportEntries").focus();
      return;
    }
    entries.push({competence: parts[0].slice(0,7), date: parts[0], description: parts[1], category: parts[2], documentRef: parts[3], amountCents: parts[4]});
  }
  var delimiter = $("exportDelimiter").value, decimalSeparator = $("exportDecimal").value;
  if(delimiter === "," && decimalSeparator === ","){
    msg.textContent = "Vírgula não pode ser separador de colunas e decimal ao mesmo tempo.";
    return;
  }
  setBusy(btn, true, "Gerando CSV…");
  fetch("/api/companies/" + encodeURIComponent(company.id) + "/accountant-export", {
    method: "POST",
    headers: {"Authorization":"Bearer " + token, "Content-Type":"application/json"},
    body: JSON.stringify({entries: entries, delimiter: delimiter, decimalSeparator: decimalSeparator,
      lineEnding: $("exportLineEnding").value === "crlf" ? String.fromCharCode(13,10) : String.fromCharCode(10),
      includeTotals: $("exportTotals").value === "1"})
  }).then(function(r){
    if(r.status === 401){ try { localStorage.removeItem("token"); } catch (err) {} location.href = "/login"; throw new Error("Sessão expirada."); }
    if(!r.ok) return r.json().catch(function(){ return {}; }).then(function(d){ throw new Error(d.error || "Não foi possível exportar agora."); });
    var count = r.headers.get("X-Export-Entry-Count") || entries.length;
    var neutralized = r.headers.get("X-Export-Neutralized-Fields") || "0";
    return r.text().then(function(text){
      downloadCsv("exportacao-contador.csv", text);
      toast("CSV gerado: " + count + " lançamento(s), " + neutralized + " campo(s) neutralizado(s) contra fórmula.");
    });
  }).catch(function(err){ msg.textContent = err.message; })
  .then(function(){ setBusy(btn, false); });
});

load();
})();
`;
