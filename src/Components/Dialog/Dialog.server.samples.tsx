import { Dialog } from "./Dialog";

/** A page whose dialog is open at its first render, as with a deep link. */
export const serverPage = (
  <main>
    <h1>Page</h1>
    <Dialog isOpen={true} onClose={() => {}} title="Confirm">
      <button type="button">Inside</button>
    </Dialog>
  </main>
);

/** What a server without `window` renders for `serverPage`: the page and Headless UI's hidden marker, no dialog. */
export const plainNodeHtml =
  '<main><h1>Page</h1><span hidden="" style="position:fixed;top:1px;left:1px;width:1px;height:0;padding:0;margin:-1px;overflow:hidden;clip:rect(0, 0, 0, 0);white-space:nowrap;border-width:0;display:none"></span></main>';
