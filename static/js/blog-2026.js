(function () {
  "use strict";

  // 1. Theme toggle
  var toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") || "dark";
      var next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("blog-theme", next); } catch (e) {}
    });
  }

  // 2. Reading progress bar
  var bar = document.getElementById("readProgress");
  if (bar) {
    var ticking = false;
    function updateBar() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + pct + ")";
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) {
        window.requestAnimationFrame(updateBar);
        ticking = true;
      }
    }, { passive: true });
    updateBar();
  }

  // 3. Blog index live search & category filter
  var search = document.getElementById("postSearch");
  var pills = document.querySelectorAll(".cat-pill");
  var cards = document.querySelectorAll(".post-card[data-title]");
  var empty = document.getElementById("emptyState");
  if (cards.length) {
    var activeCat = "all";
    function filterPosts() {
      var q = search ? search.value.trim().toLowerCase() : "";
      var shown = 0;
      cards.forEach(function (card) {
        var title = card.getAttribute("data-title") || "";
        var desc = card.getAttribute("data-desc") || "";
        var cats = card.getAttribute("data-cats") || "";
        var tags = card.getAttribute("data-tags") || "";
        var matchCat = activeCat === "all" || cats.indexOf("|" + activeCat + "|") !== -1;
        var matchQ = !q || title.indexOf(q) !== -1 || desc.indexOf(q) !== -1 || tags.indexOf(q) !== -1;
        var visible = matchCat && matchQ;
        card.classList.toggle("hidden", !visible);
        if (visible) shown++;
      });
      if (empty) empty.style.display = shown === 0 ? "block" : "none";
    }
    if (search) search.addEventListener("input", filterPosts);
    pills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        pills.forEach(function (p) { p.classList.remove("active"); });
        pill.classList.add("active");
        activeCat = pill.getAttribute("data-cat") || "all";
        filterPosts();
      });
    });
  }

  // 4. Copy buttons on code blocks & responsive table wrappers
  document.querySelectorAll(".prose pre").forEach(function (pre) {
    if (pre.parentElement && pre.parentElement.classList.contains("code-wrap")) return;
    var wrap = document.createElement("div");
    wrap.className = "code-wrap";
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "Copy";
    btn.addEventListener("click", function () {
      var code = pre.querySelector("code");
      var text = code ? code.innerText : pre.innerText;
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy"; }, 1600);
      });
    });
    wrap.appendChild(btn);
  });

  document.querySelectorAll(".prose table").forEach(function (table) {
    if (table.parentElement && table.parentElement.classList.contains("table-wrap")) return;
    var wrap = document.createElement("div");
    wrap.className = "table-wrap";
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  // 5. Image lightbox for 4K diagrams
  var imgs = document.querySelectorAll(".prose img");
  if (imgs.length) {
    var lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-label", "Image preview");
    var lbImg = document.createElement("img");
    lb.appendChild(lbImg);
    document.body.appendChild(lb);

    function closeLb() { lb.classList.remove("open"); }
    lb.addEventListener("click", closeLb);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLb();
    });
    imgs.forEach(function (img) {
      img.addEventListener("click", function () {
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt || "";
        lb.classList.add("open");
      });
    });
  }

  // 6. Active TOC highlight on scroll
  var tocLinks = document.querySelectorAll(".toc-aside nav a");
  if (tocLinks.length && "IntersectionObserver" in window) {
    var headings = [];
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent((a.getAttribute("href") || "").replace(/^#/, ""));
      var el = id ? document.getElementById(id) : null;
      if (el) headings.push({ el: el, link: a });
    });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          tocLinks.forEach(function (l) { l.classList.remove("active"); });
          var match = headings.find(function (h) { return h.el === entry.target; });
          if (match) match.link.classList.add("active");
        }
      });
    }, { rootMargin: "-76px 0px -70% 0px", threshold: 0 });
    headings.forEach(function (h) { observer.observe(h.el); });
  }
})();
