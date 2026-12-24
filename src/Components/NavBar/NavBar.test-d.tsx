import type { User } from "./NavBar";

/** A user may have no email: the field is left out, or is `null`. Checked by `pnpm types`. */
({ name: "Ada Lovelace" }) satisfies User;
({ name: "Ada Lovelace", email: null }) satisfies User;
// @ts-expect-error an email is a string when there is one
({ name: "Ada Lovelace", email: 42 }) satisfies User;
