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

  it("replaces every id of a list of ids", () => {
    expect(stabilizeIds('aria-labelledby="_r_1_ _r_2_ _r_1_"')).toBe('aria-labelledby="[id-1] [id-2] [id-1]"');
  });

  it("replaces server-rendered ids", () => {
    expect(stabilizeIds('id="_R_0_" for="_R_0H1_" aria-controls="«R2»"')).toBe(
      'id="[id-1]" for="[id-2]" aria-controls="[id-3]"',
    );
  });

  it("replaces the «r…» ids and leaves the React 18 `:r…:` ids alone", () => {
    expect(stabilizeIds('id=":r1:" for="«r4»"')).toBe('id=":r1:" for="[id-1]"');
  });

  it("leaves the headlessui data attributes alone", () => {
    expect(stabilizeIds('data-headlessui-state="open"')).toBe('data-headlessui-state="open"');
  });

  it("leaves attributes that are not ids alone", () => {
    expect(stabilizeIds('data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu"')).toBe(
      'data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu"',
    );
  });

  it("leaves text alone", () => {
    expect(stabilizeIds("<p>_r_1_ and for=\"x\" order_r_42_eu</p>")).toBe("<p>_r_1_ and for=\"x\" order_r_42_eu</p>");
  });

  describe("as a snapshot serializer", () => {
    it("numbers the ids of a nested tree once", () => {
      const container = document.createElement("div");
      container.innerHTML =
        '<section><label for="_r_5_">A</label><input id="_r_5_" aria-controls="_r_9_"></section>' +
        '<div><input id="_r_9_" name="_r_a_"></div>';
      expect(container).toMatchInlineSnapshot(`
        <div>
          <section>
            <label
              for="[id-1]"
            >
              A
            </label>
            <input
              aria-controls="[id-2]"
              id="[id-1]"
            />
          </section>
          <div>
            <input
              id="[id-2]"
              name="[id-3]"
            />
          </div>
        </div>
      `);
    });

    it("leaves a text node alone", () => {
      const element = document.createElement("p");
      element.textContent = "_r_1_ «r2» order_r_42_eu";
      expect(element).toMatchInlineSnapshot(`
        <p>
          _r_1_ «r2» order_r_42_eu
        </p>
      `);
    });

    it("leaves the strings of an object alone", () => {
      expect({ id: "_r_1_", label: "order_r_42_eu" }).toMatchInlineSnapshot(`
        {
          "id": "_r_1_",
          "label": "order_r_42_eu",
        }
      `);
    });

    it("is applied to string snapshots", () => {
      expect('<div id="_r_9_"></div>').toMatchInlineSnapshot(`"<div id="[id-1]"></div>"`);
    });
  });
});
