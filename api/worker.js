/*
 * CaçaVoo — Proxy serverless (Cloudflare Worker)
 * ----------------------------------------------
 * Por que existe: o GitHub Pages é 100% estático, então não pode guardar
 * chaves de API nem contornar o CORS dos provedores. Este Worker faz isso:
 *   - guarda sua chave de API como "secret" (nunca vai pro frontend);
 *   - libera CORS para o seu site;
 *   - chama um provedor real de preços de voo;
 *   - NORMALIZA a resposta para o formato que o frontend (engine.js) espera.
 *
 * Provedores suportados (escolha 1 e configure o secret correspondente):
 *   - Kiwi.com / Tequila  -> faz virtual interlining (self-transfer) nativo.
 *                            Secret: TEQUILA_API_KEY
 *   - Travelpayouts       -> preços agregados (cache de baratos).
 *                            Secret: TRAVELPAYOUTS_TOKEN
 *
 * Deploy rápido:
 *   1) npm i -g wrangler
 *   2) wrangler secret put TEQUILA_API_KEY   (cole sua chave)
 *   3) wrangler deploy
 *   4) copie a URL .workers.dev e cole no CaçaVoo (⚙ Conectar preços reais).
 *
 * Formato de saída (por oferta):
 *   {
 *     id, price, currency, kind, stops, durationMin, distanceKm,
 *     carriers: [..], date, via, tags: [..], warnings: [..],
 *     segments: [{ from, to, carrier, carrierName, flightNo, durationMin, distanceKm }]
 *   }
 */

const PROVIDER = "tequila"; // "tequila" | "travelpayouts"

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "*";
    const cors = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
      "Access-Control-Max-Age": "86400",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "") {
      return json({ ok: true, service: "cacavoo-proxy", provider: PROVIDER }, cors);
    }
    if (url.pathname !== "/search") {
      return json({ error: "rota desconhecida" }, cors, 404);
    }

    const p = {
      from: (url.searchParams.get("from") || "").toUpperCase(),
      to: (url.searchParams.get("to") || "").toUpperCase(),
      date: url.searchParams.get("date") || "",
      adults: url.searchParams.get("adults") || "1",
      currency: url.searchParams.get("currency") || "BRL",
    };
    if (!/^[A-Z]{3}$/.test(p.from) || !/^[A-Z]{3}$/.test(p.to) || !p.date) {
      return json({ error: "parâmetros inválidos (from, to, date obrigatórios)" }, cors, 400);
    }

    try {
      let offers = [];
      if (PROVIDER === "tequila") offers = await searchTequila(p, env);
      else if (PROVIDER === "travelpayouts") offers = await searchTravelpayouts(p, env);
      return json({ offers }, cors);
    } catch (err) {
      return json({ error: String(err && err.message || err), offers: [] }, cors, 502);
    }
  },
};

function json(obj, cors, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors },
  });
}

/* ---------------- Kiwi.com / Tequila ---------------- */
// Docs: https://tequila.kiwi.com/  (endpoint /v2/search)
async function searchTequila(p, env) {
  const key = env.TEQUILA_API_KEY;
  if (!key) throw new Error("TEQUILA_API_KEY não configurada");
  const d = p.date.split("-"); // YYYY-MM-DD -> DD/MM/YYYY
  const dmy = `${d[2]}/${d[1]}/${d[0]}`;
  const qs = new URLSearchParams({
    fly_from: p.from,
    fly_to: p.to,
    date_from: dmy,
    date_to: dmy,
    adults: p.adults,
    curr: p.currency,
    limit: "50",
    sort: "price",
    // vehicle_type default inclui aircraft; virtual interlining vem marcado.
  });
  const r = await fetch("https://api.tequila.kiwi.com/v2/search?" + qs.toString(), {
    headers: { apikey: key, Accept: "application/json" },
  });
  if (!r.ok) throw new Error("Tequila HTTP " + r.status);
  const data = await r.json();
  return (data.data || []).map((it) => normalizeTequila(it, p));
}

function normalizeTequila(it, p) {
  const segments = (it.route || []).map((leg) => ({
    from: leg.flyFrom,
    to: leg.flyTo,
    carrier: leg.airline,
    carrierName: leg.airline,
    flightNo: (leg.airline || "") + (leg.flight_no || ""),
    durationMin: Math.round(((leg.aTimeUTC || 0) - (leg.dTimeUTC || 0)) / 60),
    distanceKm: null,
  }));
  const stops = Math.max(0, segments.length - 1);
  const selfTransfer = !!it.virtual_interlining;
  const tags = [];
  const warnings = [];
  if (selfTransfer) {
    tags.push("self-transfer");
    warnings.push("Virtual interlining (bilhetes combinados). Risco de conexão coberto pela Kiwi Guarantee se comprado no Kiwi.");
  }
  return {
    id: it.id || it.booking_token || (it.flyFrom + it.flyTo + it.local_departure),
    price: it.price,
    currency: p.currency,
    kind: selfTransfer ? "self" : (stops === 0 ? "direto" : "conexao"),
    stops,
    durationMin: Math.round((it.duration && it.duration.total ? it.duration.total : 0) / 60),
    distanceKm: Math.round(it.distance || 0),
    carriers: (it.airlines || []),
    date: p.date,
    via: stops > 0 && segments[0] ? segments[0].to : null,
    tags,
    warnings,
    segments,
    deepLink: it.deep_link || null,
  };
}

/* ---------------- Travelpayouts (preços em cache) ---------------- */
// Docs: https://support.travelpayouts.com/  (Data API / prices)
async function searchTravelpayouts(p, env) {
  const token = env.TRAVELPAYOUTS_TOKEN;
  if (!token) throw new Error("TRAVELPAYOUTS_TOKEN não configurada");
  const qs = new URLSearchParams({
    origin: p.from,
    destination: p.to,
    departure_at: p.date.slice(0, 7), // YYYY-MM
    currency: p.currency.toLowerCase(),
    token: token,
    limit: "30",
    sorting: "price",
    one_way: "true",
  });
  const r = await fetch("https://api.travelpayouts.com/aviasales/v3/prices_for_dates?" + qs.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!r.ok) throw new Error("Travelpayouts HTTP " + r.status);
  const data = await r.json();
  return (data.data || [])
    .filter((it) => (it.departure_at || "").slice(0, 10) === p.date)
    .map((it) => ({
      id: it.link || (it.origin_airport + it.destination_airport + it.departure_at),
      price: it.price,
      currency: p.currency,
      kind: it.transfers > 0 ? "conexao" : "direto",
      stops: it.transfers || 0,
      durationMin: it.duration || null,
      distanceKm: null,
      carriers: it.airline ? [it.airline] : [],
      date: p.date,
      via: null,
      tags: [],
      warnings: [],
      segments: [{
        from: it.origin_airport || p.from,
        to: it.destination_airport || p.to,
        carrier: it.airline,
        carrierName: it.airline,
        flightNo: (it.airline || "") + (it.flight_number || ""),
        durationMin: it.duration || null,
        distanceKm: null,
      }],
      deepLink: it.link ? "https://www.aviasales.com" + it.link : null,
    }));
}
