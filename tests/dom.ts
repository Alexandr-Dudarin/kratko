import { after } from "node:test";
import { JSDOM } from "jsdom";

// Only the browser APIs used by the form. Never open a network connection.
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://meeting.test" });
const { window } = dom;
Object.assign(globalThis, {
  window,
  document: window.document,
  localStorage: window.localStorage,
  HTMLElement: window.HTMLElement,
  Node: window.Node,
});
window.matchMedia = () => ({ matches: false }) as MediaQueryList;
after(() => window.close());
