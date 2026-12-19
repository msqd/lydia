import { generatedIdSerializer, stabilizeIds } from "./vitest.snapshot-ids";

function html(markup: string): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = markup;
  return container;
}

const stabilized = (markup: string) => (stabilizeIds(html(markup)) as HTMLElement).innerHTML;

describe("stabilizeIds", () => {
  it("numbers each distinct id in order of appearance", () => {
    expect(stabilized('<label for="_r_1f_"></label><input id="_r_1f_" aria-controls="_r_2a_-panel">')).toBe(
      '<label for="[id-1]"></label><input id="[id-1]" aria-controls="[id-2]-panel">',
    );
  });

  it("does not depend on the counter value", () => {
    expect(stabilized('<p id="_r_0_"></p>')).toBe(stabilized('<p id="_r_zz_"></p>'));
  });

  it("replaces the id inside a Headless UI id", () => {
    expect(stabilized('<div aria-labelledby="headlessui-tabs-tab-12" id="headlessui-tabs-panel-_r_3_"></div>')).toBe(
      '<div aria-labelledby="headlessui-tabs-tab-[id-1]" id="headlessui-tabs-panel-[id-2]"></div>',
    );
  });

  it("replaces every id of a list of ids", () => {
    expect(stabilized('<p aria-labelledby="_r_1_ _r_2_ _r_1_"></p>')).toBe(
      '<p aria-labelledby="[id-1] [id-2] [id-1]"></p>',
    );
  });

  it("replaces server-rendered ids", () => {
    expect(stabilized('<p aria-controls="«R2»" for="_R_0H1_" id="_R_0_"></p>')).toBe(
      '<p aria-controls="[id-1]" for="[id-2]" id="[id-3]"></p>',
    );
  });

  it("replaces the «r…» ids and leaves the React 18 `:r…:` ids alone", () => {
    expect(stabilized('<p id=":r1:" for="«r4»"></p>')).toBe('<p id=":r1:" for="[id-1]"></p>');
  });

  it("replaces the ids of every attribute that refers to one", () => {
    expect(
      stabilized(
        '<input aria-details="_r_1_" aria-errormessage="_r_2_" form="_r_3_" list="_r_4_">' +
          '<button popovertarget="_r_5_"></button>',
      ),
    ).toBe(
      '<input aria-details="[id-1]" aria-errormessage="[id-2]" form="[id-3]" list="[id-4]">' +
        '<button popovertarget="[id-5]"></button>',
    );
  });

  it("leaves the headlessui data attributes alone", () => {
    expect(stabilized('<p data-headlessui-state="open"></p>')).toBe('<p data-headlessui-state="open"></p>');
  });

  it("leaves attributes that are not ids alone", () => {
    expect(stabilized('<a data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu"></a>')).toBe(
      '<a data-id="_r_1_" href="/orders/_r_1_" id="order_r_42_eu"></a>',
    );
  });

  it("leaves text alone, even text that looks like an id attribute", () => {
    expect(stabilized('<p id="_r_1_">see id="_r_9_" here, _r_1_ and order_r_42_eu</p>')).toBe(
      '<p id="[id-1]">see id="_r_9_" here, _r_1_ and order_r_42_eu</p>',
    );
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

    it("leaves a text node alone", () => {
      const element = document.createElement("p");
      element.textContent = "_r_1_ «r2» order_r_42_eu";
      expect(element).toMatchInlineSnapshot(`
        <p>
          _r_1_ «r2» order_r_42_eu
        </p>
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

    const nonDomValues: [string, unknown][] = [
      ["a string with an id", '<div id="_r_1_"></div>'],
      ["an object", { id: "_r_1_" }],
      ["a Map", new Map([["id", "_r_1_"]])],
      [
        "an object with a getter",
        {
          get id() {
            return "_r_1_";
          },
        },
      ],
      ["an array of elements", [html('<p id="_r_1_"></p>')]],
    ];

    it.each(nonDomValues)("prints a value that is not a DOM tree as without the serializer: %s", (_name, value) => {
      expect(generatedIdSerializer.test(value)).toBe(false);
    });

    it("prints a tree holding a shadow root as without the serializer", () => {
      const element = html('<p id="_r_1_"></p>');
      element.attachShadow({ mode: "open" }).innerHTML = '<span id="_r_2_"></span>';
      expect(generatedIdSerializer.test(element)).toBe(false);
      expect(element).toMatchInlineSnapshot(`
        <div>
          #shadow-root
            <span
              id="_r_2_"
            />
          <p
            id="_r_1_"
          />
        </div>
      `);
    });

    it("prints a shadow root as without the serializer", () => {
      const shadowRoot = document.createElement("div").attachShadow({ mode: "open" });
      shadowRoot.innerHTML = '<span id="_r_1_"></span>';
      expect(generatedIdSerializer.test(shadowRoot)).toBe(false);
      expect(shadowRoot).toMatchInlineSnapshot(`ShadowRoot {}`);
    });

    it("prints a tree holding a defined custom element as without the serializer", () => {
      let constructed = 0;
      customElements.define(
        "snapshot-ids-probe",
        class ProbeElement extends HTMLElement {
          constructor() {
            super();
            constructed += 1;
          }
        },
      );
      const element = html('<snapshot-ids-probe id="_r_1_"></snapshot-ids-probe>');
      constructed = 0;
      expect(generatedIdSerializer.test(element)).toBe(false);
      expect(element).toMatchInlineSnapshot(`
        <div>
          <snapshot-ids-probe
            id="_r_1_"
          />
        </div>
      `);
      expect(constructed).toBe(0);
    });

    it("prints a tree holding a defined customized built-in as without the serializer", () => {
      let constructed = 0;
      customElements.define(
        "snapshot-ids-button",
        class ProbeButton extends HTMLButtonElement {
          constructor() {
            super();
            constructed += 1;
          }
        },
        { extends: "button" },
      );
      const element = html('<button is="snapshot-ids-button" id="_r_1_"></button>');
      expect(constructed).toBe(1);
      constructed = 0;
      expect(generatedIdSerializer.test(element)).toBe(false);
      expect(element).toMatchInlineSnapshot(`
        <div>
          <button
            id="_r_1_"
            is="snapshot-ids-button"
          />
        </div>
      `);
      expect(constructed).toBe(0);
    });

    it("numbers the ids of a top-level link", () => {
      const link = html('<a href="https://example.com/" id="_r_1_">A</a>').firstElementChild;
      expect(link).toMatchInlineSnapshot(`
        <a
          href="https://example.com/"
          id="[id-1]"
        >
          A
        </a>
      `);
    });

    it("numbers the ids inside a top-level link", () => {
      const link = html('<a href="/orders"><span id="_r_1_" aria-describedby="_r_2_">A</span></a>').firstElementChild;
      expect(link).toMatchInlineSnapshot(`
        <a
          href="/orders"
        >
          <span
            aria-describedby="[id-1]"
            id="[id-2]"
          >
            A
          </span>
        </a>
      `);
    });

    it("numbers the ids of a top-level image map area", () => {
      const map = document.createElement("map");
      map.innerHTML = '<area href="/orders" id="_r_1_">';
      expect(map.firstElementChild).toMatchInlineSnapshot(`
        <area
          href="/orders"
          id="[id-1]"
        />
      `);
    });

    it("numbers the ids of a tree from another realm", () => {
      const iframe = document.createElement("iframe");
      document.body.append(iframe);
      try {
        const otherDocument = iframe.contentDocument as Document;
        const element = otherDocument.createElement("div");
        element.innerHTML = '<label for="_r_1_">A</label>';
        expect(element instanceof Element).toBe(false);
        expect(element).toMatchInlineSnapshot(`
          <div>
            <label
              for="[id-1]"
            >
              A
            </label>
          </div>
        `);
      } finally {
        iframe.remove();
      }
    });

    it("prints a string snapshot as is", () => {
      expect('<div id="_r_1_"></div>').toMatchInlineSnapshot(`"<div id="_r_1_"></div>"`);
    });

    it("prints a tree nested in another value as is", () => {
      expect([html('<p id="_r_1_"></p>')]).toMatchInlineSnapshot(`
        [
          <div>
            <p
              id="_r_1_"
            />
          </div>,
        ]
      `);
    });
  });
});
