import { Transition, TransitionChild } from "@headlessui/react";
import { Fragment, type ReactNode } from "react";
import { Dialog } from "./Dialog";
import { Drawer } from "./Drawer";

const modals = { Dialog, Drawer };

type Wrap = (modal: ReactNode) => ReactNode;

/** What a consumer may put around a dialog. */
const places: Record<string, Wrap> = {
  "on its own": (modal) => modal,
  "in a Transition with no as": (modal) => <Transition show={true}>{modal}</Transition>,
  "in a Transition as a Fragment": (modal) => (
    <Transition show={true} as={Fragment}>
      {modal}
    </Transition>
  ),
  "in a Transition with appear": (modal) => (
    <Transition show={true} appear={true}>
      {modal}
    </Transition>
  ),
};

/** The same, where a `div` holds the dialog. */
const placesInDiv: Record<string, Wrap> = {
  "in a Transition as a div": (modal) => (
    <Transition show={true} as="div">
      {modal}
    </Transition>
  ),
  "in a div in a Transition": (modal) => (
    <Transition show={true}>
      <div>{modal}</div>
    </Transition>
  ),
  "in a TransitionChild with no as": (modal) => (
    <Transition show={true} as="div">
      <TransitionChild>{modal}</TransitionChild>
    </Transition>
  ),
};

const marker =
  '<span hidden="" style="position:fixed;top:1px;left:1px;width:1px;height:0;padding:0;margin:-1px;overflow:hidden;clip:rect(0, 0, 0, 0);white-space:nowrap;border-width:0;display:none"></span>';

/**
 * Pages whose dialog is open at its first render, as with a deep link: name, page, and what a server renders for it,
 * with or without `window`: the page and Headless UI's hidden marker, no dialog.
 */
export const serverPages = Object.entries(modals).flatMap(([modalName, Modal]) =>
  Object.entries({ ...places, ...placesInDiv }).map(([place, wrap]) => ({
    name: `${modalName} ${place}`,
    page: (
      <main>
        <h1>Page</h1>
        {wrap(
          <Modal isOpen={true} onClose={() => {}} title="Confirm">
            <button type="button">Inside</button>
          </Modal>,
        )}
      </main>
    ),
    html: `<main><h1>Page</h1>${place in placesInDiv ? `<div>${marker}</div>` : marker}</main>`,
  })),
);
