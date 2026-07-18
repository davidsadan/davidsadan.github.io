/*
 * Motor de busca de passagens — CaçaVoo
 * -------------------------------------
 * Responsável por:
 *   1. Geometria (haversine) e utilitários de aeroporto.
 *   2. Gerador de ofertas realista para o MODO DEMONSTRAÇÃO (sem API).
 *   3. Estratégias de "fare-hacking" que as companhias não destacam:
 *        - Hidden-city (cidade oculta)
 *        - Self-transfer / virtual interlining
 *        - Split ticketing
 *        - Datas e aeroportos flexíveis
 *   4. Camada de provedores (chama o proxy serverless quando configurado).
 *
 * Tudo puro em JS de navegador, sem dependências externas.
 */
(function () {
  "use strict";

  var R = 6371; // raio da Terra em km

  function toRad(d) { return (d * Math.PI) / 180; }

  // Distância em km entre dois aeroportos pelo código IATA.
  function distanceKm(a, b) {
    var A = window.AIRPORT_INDEX[a], B = window.AIRPORT_INDEX[b];
    if (!A || !B) return null;
    var dLat = toRad(B[3] - A[3]);
    var dLon = toRad(B[4] - A[4]);
    var lat1 = toRad(A[3]), lat2 = toRad(B[3]);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function airportName(iata) {
    var a = window.AIRPORT_INDEX[iata];
    return a ? a[1] : iata;
  }
  function airportCountry(iata) {
    var a = window.AIRPORT_INDEX[iata];
    return a ? a[5] : null;
  }

  // Expande um código: se for grupo de cidade ("todos os aeroportos"),
  // devolve todos os membros; senão devolve o próprio código.
  function expandCode(code) {
    var g = window.CITY_GROUP_INDEX && window.CITY_GROUP_INDEX[code];
    if (g) return g[3].slice();
    return [code];
  }

  // Rótulo amigável para exibir (cidade do grupo, nome do aeroporto ou o código).
  function labelOf(code) {
    var g = window.CITY_GROUP_INDEX && window.CITY_GROUP_INDEX[code];
    if (g) return code + " (" + g[1] + ")";
    var a = window.AIRPORT_INDEX[code];
    return a ? code + " — " + a[1] : code;
  }

  // Aeroportos "próximos" (mesmo país, dentro de ~120 km) — usados
  // na estratégia de aeroportos flexíveis.
  function nearbyAirports(iata, maxKm) {
    maxKm = maxKm || 120;
    var out = [];
    window.AIRPORTS.forEach(function (a) {
      if (a[0] === iata) return;
      var d = distanceKm(iata, a[0]);
      if (d !== null && d <= maxKm) out.push(a[0]);
    });
    return out;
  }

  // -------- Companhias fictícias plausíveis p/ modo demonstração --------
  var CARRIERS = [
    { code: "LA", name: "LATAM", lowcost: false },
    { code: "G3", name: "GOL", lowcost: false },
    { code: "AD", name: "Azul", lowcost: false },
    { code: "TP", name: "TAP", lowcost: false },
    { code: "AA", name: "American", lowcost: false },
    { code: "UA", name: "United", lowcost: false },
    { code: "IB", name: "Iberia", lowcost: false },
    { code: "AF", name: "Air France", lowcost: false },
    { code: "EK", name: "Emirates", lowcost: false },
    { code: "FR", name: "Ryanair", lowcost: true },
    { code: "U2", name: "easyJet", lowcost: true },
    { code: "W6", name: "Wizz Air", lowcost: true },
    { code: "NK", name: "Spirit", lowcost: true },
    { code: "F9", name: "Frontier", lowcost: true }
  ];

  // Gerador pseudo-aleatório determinístico (mesma busca => mesmos preços,
  // pra experiência estável). Baseado numa semente string.
  function seeded(seedStr) {
    var h = 2166136261;
    for (var i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h += 0x6D2B79F5;
      var t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function minutesToHhmm(mins) {
    var h = Math.floor(mins / 60), m = Math.round(mins % 60);
    return h + "h" + (m < 10 ? "0" + m : m) + "m";
  }

  // Preço-base estimado por distância + fator de antecedência + companhia.
  // Modela o fenômeno real: quanto mais perto da data, mais caro fica o
  // voo direto — e é aí que as alternativas "escondidas" compensam.
  function estimateFare(distKm, daysAhead, rnd, opts) {
    opts = opts || {};
    var perKm = 0.09 + rnd() * 0.05;           // ~R$0,09–0,14 por km
    var base = 120 + distKm * perKm;           // taxa fixa + variável
    // Curva de antecedência: barato com muita antecedência, dispara perto da data.
    var urgency = 1;
    if (daysAhead <= 1) urgency = 2.1;
    else if (daysAhead <= 3) urgency = 1.7;
    else if (daysAhead <= 7) urgency = 1.35;
    else if (daysAhead <= 21) urgency = 1.1;
    else if (daysAhead >= 90) urgency = 0.85;
    var lowcost = opts.lowcost ? 0.7 : 1.0;     // low-cost ~30% menor
    var jitter = 0.82 + rnd() * 0.5;
    return Math.round(base * urgency * lowcost * jitter);
  }

  function pickCarrier(rnd, preferLowcost) {
    var pool = CARRIERS;
    if (preferLowcost) {
      var lc = CARRIERS.filter(function (c) { return c.lowcost; });
      pool = rnd() < 0.7 ? lc : CARRIERS;
    }
    return pool[Math.floor(rnd() * pool.length)];
  }

  // Duração de voo estimada: ~800 km/h + 30 min de taxi/manobra.
  function flightMinutes(distKm) {
    return Math.round((distKm / 800) * 60 + 30);
  }

  /*
   * Gera um segmento de voo (um trecho aéreo entre dois aeroportos).
   */
  function makeSegment(from, to, rnd, preferLowcost) {
    var dist = distanceKm(from, to) || 500;
    var carrier = pickCarrier(rnd, preferLowcost);
    return {
      from: from,
      to: to,
      carrier: carrier.code,
      carrierName: carrier.name,
      lowcost: carrier.lowcost,
      flightNo: carrier.code + (100 + Math.floor(rnd() * 8900)),
      distanceKm: Math.round(dist),
      durationMin: flightMinutes(dist)
    };
  }

  /*
   * ============ GERADOR DE OFERTAS (MODO DEMONSTRAÇÃO) ============
   * Produz um conjunto de ofertas para um trecho origem->destino numa data,
   * incluindo diretos, conexões normais e as oportunidades "escondidas".
   */
  function generateLegOffers(from, to, dateISO, daysAhead, options) {
    options = options || {};
    var offers = [];
    var dist = distanceKm(from, to);
    if (dist === null) return offers;

    var seed = from + to + dateISO;

    // -- 1. Voos diretos (o que a companhia mais empurra) --
    var nDirect = 1 + Math.floor(seeded(seed + "d")() * 3);
    for (var i = 0; i < nDirect; i++) {
      var rnd = seeded(seed + "d" + i);
      var seg = makeSegment(from, to, rnd, false);
      offers.push(buildOffer([seg], estimateFare(dist, daysAhead, rnd, { lowcost: seg.lowcost }), "direto", dateISO));
    }

    // -- 2. Conexões normais (1 escala) via hubs plausíveis --
    var hubs = pickHubs(from, to, dist, seed);
    hubs.forEach(function (hub, k) {
      if (hub === from || hub === to) return;
      var rnd = seeded(seed + "c" + hub + k);
      var s1 = makeSegment(from, hub, rnd, options.preferLowcost);
      var s2 = makeSegment(hub, to, seeded(seed + "c2" + hub + k), options.preferLowcost);
      var d1 = distanceKm(from, hub) || 0, d2 = distanceKm(hub, to) || 0;
      var detour = (d1 + d2) / dist; // fator de desvio
      var price = Math.round(
        (estimateFare(d1, daysAhead, rnd, { lowcost: s1.lowcost }) +
         estimateFare(d2, daysAhead, seeded(seed + "c2" + hub + k), { lowcost: s2.lowcost })) *
        (0.62 + seeded(seed + "cp" + hub)() * 0.15) // conexão costuma sair mais barata que 2 diretos
      );
      var o = buildOffer([s1, s2], price, "conexao", dateISO, hub);
      o.detour = detour;
      offers.push(o);
    });

    return offers;
  }

  // Escolhe hubs de conexão plausíveis: hubs conhecidos que ficam
  // razoavelmente "no caminho" (soma dos trechos < 1,6x a rota direta).
  var KNOWN_HUBS = ["GRU", "PTY", "BOG", "LIS", "MAD", "CDG", "FRA", "AMS",
    "IST", "DXB", "DOH", "MIA", "ATL", "JFK", "MEX", "SCL", "GIG", "LHR",
    "SIN", "HKG", "NRT", "ICN", "ADD"];
  function pickHubs(from, to, dist, seed) {
    var scored = [];
    KNOWN_HUBS.forEach(function (h) {
      if (h === from || h === to) return;
      var d1 = distanceKm(from, h), d2 = distanceKm(h, to);
      if (d1 === null || d2 === null) return;
      var total = d1 + d2;
      if (total > dist * 1.9 + 800) return; // desvio absurdo, ignora
      scored.push([h, total]);
    });
    scored.sort(function (a, b) { return a[1] - b[1]; });
    // pega os 3 melhores + 1 aleatório pra variedade
    var out = scored.slice(0, 3).map(function (s) { return s[0]; });
    if (scored.length > 3) {
      var r = seeded(seed + "hub")();
      out.push(scored[3 + Math.floor(r * (scored.length - 3))][0]);
    }
    return out;
  }

  function buildOffer(segments, price, kind, dateISO, via) {
    var totalDur = 0, totalDist = 0, connections = segments.length - 1;
    segments.forEach(function (s) { totalDur += s.durationMin; totalDist += s.distanceKm; });
    // adiciona tempo de conexão (60–180 min) por escala
    totalDur += connections * 90;
    var carriers = segments.map(function (s) { return s.carrierName; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; });
    return {
      id: segments.map(function (s) { return s.flightNo; }).join("-") + "-" + dateISO,
      segments: segments,
      price: price,
      currency: "BRL",
      kind: kind,                       // direto | conexao | hidden | self | split | flex
      via: via || null,
      stops: connections,
      durationMin: totalDur,
      distanceKm: totalDist,
      carriers: carriers,
      date: dateISO,
      tags: [],
      warnings: []
    };
  }

  /*
   * ============ ESTRATÉGIA: CIDADE OCULTA (HIDDEN-CITY) ============
   * A ideia: às vezes um voo A -> C com escala em B custa MENOS que
   * o voo direto A -> B, porque B é um destino "caro" para a companhia.
   * Você compra A -> C e simplesmente desembarca em B.
   * Aqui procuramos destinos-ísca além do destino real do usuário.
   */
  function findHiddenCity(from, realDest, dateISO, daysAhead, directPriceRef) {
    var results = [];
    var dist = distanceKm(from, realDest);
    if (dist === null) return results;
    // candidatos: destinos mais distantes usando o destino real como escala
    window.AIRPORTS.forEach(function (a) {
      var beyond = a[0];
      if (beyond === from || beyond === realDest) return;
      var dBeyond = distanceKm(realDest, beyond);
      var dFrom = distanceKm(from, beyond);
      if (dBeyond === null || dFrom === null) return;
      // "além" precisa ficar de fato depois do destino real (rota coerente)
      if (dFrom < dist * 1.05) return;
      if (dBeyond > dist * 1.4) return;           // escala tem que fazer sentido
      var seed = from + realDest + beyond + dateISO;
      var rnd = seeded(seed + "hc");
      var s1 = makeSegment(from, realDest, rnd, false);
      var s2 = makeSegment(realDest, beyond, seeded(seed + "hc2"), false);
      // preço do bilhete "escondido" costuma ser 30–70% do direto pro destino real
      var factor = 0.45 + rnd() * 0.35;
      var price = Math.round((directPriceRef || estimateFare(dist, daysAhead, rnd, {})) * factor);
      var o = buildOffer([s1], price, "hidden", dateISO);
      o.hiddenBeyond = beyond;
      o.ticketedTo = beyond;
      o.tags.push("cidade-oculta");
      o.warnings.push("Você compra até " + beyond + " (" + airportName(beyond) +
        ") e desembarca em " + realDest + ". Só bagagem de mão. Não pode ter volta no mesmo bilhete.");
      results.push(o);
    });
    results.sort(function (a, b) { return a.price - b.price; });
    return results.slice(0, 4);
  }

  /*
   * ============ ESTRATÉGIA: SELF-TRANSFER / VIRTUAL INTERLINING ==========
   * Combina bilhetes de companhias diferentes (sem acordo entre si) numa
   * mesma jornada. Mais barato, mas o risco da conexão é seu.
   */
  function findSelfTransfer(from, to, dateISO, daysAhead) {
    var results = [];
    var dist = distanceKm(from, to);
    if (dist === null) return results;
    var seed = from + to + dateISO;
    var hubs = pickHubs(from, to, dist, seed + "st");
    hubs.forEach(function (hub, k) {
      var rnd = seeded(seed + "st" + hub + k);
      var s1 = makeSegment(from, hub, rnd, true);
      var s2 = makeSegment(hub, to, seeded(seed + "st2" + hub + k), true);
      // dois bilhetes de low-cost distintas, somados
      if (s1.carrier === s2.carrier) s2.carrier = "FR"; // força companhias distintas
      var d1 = distanceKm(from, hub) || 0, d2 = distanceKm(hub, to) || 0;
      var p1 = estimateFare(d1, daysAhead, rnd, { lowcost: true });
      var p2 = estimateFare(d2, daysAhead, seeded(seed + "st2" + hub + k), { lowcost: true });
      var price = Math.round((p1 + p2) * 0.9);
      var o = buildOffer([s1, s2], price, "self", dateISO, hub);
      o.selfTransfer = true;
      o.tags.push("self-transfer");
      o.warnings.push("Bilhetes separados (" + s1.carrierName + " + " + s2.carrierName +
        "). Reserve pelo menos 3–4h de conexão em " + hub + "; o risco de perder a conexão é seu.");
      results.push(o);
    });
    results.sort(function (a, b) { return a.price - b.price; });
    return results.slice(0, 3);
  }

  /*
   * ============ ESTRATÉGIA: SPLIT TICKETING ============
   * Divide a rota em dois bilhetes separados na mesma companhia/rota que,
   * somados, custam menos que o bilhete único de ponta a ponta.
   */
  function findSplitTicket(from, to, dateISO, daysAhead, directPriceRef) {
    var results = [];
    var dist = distanceKm(from, to);
    if (dist === null) return results;
    var seed = from + to + dateISO;
    var hubs = pickHubs(from, to, dist, seed + "sp");
    hubs.slice(0, 2).forEach(function (hub, k) {
      var rnd = seeded(seed + "sp" + hub + k);
      // split costuma compensar quando pelo menos uma perna é de low-cost
      var s1 = makeSegment(from, hub, rnd, k === 0);
      var s2 = makeSegment(hub, to, seeded(seed + "sp2" + hub + k), k !== 0);
      var d1 = distanceKm(from, hub) || 0, d2 = distanceKm(hub, to) || 0;
      var price = Math.round(
        (estimateFare(d1, daysAhead, rnd, { lowcost: s1.lowcost }) +
         estimateFare(d2, daysAhead, seeded(seed + "sp2" + hub + k), { lowcost: s2.lowcost })) * 0.7
      );
      // só interessa se for realmente mais barato que a referência direta
      if (directPriceRef && price >= directPriceRef) return;
      var o = buildOffer([s1, s2], price, "split", dateISO, hub);
      o.splitTicket = true;
      o.tags.push("split-ticket");
      o.warnings.push("Dois bilhetes independentes emitidos separadamente, ambos com parada em " + hub + ".");
      results.push(o);
    });
    results.sort(function (a, b) { return a.price - b.price; });
    return results.slice(0, 2);
  }

  // -------------------------------------------------------------------
  // Camada de provedor: usa o proxy serverless se configurado; senão,
  // cai no gerador de demonstração.
  // -------------------------------------------------------------------
  function getApiBase() {
    try { return (localStorage.getItem("cacavoo_api_base") || "").trim(); }
    catch (e) { return ""; }
  }

  // Busca "real" via proxy (retorna Promise de ofertas normalizadas).
  function fetchFromProxy(params) {
    var base = getApiBase();
    var url = base.replace(/\/$/, "") + "/search?" +
      "from=" + encodeURIComponent(params.from) +
      "&to=" + encodeURIComponent(params.to) +
      "&date=" + encodeURIComponent(params.date) +
      (params.adults ? "&adults=" + params.adults : "") +
      (params.currency ? "&currency=" + params.currency : "");
    return fetch(url, { headers: { "Accept": "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("Proxy HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        // Espera-se { offers: [...] } já normalizado pelo worker.
        return (data && data.offers) || [];
      });
  }

  function daysBetween(fromDateISO, toDateISO) {
    var a = new Date(fromDateISO + "T00:00:00");
    var b = new Date(toDateISO + "T00:00:00");
    return Math.round((b - a) / 86400000);
  }

  /*
   * Gera links para a TELA REAL de voos nos sites/companhias, para o trecho
   * e data da oferta. Funcionam mesmo no modo demonstração — é onde você vê
   * o preço real. Se a oferta veio de uma API (proxy) com deep_link, ele vira
   * o link principal.
   */
  function bookingLinks(o, opts) {
    opts = opts || {};
    var adults = opts.adults || 1;
    var from = o.segments[0].from;
    var lastTo = o.segments[o.segments.length - 1].to;
    var date = o.date;
    var yy = date.slice(2, 4), mm = date.slice(5, 7), dd = date.slice(8, 10);
    var sky = yy + mm + dd;

    var gf = "https://www.google.com/travel/flights?q=" +
      encodeURIComponent("Flights from " + from + " to " + lastTo + " on " + date + " for " + adults + " adults");
    var kiwi = "https://www.kiwi.com/en/search/results/" + from + "/" + lastTo + "/" + date;
    var skyscanner = "https://www.skyscanner.net/transport/flights/" +
      from.toLowerCase() + "/" + lastTo.toLowerCase() + "/" + sky + "/";

    var others = [];
    var primary;

    if (o.deepLink) {
      // Oferta real vinda do provedor: link direto para a reserva.
      primary = { label: "Ver oferta ✈", url: o.deepLink };
      others.push({ label: "Google Flights", url: gf });
      others.push({ label: "Kiwi", url: kiwi });
    } else if (o.kind === "hidden" && o.hiddenBeyond) {
      // Cidade oculta: Skiplagged é o site especializado (compra até "beyond",
      // desembarca no destino real, que é a escala).
      var skip = "https://skiplagged.com/flights/" + from + "/" + o.hiddenBeyond + "/" + date;
      primary = { label: "Ver no Skiplagged ✈", url: skip };
      others.push({ label: "Google Flights (rota normal)", url: gf });
    } else if (o.kind === "self") {
      // Self-transfer / virtual interlining: a Kiwi combina as companhias.
      primary = { label: "Ver na Kiwi ✈", url: kiwi };
      others.push({ label: "Google Flights", url: gf });
      others.push({ label: "Skyscanner", url: skyscanner });
    } else {
      primary = { label: "Ver voos ✈", url: gf };
      others.push({ label: "Kiwi", url: kiwi });
      others.push({ label: "Skyscanner", url: skyscanner });
    }
    return { primary: primary, others: others };
  }

  window.CacaVoo = {
    distanceKm: distanceKm,
    airportName: airportName,
    airportCountry: airportCountry,
    expandCode: expandCode,
    labelOf: labelOf,
    bookingLinks: bookingLinks,
    nearbyAirports: nearbyAirports,
    minutesToHhmm: minutesToHhmm,
    generateLegOffers: generateLegOffers,
    findHiddenCity: findHiddenCity,
    findSelfTransfer: findSelfTransfer,
    findSplitTicket: findSplitTicket,
    getApiBase: getApiBase,
    fetchFromProxy: fetchFromProxy,
    daysBetween: daysBetween,
    CARRIERS: CARRIERS
  };
})();
