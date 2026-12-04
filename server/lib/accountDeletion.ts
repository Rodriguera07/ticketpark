import { getRedis } from "./redis";

/**
 * Apaga em cascata tudo que este backend guarda sobre uma conta — tickets,
 * reservas, assinatura, notificações, logs de consentimento e os dois
 * registros de conta (por id e por e-mail). Não há nada a cancelar no
 * Mercado Pago: a cobrança é renovação manual mensal, sem assinatura
 * recorrente automática associada à conta.
 */
export async function deleteAccountData(accountId: string, email: string): Promise<void> {
  await getRedis().del(
    `ticketpark:tickets:${accountId}`,
    `ticketpark:tickets:${accountId}:version`,
    `ticketpark:reservations:${accountId}`,
    `ticketpark:reservations:${accountId}:version`,
    `ticketpark:subscription:${accountId}`,
    `ticketpark:notifications:${accountId}`,
    `ticketpark:consent:${accountId}`,
    `ticketpark:parking-config:${accountId}`,
    `ticketpark:parking-config:${accountId}:version`,
    `ticketpark:account-id:${accountId}`,
    `ticketpark:account:${email.trim().toLowerCase()}`
  );
}
