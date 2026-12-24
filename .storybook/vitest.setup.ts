import * as a11yAddonAnnotations from "@storybook/addon-a11y/preview";
import { setProjectAnnotations } from "@storybook/react-vite";
import "@testing-library/jest-dom/vitest";
import { a11yCheck } from "./a11y-check";
import * as previewAnnotations from "./preview";

// Apply Storybook's project annotations (from preview.ts), and the a11y addon's:
// without its annotations here, the addon is listed in `main.ts` and axe never
// runs in the story tests, which then pass whatever a story draws.
// `a11yCheck` goes before the addon: see `a11y-check.ts`.
setProjectAnnotations([a11yCheck, a11yAddonAnnotations, previewAnnotations]);
