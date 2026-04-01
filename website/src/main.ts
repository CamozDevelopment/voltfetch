import "./style.css";

const navToggle = document.querySelector<HTMLButtonElement>("[data-nav-toggle]");
const navPanel = document.querySelector<HTMLElement>("[data-nav-panel]");
const docsSidebar = document.querySelector<HTMLElement>("[data-docs-sidebar]");
const docsToggle = document.querySelector<HTMLButtonElement>("[data-docs-toggle]");

navToggle?.addEventListener("click", () => {
  const open = navPanel?.toggleAttribute("data-open");
  navToggle.setAttribute("aria-expanded", open ? "true" : "false");
});

document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", () => {
    navPanel?.removeAttribute("data-open");
    docsSidebar?.removeAttribute("data-open");
    navToggle?.setAttribute("aria-expanded", "false");
    docsToggle?.setAttribute("aria-expanded", "false");
  });
});

docsToggle?.addEventListener("click", () => {
  const open = docsSidebar?.toggleAttribute("data-open");
  docsToggle.setAttribute("aria-expanded", open ? "true" : "false");
});
