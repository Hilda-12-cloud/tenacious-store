(function () {
  "use strict";

  const isAdmin = sessionStorage.getItem("tenaciousAdminShortcut") === "1";
  document.querySelectorAll("[data-admin-shortcut]").forEach(function (link) {
    link.hidden = !isAdmin;
  });
})();
