import { describe, expect, it } from "vitest";
import { compile } from "../../compile.test-utils";

/** The cases of `Conforms` that depend on a compiler option or a file kind; the others are in `conforms.test-d.ts`. */

const imports = 'import type { Conforms, Transaction } from "@msqd/lydia/Models";\n';
const minimal = "{ id: string; url: string; timestamp: string; httpRequestMethod: string }";

// Each compile takes seconds under coverage.
describe("Conforms", { timeout: 30_000 }, () => {
  it("refuses an optional field typed `| undefined` under `exactOptionalPropertyTypes`", () => {
    const source = `${imports}export type Checked = Conforms<
      Transaction,
      ${minimal} & { client?: string | undefined },
      Exclude<keyof Transaction, keyof ${minimal} | "client">
    >;`;

    expect(compile("conforms-probe.ts", source)).toEqual([]);
    expect(compile("conforms-probe.ts", source, { exactOptionalPropertyTypes: true })).toEqual([
      expect.stringContaining("Types of property 'client' are incompatible."),
    ]);
  });

  it("reports nothing on a wrong line of a `.d.ts` file under `skipLibCheck`", () => {
    const source = `${imports}export type Wrong = Conforms<Transaction, { id: number }>;`;

    expect(compile("conforms-probe.ts", source, { skipLibCheck: true })).toHaveLength(1);
    expect(compile("conforms-probe.d.ts", source, { skipLibCheck: true })).toEqual([]);
    expect(compile("conforms-probe.d.ts", source, { skipLibCheck: false })).toHaveLength(1);
  });
});
