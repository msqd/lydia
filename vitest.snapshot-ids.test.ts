import { stabilizeIds } from "./vitest.snapshot-ids";

describe("stabilizeIds", () => {
  it("numbers each distinct id in order of appearance", () => {
    expect(stabilizeIds('<label for="_r_1f_"></label><input id="_r_1f_" aria-controls="_r_2a_-panel">')).toBe(
      '<label for="[id-1]"></label><input id="[id-1]" aria-controls="[id-2]-panel">',
    );
  });

  it("does not depend on the counter value", () => {
    expect(stabilizeIds('id="_r_0_"')).toBe(stabilizeIds('id="_r_zz_"'));
  });

  it("replaces the id inside a Headless UI id", () => {
    expect(stabilizeIds('id="headlessui-tabs-panel-_r_3_" aria-labelledby="headlessui-tabs-tab-12"')).toBe(
      'id="headlessui-tabs-panel-[id-1]" aria-labelledby="headlessui-tabs-tab-[id-2]"',
    );
  });

  it("replaces React 18 ids", () => {
    expect(stabilizeIds('id=":r1:" for="«r4»"')).toBe('id=":r1:" for="[id-1]"');
  });

  it("leaves the headlessui data attributes alone", () => {
    expect(stabilizeIds('data-headlessui-state="open"')).toBe('data-headlessui-state="open"');
  });

  it("is applied to DOM snapshots", () => {
    const element = document.createElement("div");
    element.id = "_r_7_";
    expect(element).toMatchInlineSnapshot(`
      <div
        id="[id-1]"
      />
    `);
  });

  it("is applied to string snapshots", () => {
    expect('<div id="_r_9_"></div>').toMatchInlineSnapshot(`"<div id="[id-1]"></div>"`);
  });
});
