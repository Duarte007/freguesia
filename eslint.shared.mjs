// Architecture rules shared by every package.

/** Dates only through DateTime (packages/core/src/shared/date). */
export const dateRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime from @freguesia/core/date." }],
      patterns: [{ group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime from @freguesia/core/date." }],
    },
  ],
  "no-restricted-syntax": [
    "error",
    { selector: "NewExpression[callee.name='Date']", message: "Use DateTime (now/parse/fromEpochMs)." },
    { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "Use DateTime.now()." },
  ],
};

/** core knows nothing about frameworks, databases or providers. */
export const coreBoundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime from @freguesia/core/date." }],
      patterns: [
        { group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime." },
        {
          group: ["@freguesia/infra", "@freguesia/infra/*", "@freguesia/web", "next", "next/*", "react", "react-dom", "@supabase/*", "@clerk/*", "resend"],
          message: "packages/core must not depend on infrastructure or frameworks.",
        },
      ],
    },
  ],
};

/** infra may use core, but never the app. */
export const infraBoundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [{ name: "dayjs", message: "Use DateTime from @freguesia/core/date." }],
      patterns: [
        { group: ["dayjs/*", "moment", "date-fns", "date-fns/*"], message: "Use DateTime." },
        { group: ["@freguesia/web", "next", "next/*", "react", "react-dom"], message: "infra must not depend on the app." },
      ],
    },
  ],
};
