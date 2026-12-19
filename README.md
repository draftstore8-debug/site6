# OPTICORE — Login real com Discord (site estático + funções serverless)

## O que estava errado no login anterior

O modal antigo só pedia **nome de usuário, status e link de avatar** e salvava tudo no
`localStorage`. Aquilo não era autenticação: qualquer pessoa digitava qualquer nome, não
havia verificação nenhuma no Discord, e qualquer pessoa podia alterar os dados pelo
console do navegador.

## O que este código faz (OAuth2 real)

1. Clique em **Entrar com Discord** → `GET /api/discord-login`.
2. O backend gera um `state` aleatório (anti-CSRF) e redireciona o navegador para
   `https://discord.com/api/oauth2/authorize?...`.
3. O usuário autoriza no Discord e volta em `GET /api/discord-callback?code=...&state=...`.
4. A função troca o `code` por `access_token` em `/oauth2/token` **usando o Client Secret**
   (esse segredo fica no servidor, nunca no navegador nem no código do site).
5. A função busca o perfil em `GET /users/@me` e grava uma sessão em cookie **HttpOnly
   assinado (HMAC)** — não dá para forjar no console.
6. `GET /api/me` devolve o perfil para a página mostrar avatar + nome;
   `POST /api/logout` encerra a sessão.

O checkout Pix e a geração de key de demonstração continuam exatamente como estavam.

---

## Passo 1 — Criar o app no Discord Developer Portal

1. Acesse https://discord.com/developers/applications → **New Application**.
2. Em **OAuth2**, copie o **Client ID** e use **Reset Secret** para gerar o **Client Secret**.
3. Em **OAuth2 → Redirects**, cadastre exatamente a URL do callback (o Passo 2 mostra qual).
4. Os escopos usados são `identify email` (ID, nome, avatar e e-mail); nada mais é solicitado.

## Passo 2 — Deploy (recomendado: Vercel, grátis)

O site é estático, mas o login precisa de um servidorzinho para guardar o segredo;
funções serverless do Vercel resolvem isso sem pagar hospedagem.

1. Suba esta pasta em um repositório GitHub.
2. Vercel → **Add New → Project** → importe o repositório; Framework Preset: **Other**;
   sem build command.
3. Em **Settings → Environment Variables**, adicione:

   | Variável | Valor |
   | --- | --- |
   | `DISCORD_CLIENT_ID` | Client ID do portal |
   | `DISCORD_CLIENT_SECRET` | Client Secret do portal |
   | `DISCORD_REDIRECT_URI` | `https://seu-projeto.vercel.app/api/discord-callback` |
   | `SESSION_SECRET` | Gere com `openssl rand -hex 32` |

4. Faça deploy e copie a URL final; volte ao Discord Developer Portal e em
   **OAuth2 → Redirects** cadastre a mesma URL
   (`https://seu-projeto.vercel.app/api/discord-callback`). A URL do redirect no portal
   precisa bater **caractere por caractere** com `DISCORD_REDIRECT_URI`.
5. Teste: **Entrar com Discord** → autorizar → avatar e nome aparecem no topo;
   **Sair** encerra a sessão.

### Teste local (opcional)

```bash
npm i -g vercel
vercel dev
```

Cadarde também no portal o redirect local `http://localhost:3000/api/discord-callback`.

---

## Avisos importantes

- **Client Secret nunca vai no HTML nem no GitHub**: ele só entra nas Environment
  Variables da hospedagem. Se vazar, use **Reset Secret** no portal.
- **GitHub Pages sozinho não funciona com este login**: ele só serve arquivos estáticos e
  não consegue esconder o segredo. Use Vercel/Netlify na frente (como acima) ou, se
  quiser manter só o GitHub Pages, substitua o backend por um auth provider (Supabase,
  Clerk ou Firebase Auth), que guardam o segredo para você.
- **Status de presença** (Online / Ausente / Não perturbar) não é entregue pelo OAuth2
  do Discord — para isso seria preciso um bot conectado ao Gateway. Por isso a página
  mostra apenas **"Conectado via Discord"** com um ponto verde; o seletor de status do
  modal antigo foi removido.
- O cookie de sessão dura 7 dias; em produção ele é enviado apenas por HTTPS
  (`Secure` ativado quando `NODE_ENV=production`).

## Estrutura

```
opticore-site/
├── index.html                 # página: botão Discord, menu do usuário, checkout Pix
├── api/
│   ├── discord-login.mjs      # /api/discord-login: redirect ao Discord
│   ├── discord-callback.mjs   # /api/discord-callback: troca code→token→perfil
│   ├── me.mjs                 # /api/me: perfil da sessão (usado pelo frontend)
│   └── logout.mjs             # /api/logout: encerra a sessão
├── .env.example
└── README.md
```

> (Note: Contains AI-generated content from Doubao.)