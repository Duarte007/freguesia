import type { CashCategory, CashEntry, CashKind } from "../../domain/entities/Invoice";

export interface AddCashEntryInput {
  storeId: string;
  kind: CashKind;
  category: Exclude<CashCategory, "invoice">;
  amountCents: number;
  occurredOn: string;
  description: string | null;
}

export interface CashSummary {
  inCents: number;
  outCents: number;
}

export interface CashRepository {
  /** Entries in [from, to) ("YYYY-MM-DD"), newest first (default limit 500). */
  list(storeId: string, from: string, to: string, limit?: number): Promise<CashEntry[]>;
  summary(storeId: string, from: string, to: string): Promise<CashSummary>;
  add(input: AddCashEntryInput): Promise<void>;
  /** Soft delete; the database refuses automatic entries. */
  remove(entryId: string): Promise<void>;
}
