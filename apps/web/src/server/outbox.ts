import "server-only";
import { after } from "next/server";
import { useCases } from "./container";

/** Sends pending notifications right after the response; the daily cron retries whatever fails. */
export function processOutboxAfterResponse(): void {
  after(async () => {
    try {
      await useCases.processOutbox().execute();
    } catch (e) {
      console.error("outbox", e);
    }
  });
}
