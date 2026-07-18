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

    function render(items) {
      if (!items.length) { box.style.display = "none"; return; }
      box.innerHTML = items.map(function (a) {
        return '<div class="cv-ac-item" data-code="' + a[0] + '">' +
          '<span class="cv-ac-code">' + a[0] + '</span> ' +
          '<span class="cv-ac-city">' + a[1] + '</span> ' +
          '<span class="cv-ac-country">' + a[2] + '</span></div>';
      }).join("");
      box.style.display = "block";
    }

    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.style.display = "none"; return; }
      var matches = window.AIRPORTS.filter(function (a) {
        return a[0].toLowerCase().indexOf(q) === 0 ||
          a[1].toLowerCase().indexOf(q) !== -1 ||
          a[2].toLowerCase().indexOf(q) !== -1;
      }).slice(0, 8);
      render(matches);
    });

    box.addEventListener("mousedown", function (e) {
      var item = e.target.closest(".cv-ac-item");
      if (!item) return;
      var code = item.getAttribute("data-code");
      input.value = code + " — " + E.airportName(code);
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
    var origins = [leg.from];
    var dests = [leg.to];
    if (opts.flexAirports) {
      origins = origins.concat(E.nearbyAirports(leg.from));
      dests = dests.concat(E.nearbyAirports(leg.to));
    }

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
          '<button class="btn btn-primary btn-sm cv-detail-btn">Detalhes</button>' +
        '</div>' +
      '</div>' +
      '<div class="cv-card-detail" style="display:none">' + segHtml + warns + '</div>' +
    '</div>';
  }

  function renderLegResults(container, leg, offers, opts) {
    var cheapest = offers[0] || null;
    var head = '<div class="cv-leg-head">' +
      '<h3>' + leg.from + ' → ' + leg.to + ' <small>' + formatBR(leg.date) + '</small></h3>' +
      '<span class="cv-count">' + offers.length + ' opções</span></div>';
    var savings = "";
    var directs = offers.filter(function (o) { return o.kind === "direto"; });
    if (directs.length && cheapest && cheapest.kind !== "direto") {
      var cheapDirect = directs.reduce(function (m, o) { return o.price < m.price ? o : m; });
      var econ = cheapDirect.price - cheapest.price;
      if (econ > 0) {
        savings = '<div class="cv-savings">💰 A opção mais barata (' + (KIND_META[cheapest.kind] || {}).label +
          ') economiza <b>' + money(econ * (opts.adults || 1), opts.currency) +
          '</b> vs. o direto mais barato que a companhia mostraria.</div>';
      }
    }
    var cards = offers.slice(0, 40).map(function (o) { return offerCard(o, opts, cheapest); }).join('');
    var block = document.createElement("div");
    block.className = "cv-leg-block";
    block.innerHTML = head + savings + '<div class="cv-cards">' + cards + '</div>';
    container.appendChild(block);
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
      out.innerHTML = '<div class="cv-results-top">' + modeBadge +
        '<div class="cv-legend">Estratégias ativas: ' + activeStrategiesText(opts) + '</div></div>';
      var grandTotal = 0, ok = true;
      byLeg.forEach(function (r) {
        renderLegResults(out, r.leg, r.offers, opts);
        if (r.offers[0]) grandTotal += r.offers[0].price * (opts.adults || 1);
        else ok = false;
      });
      if (legs.length > 1 && ok) {
        var summary = document.createElement("div");
        summary.className = "cv-grandtotal";
        summary.innerHTML = 'Somando a opção mais barata de cada trecho: <b>' + money(grandTotal, opts.currency) + '</b>' +
          (opts.adults > 1 ? ' (' + opts.adults + ' passageiros)' : '');
        out.appendChild(summary);
      }
      // liga botões de detalhe
      $all(".cv-detail-btn", out).forEach(function (btn) {
        btn.addEventListener("click", function () {
          var det = $(".cv-card-detail", btn.closest(".cv-card"));
          det.style.display = det.style.display === "none" ? "block" : "none";
        });
      });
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
