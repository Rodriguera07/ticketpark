# TicketPark — Payment Proxy

Backend mínimo que guarda a chave de API da Asaas e expõe endpoints seguros
para o app: criar uma cobrança dedicada por checkout, consultar o status
dessa cobrança, ativar a assinatura mensal (com reverificação da Asaas no
servidor) e consultar o status da assinatura de uma conta. A chave da Asaas
nunca fica no app — só aqui. A assinatura em si também nunca é decidida pelo
app: o app só lê o que este servidor calculou.

Cada checkout gera uma cobrança própria na Asaas (`POST /v3/payments`,
vinculada à conta via `externalReference`) — não existe mais link de
pagamento estático reutilizável, então dois usuários pagando ao mesmo tempo
nunca se confundem.

## 1. Pegar a chave de API da Asaas

Painel Asaas → **Integrações** → **API** → copie a chave (use a de
**sandbox** primeiro, para testar sem cobrar de verdade).

## 2. Deploy na Vercel

```
cd server
npx vercel
```

Siga o prompt (crie/selecione um projeto). Depois, no painel da Vercel do
projeto criado, vá em **Settings → Environment Variables** e adicione:

- `ASAAS_API_KEY`
- `ASAAS_ENV` (`sandbox` ou `production`)

Redeploy após adicionar as variáveis (`npx vercel --prod`).

## 3. Banco para assinatura e clientes Asaas (obrigatório)

O status da assinatura (quem pagou, até quando) e o mapeamento conta → cliente
Asaas precisam ficar guardados no servidor — nunca só no app. Este projeto usa
Redis via Upstash:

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
```

## Endpoints

- `POST /api/create-charge` — body `{ accountId, method, payerName, payerCpfCnpj }`.
  Cria (ou reaproveita) o cliente na Asaas e gera uma cobrança dedicada
  (PIX ou cartão/boleto). Retorna `{ chargeId, invoiceUrl, pix }` (`pix` só
  quando `method: "pix"`, com `payload` copia-e-cola e `encodedImage` em
  base64 do QR Code).
- `GET /api/charge-status?chargeId=&accountId=` — consulta o status exato
  dessa cobrança na Asaas (não é mais heurística). Confere que a cobrança
  pertence à conta antes de responder.
- `POST /api/activate-subscription` — body `{ accountId, chargeId }`. Só
  ativa a assinatura se a cobrança pertencer à conta, estiver com status de
  pago e o valor pago bater com o preço do plano.
- `GET /api/subscription-status?accountId=` — status atual da assinatura da
  conta, calculado no servidor a partir da data de expiração salva.

## Sobre o CPF/CNPJ do pagador

A Asaas exige um cliente (`customer`) associado a cada cobrança, e retornar
nota/manter conformidade fiscal exige nome + CPF/CNPJ reais. O app coleta
esses dados na tela de checkout antes de criar a cobrança.
