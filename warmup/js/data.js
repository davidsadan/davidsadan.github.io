/*
 * data.js — Dados de exemplo (mock).
 *
 * Substitua estas funções por chamadas reais à API do backend (SES + Postmaster)
 * quando o motor estiver no ar. O dashboard só conhece este "store", então a
 * troca é localizada.
 */

(function (global) {
  'use strict';

  // Senders de exemplo, em diferentes estágios de aquecimento.
  var SENDERS = [
    {
      id: 'snd_01',
      email: 'news@news.fabricadefestas.com',
      domain: 'news.fabricadefestas.com',
      status: 'warming',      // warming | ready | paused
      dayOfPlan: 8,
      planDays: 30,
      startVolume: 50,
      multiplier: 1.5,
      maxDaily: 50000,
      reputation: 'High',
      yesterday: { sent: 1300, delivered: 1287, opens: 540, complaints: 1, bounces: 9 }
    },
    {
      id: 'snd_02',
      email: 'promo@news.fabricadefestas.com',
      domain: 'news.fabricadefestas.com',
      status: 'warming',
      dayOfPlan: 4,
      planDays: 30,
      startVolume: 50,
      multiplier: 1.5,
      maxDaily: 50000,
      reputation: 'Medium',
      yesterday: { sent: 250, delivered: 243, opens: 70, complaints: 1, bounces: 6 }
    },
    {
      id: 'snd_03',
      email: 'contato@mkt.fabricadefestas.com',
      domain: 'mkt.fabricadefestas.com',
      status: 'paused',
      dayOfPlan: 12,
      planDays: 30,
      startVolume: 50,
      multiplier: 1.5,
      maxDaily: 50000,
      reputation: 'Low',
      yesterday: { sent: 5800, delivered: 5400, opens: 900, complaints: 26, bounces: 380 }
    },
    {
      id: 'snd_04',
      email: 'hello@send.fabricadefestas.com',
      domain: 'send.fabricadefestas.com',
      status: 'ready',
      dayOfPlan: 30,
      planDays: 30,
      startVolume: 50,
      multiplier: 1.5,
      maxDaily: 50000,
      reputation: 'High',
      yesterday: { sent: 48000, delivered: 47600, opens: 19200, complaints: 24, bounces: 120 }
    }
  ];

  var Store = {
    getSenders: function () {
      return SENDERS.slice();
    },
    getSender: function (id) {
      return SENDERS.filter(function (s) { return s.id === id; })[0];
    }
  };

  global.Store = Store;
})(typeof window !== 'undefined' ? window : this);
