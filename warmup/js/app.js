/*
 * app.js — Camada de UI do dashboard de warmup.
 * Lê o Store (dados) e o Warmup (motor) e desenha as telas.
 */

(function () {
  'use strict';

  var selectedId = null;

  function el(id) { return document.getElementById(id); }

  function repClass(rep) {
    return 'rep rep-' + (rep || 'High').toLowerCase();
  }

  function statusLabel(status) {
    return {
      warming: 'Aquecendo',
      ready: 'Pronto',
      paused: 'Pausado'
    }[status] || status;
  }

  function statusClass(status) {
    return 'badge badge-' + status;
  }

  // ---- KPIs do topo ----
  function renderKpis(senders) {
    var active = senders.filter(function (s) { return s.status !== 'paused'; });
    var totalSentToday = senders.reduce(function (a, s) { return a + (s.yesterday.sent || 0); }, 0);
    var totalComplaints = senders.reduce(function (a, s) { return a + (s.yesterday.complaints || 0); }, 0);
    var complaintRate = totalSentToday ? totalComplaints / totalSentToday : 0;

    // Reputação média (ranking).
    var avgRank = senders.reduce(function (a, s) { return a + Warmup.reputationRank(s.reputation); }, 0) / (senders.length || 1);
    var repNames = ['Bad', 'Low', 'Medium', 'High'];
    var avgRep = repNames[Math.round(avgRank)] || 'High';

    el('kpiSenders').textContent = active.length + '/' + senders.length;
    el('kpiVolume').textContent = totalSentToday.toLocaleString('pt-BR');
    el('kpiRep').textContent = avgRep;
    el('kpiRep').className = 'kpi-value ' + repClass(avgRep);
    el('kpiComplaint').textContent = Warmup.pct(complaintRate);
    el('kpiComplaint').classList.toggle('danger', complaintRate > Warmup.LIMITS.complaintRate);
  }

  // ---- Tabela de senders ----
  function renderTable(senders) {
    var rows = senders.map(function (s) {
      var sent = s.yesterday.sent || 0;
      var cRate = sent ? (s.yesterday.complaints || 0) / sent : 0;
      var openRate = s.yesterday.delivered ? (s.yesterday.opens || 0) / s.yesterday.delivered : 0;
      var active = selectedId === s.id ? ' class="active-row"' : '';
      return '' +
        '<tr data-id="' + s.id + '"' + active + '>' +
          '<td><div class="sender-email">' + s.email + '</div>' +
            '<div class="sender-domain">' + s.domain + '</div></td>' +
          '<td><span class="' + statusClass(s.status) + '">' + statusLabel(s.status) + '</span></td>' +
          '<td>' + s.dayOfPlan + '/' + s.planDays + '</td>' +
          '<td>' + sent.toLocaleString('pt-BR') + '</td>' +
          '<td>' + Warmup.pct(openRate) + '</td>' +
          '<td class="' + (cRate > Warmup.LIMITS.complaintWarn ? 'danger' : '') + '">' + Warmup.pct(cRate) + '</td>' +
          '<td><span class="' + repClass(s.reputation) + '">' + s.reputation + '</span></td>' +
        '</tr>';
    }).join('');

    el('senderRows').innerHTML = rows;

    Array.prototype.forEach.call(document.querySelectorAll('#senderRows tr'), function (tr) {
      tr.addEventListener('click', function () {
        selectDetail(tr.getAttribute('data-id'));
      });
    });
  }

  // ---- Detalhe do sender selecionado ----
  function selectDetail(id) {
    selectedId = id;
    var s = Store.getSender(id);
    if (!s) return;

    el('detailEmpty').style.display = 'none';
    el('detailBody').style.display = 'block';
    el('detailTitle').textContent = s.email;

    // Decisão do motor para o próximo dia (freio automático).
    var todayVolume = s.yesterday.sent || s.startVolume;
    var decision = Warmup.decideNextVolume(todayVolume, s.yesterday, {
      multiplier: s.multiplier, maxDaily: s.maxDaily
    });

    var actionText = { grow: 'Subir volume', hold: 'Manter volume', throttle: 'Reduzir volume' }[decision.action];
    el('decisionBadge').textContent = actionText;
    el('decisionBadge').className = 'decision decision-' + decision.action;
    el('decisionReason').textContent = decision.reason;
    el('decisionNext').textContent = decision.nextVolume.toLocaleString('pt-BR');

    // Janelas de envio sugeridas para amanhã.
    var windows = Warmup.planSendWindows(decision.nextVolume, {});
    el('windowsList').innerHTML = windows.map(function (w) {
      return '<li><span>' + String(w.hour).padStart(2, '0') + ':00</span><b>' +
        w.count.toLocaleString('pt-BR') + '</b></li>';
    }).join('');

    // Curva de ramp-up planejada.
    var schedule = Warmup.buildRampSchedule({
      startVolume: s.startVolume, multiplier: s.multiplier,
      maxDaily: s.maxDaily, days: s.planDays
    });
    drawCurve(schedule, s.dayOfPlan);

    renderTable(Store.getSenders()); // re-render p/ marcar linha ativa
  }

  // ---- Curva SVG do ramp-up ----
  function drawCurve(schedule, currentDay) {
    var W = 560, H = 200, pad = 34;
    var maxV = Math.max.apply(null, schedule.map(function (p) { return p.planned; }));
    var n = schedule.length;

    function x(i) { return pad + (i / (n - 1)) * (W - pad * 2); }
    function y(v) { return H - pad - (v / maxV) * (H - pad * 2); }

    var line = schedule.map(function (p, i) {
      return (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ',' + y(p.planned).toFixed(1);
    }).join(' ');

    var area = line + ' L' + x(n - 1).toFixed(1) + ',' + (H - pad) + ' L' + x(0).toFixed(1) + ',' + (H - pad) + ' Z';

    var dots = schedule.map(function (p, i) {
      var isNow = p.day === currentDay;
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.planned).toFixed(1) + '" r="' +
        (isNow ? 5 : 2.5) + '" class="' + (isNow ? 'dot-now' : 'dot') + '"></circle>';
    }).join('');

    // Marca vertical no dia atual.
    var nowIdx = Math.max(0, Math.min(n - 1, currentDay - 1));
    var nowLine = '<line x1="' + x(nowIdx).toFixed(1) + '" y1="' + pad + '" x2="' +
      x(nowIdx).toFixed(1) + '" y2="' + (H - pad) + '" class="now-line"></line>';

    el('curve').innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '">' +
        '<path d="' + area + '" class="area"></path>' +
        '<path d="' + line + '" class="line"></path>' +
        nowLine + dots +
        '<text x="' + pad + '" y="' + (H - 8) + '" class="axis">dia 1</text>' +
        '<text x="' + (W - pad) + '" y="' + (H - 8) + '" class="axis" text-anchor="end">dia ' + n + '</text>' +
        '<text x="' + pad + '" y="' + (pad - 12) + '" class="axis">pico ' + maxV.toLocaleString('pt-BR') + '/dia</text>' +
      '</svg>';
  }

  function init() {
    var senders = Store.getSenders();
    renderKpis(senders);
    renderTable(senders);
    if (senders.length) selectDetail(senders[0].id);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
