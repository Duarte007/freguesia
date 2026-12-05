import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/** Locale-aware Link, redirect, usePathname and useRouter: they keep the /en prefix. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
