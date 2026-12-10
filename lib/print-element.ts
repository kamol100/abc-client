/**
 * Prints one element of the page and nothing else.
 *
 * The element is copied into #print-element-root on <body>; while printing,
 * globals.css hides every other child of <body> and gives the root the light
 * palette, so a page in dark mode still prints dark text on white paper.
 * The copy and the document title are put back after printing.
 */
export function printElement(element: HTMLElement, title?: string): void {
  document.getElementById("print-element-root")?.remove();

  const root = document.createElement("div");
  root.id = "print-element-root";
  root.appendChild(element.cloneNode(true));
  document.body.appendChild(root);
  document.body.classList.add("print-element-active");

  const previousTitle = document.title;
  if (title) document.title = title;

  const cleanup = () => {
    document.title = previousTitle;
    document.body.classList.remove("print-element-active");
    root.remove();
    window.removeEventListener("afterprint", cleanup);
  };

  window.addEventListener("afterprint", cleanup);
  try {
    window.print();
  } catch {
    cleanup();
  }
}
