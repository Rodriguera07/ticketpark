export interface Announcement {
  id: string;
  title: string;
  message: string;
  publishedAt: string;
}

/**
 * Novidades do produto mostradas na central de notificações de toda conta.
 * Cada lançamento relevante entra aqui como uma entrada NOVA — nunca edite
 * uma entrada já publicada nem reaproveite um id: o id é o que garante que
 * cada conta recebe o aviso uma única vez (ver `addNotificationIfAbsent`).
 */
export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "announcement-2026-07-13-launch",
    title: "TicketPark está no ar",
    message: "Assinatura mensal liberada via Pix, débito ou crédito. Obrigado por fazer parte do lançamento!",
    publishedAt: "2026-07-13T18:00:00.000Z",
  },
];
