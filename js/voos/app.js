/*
 * CaçaVoo — camada de aplicação (UI)
 * Liga o formulário ao motor (engine.js) e renderiza os resultados.
 */
(function () {
  "use strict";

  var E = window.CacaVoo;
  var legCounter = 0;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function money(v, currency) {
    currency = currency || "BRL";
    try {
      return new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency }).format(v);
    } catch (e) { return currency + " " + v; }
  }

  // ---------------- Autocomplete de aeroportos ----------------
  function setupAutocomplete(input) {
    var box = document.createElement("div");
    box.className = "cv-ac-box";
    box.style.display = "none";
    input.parentNode.appendChild(box);

    // item: [code, cidade, país, isGroup(bool), membros?]
    function render(items) {
      if (!items.length) { box.style.display = "none"; return; }
      box.innerHTML = items.map(function (a) {
        var badge = a[3]
          ? '<span class="cv-ac-all">TODOS ' + (a[4] ? '(' + a[4].join(', ') + ')' : '') + '</span>'
          : '<span class="cv-ac-country">' + a[2] + '</span>';
        return '<div class="cv-ac-item' + (a[3] ? ' cv-ac-group' : '') + '" data-code="' + a[0] + '" data-label="' + a[1] + '">' +
          '<span class="cv-ac-code">' + a[0] + '</span> ' +
          '<span class="cv-ac-city">' + a[1] + '</span> ' + badge + '</div>';
      }).join("");
      box.style.display = "block";
    }

    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.style.display = "none"; return; }
      // Grupos de cidade ("todos os aeroportos") aparecem primeiro.
      var groups = (window.CITY_GROUPS || []).filter(function (g) {
        return g[0].toLowerCase().indexOf(q) === 0 || g[1].toLowerCase().indexOf(q) !== -1;
      }).map(function (g) { return [g[0], g[1], g[2], true, g[3]]; });
      var airports = window.AIRPORTS.filter(function (a) {
        return a[0].toLowerCase().indexOf(q) === 0 ||
          a[1].toLowerCase().indexOf(q) !== -1 ||
          a[2].toLowerCase().indexOf(q) !== -1;
      }).map(function (a) { return [a[0], a[1], a[2], false]; });
      render(groups.concat(airports).slice(0, 9));
    });

    box.addEventListener("mousedown", function (e) {
      var item = e.target.closest(".cv-ac-item");
      if (!item) return;
      var code = item.getAttribute("data-code");
      input.value = code + " — " + item.getAttribute("data-label");
      input.setAttribute("data-code", code);
      box.style.display = "none";
    });

    input.addEventListener("blur", function () {
      setTimeout(function () { box.style.display = "none"; }, 150);
      // se digitou 3 letras maiúsculas válidas, aceita como IATA direto
      var raw = input.value.trim().toUpperCase().slice(0, 3);
      if (!input.getAttribute("data-code") && /^[A-Z]{3}$/.test(raw)) {
        input.setAttribute("data-code", raw);
      }
    });
    input.addEventListener("input", function () {
      input.removeAttribute("data-code");
    });
  }

  function codeOf(input) {
    var c = input.getAttribute("data-code");
    if (c) return c.toUpperCase();
    var raw = input.value.trim().toUpperCase();
    var m = raw.match(/[A-Z]{3}/);
    return m ? m[0] : null;
  }

  // ---------------- Trechos (legs) ----------------
  function makeLegRow(withDate) {
    legCounter++;
    var row = document.createElement("div");
    row.className = "cv-leg row";
    row.innerHTML =
      '<div class="col-sm-4 cv-field">' +
      '  <label>Origem</label>' +
      '  <input type="text" class="form-control cv-from" placeholder="Cidade ou código (ex: GRU)" autocomplete="off">' +
      '</div>' +
      '<div class="col-sm-1 cv-swap-col">' +
      '  <button type="button" class="btn btn-default cv-swap" title="Inverter">&#8646;</button>' +
      '</div>' +
      '<div class="col-sm-4 cv-field">' +
      '  <label>Destino</label>' +
      '  <input type="text" class="form-control cv-to" placeholder="Cidade ou código (ex: CGH)" autocomplete="off">' +
      '</div>' +
      '<div class="col-sm-2 cv-field">' +
      '  <label>Data</label>' +
      '  <input type="date" class="form-control cv-date">' +
      '</div>' +
      '<div class="col-sm-1 cv-field cv-rm-col">' +
      '  <label>&nbsp;</label>' +
      '  <button type="button" class="btn btn-danger cv-rm" title="Remover trecho">&times;</button>' +
      '</div>';
    setupAutocomplete($(".cv-from", row));
    setupAutocomplete($(".cv-to", row));
    $(".cv-swap", row).addEventListener("click", function () {
      var f = $(".cv-from", row), t = $(".cv-to", row);
      var fv = f.value, fc = f.getAttribute("data-code");
      f.value = t.value; if (t.getAttribute("data-code")) f.setAttribute("data-code", t.getAttribute("data-code")); else f.removeAttribute("data-code");
      t.value = fv; if (fc) t.setAttribute("data-code", fc); else t.removeAttribute("data-code");
    });
    $(".cv-rm", row).addEventListener("click", function () {
      row.parentNode.removeChild(row);
      updateLegChrome();
    });
    return row;
  }

  function updateLegChrome() {
    var rows = $all(".cv-leg");
    rows.forEach(function (r, i) {
      $(".cv-rm", r).style.visibility = rows.length > 1 ? "visible" : "hidden";
    });
    // botão "adicionar trecho" só no modo multitrechos
    var multi = tripType() === "multi";
    $("#cv-add-leg").style.display = multi ? "inline-block" : "none";
  }

  function tripType() {
    var el = $('input[name="cv-trip"]:checked');
    return el ? el.value : "oneway";
  }

  // ---------------- Coleta e validação do formulário ----------------
  function collectLegs() {
    var type = tripType();
    var rows = $all(".cv-leg");
    var legs = [];
    rows.forEach(function (r) {
      var from = codeOf($(".cv-from", r));
      var to = codeOf($(".cv-to", r));
      var date = $(".cv-date", r).value;
      if (from && to && date) legs.push({ from: from, to: to, date: date });
    });
    if (type === "roundtrip" && legs.length === 1) {
      var rt = $("#cv-return-date").value;
      if (rt) legs.push({ from: legs[0].to, to: legs[0].from, date: rt });
    }
    return legs;
  }

  function options() {
    return {
      directOnly: $("#opt-direct").checked,
      hidden: $("#opt-hidden").checked,
      self: $("#opt-self").checked,
      split: $("#opt-split").checked,
      flexDates: $("#opt-flex").checked,
      flexAirports: $("#opt-nearby").checked,
      flexDays: parseInt($("#opt-flex-days").value, 10) || 3,
      adults: parseInt($("#cv-adults").value, 10) || 1,
      currency: $("#cv-currency").value || "BRL"
    };
  }

  // ---------------- Busca de um trecho ----------------
  // Retorna Promise<array de ofertas> combinando demo/proxy + estratégias.
  function searchLeg(leg, opts) {
    var today = $("#cv-today").value; // data "hoje" p/ calcular antecedência
    var daysAhead = Math.max(0, E.daysBetween(today, leg.date));

    // conjuntos de datas e origens/destinos a varrer
    var dates = [leg.date];
    if (opts.flexDates) {
      for (var d = 1; d <= opts.flexDays; d++) {
        dates.push(shiftDate(leg.date, -d));
        dates.push(shiftDate(leg.date, d));
      }
    }
    // Expande grupos de cidade ("todos os aeroportos") em seus membros.
    var origins = E.expandCode(leg.from);
    var dests = E.expandCode(leg.to);
    if (opts.flexAirports) {
      origins.slice().forEach(function (o) { origins = origins.concat(E.nearbyAirports(o)); });
      dests.slice().forEach(function (t) { dests = dests.concat(E.nearbyAirports(t)); });
    }
    origins = uniq(origins);
    dests = uniq(dests);

    var usingProxy = !!E.getApiBase();

    // Coleta de todas as ofertas para todas as combinações
    var all = [];
    var proxyPromises = [];

    dates.forEach(function (dt) {
      var da = Math.max(0, E.daysBetween(today, dt));
      origins.forEach(function (o) {
        dests.forEach(function (t) {
          if (o === t) return;
          if (usingProxy) {
            proxyPromises.push(
              E.fetchFromProxy({ from: o, to: t, date: dt, adults: opts.adults, currency: opts.currency })
                .then(function (offers) { all = all.concat(offers); })
                .catch(function () { /* silencioso: cai no demo abaixo */ })
            );
          } else {
            var base = E.generateLegOffers(o, t, dt, da, {});
            // referência do voo direto mais barato p/ estratégias comparativas
            var directRef = cheapestDirect(base);
            all = all.concat(base);
            if (opts.hidden) all = all.concat(E.findHiddenCity(o, t, dt, da, directRef));
            if (opts.self) all = all.concat(E.findSelfTransfer(o, t, dt, da));
            if (opts.split) all = all.concat(E.findSplitTicket(o, t, dt, da, directRef));
          }
        });
      });
    });

    return Promise.all(proxyPromises).then(function () {
      var result = all;
      if (opts.directOnly) result = result.filter(function (o) { return o.stops === 0 && o.kind !== "hidden"; });
      // marca desvios de origem/destino (aeroporto flexível)
      result.forEach(function (o) {
        var seg0 = o.segments[0];
        var last = o.segments[o.segments.length - 1];
        if (seg0.from !== leg.from) o.tags.push("origem: " + seg0.from);
        if ((o.hiddenBeyond ? o.segments[0].to : last.to) !== leg.to && o.kind !== "hidden") {
          o.tags.push("destino: " + last.to);
        }
        if (o.date !== leg.date) o.tags.push("data: " + formatBR(o.date));
      });
      return dedupe(result).sort(function (a, b) { return a.price - b.price; });
    });
  }

  function cheapestDirect(offers) {
    var d = offers.filter(function (o) { return o.kind === "direto"; });
    if (!d.length) return null;
    return d.reduce(function (m, o) { return o.price < m ? o.price : m; }, Infinity);
  }

  function dedupe(offers) {
    var seen = {}; var out = [];
    offers.forEach(function (o) {
      var k = o.kind + "|" + o.segments.map(function (s) { return s.from + s.to + s.carrier; }).join(",") + "|" + o.date + "|" + o.price;
      if (!seen[k]) { seen[k] = 1; out.push(o); }
    });
    return out;
  }

  function shiftDate(iso, delta) {
    var d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + delta);
    return d.toISOString().slice(0, 10);
  }
  function formatBR(iso) {
    var p = iso.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
  }
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } });
    return out;
  }

  // ---------------- Renderização ----------------
  var KIND_META = {
    direto: { label: "Direto", cls: "cv-b-direto" },
    conexao: { label: "Conexão", cls: "cv-b-conexao" },
    hidden: { label: "Cidade oculta", cls: "cv-b-hidden" },
    self: { label: "Self-transfer", cls: "cv-b-self" },
    split: { label: "Split ticket", cls: "cv-b-split" },
    flex: { label: "Data flexível", cls: "cv-b-flex" }
  };

  function offerCard(o, opts, cheapest) {
    var meta = KIND_META[o.kind] || { label: o.kind, cls: "" };
    var route = o.segments.map(function (s) { return s.from; });
    route.push(o.segments[o.segments.length - 1].to);
    if (o.hiddenBeyond) route.push("(" + o.hiddenBeyond + ")");
    var segHtml = o.segments.map(function (s) {
      return '<div class="cv-seg">' +
        '<span class="cv-seg-route">' + s.from + ' → ' + s.to + '</span>' +
        '<span class="cv-seg-carrier">' + s.carrierName + ' ' + s.flightNo + '</span>' +
        '<span class="cv-seg-dur">' + E.minutesToHhmm(s.durationMin) + '</span>' +
        '</div>';
    }).join('');

    var tags = (o.tags || []).map(function (t) {
      return '<span class="cv-tag">' + t + '</span>';
    }).join('');
    var warns = (o.warnings || []).map(function (w) {
      return '<div class="cv-warn">⚠ ' + w + '</div>';
    }).join('');

    var isBest = cheapest && o.price === cheapest.price && o.id === cheapest.id;
    var perPax = opts.adults > 1 ? '<div class="cv-perpax">' + money(o.price, o.currency) + ' / pessoa</div>' : '';
    var total = o.price * (opts.adults || 1);

    // Links para a tela real de voos nos sites/companhias.
    var links = E.bookingLinks(o, opts);
    var othersHtml = links.others.map(function (l) {
      return '<a class="cv-link-other" href="' + l.url + '" target="_blank" rel="noopener">' + l.label + '</a>';
    }).join('');

    return '<div class="cv-card ' + (isBest ? 'cv-card-best' : '') + '">' +
      '<div class="cv-card-main">' +
        '<div class="cv-card-left">' +
          '<div class="cv-badges"><span class="cv-badge ' + meta.cls + '">' + meta.label + '</span>' +
            (o.stops === 0 ? '<span class="cv-badge cv-b-nonstop">sem escalas</span>' : '<span class="cv-badge cv-b-stops">' + o.stops + ' escala' + (o.stops > 1 ? 's' : '') + '</span>') +
            (isBest ? '<span class="cv-badge cv-b-best">MAIS BARATA</span>' : '') +
          '</div>' +
          '<div class="cv-route">' + route.join(' <span class="cv-arrow">→</span> ') + '</div>' +
          '<div class="cv-meta">' + E.minutesToHhmm(o.durationMin) + ' no total · ' + o.distanceKm.toLocaleString('pt-BR') + ' km · ' + o.carriers.join(', ') + '</div>' +
          '<div class="cv-tags">' + tags + '</div>' +
        '</div>' +
        '<div class="cv-card-right">' +
          '<div class="cv-price">' + money(total, o.currency) + '</div>' + perPax +
          '<a class="btn btn-primary btn-sm cv-book-btn" href="' + links.primary.url + '" target="_blank" rel="noopener">' + links.primary.label + '</a>' +
          '<button class="btn btn-default btn-sm cv-detail-btn">Detalhes</button>' +
        '</div>' +
      '</div>' +
      '<div class="cv-card-detail" style="display:none">' + segHtml + warns +
        '<div class="cv-links"><span class="cv-links-label">Ver nos sites:</span> ' +
          '<a class="cv-link-other cv-link-primary" href="' + links.primary.url + '" target="_blank" rel="noopener">' + links.primary.label + '</a>' +
          othersHtml + '</div>' +
      '</div>' +
    '</div>';
  }

  // Estado da última busca + controles de ordenação/filtro (re-render sem re-buscar)
  var lastByLeg = null, lastOpts = null;
  var ctrl = { sort: "price", kinds: null, maxStops: 9 };

  function sortOffers(offers) {
    var arr = offers.slice();
    if (ctrl.sort === "duration") arr.sort(function (a, b) { return a.durationMin - b.durationMin || a.price - b.price; });
    else if (ctrl.sort === "stops") arr.sort(function (a, b) { return a.stops - b.stops || a.price - b.price; });
    else arr.sort(function (a, b) { return a.price - b.price; });
    return arr;
  }
  function filterOffers(offers) {
    return offers.filter(function (o) {
      if (ctrl.kinds && ctrl.kinds.indexOf(o.kind) === -1) return false;
      if (o.stops > ctrl.maxStops) return false;
      return true;
    });
  }

  function renderLegResults(container, leg, allOffers, opts) {
    // referência de economia usa SEMPRE o conjunto completo (não o filtrado)
    var cheapestAll = allOffers[0] || null;
    var visible = sortOffers(filterOffers(allOffers));
    var cheapestVisible = visible[0] || null;

    var head = '<div class="cv-leg-head">' +
      '<h3>' + E.labelOf(leg.from) + ' <span class="cv-arrow">→</span> ' + E.labelOf(leg.to) + ' <small>' + formatBR(leg.date) + '</small></h3>' +
      '<span class="cv-count">' + visible.length + ' de ' + allOffers.length + ' opções</span></div>';

    var savings = "";
    var directs = allOffers.filter(function (o) { return o.kind === "direto"; });
    if (directs.length && cheapestAll && cheapestAll.kind !== "direto") {
      var cheapDirect = directs.reduce(function (m, o) { return o.price < m.price ? o : m; });
      var econ = cheapDirect.price - cheapestAll.price;
      if (econ > 0) {
        savings = '<div class="cv-savings">💰 A opção mais barata (' + (KIND_META[cheapestAll.kind] || {}).label +
          ') economiza <b>' + money(econ * (opts.adults || 1), opts.currency) +
          '</b> vs. o direto mais barato que a companhia mostraria.</div>';
      }
    }

    var cards = visible.length
      ? visible.slice(0, 40).map(function (o) { return offerCard(o, opts, cheapestVisible); }).join('')
      : '<div class="alert alert-warning" style="margin:0">Nenhuma opção com os filtros atuais. Afrouxe os filtros acima.</div>';
    var block = document.createElement("div");
    block.className = "cv-leg-block";
    block.innerHTML = head + savings + '<div class="cv-cards">' + cards + '</div>';
    container.appendChild(block);
  }

  // Barra de ordenação/filtros — construída uma vez por busca; seus eventos
  // só re-renderizam os blocos (sem refazer a busca).
  function buildToolbar(byLeg) {
    var present = {};
    byLeg.forEach(function (r) { r.offers.forEach(function (o) { present[o.kind] = 1; }); });
    var kindChecks = Object.keys(KIND_META).filter(function (k) { return present[k]; }).map(function (k) {
      return '<label class="cv-filter-chk"><input type="checkbox" class="cv-fk" value="' + k + '" checked> ' +
        KIND_META[k].label + '</label>';
    }).join('');

    return '<div class="cv-toolbar">' +
      '<div class="cv-tb-group"><span class="cv-tb-label">Ordenar:</span> ' +
        '<select id="cv-sort" class="form-control input-sm">' +
          '<option value="price">Menor preço</option>' +
          '<option value="duration">Menor duração</option>' +
          '<option value="stops">Menos escalas</option>' +
        '</select></div>' +
      '<div class="cv-tb-group"><span class="cv-tb-label">Máx. escalas:</span> ' +
        '<select id="cv-maxstops" class="form-control input-sm">' +
          '<option value="9">Sem limite</option>' +
          '<option value="0">Direto</option>' +
          '<option value="1">Até 1</option>' +
          '<option value="2">Até 2</option>' +
        '</select></div>' +
      '<div class="cv-tb-group cv-tb-kinds"><span class="cv-tb-label">Tipos:</span> ' + kindChecks + '</div>' +
    '</div>';
  }

  function readToolbar() {
    var sortEl = $("#cv-sort"); if (sortEl) ctrl.sort = sortEl.value;
    var msEl = $("#cv-maxstops"); if (msEl) ctrl.maxStops = parseInt(msEl.value, 10);
    var checked = $all(".cv-fk").filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    ctrl.kinds = checked.length === $all(".cv-fk").length ? null : checked;
  }

  // Renderiza os blocos de resultado a partir do estado guardado.
  function renderResultBlocks() {
    if (!lastByLeg) return;
    var wrap = $("#cv-legblocks");
    wrap.innerHTML = "";
    var grandTotal = 0, ok = true;
    lastByLeg.forEach(function (r) {
      renderLegResults(wrap, r.leg, r.offers, lastOpts);
      var vis = sortOffers(filterOffers(r.offers));
      if (vis[0]) grandTotal += vis[0].price * (lastOpts.adults || 1);
      else ok = false;
    });
    if (lastByLeg.length > 1 && ok) {
      var summary = document.createElement("div");
      summary.className = "cv-grandtotal";
      summary.innerHTML = 'Somando a opção mais barata visível de cada trecho: <b>' + money(grandTotal, lastOpts.currency) + '</b>' +
        (lastOpts.adults > 1 ? ' (' + lastOpts.adults + ' passageiros)' : '');
      wrap.appendChild(summary);
    }
    $all(".cv-detail-btn", wrap).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var det = $(".cv-card-detail", btn.closest(".cv-card"));
        det.style.display = det.style.display === "none" ? "block" : "none";
      });
    });
  }

  // ---------------- Execução da busca ----------------
  function runSearch() {
    var legs = collectLegs();
    var out = $("#cv-results");
    if (!legs.length) {
      out.innerHTML = '<div class="alert alert-warning">Preencha pelo menos um trecho com origem, destino e data válidos (use o código IATA de 3 letras, ex: GRU).</div>';
      return;
    }
    var opts = options();
    var modeBadge = E.getApiBase()
      ? '<span class="cv-mode cv-mode-live">API real conectada</span>'
      : '<span class="cv-mode cv-mode-demo">Modo demonstração (dados simulados)</span>';
    out.innerHTML = '<div class="cv-searching">🔎 Varrendo rotas, conexões e brechas de tarifa… ' + modeBadge + '</div>';

    var promises = legs.map(function (leg) {
      return searchLeg(leg, opts).then(function (offers) { return { leg: leg, offers: offers }; });
    });

    Promise.all(promises).then(function (byLeg) {
      lastByLeg = byLeg;
      lastOpts = opts;
      ctrl = { sort: "price", kinds: null, maxStops: opts.directOnly ? 0 : 9 };

      out.innerHTML = '<div class="cv-results-top">' + modeBadge +
        '<div class="cv-legend">Estratégias ativas: ' + activeStrategiesText(opts) + '</div></div>' +
        buildToolbar(byLeg) +
        '<div id="cv-legblocks"></div>';

      // eventos da barra: re-renderizam sem re-buscar
      var reRender = function () { readToolbar(); renderResultBlocks(); };
      $("#cv-sort").addEventListener("change", reRender);
      $("#cv-maxstops").addEventListener("change", reRender);
      if (opts.directOnly) $("#cv-maxstops").value = "0";
      $all(".cv-fk").forEach(function (c) { c.addEventListener("change", reRender); });

      renderResultBlocks();
    });
  }

  function activeStrategiesText(opts) {
    var s = [];
    if (opts.hidden) s.push("cidade oculta");
    if (opts.self) s.push("self-transfer");
    if (opts.split) s.push("split ticket");
    if (opts.flexDates) s.push("datas ±" + opts.flexDays + "d");
    if (opts.flexAirports) s.push("aeroportos próximos");
    if (opts.directOnly) s.push("só diretos");
    return s.length ? s.join(", ") : "nenhuma (busca padrão)";
  }

  // ---------------- Configuração da API (proxy) ----------------
  function loadApiConfig() {
    var input = $("#cv-api-base");
    if (input) input.value = E.getApiBase();
    updateApiStatus();
  }
  function updateApiStatus() {
    var el = $("#cv-api-status");
    if (!el) return;
    if (E.getApiBase()) {
      el.innerHTML = '<span class="cv-mode cv-mode-live">Conectado — usando preços do seu proxy</span>';
    } else {
      el.innerHTML = '<span class="cv-mode cv-mode-demo">Sem proxy — modo demonstração com dados simulados</span>';
    }
  }

  // ---------------- Init ----------------
  document.addEventListener("DOMContentLoaded", function () {
    // data "hoje" oculta (usada p/ curva de antecedência no demo)
    var todayEl = $("#cv-today");
    // valor default é preenchido no HTML via server? não — setar via JS mínimo permitido
    if (todayEl && !todayEl.value) {
      // Sem Date.now no motor, mas no navegador do usuário é permitido:
      todayEl.value = new Date().toISOString().slice(0, 10);
    }

    var legsWrap = $("#cv-legs");
    legsWrap.appendChild(makeLegRow(true));
    updateLegChrome();

    $("#cv-add-leg").addEventListener("click", function () {
      legsWrap.appendChild(makeLegRow(true));
      updateLegChrome();
    });

    $all('input[name="cv-trip"]').forEach(function (r) {
      r.addEventListener("change", function () {
        var t = tripType();
        $("#cv-return-wrap").style.display = t === "roundtrip" ? "block" : "none";
        // multitrechos: permite vários; senão mantém 1
        if (t !== "multi") {
          var rows = $all(".cv-leg");
          rows.slice(1).forEach(function (r) { r.parentNode.removeChild(r); });
        }
        updateLegChrome();
      });
    });

    $("#cv-search-btn").addEventListener("click", runSearch);

    // "Modo caça" liga todas as estratégias de uma vez
    var hunt = $("#opt-hunt");
    if (hunt) hunt.addEventListener("change", function () {
      ["opt-hidden", "opt-self", "opt-split", "opt-flex", "opt-nearby"].forEach(function (id) {
        $("#" + id).checked = hunt.checked;
      });
    });

    // Config do proxy
    loadApiConfig();
    var saveBtn = $("#cv-api-save");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      try {
        localStorage.setItem("cacavoo_api_base", $("#cv-api-base").value.trim());
      } catch (e) {}
      updateApiStatus();
      swalCompat("Configuração salva", "O CaçaVoo vai usar esse endereço para buscar preços reais.");
    });
    var clearBtn = $("#cv-api-clear");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      try { localStorage.removeItem("cacavoo_api_base"); } catch (e) {}
      $("#cv-api-base").value = "";
      updateApiStatus();
    });
  });

  function swalCompat(title, text) {
    if (typeof window.swal === "function") window.swal(title, text, "success");
    else alert(title + "\n" + text);
  }
})();
