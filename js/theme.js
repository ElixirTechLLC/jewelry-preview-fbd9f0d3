/* Sets two attributes on <html> before the page paints (loaded in <head>):
   data-theme="heritage" (the site's one look; the stylesheets key off it)
   and data-page (the file name, so pages can differ, e.g. ivory shopping pages). */
(function () {
  // GitHub Pages cannot send frame-ancestors, so the page leaves any frame it is put in (clickjacking, 2026-12-11)
  try { if (window.top !== window.self) window.top.location = window.self.location; } catch (e) { /* cross-origin frame: cannot read top */ }
  document.documentElement.setAttribute("data-theme", "heritage");
  var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  document.documentElement.setAttribute("data-page", page);
})();
