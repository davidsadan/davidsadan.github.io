# CaçaVoo ✈ — buscador de passagens de baixo custo

Sistema para garimpar passagens aéreas baratas — inclusive as tarifas que as
companhias **não têm interesse em destacar** — buscando rotas do mundo todo,
com trechos múltiplos, viagem direta e brechas legítimas de tarifa.

Acesse em **`/voos.html`**.

## O problema que ele resolve

Quando você procura um voo para amanhã, a companhia costuma empurrar as tarifas
mais caras (pacotes, bilhetes flexíveis) e esconder as combinações baratas.
O CaçaVoo aplica as técnicas reais que contornam isso:

| Estratégia | O que é |
|---|---|
| **Cidade oculta** (hidden-city) | Um voo A→C com escala em B às vezes custa menos que o direto A→B. Você compra A→C e desembarca em B. |
| **Self-transfer / virtual interlining** | Combina bilhetes de companhias sem acordo entre si. Costuma ser bem mais barato. |
| **Split ticketing** | Divide a rota em 2+ bilhetes separados que, somados, custam menos que o único. |
| **Datas e aeroportos flexíveis** | Varre ±N dias e aeroportos próximos para achar o dia/aeroporto mais barato. |

Todas ficam num botão **🎯 Modo Caça** que liga tudo de uma vez.

## Arquitetura

```
┌─────────────────────────────┐        ┌──────────────────────────┐
│  GitHub Pages (estático)    │        │  Proxy serverless        │
│  voos.html                  │        │  api/worker.js           │
│  ├─ js/voos/airports.js     │  HTTP  │  (Cloudflare Worker)     │  API
│  ├─ js/voos/engine.js  ─────┼───────▶│  guarda a chave (secret) ├──────▶ Kiwi/Tequila
│  └─ js/voos/app.js          │  /search  normaliza + CORS       │        Travelpayouts
└─────────────────────────────┘        └──────────────────────────┘
```

- **Frontend** (`voos.html` + `js/voos/*`): toda a UI, autocomplete de
  aeroportos, montagem de trechos, e o motor de estratégias de tarifa.
- **`engine.js`**: geometria (haversine), gerador de ofertas do modo
  demonstração e as quatro estratégias de garimpo.
- **Proxy** (`api/`): opcional, só para preços reais. Ver `api/README.md`.

### Por que um proxy?

GitHub Pages não roda servidor. Sem um proxy não dá para (a) esconder a chave de
API e (b) driblar o CORS dos provedores. O Worker faz as duas coisas. Enquanto
ele não estiver configurado, o front roda em **modo demonstração** com dados
simulados realistas (preços derivados de distância + curva de antecedência),
para você ver o sistema funcionando de ponta a ponta.

## Modo demonstração x API real

- **Demonstração** (padrão): nenhuma chave necessária. Os preços são simulados
  de forma determinística (mesma busca → mesmos preços) e servem para ilustrar
  e testar as estratégias. Um badge amarelo indica isso.
- **API real**: configure o proxy (`api/README.md`) e cole a URL em
  *⚙ Conectar preços reais*. O badge fica verde e os preços passam a ser do
  provedor.

## Base de aeroportos

`js/voos/airports.js` traz os principais hubs do mundo (IATA, cidade, país,
lat/lon) para autocomplete e cálculo de distância. Você também pode digitar
qualquer código IATA de 3 letras manualmente, mesmo que não esteja na lista.

## Avisos legais e de risco

As estratégias são reais e usadas por serviços como Skiplagged (cidade oculta)
e Kiwi.com (virtual interlining), mas têm regras:

- **Cidade oculta**: em geral exige só bagagem de mão, invalida trechos
  seguintes do bilhete e não permite ida-e-volta no mesmo bilhete. Algumas
  companhias desaprovam o uso recorrente.
- **Self-transfer**: o risco de perder a conexão é seu (a menos que o provedor
  ofereça garantia, como a Kiwi Guarantee).
- **Split ticketing**: bilhetes independentes; um atraso num não protege o
  outro.

Confira sempre as regras da tarifa antes de comprar. **Não** fazemos scraping
dos sites das companhias (frágil e contra os termos de uso); a base é API de
dados de voo + as estratégias por cima.
