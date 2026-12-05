import { notFound } from "next/navigation";

/** Unknown paths under a language render the localized not-found page. */
export default function CatchAll() {
  notFound();
}
