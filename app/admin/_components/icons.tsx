// Simple line icons for the admin menu (our own drawings).
const P = (d: string) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
export const Icons = {
  dashboard: P("M3 11a7 7 0 1 1 14 0M10 11l3-4M3 15h14"),
  posts: P("M14.5 2.5l3 3L8 15H5v-3zM12 5l3 3M3 18h14"),
  media: P("M3 4h14v12H3zM3 13l4-4 3 3 2-2 5 5M13 7.5h.01"),
  pages: P("M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5"),
  products: P("M3 6l7-3 7 3v8l-7 3-7-3zM3 6l7 3 7-3M10 9v8"),
  appearance: P("M10 3a7 7 0 1 0 0 14c1 0 1.5-.8 1-1.7-.6-1 .1-2.3 1.3-2.3H15a2 2 0 0 0 2-2 7 7 0 0 0-7-8M6 9h.01M8 6h.01M12 6h.01"),
  users: P("M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 17c0-3 2.2-5 5-5s5 2 5 5M14 4a3 3 0 0 1 0 5M15 12c2 .5 3 2 3 5"),
  tools: P("M13 3a4 4 0 0 0-3.7 5.5L3 14.8 5.2 17l6.3-6.3A4 4 0 0 0 17 7l-2.5 2.5-2-.5-.5-2L14.5 4.5A4 4 0 0 0 13 3"),
  settings: P("M10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16 10l1.5-1-1-2.6-1.8.3-1.2-1.2.3-1.8L11 2.5 10 4H9.9L9 2.5 6.4 3.6l.3 1.8-1.2 1.2-1.8-.3-1 2.6L4 10l-1.5 1 1 2.6 1.8-.3 1.2 1.2-.3 1.8L9 17.5l1-1.5 1 1.5 2.6-1.1-.3-1.8 1.2-1.2 1.8.3 1-2.6z"),
  seo: P("M3 16l4-5 3 3 6-8M12 6h4v4"),
  house: (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 2 1.5 9.2l1.3 1.5L4 9.7V17h4.5v-4.5h3V17H16V9.7l1.2 1 1.3-1.5z" /></svg>
  ),
  plus: P("M10 4v12M4 10h12"),
  menu: P("M3 5h14M3 10h14M3 15h14"),
  collapse: P("M12 5l-5 5 5 5"),
};
