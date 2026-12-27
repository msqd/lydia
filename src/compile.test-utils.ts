import { resolve } from "node:path";
import ts from "typescript6";

const root = resolve(__dirname, "..");

/**
 * What the compiler reports on `source`, checked as the file `src/<name>` under the project's options and `overrides`:
 * one `error TS<code>: <message>` for each diagnostic, for the cases a type test cannot hold.
 */
export function compile(name: string, source: string, overrides: ts.CompilerOptions = {}): string[] {
  const config = ts.readConfigFile(resolve(root, "tsconfig.app.json"), ts.sys.readFile).config;
  const options = { ...ts.parseJsonConfigFileContent(config, ts.sys, root).options, ...overrides };
  const probe = resolve(__dirname, name);
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists } = host;
  host.fileExists = (file) => file === probe || fileExists(file);
  host.getSourceFile = (file, languageVersion, ...rest) =>
    file === probe
      ? ts.createSourceFile(file, source, languageVersion)
      : getSourceFile.call(host, file, languageVersion, ...rest);

  const program = ts.createProgram([probe], options, host);
  return ts
    .getPreEmitDiagnostics(program, program.getSourceFile(probe))
    .map(({ code, messageText }) => `error TS${code}: ${ts.flattenDiagnosticMessageText(messageText, "\n")}`);
}
