import { format, plugins } from "@vitest/pretty-format";
import { generatedIdSerializer, stabilizeIds } from "./vitest.snapshot-ids";

function html(markup: string): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = markup;
  return container;
}

describe("stabilizeIds", () => {
  it("numbers each distinct id in order of appearance", () => {
    expect(stabilizeIds('<label for="_r_1f_"></label><input id="_r_1f_" aria-controls="_r_2a_-panel">')).toBe(
      '<label for="[id-1]"></label><input id="[id-1]" aria-controls="[id-2]-panel">',
    );
  });

  it("does not depend on the counter value", () => {
    expect(stabilizeIds('<p id="_r_0_">')).toBe(stabilizeIds('<p id="_r_zz_">'));
  });

  it("replaces the id inside a Headless UI id", () => {
    expect(stabilizeIds('<div id="headlessui-tabs-panel-_r_3_" aria-labelledby="headlessui-tabs-tab-12">')).toBe(
      '<div id="headlessui-tabs-panel-[id-1]" aria-labelledby="headlessui-tabs-tab-[id-2]">',
    );
  });

  it("replaces every id of a list of ids", () => {
    expect(stabilizeIds('<p aria-labelledby="_r_1_ _r_2_ _r_1_">')).toBe('<p aria-labelledby="[id-1] [id-2] [id-1]">');
  });

  it("replaces server-rendered ids", () => {
    expect(stabilizeIds('<p id="_R_0_" for="_R_0H1_" aria-controls="«R2»">')).toBe(
      '<p id="[id-1]" for="[id-2]" aria-controls="[id-3]">',
    );
  });

  it("replaces the «r…» ids and leaves the React 18 `:r…:` ids alone", () => {
    expect(stabilizeIds('<p id=":r1:" for="«r4»">')).toBe('<p id=":r1:" for="[id-1]">');
  });

  it("replaces the ids of every attribute that refers to one", () => {
    expect(
      stabilizeIds(
        '<input form="_r_1_" list="_r_2_" aria-errormessage="_r_3_" aria-details="_r_4_">' +
          '<button popovertarget="_r_5_">',
      ),
    ).toBe(
      '<input form="[id-1]" list="[id-2]" aria-errormessage="[id-3]" aria-details="[id-4]">' +
        '<button popovertarget="[id-5]">',
    );
  });

  it("leaves the headlessui data attributes alone", () => {
    expect(stabilizeIds('<p data-headlessui-state="open">')).toBe('<p data-headlessui-state="open">');
  });

  it("leaves attributes that are not ids alone", () => {
    expect(stabilizeIds('<a data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu">')).toBe(
      '<a data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu">',
    );
  });

  it("leaves text alone, even text that looks like an id attribute", () => {
    expect(stabilizeIds('<p id="_r_1_">see id="_r_9_" here, _r_1_ and order_r_42_eu</p>')).toBe(
      '<p id="[id-1]">see id="_r_9_" here, _r_1_ and order_r_42_eu</p>',
    );
  });

  it("leaves a string that holds no tag alone", () => {
    expect(stabilizeIds('id="_r_1_"')).toBe('id="_r_1_"');
  });

  describe("as a snapshot serializer", () => {
    it("numbers the ids of a nested tree once", () => {
      const container = html(
        '<section><label for="_r_5_">A</label><input id="_r_5_" aria-controls="_r_9_"></section>' +
          '<div><input id="_r_9_" name="_r_a_"></div>',
      );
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

    it("numbers the ids of a fragment once", () => {
      const fragment = document
        .createRange()
        .createContextualFragment('<label for="_r_1_">A</label><input id="_r_2_"><input id="_r_1_">');
      expect(fragment).toMatchInlineSnapshot(`
        <DocumentFragment>
          <label
            for="[id-1]"
          >
            A
          </label>
          <input
            id="[id-2]"
          />
          <input
            id="[id-1]"
          />
        </DocumentFragment>
      `);
    });

    it("numbers the ids of an array of elements once", () => {
      const { children } = html('<label for="_r_1_">A</label><input id="_r_2_"><input id="_r_1_">');
      expect([...children]).toMatchInlineSnapshot(`
        [
          <label
            for="[id-1]"
          >
            A
          </label>,
          <input
            id="[id-2]"
          />,
          <input
            id="[id-1]"
          />,
        ]
      `);
    });

    it("numbers the ids of an object of HTML strings once", () => {
      expect({
        a: '<label for="_r_1_">A</label>',
        b: '<input id="_r_2_">',
        c: '<input id="_r_1_">',
      }).toMatchInlineSnapshot(`
        {
          "a": "<label for="[id-1]">A</label>",
          "b": "<input id="[id-2]">",
          "c": "<input id="[id-1]">",
        }
      `);
    });

    it("leaves text that looks like an id attribute alone", () => {
      expect(html('<p id="_r_1_">see id="_r_9_" here</p>')).toMatchInlineSnapshot(`
        <div>
          <p
            id="[id-1]"
          >
            see id="_r_9_" here
          </p>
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

    it("leaves the plain strings of an object alone", () => {
      expect({ id: "_r_1_", label: "order_r_42_eu" }).toMatchInlineSnapshot(`
        {
          "id": "_r_1_",
          "label": "order_r_42_eu",
        }
      `);
    });

    it("leaves the snapshot value itself unchanged", () => {
      const element = html('<p id="_r_1_"></p>');
      expect(element).toMatchInlineSnapshot(`
        <div>
          <p
            id="[id-1]"
          />
        </div>
      `);
      expect(element.innerHTML).toBe('<p id="_r_1_"></p>');
    });

    class Owned {
      constructor(readonly owner: object) {}
    }

    class List extends Array<number> {}

    function argumentsOf(..._values: unknown[]): IArguments {
      // biome-ignore lint/complexity/noArguments: the value under test
      return arguments;
    }

    const noIdValues: [string, () => unknown][] = [
      [
        "a cycle through a class instance",
        () => {
          const value: Record<string, unknown> = {};
          value.owned = new Owned(value);
          return value;
        },
      ],
      [
        "a cycle through a Map",
        () => {
          const value: Record<string, unknown> = {};
          value.map = new Map([["self", value]]);
          return value;
        },
      ],
      ["arguments", () => ({ args: argumentsOf(1, '<p id="main">') })],
      ["a __proto__ own key from JSON.parse", () => JSON.parse('{"__proto__": {"a": 1}, "b": 2}')],
      ["an Array subclass", () => [List.from([1, 2])]],
      [
        "a sparse array",
        () => {
          const sparse: number[] = [];
          sparse[0] = 1;
          sparse[2] = 3;
          return { sparse };
        },
      ],
      [
        "a toJSON reading a non-enumerable property",
        () => {
          const value = {
            toJSON(this: { hidden?: string }) {
              return { hidden: this.hidden };
            },
          };
          Object.defineProperty(value, "hidden", { value: "kept", enumerable: false });
          return [value];
        },
      ],
    ];

    it.each(noIdValues)("prints a value with no id as without the serializer: %s", (_name, make) => {
      const defaults = Object.values(plugins);
      expect(format(make(), { plugins: [generatedIdSerializer, ...defaults] })).toBe(
        format(make(), { plugins: defaults }),
      );
    });

    it("is applied to string snapshots", () => {
      expect('<div id="_r_9_"></div>').toMatchInlineSnapshot(`"<div id="[id-1]"></div>"`);
    });
  });
});
