// Regras de arquitetura compartilhadas por todos os pacotes.

/** Datas só via DateTime (packages/core/src/shared/date). */
export const dateRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime de @freguesia/core/date." }],
      patterns: [{ group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime de @freguesia/core/date." }],
    },
  ],
  "no-restricted-syntax": [
    "error",
    { selector: "NewExpression[callee.name='Date']", message: "Use DateTime (now/parse/fromEpochMs)." },
    { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "Use DateTime.now()." },
  ],
};

/** O core não conhece framework, banco nem provedores. */
export const coreBoundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime de @freguesia/core/date." }],
      patterns: [
        { group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime." },
        {
          group: ["@freguesia/infra", "@freguesia/infra/*", "@freguesia/web", "next", "next/*", "react", "react-dom", "@supabase/*", "@clerk/*", "resend"],
          message: "packages/core não pode depender de infraestrutura nem de framework.",
        },
      ],
    },
  ],
};

/** infra pode usar core, mas nunca o app. */
export const infraBoundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime de @freguesia/core/date." }],
      patterns: [
        { group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime." },
        { group: ["@freguesia/web", "next", "next/*", "react", "react-dom"], message: "infra não depende do app." },
      ],
    },
  ],
};
