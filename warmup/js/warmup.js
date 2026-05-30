/*
 * warmup.js — Motor de aquecimento (warmup) de senders.
 *
 * Lógica pura, sem dependência de DOM, para poder ser testada e reaproveitada
 * no backend depois. Tudo aqui são funções que recebem dados e devolvem dados.
 *
 * Conceito: o volume diário de envio sobe de forma gradual ("ramp-up"),
 * mas é freado automaticamente quando a reputação no Postmaster cai ou quando
 * a taxa de reclamação de spam / bounce passa dos limites seguros.
 */

(function (global) {
  'use strict';

  // Limites de segurança recomendados pelo Gmail / Postmaster.
  var LIMITS = {
    complaintRate: 0.003, // 0,3% — acima disso a reputação despenca
    complaintWarn: 0.001, // 0,1% — zona de atenção: segura o volume
    bounceRate: 0.05,     // 5% — bounces altos = lista suja
    bounceWarn: 0.02      // 2%
  };

  // Ordem das reputações do Postmaster (pior -> melhor).
  var REPUTATION_ORDER = ['Bad', 'Low', 'Medium', 'High'];

  function reputationRank(rep) {
    var i = REPUTATION_ORDER.indexOf(rep);
    return i === -1 ? REPUTATION_ORDER.length - 1 : i; // desconhecido = assume High (sem dados ainda)
  }

  /*
   * Gera a curva planejada de ramp-up.
   * opts: { startVolume, multiplier, maxDaily, days }
   * Retorna [{ day, planned }]
   */
  function buildRampSchedule(opts) {
    var startVolume = opts.startVolume || 50;
    var multiplier = opts.multiplier || 1.5;
    var maxDaily = opts.maxDaily || 50000;
    var days = opts.days || 30;

    var schedule = [];
    var volume = startVolume;
    for (var d = 1; d <= days; d++) {
      schedule.push({ day: d, planned: Math.round(Math.min(volume, maxDaily)) });
      volume = volume * multiplier;
    }
    return schedule;
  }

  /*
   * Decide o volume do PRÓXIMO dia a partir das métricas do dia anterior.
   * Este é o "freio automático".
   *
   * metrics: { sent, complaints, bounces, reputation }
   * cfg:     { multiplier, maxDaily }
   * Retorna: { nextVolume, action, reason, complaintRate, bounceRate }
   *   action ∈ 'grow' | 'hold' | 'throttle'
   */
  function decideNextVolume(currentVolume, metrics, cfg) {
    cfg = cfg || {};
    var multiplier = cfg.multiplier || 1.5;
    var maxDaily = cfg.maxDaily || 50000;

    var sent = metrics.sent || 0;
    var complaintRate = sent ? (metrics.complaints || 0) / sent : 0;
    var bounceRate = sent ? (metrics.bounces || 0) / sent : 0;
    var rep = metrics.reputation || 'High';

    var action, reason, nextVolume;

    var badReputation = reputationRank(rep) <= reputationRank('Low'); // Bad ou Low
    var mediumReputation = rep === 'Medium';

    if (complaintRate > LIMITS.complaintRate || bounceRate > LIMITS.bounceRate || badReputation) {
      // Algo sério: reduz pela metade e segura a lista.
      action = 'throttle';
      nextVolume = Math.max(20, Math.round(currentVolume * 0.5));
      if (badReputation) {
        reason = 'Reputação ' + rep + ' no Postmaster — reduzindo volume e revisando a lista.';
      } else if (complaintRate > LIMITS.complaintRate) {
        reason = 'Reclamação de spam em ' + pct(complaintRate) + ' (limite ' + pct(LIMITS.complaintRate) + ').';
      } else {
        reason = 'Bounce em ' + pct(bounceRate) + ' (limite ' + pct(LIMITS.bounceRate) + ') — lista precisa de limpeza.';
      }
    } else if (complaintRate > LIMITS.complaintWarn || bounceRate > LIMITS.bounceWarn || mediumReputation) {
      // Zona de atenção: mantém o mesmo volume, não sobe.
      action = 'hold';
      nextVolume = currentVolume;
      if (mediumReputation) {
        reason = 'Reputação Medium — mantendo volume até estabilizar em High.';
      } else if (complaintRate > LIMITS.complaintWarn) {
        reason = 'Reclamação em ' + pct(complaintRate) + ' (atenção a partir de ' + pct(LIMITS.complaintWarn) + ').';
      } else {
        reason = 'Bounce em ' + pct(bounceRate) + ' — segurando o volume até melhorar.';
      }
    } else {
      // Tudo saudável: progride o ramp-up.
      action = 'grow';
      nextVolume = Math.min(Math.round(currentVolume * multiplier), maxDaily);
      reason = 'Métricas saudáveis — progredindo o aquecimento.';
    }

    return {
      nextVolume: nextVolume,
      action: action,
      reason: reason,
      complaintRate: complaintRate,
      bounceRate: bounceRate
    };
  }

  /*
   * Distribui o volume do dia em janelas de envio (evita "rajada", que
   * o Gmail penaliza). Retorna uma lista de lotes com horário e quantidade.
   */
  function planSendWindows(dailyVolume, opts) {
    opts = opts || {};
    var startHour = opts.startHour || 9;   // 09h
    var endHour = opts.endHour || 18;      // 18h
    var windows = opts.windows || (endHour - startHour);
    if (windows < 1) windows = 1;

    var per = Math.floor(dailyVolume / windows);
    var rest = dailyVolume - per * windows;
    var batches = [];
    for (var i = 0; i < windows; i++) {
      var count = per + (i < rest ? 1 : 0);
      if (count <= 0) continue;
      batches.push({ hour: startHour + i, count: count });
    }
    return batches;
  }

  function pct(v) {
    return (v * 100).toFixed(2) + '%';
  }

  global.Warmup = {
    LIMITS: LIMITS,
    reputationRank: reputationRank,
    buildRampSchedule: buildRampSchedule,
    decideNextVolume: decideNextVolume,
    planSendWindows: planSendWindows,
    pct: pct
  };
})(typeof window !== 'undefined' ? window : this);
