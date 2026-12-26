import type { VercelRequest, VercelResponse } from "@vercel/node";
import { applyCors } from "../lib/cors";
import { sendServerError } from "../lib/errors";
import { requireAuth } from "../lib/auth";
import { checkEntitlement } from "../lib/entitlement";
import { countMissing, MAX_REMOVALS_PER_SAVE } from "../lib/massRemovalGuard";
import { getTicketsWithVersion, saveTickets, TicketValidationError, TicketVersionConflictError } from "../lib/ticketStore";
import { getReservationsWithVersion, saveReservations, ReservationVersionConflictError } from "../lib/reservationStore";
import { activateDueReservations } from "../lib/reservationActivation";
import {
  getParkingConfigWithVersion,
  saveParkingConfig,
  ParkingConfigVersionConflictError,
} from "../lib/parkingConfigStore";

const BLOCKED_MESSAGE = "Período gratuito encerrado. Assine para continuar usando o Go Ticket Park.";

// Configuração do pátio (nome, CNPJ, tarifas etc. — server/lib/parkingConfigStore)
// também é atendida aqui (?resource=parking-config), pelo mesmo motivo do
// resource=reservations logo abaixo: o plano Hobby da Vercel limita a 12
// funções serverless por deployment e este projeto já estava no limite. Sem
// checkEntitlement de propósito — são só configurações, não dá pra abusar do
// trial gratuito mexendo nelas, e travar o acesso quando o trial vence
// impediria até de ver as próprias tarifas já configuradas.
async function handleParkingConfig(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const claimed = req.query.accountId;
    const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
    if (!accountId) return;

    try {
      const { value: config, version } = await getParkingConfigWithVersion(accountId);
      res.status(200).json({ config, version });
    } catch (error) {
      sendServerError(res, error, "Erro inesperado ao consultar as configurações");
    }
    return;
  }

  if (req.method === "POST") {
    const { accountId: claimed, config, expectedVersion } = (req.body ?? {}) as {
      accountId?: string;
      config?: unknown;
      expectedVersion?: number;
    };
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      res.status(400).json({ error: "Parâmetro 'config' é obrigatório" });
      return;
    }
    const accountId = requireAuth(req, res, claimed ?? null);
    if (!accountId) return;

    // expectedVersion ausente = cliente legado (app mobile já instalado antes
    // do lock otimista existir) — grava sem checar versão em vez de rejeitar
    // a requisição (ver saveParkingConfig/forceSet).
    try {
      const version = await saveParkingConfig(
        accountId,
        config as Record<string, unknown>,
        typeof expectedVersion === "number" ? expectedVersion : undefined
      );
      res.status(200).json({ config, version });
    } catch (error) {
      if (error instanceof ParkingConfigVersionConflictError) {
        res.status(409).json({
          error: "A configuração foi alterada por outro dispositivo nesse meio tempo.",
          config: error.currentValue,
          version: error.currentVersion,
        });
        return;
      }
      sendServerError(res, error, "Erro inesperado ao salvar as configurações");
    }
    return;
  }

  res.status(405).json({ error: "Método não permitido" });
}

// "yyyy-MM-dd" real, com ano >= 2000. Uma data quebrada (ex.: 1907-01-01, de
// apps antigos) contava como "já chegou" e a reserva virava entrada na hora.
function isValidScheduledDate(value: unknown): boolean {
  if (typeof value !== "string" || !/^[2-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Reservas de vaga (server/lib/reservationStore) são atendidas pela mesma
// função serverless que tickets (?resource=reservations), em vez de um
// arquivo próprio em api/ — o plano Hobby da Vercel limita a 12 funções por
// deployment e este projeto já estava no limite.
async function handleReservations(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const claimed = req.query.accountId;
    const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    try {
      await activateDueReservations(accountId);
      const { value: reservations, version } = await getReservationsWithVersion(accountId);
      res.status(200).json({ reservations, version });
    } catch (error) {
      sendServerError(res, error, "Erro inesperado ao consultar as reservas");
    }
    return;
  }

  if (req.method === "POST") {
    const { accountId: claimed, reservations, expectedVersion } = (req.body ?? {}) as {
      accountId?: string;
      reservations?: unknown[];
      expectedVersion?: number;
    };
    if (!Array.isArray(reservations)) {
      res.status(400).json({ error: "Parâmetro 'reservations' é obrigatório" });
      return;
    }
    const accountId = requireAuth(req, res, claimed ?? null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    // expectedVersion ausente = cliente legado — grava sem checar versão (ver
    // saveReservations/forceSet).
    try {
      // Só as novas: uma reserva antiga fora do padrão não pode travar as outras.
      const { value: stored, version: storedVersion } = await getReservationsWithVersion(accountId);
      if (countMissing(stored, reservations) > MAX_REMOVALS_PER_SAVE) {
        res.status(409).json({
          error: "Lista de reservas desatualizada neste aparelho. Atualize a página e tente de novo.",
          reservations: stored,
          version: storedVersion,
        });
        return;
      }
      const storedIds = new Set((stored as { id?: unknown }[]).map((item) => item?.id));
      const hasInvalidDate = (reservations as ({ id?: unknown; scheduledDate?: unknown } | null)[]).some(
        (item) => !storedIds.has(item?.id) && !isValidScheduledDate(item?.scheduledDate)
      );
      if (hasInvalidDate) {
        res.status(400).json({ error: "Data da reserva inválida. Escolha o dia novamente, com o ano completo." });
        return;
      }
      const version = await saveReservations(
        accountId,
        reservations,
        typeof expectedVersion === "number" ? expectedVersion : undefined
      );
      res.status(200).json({ reservations, version });
    } catch (error) {
      if (error instanceof ReservationVersionConflictError) {
        res.status(409).json({
          error: "As reservas foram alteradas por outro dispositivo nesse meio tempo.",
          reservations: error.currentValue,
          version: error.currentVersion,
        });
        return;
      }
      sendServerError(res, error, "Erro inesperado ao salvar as reservas");
    }
    return;
  }

  res.status(405).json({ error: "Método não permitido" });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (applyCors(req, res)) return;

  const resource = req.method === "GET" ? req.query.resource : (req.body ?? {}).resource;
  if (resource === "reservations") {
    await handleReservations(req, res);
    return;
  }
  if (resource === "parking-config") {
    await handleParkingConfig(req, res);
    return;
  }

  if (req.method === "GET") {
    const claimed = req.query.accountId;
    const accountId = requireAuth(req, res, typeof claimed === "string" ? claimed : null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    try {
      // Promove reservas cuja data já chegou a tickets ativos antes de
      // responder — é isso que faz o check-in "automático" acontecer sem
      // cron: toda vez que o painel é aberto/atualizado, o servidor confere.
      await activateDueReservations(accountId);
      const { value: tickets, version } = await getTicketsWithVersion(accountId);
      res.status(200).json({ tickets, version });
    } catch (error) {
      sendServerError(res, error, "Erro inesperado ao consultar os veículos");
    }
    return;
  }

  if (req.method === "POST") {
    const { accountId: claimed, tickets, expectedVersion } = (req.body ?? {}) as {
      accountId?: string;
      tickets?: unknown[];
      expectedVersion?: number;
    };
    if (!Array.isArray(tickets)) {
      res.status(400).json({ error: "Parâmetro 'tickets' é obrigatório" });
      return;
    }
    const accountId = requireAuth(req, res, claimed ?? null);
    if (!accountId) return;

    const entitlement = await checkEntitlement(accountId);
    if (!entitlement.allowed) {
      res.status(402).json({ error: BLOCKED_MESSAGE, reason: entitlement.reason });
      return;
    }

    // expectedVersion ausente = cliente legado (app mobile já instalado antes
    // do lock otimista existir, nunca manda esse campo) — grava sem checar
    // versão, exatamente como o servidor fazia antes do lock (ver saveTickets/
    // forceSet). Sem isso, todo app já publicado pararia de registrar
    // entrada/saída até ser atualizado via loja.
    try {
      const { value: stored, version: storedVersion } = await getTicketsWithVersion(accountId);
      if (countMissing(stored, tickets) > MAX_REMOVALS_PER_SAVE) {
        res.status(409).json({
          error: "Lista de veículos desatualizada neste aparelho. Atualize a página e tente de novo.",
          tickets: stored,
          version: storedVersion,
        });
        return;
      }
      const version = await saveTickets(
        accountId,
        tickets,
        typeof expectedVersion === "number" ? expectedVersion : undefined
      );
      res.status(200).json({ tickets, version });
    } catch (error) {
      if (error instanceof TicketValidationError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof TicketVersionConflictError) {
        res.status(409).json({
          error: "A lista de veículos foi alterada por outro dispositivo nesse meio tempo.",
          tickets: error.currentValue,
          version: error.currentVersion,
        });
        return;
      }
      sendServerError(res, error, "Erro inesperado ao salvar os veículos");
    }
    return;
  }

  res.status(405).json({ error: "Método não permitido" });
}
