import "server-only";
import { Prisma } from "@prisma/client";

export type Tx = Prisma.TransactionClient;

/** Interactive transactions stay short: the Hostinger MySQL pool is tiny. */
export const TX_OPTIONS = { maxWait: 5_000, timeout: 10_000 } as const;

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Retry a create that uses a random short code until the code is unique. */
export async function withUniqueCode<T>(create: () => Promise<T>, attempts = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await create();
    } catch (error) {
      if (!isUniqueViolation(error) || i >= attempts) throw error;
    }
  }
}

/**
 * Serialise money-moving work per partner: the balance check and the write
 * that depends on it happen under one row lock, so two concurrent requests
 * cannot both spend the same balance.
 */
export async function lockPartner(tx: Tx, partnerId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM Partner WHERE id = ${partnerId} FOR UPDATE`;
  if (rows.length !== 1) throw new Error("partner_not_found");
}

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
