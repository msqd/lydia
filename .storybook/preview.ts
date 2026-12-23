import type { Preview } from "@storybook/react-vite";
import "../src/main.css";
import "../src/components.css";

const preview: Preview = {
  parameters: {
    // A violation fails the story. The ones stories already had are listed in
    // `a11y-known.ts`, by story and rule, and compared with what axe reports by
    // `a11y-check.ts`: a rule off here would be off for every story.
    a11y: { test: "error" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "centered",
    backgrounds: {
      options: {
        light: {
          name: "light",
          value: "#ffffff",
        },

        dark: {
          name: "dark",
          value: "#1f2937", // Gray-800
        },

        primary: {
          name: "primary",
          value: "#0c4a6e", // Primary-900
        },

        secondary: {
          name: "secondary",
          value: "#312e81", // Secondary-900
        },
      },
    },
  },

  initialGlobals: {
    backgrounds: {
      value: "light",
    },
  },
};

export default preview;
