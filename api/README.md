# CaçaVoo — Proxy de preços reais

O front do CaçaVoo (`/voos.html`) roda no GitHub Pages, que é **estático**:
não roda servidor, não guarda chave de API e não contorna o CORS dos
provedores de voo. Este diretório resolve isso com um **proxy serverless**
(Cloudflare Worker) que:

1. guarda sua chave de API como *secret* (nunca exposta no navegador);
2. libera CORS para o seu site;
3. chama um provedor real de preços;
4. normaliza a resposta para o formato que o front espera.

## Provedores suportados

| Provedor | O que traz | Secret | Como conseguir |
|---|---|---|---|
| **Kiwi.com / Tequila** | Preços + *virtual interlining* (self-transfer nativo) | `TEQUILA_API_KEY` | https://tequila.kiwi.com (Solutions → API) |
| **Travelpayouts / Aviasales** | Preços em cache (bem baratos) | `TRAVELPAYOUTS_TOKEN` | https://www.travelpayouts.com |

Escolha um e ajuste a constante `PROVIDER` no topo de `worker.js`.

## Deploy (Cloudflare Workers — plano free serve)

```bash
npm i -g wrangler
wrangler login

cd api
# grave sua chave como secret (não fica em arquivo)
wrangler secret put TEQUILA_API_KEY        # ou TRAVELPAYOUTS_TOKEN

wrangler deploy
```

O deploy imprime uma URL tipo `https://cacavoo-proxy.SEU-USER.workers.dev`.

## Ligar no front

1. Abra `voos.html`.
2. Expanda **⚙ Conectar preços reais (proxy da API)**.
3. Cole a URL do Worker e clique **Salvar**.

Pronto: o badge muda de *"Modo demonstração"* para *"API real conectada"* e as
buscas passam a usar preços do provedor. A URL fica salva no `localStorage`
do seu navegador.

## Teste rápido

```bash
curl "https://cacavoo-proxy.SEU-USER.workers.dev/search?from=GRU&to=SCL&date=2026-08-10&currency=BRL"
```

## Alternativas de hospedagem

O mesmo `fetch(request, env)` roda quase igual em **Vercel Edge Functions**,
**Netlify Functions** ou **Deno Deploy** — basta adaptar o handler de entrada
e ler os secrets do ambiente correspondente.

## Nota sobre "varrer a internet"

Não fazemos scraping dos sites das companhias: além de frágil, viola os termos
de uso da maioria delas e quebra a cada mudança de layout. A abordagem sólida é
usar APIs de dados de voo (acima) e aplicar por cima as estratégias de garimpo
de tarifa (cidade oculta, self-transfer, split, datas/aeroportos flexíveis),
que é exatamente o que o motor em `js/voos/engine.js` faz.
