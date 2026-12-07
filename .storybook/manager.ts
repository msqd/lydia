import { addons } from "storybook/manager-api";
import { create, getPreferredColorScheme } from "storybook/theming";
import { documentedBuild, sidebarTitle, sidebarUrl } from "./version";

const build = documentedBuild(process.env);

if (build) {
  addons.setConfig({
    theme: create({ base: getPreferredColorScheme(), brandTitle: sidebarTitle(build), brandUrl: sidebarUrl(build) }),
  });
}
