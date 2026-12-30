
(function () {
  "use strict";

  // Keep the Admin Dashboard out of all customer navigation.
  // The separate footer link remains visible on public pages.
  document.querySelectorAll("[data-admin-shortcut]").forEach(function (link) {
    link.hidden = true;
    link.setAttribute("aria-hidden", "true");
    link.setAttribute("tabindex", "-1");
  });

  // Official @TENACIOUS social profiles.
  const socialLinks = {
    Instagram: "https://www.instagram.com/tenacious7044",
    Facebook: "https://www.facebook.com/share/1JTBFzY2Cy/",
    TikTok: "https://www.tiktok.com/@tenacious7044"
  };

  document.querySelectorAll(".footer-column").forEach(function (column) {
    const heading = column.querySelector("h4");

    if (!heading || heading.textContent.trim().toLowerCase() !== "follow") {
      return;
    }

    Object.entries(socialLinks).forEach(function ([label, url]) {
      let link = Array.from(column.querySelectorAll("a")).find(function (item) {
        return item.textContent.trim().toLowerCase() === label.toLowerCase();
      });

      if (!link) {
        link = document.createElement("a");
        link.textContent = label;
        column.appendChild(link);
      }

      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", "Follow @TENACIOUS on " + label);
    });
  });
})();
