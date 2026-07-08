import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getRedis } from "../lib/redis";
import { applyCors } from "../lib/cors";
import { sendEmail } from "../lib/email";

const CODE_TTL_SECONDS = 15 * 60;
const SUPPORT_EMAIL = "suporteticketpark@outlook.com";

function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Só envia o código por e-mail — não sabe (nem precisa saber) se a conta
 * existe de verdade, já que contas vivem só no AsyncStorage do app (ver
 * AuthLocalDataSource). Quem decide se vale a pena chamar este endpoint é o
 * app, checando localmente antes.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  if (req.method !== "POST") {
    res.status(405).json({ error: "Método não permitido" });
    return;
  }

  const { email } = (req.body ?? {}) as { email?: string };
  if (typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ error: "Informe um e-mail válido." });
    return;
  }

  if (!process.env.RESEND_API_KEY) {
    res.status(503).json({ error: "not_configured" });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const code = generateCode();

  try {
    await getRedis().set(`pwreset:${normalizedEmail}`, code, { ex: CODE_TTL_SECONDS });
    await sendEmail({
      to: normalizedEmail,
      subject: "Código de recuperação de senha — TicketPark",
      replyTo: SUPPORT_EMAIL,
      html: `<p>Seu código de recuperação de senha do TicketPark é:</p><h2 style="letter-spacing:4px">${code}</h2><p>Válido por 15 minutos. Se você não solicitou, pode ignorar este e-mail.</p><p>Dúvidas? Fale com a gente em ${SUPPORT_EMAIL}.</p>`,
    });
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Erro ao enviar o código." });
  }
}
