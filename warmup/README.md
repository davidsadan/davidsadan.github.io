# Sender Warmup

Sistema para **aquecer (warmup) senders de e-mail** e enviar de forma **escalada**,
mantendo a reputação alta no **Google Postmaster Tools**.

> Projeto **isolado** dentro do repositório, na pasta `warmup/`. Não interfere no
> site "Fábrica de Festas" que está na raiz.

Acesse o painel em: `https://davidsadan.github.io/warmup/`

---

## O que já está aqui (Fase 5 — Dashboard)

Um painel estático (roda no GitHub Pages) que demonstra todo o fluxo com **dados de
exemplo**:

- **KPIs**: senders ativos, volume do dia, reputação média e taxa de reclamação.
- **Lista de senders** com status, dia do plano, abertura, spam e reputação.
- **Motor de decisão** (`js/warmup.js`): a partir das métricas do dia anterior,
  decide se o volume de amanhã deve **subir / manter / reduzir** (o "freio
  automático").
- **Curva de ramp-up** e **janelas de envio** sugeridas para evitar rajadas.

### Arquivos

| Arquivo | Papel |
|---|---|
| `index.html` | Tela do dashboard |
| `css/app.css` | Estilo |
| `js/warmup.js` | **Motor** (lógica pura: ramp-up, freio automático, janelas) |
| `js/data.js` | **Store** com dados de exemplo — troque por chamadas à API |
| `js/app.js` | Renderização da UI |

O dashboard só conhece o `Store` (`js/data.js`). Para usar dados reais, basta
trocar `getSenders()`/`getSender()` por chamadas `fetch()` à sua API.

---

## Como conectar ao backend real (próximas fases)

Este painel é a "cara" do sistema. O **motor de verdade** precisa rodar fora do
GitHub Pages (que é estático). Arquitetura recomendada:

```
[Dashboard /warmup]  ──fetch──>  [API]  ──>  [DynamoDB]   (senders, plano, métricas)
   (GitHub Pages)                   │
                                    ├──>  [Amazon SES]      (envio + Configuration Set)
                                    ├──>  [EventBridge]     (agendador diário do ramp-up)
                                    └──>  [Postmaster API]  (lê reputação -> alimenta o freio)
```

### Pré-requisitos de infra (fazer ANTES de enviar volume)
1. **Subdomínio dedicado** de envio (ex.: `news.seudominio.com`) — protege o domínio raiz.
2. **SPF + DKIM + DMARC** (começar DMARC em `p=none`).
3. **Verificar o domínio no Amazon SES** e criar um *Configuration Set* para capturar
   eventos de `delivery`, `bounce`, `complaint` e `open`.
4. **Cadastrar o domínio no Google Postmaster Tools** (verificação por TXT).
5. **List-Unsubscribe** (header + 1-click) e lista **opt-in** e limpa.

### Lógica de aquecimento (já implementada em `warmup.js`)
- `buildRampSchedule()` — gera a curva (começa baixo, multiplica por dia até o teto).
- `decideNextVolume()` — **freio automático** com base nas métricas:
  - reclamação > 0,3% **ou** bounce > 5% **ou** reputação Bad/Low → **reduz** (½).
  - reclamação > 0,1% **ou** bounce > 2% **ou** reputação Medium → **mantém**.
  - tudo saudável → **sobe** o volume.
- `planSendWindows()` — distribui o volume do dia em janelas (evita rajada).

### Roadmap
- [x] Fase 5 — Dashboard (esta entrega)
- [ ] Fase 0 — DNS/SES/Postmaster (configuração)
- [ ] Fase 1 — Modelo de dados + API
- [ ] Fase 2 — Motor agendado (EventBridge)
- [ ] Fase 3 — Envio escalado via SES
- [ ] Fase 4 — Coleta de reputação (Postmaster API)
