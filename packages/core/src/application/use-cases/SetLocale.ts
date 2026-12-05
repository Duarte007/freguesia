import type { User, UserLocale } from "../../domain/entities/User";
import type { UserRepository } from "../ports/UserRepository";

/** Remembers the user's language (emails and push notices go out in it). */
export class SetLocale {
  constructor(private readonly users: UserRepository) {}

  async execute(user: User, locale: UserLocale): Promise<void> {
    if (user.locale === locale) return;
    await this.users.setLocale(user.id, locale);
  }
}
