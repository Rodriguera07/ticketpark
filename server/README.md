# TicketPark — Payment Proxy

Backend mínimo que guarda o Access Token do Mercado Pago e expõe endpoints
seguros para o app: criar uma cobrança dedicada por checkout, consultar o
status dessa cobrança, ativar a assinatura mensal (com reverificação do
Mercado Pago no servidor) e consultar o status da assinatura de uma conta. O
Access Token nunca fica no app — só aqui. A assinatura em si também nunca é
decidida pelo app: o app só lê o que este servidor calculou.

Cada checkout gera uma cobrança própria no Mercado Pago (`POST
/v1/payments`, vinculada à conta via `external_reference`) — não existe link
de pagamento estático reutilizável, então dois usuários pagando ao mesmo
tempo nunca se confundem.

## 1. Pegar as chaves do Mercado Pago

Painel Mercado Pago → **Seu negócio** → **Configurações** → **Credenciais de
produção/teste**. Use a **Public Key** e o **Access Token** de teste primeiro
(prefixo `TEST-`), para testar sem cobrar de verdade.

## 2. Deploy na Vercel

```
cd server
npx vercel
```

Siga o prompt (crie/selecione um projeto). Depois, no painel da Vercel do
projeto criado, vá em **Settings → Environment Variables** e adicione:

- `MERCADOPAGO_ACCESS_TOKEN`

Redeploy após adicionar as variáveis (`npx vercel --prod`).

## 3. Banco para assinatura (obrigatório)

O status da assinatura (quem pagou, até quando) precisa ficar guardado no
servidor — nunca só no app. Este projeto usa Redis via Upstash:

1. No painel da Vercel, abra o projeto → aba **Storage** → **Marketplace
   Database Providers** → escolha **Upstash** (plano gratuito serve) → crie
   um banco Redis e conecte a este projeto.
2. Isso injeta automaticamente as variáveis `UPSTASH_REDIS_REST_URL` e
   `UPSTASH_REDIS_REST_TOKEN` no projeto — não precisa copiar nada à mão.
3. Redeploy (`npx vercel --prod`) para os endpoints novos enxergarem essas
   variáveis.

Sem isso, `create-charge`, `charge-status`, `activate-subscription` e
`subscription-status` respondem erro 500.

## 4. Apontar o app para este backend

No projeto do app (raiz do repositório), copie `.env.example` para `.env` e
preencha:

```
EXPO_PUBLIC_PAYMENT_API_URL=https://SEU-PROJETO.vercel.app
EXPO_PUBLIC_MERCADOPAGO_PUBLIC_KEY=TEST-... (ou APP_USR-... em produção)
```

A Public Key é usada só no app, para tokenizar o cartão direto com o
Mercado Pago (o número do cartão nunca passa pelo nosso servidor).

## Endpoints

- `POST /api/create-charge` — body `{ accountId, method, payerName,
  payerCpfCnpj, payerEmail, card? }` (`card` obrigatório quando `method:
  "card"`: `{ token, paymentMethodId, installments }`, vindo da tokenização
  feita no app). Gera uma cobrança dedicada (PIX ou cartão). Retorna
  `{ chargeId, invoiceUrl, pix }` (`pix` só quando `method: "pix"`, com
  `payload` copia-e-cola e `encodedImage` em base64 do QR Code).
- `GET /api/charge-status?chargeId=&accountId=` — consulta o status exato
  dessa cobrança no Mercado Pago. Confere que a cobrança pertence à conta
  antes de responder.
- `POST /api/activate-subscription` — body `{ accountId, chargeId }`. Só
  ativa a assinatura se a cobrança pertencer à conta, estiver com status de
  pago e o valor pago bater com o preço do plano.
- `GET /api/subscription-status?accountId=` — status atual da assinatura da
  conta, calculado no servidor a partir da data de expiração salva.
- `POST /api/webhook` — recebe a notificação de status do Mercado Pago
  (configurada via `notification_url` em cada pagamento criado). Sempre
  rebusca a cobrança fresca por ID antes de ativar qualquer coisa.

## Sobre o CPF/CNPJ e e-mail do pagador

O Mercado Pago exige e-mail, e recomenda fortemente CPF/CNPJ do pagador para
aprovar pagamentos (principalmente PIX). O app coleta nome e CPF/CNPJ na
tela de checkout e usa o e-mail da própria conta logada.
