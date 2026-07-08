const RESEND_API_URL = "https://api.resend.com/emails";

/**
 * Envio de e-mail via API HTTP da Resend (sem SDK, só fetch — mesmo padrão
 * enxuto do resto do backend). Requer RESEND_API_KEY nas env vars do
 * projeto Vercel; sem isso, request-password-reset.ts responde
 * "not_configured" em vez de tentar enviar.
 */
export async function sendEmail(params: { to: string; subject: string; html: string; replyTo?: string }): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY não configurada.");
  }

  const from = process.env.RESEND_FROM_EMAIL ?? "TicketPark <onboarding@resend.dev>";

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Falha ao enviar e-mail (${response.status}): ${body}`);
  }
}
