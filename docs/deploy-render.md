# Deploy grátis, sem cartão (Render + Neon)

Alternativa ao `docs/deploy-gcp.md` para quem não quer cadastrar cartão. A mesma imagem serve a
API e o front na **mesma origem**; o banco é um PostgreSQL gratuito do Neon.

```
Navegador ──HTTPS──> Render (web service Docker, plano Free, 1 instância)
                       ├─ /            front buildado (PWA)
                       ├─ /api/*       API NestJS
                       └─ /socket.io   tempo real
                              └─ TLS ──> Neon (PostgreSQL, plano Free)
```

> Os limites dos planos gratuitos mudam; confirme-os nos sites antes de começar.

## Limitações do plano grátis

- **Hiberna após ~15 min sem acesso** e a primeira requisição depois disso leva de 30 a 60 s.
  O Socket.IO reconecta sozinho e a fila offline do PWA segura os pedidos. Para uso diário,
  considere um plano pago do Render ou migrar para o GCP.
- **Sem Jobs:** o `prisma migrate deploy` roda no início do container (estágio `render` do
  `Dockerfile`), antes de a API subir. As migrations seguem o expand/contract do `CLAUDE.md`.
- **Instância única:** é o que o projeto exige (Socket.IO e limitador de login em memória).
- Não use o PostgreSQL gratuito do Render: ele é apagado após cerca de 30 dias.

## 1. Banco (Neon)

1. Crie uma conta em neon.tech (login com GitHub, sem cartão) e um projeto.
2. Copie a connection string **direta** (sem `-pooler` no host) e confirme `sslmode=require`.
   O `prisma migrate` usa locks que não funcionam pelo pooler.

## 2. Manter os logins atuais (migrar os dados)

Os usuários, com as senhas já em hash (scrypt), ficam no banco. Para manter os mesmos logins,
copie o banco atual para o Neon **antes de criar o serviço** (o primeiro start já cria o schema vazio e a restauração conflitaria). Com o banco local do
`docker-compose.yml` ligado, e **fora do repositório** (o dump contém dados de usuários e não
é ignorado pelo git):

```bash
docker compose exec -T db pg_dump -U foodstack -d foodstack --no-owner --no-acl \
  > ~/foodstack-dump.sql
psql "<connection string direta do Neon>" -f ~/foodstack-dump.sql
```

O dump inclui a tabela `_prisma_migrations`, então o `prisma migrate deploy` do start só aplica
o que ainda faltar. Se o banco atual estiver em outro lugar, use o `pg_dump` apontando para ele.
Apague o dump depois de restaurar.

Como os usuários vêm do banco restaurado, não há seed nem variável `SEED_*` neste deploy.

## 3. Serviço (Render)

1. Crie uma conta em render.com com o GitHub (sem cartão).
2. **New > Blueprint**, escolha este repositório e a branch `main` (o `render.yaml` na raiz
   descreve o serviço).
3. Preencha as variáveis que o Blueprint pede (nada disso vai para o repositório):

| Variável | Valor |
|---|---|
| `DATABASE_URL` | connection string direta do Neon |
| `WEB_ORIGIN` | `https://<nome-do-serviço>.onrender.com` (veja abaixo) |
| `RESEND_API_KEY` | chave da API do Resend, para o e-mail de recuperação de senha (opcional; sem ela o "Esqueci a senha" não envia nada) |
| `MAIL_FROM` | remetente, ex.: `Food Stack <no-reply@seu-dominio.com>`; exige domínio verificado no Resend (opcional) |

A URL final só é conhecida após criar o serviço. Se o nome `food-stack` estiver livre, será
`https://food-stack.onrender.com`; caso contrário, crie com um valor provisório em `WEB_ORIGIN`
e corrija em **Environment** com a URL exibida (o serviço reinicia). Sem `WEB_ORIGIN` correto o
login e o tempo real são recusados (anti-CSRF). O link do e-mail de recuperação de senha também
usa o `WEB_ORIGIN` (a primeira origem da lista).

O Render grátis bloqueia SMTP, por isso o envio usa a API HTTP do Resend. Sem domínio verificado
lá, o Resend só entrega ao e-mail do dono da conta (serve para testar).

## Operação

- **Novo release:** push na branch conectada; o Render reconstrói a imagem, aplica as migrations
  e troca a instância.
- **Rollback:** em **Events**, redeploy de um commit anterior. Como as migrations só adicionam,
  a versão anterior continua compatível.
- **Logs:** aba **Logs** do serviço.
- **Backups:** o plano grátis do Neon mantém só um histórico curto; exporte com `pg_dump`
  periodicamente se os dados importarem.
