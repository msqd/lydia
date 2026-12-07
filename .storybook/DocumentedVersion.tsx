import type { CSSProperties } from "react";
import { type DocumentedBuild, isRelease, shortCommit } from "./version";

// Raw JSX in MDX gets none of the docs typography, so the line carries its own.
const mono = 'ui-monospace, Menlo, Monaco, "Roboto Mono", "Source Code Pro", "Courier New", monospace';
const line: CSSProperties = {
  fontFamily: mono,
  fontSize: 14,
  lineHeight: "24px",
  color: "#46545f",
  margin: "0 0 16px",
};
const code: CSSProperties = {
  fontFamily: mono,
  fontSize: 13,
  padding: "2px 5px",
  borderRadius: 3,
  border: "1px solid hsla(203, 50%, 30%, 0.15)",
  background: "#f7fafc",
};
const link: CSSProperties = {
  fontFamily: '"Nunito Sans", -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  color: "#005fcc",
  textDecoration: "underline",
};

/**
 * The line under the Documentation page title. An unreleased build links to the latest release,
 * which the Pages deploy serves one level up (`/next/` sits under the root).
 */
export function DocumentedVersion({ build }: { build: DocumentedBuild | undefined }) {
  if (!build) {
    return null;
  }
  return (
    <p style={line}>
      Documents <strong>{build.ref}</strong> · commit <code style={code}>{shortCommit(build)}</code>
      {!isRelease(build) && (
        <>
          , unreleased.{" "}
          <a href="../" target="_top" style={link}>
            See the latest release
          </a>
        </>
      )}
    </p>
  );
}
