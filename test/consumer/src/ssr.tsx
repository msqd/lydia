import { renderToString } from "react-dom/server";
import { App } from "./App.js";
import { charts } from "./charts.js";
import { pages } from "./pages.js";

export const html = renderToString(<App />);
export const chartHtml = Object.fromEntries(
  Object.entries(charts).map(([name, chart]) => [name, renderToString(chart)]),
);
// Rendered when check.mjs asks, so that it can say which page threw.
export const pageRenders = Object.fromEntries(
  Object.entries(pages).map(([name, { element, path }]) => [name, { path, render: () => renderToString(element) }]),
);
