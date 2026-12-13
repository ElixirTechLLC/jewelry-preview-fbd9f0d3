/* Sets two attributes on <html> before the page paints (loaded in <head>):
   data-theme="heritage" (the site's one look; the stylesheets key off it)
   and data-page (the file name, so pages can differ, e.g. ivory shopping pages). */
(function () {
  // GitHub Pages cannot send frame-ancestors, so the page leaves any frame it is put in (clickjacking, 2026-12-11)
  try { if (window.top !== window.self) window.top.location = window.self.location; } catch (e) { /* cross-origin frame: cannot read top */ }
  document.documentElement.setAttribute("data-theme", "heritage");
  var parts = location.pathname.split("/");
  var slug = (parts.pop() || "").replace(/\.html$/, "");
  // /p/<id> is a piece's own share page (scripts/build-share-pages.mjs): the product page for that id
  var page = parts.pop() === "p" ? "product" : { "custom-design": "custom", "our-story": "story", "diamond-education": "education", "privacy-policy": "privacy" }[slug] || slug || "index";
  // A page that names itself (404.html, shown for any missing address) keeps its own data-page
  if (!document.documentElement.getAttribute("data-page")) document.documentElement.setAttribute("data-page", page);
  // The page draws all at once (2026-12-12, the owner): the body stays invisible (css/styles.css html[data-loading])
  // until the scripts at the end of the body have built the header, footer and page and the web fonts are in
  // (js/site.js lifts the attribute). The timer is the safety net: whatever happens, the page shows within 2.5 s.
  document.documentElement.setAttribute("data-loading", "");
  setTimeout(function () { document.documentElement.removeAttribute("data-loading"); }, 2500);
})();
