/* ==========================================================================
   VENTIFLOW — app.js
   Galerie photo, panier (localStorage), animations, PDP interactive.
   Vanilla JS, zéro dépendance.
   ========================================================================== */
(function () {
  "use strict";

  var EUR = function (n) {
    return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  };

  /* ------------------------------------------------------------------
     1. Header : état scrollé + menu mobile
  ------------------------------------------------------------------ */
  var header = document.getElementById("siteHeader");
  var onScroll = function () {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var navToggle = document.getElementById("navToggle");
  var mainNav = document.getElementById("mainNav");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", function () {
      var open = mainNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    mainNav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        mainNav.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------
     2. Révélations au scroll
  ------------------------------------------------------------------ */
  var revealIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        revealIO.unobserve(e.target);
      }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach(function (el) { revealIO.observe(el); });

  /* ------------------------------------------------------------------
     3. Canvas : filets d'air du hero
  ------------------------------------------------------------------ */
  var canvas = document.getElementById("windCanvas");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (canvas && !reducedMotion) {
    var ctx = canvas.getContext("2d");
    var streaks = [];
    var W = 0, H = 0;

    var sizeCanvas = function () {
      var r = canvas.getBoundingClientRect();
      W = canvas.width = r.width;
      H = canvas.height = r.height;
    };
    sizeCanvas();
    window.addEventListener("resize", sizeCanvas);

    var newStreak = function () {
      return {
        x: -80 - Math.random() * 200,
        y: Math.random() * H,
        len: 60 + Math.random() * 160,
        speed: 1.2 + Math.random() * 2.4,
        amp: 8 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.04 + Math.random() * 0.10
      };
    };
    for (var s = 0; s < 26; s++) {
      var st = newStreak();
      st.x = Math.random() * W;
      streaks.push(st);
    }

    var tick = function () {
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      streaks.forEach(function (k, idx) {
        k.x += k.speed;
        k.phase += 0.012;
        if (k.x - k.len > W + 40) streaks[idx] = newStreak();
        var yy = k.y + Math.sin(k.phase) * k.amp;
        var grad = ctx.createLinearGradient(k.x - k.len, yy, k.x, yy);
        grad.addColorStop(0, "rgba(62,184,240,0)");
        grad.addColorStop(1, "rgba(62,184,240," + k.alpha + ")");
        ctx.strokeStyle = grad;
        ctx.beginPath();
        ctx.moveTo(k.x - k.len, yy + Math.sin(k.phase - 0.9) * k.amp * 0.4);
        ctx.quadraticCurveTo(k.x - k.len / 2, yy - k.amp * 0.25, k.x, yy);
        ctx.stroke();
      });
      requestAnimationFrame(tick);
    };
    tick();
  }

  /* ------------------------------------------------------------------
     4. Showcase : activation des étapes au scroll
  ------------------------------------------------------------------ */
  var steps = document.querySelectorAll(".showcase .step");
  if (steps.length) {
    var stepIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          steps.forEach(function (s) { s.classList.remove("active"); });
          e.target.classList.add("active");
        }
      });
    }, { threshold: 0.55 });
    steps.forEach(function (s) { stepIO.observe(s); });
  }

  /* ------------------------------------------------------------------
     5. Panier (localStorage) + drawer injecté
  ------------------------------------------------------------------ */
  var CART_KEY = "ventiflow_cart_v1";

  var loadCart = function () {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
    catch (e) { return []; }
  };
  var saveCart = function (c) { localStorage.setItem(CART_KEY, JSON.stringify(c)); };
  var cart = loadCart();

  document.body.insertAdjacentHTML("beforeend",
    '<div class="cart-overlay" id="cartOverlay"></div>' +
    '<aside class="cart-drawer" id="cartDrawer" aria-label="Panier">' +
      '<div class="drawer-head"><h2>Votre panier</h2>' +
      '<button class="drawer-close" id="drawerClose" aria-label="Fermer le panier">&times;</button></div>' +
      '<div class="drawer-items" id="drawerItems"></div>' +
      '<div class="drawer-foot">' +
        '<div class="drawer-total"><span>Total</span><span id="drawerTotal">0,00 €</span></div>' +
        '<p class="drawer-note">Livraison offerte · Expédition sous 24 h depuis la France</p>' +
        '<button class="btn btn-primary btn-block" id="checkoutBtn">Passer au paiement</button>' +
      '</div>' +
    '</aside>' +
    '<div class="exit-modal" id="exitModal" role="dialog" aria-modal="true" aria-label="Offre de bienvenue">' +
      '<div class="modal-card">' +
        '<button class="modal-close" id="exitClose" aria-label="Fermer">&times;</button>' +
        '<h2>Un instant.</h2>' +
        '<p>Il fait 35 °C dehors et votre première commande est à ‑10 % avec le code&nbsp;:</p>' +
        '<div class="modal-code">BIENVENUE10</div>' +
        '<a class="btn btn-primary btn-block" href="produit.html">En profiter</a>' +
      '</div>' +
    '</div>' +
    '<div class="toast" id="toast" role="status"></div>'
  );

  var cartOverlay = document.getElementById("cartOverlay");
  var cartDrawer = document.getElementById("cartDrawer");
  var drawerItems = document.getElementById("drawerItems");
  var drawerTotal = document.getElementById("drawerTotal");
  var cartCount = document.getElementById("cartCount");
  var toastEl = document.getElementById("toast");
  var toastTimer = null;

  var toast = function (msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
  };

  var miniThumb =
    '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="17" fill="none" stroke="#3EB8F0" stroke-width="4"/><circle cx="32" cy="32" r="6" fill="#3EB8F0"/></svg>';

  var renderCart = function () {
    var count = cart.reduce(function (n, it) { return n + it.qty; }, 0);
    var total = cart.reduce(function (n, it) { return n + it.qty * it.price; }, 0);
    if (cartCount) {
      cartCount.textContent = String(count);
      cartCount.hidden = count === 0;
    }
    drawerTotal.textContent = EUR(total);
    if (!cart.length) {
      drawerItems.innerHTML = '<p class="drawer-empty">Votre panier est vide.<br>Il fait chaud, ça se soigne.</p>';
      return;
    }
    drawerItems.innerHTML = cart.map(function (it, idx) {
      return '<div class="cart-item">' +
        '<div class="ci-thumb">' + miniThumb + '</div>' +
        '<div class="ci-body">' +
          '<div class="ci-name">' + it.name + '</div>' +
          '<div class="ci-meta">' + it.meta + '</div>' +
          '<div class="ci-qty">' +
            '<button data-dec="' + idx + '" aria-label="Réduire la quantité">&minus;</button>' +
            '<span>' + it.qty + '</span>' +
            '<button data-inc="' + idx + '" aria-label="Augmenter la quantité">+</button>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div class="ci-price">' + EUR(it.price * it.qty) + '</div>' +
          '<button class="ci-remove" data-rm="' + idx + '">Retirer</button>' +
        '</div>' +
      '</div>';
    }).join("");
  };

  var openCart = function () {
    cartOverlay.classList.add("open");
    cartDrawer.classList.add("open");
    document.body.style.overflow = "hidden";
  };
  var closeCart = function () {
    cartOverlay.classList.remove("open");
    cartDrawer.classList.remove("open");
    document.body.style.overflow = "";
  };

  var cartOpenBtn = document.getElementById("cartOpen");
  if (cartOpenBtn) cartOpenBtn.addEventListener("click", openCart);
  document.getElementById("drawerClose").addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);

  drawerItems.addEventListener("click", function (e) {
    var t = e.target;
    if (t.dataset.inc !== undefined) cart[+t.dataset.inc].qty += 1;
    else if (t.dataset.dec !== undefined) {
      var it = cart[+t.dataset.dec];
      it.qty -= 1;
      if (it.qty <= 0) cart.splice(+t.dataset.dec, 1);
    }
    else if (t.dataset.rm !== undefined) cart.splice(+t.dataset.rm, 1);
    else return;
    saveCart(cart);
    renderCart();
  });

  document.getElementById("checkoutBtn").addEventListener("click", function () {
    toast("Démo : le paiement sera connecté à Shopify Checkout.");
  });

  var addToCart = function (item) {
    var existing = cart.find(function (it) { return it.id === item.id; });
    if (existing) existing.qty += item.qty;
    else cart.push(item);
    saveCart(cart);
    renderCart();
    openCart();
  };

  renderCart();

  /* ------------------------------------------------------------------
     6. PDP : galerie photo, variantes, packs, sticky ATC
  ------------------------------------------------------------------ */
  var galleryMain = document.getElementById("galleryMain");
  if (galleryMain) {
    var galleryFrame = document.getElementById("galleryFrame");
    var variantLabel = document.getElementById("variantLabel");
    var stickyMeta = document.getElementById("stickyMeta");
    var ctaPrice = document.getElementById("ctaPrice");
    var stickyPrice = document.getElementById("stickyPrice");
    var state = {
      variant: "noir",
      variantName: "Noir",
      pack: "solo",
      packName: "Solo",
      price: 29.90,
      qty: 1
    };

    var syncUI = function () {
      variantLabel.textContent = state.variantName;
      ctaPrice.textContent = EUR(state.price);
      stickyPrice.textContent = EUR(state.price);
      stickyMeta.textContent = state.variantName + " · " + state.packName;
    };

    /* Galerie : vignettes + zoom */
    document.querySelectorAll(".thumb").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll(".thumb").forEach(function (o) {
          o.classList.remove("active");
          o.setAttribute("aria-selected", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        galleryMain.src = btn.dataset.src;
        galleryMain.alt = btn.dataset.alt || "";
        galleryFrame.classList.remove("zoomed");
      });
    });
    galleryFrame.addEventListener("click", function () {
      galleryFrame.classList.toggle("zoomed");
    });

    /* Variantes (coloris) */
    document.querySelectorAll(".swatch").forEach(function (sw) {
      sw.addEventListener("click", function () {
        document.querySelectorAll(".swatch").forEach(function (o) {
          o.classList.remove("active");
          o.setAttribute("aria-pressed", "false");
        });
        sw.classList.add("active");
        sw.setAttribute("aria-pressed", "true");
        state.variant = sw.dataset.variant;
        state.variantName = sw.dataset.label;
        syncUI();
      });
    });

    /* Packs */
    var packInputs = document.querySelectorAll('#packChooser input[name="pack"]');
    var readPack = function (input) {
      state.pack = input.value;
      state.price = parseFloat(input.dataset.price);
      state.qty = parseInt(input.dataset.qty, 10);
      state.packName = input.closest(".pack").querySelector(".pack-name").childNodes[0].textContent.trim();
      syncUI();
    };
    packInputs.forEach(function (input) {
      input.addEventListener("change", function () { readPack(input); });
    });

    /* Présélection via ?pack= */
    var urlPack = new URLSearchParams(location.search).get("pack");
    if (urlPack) {
      packInputs.forEach(function (input) {
        if (input.value === urlPack) {
          input.checked = true;
          readPack(input);
        }
      });
    }

    syncUI();

    /* Ajout au panier */
    var buildItem = function () {
      return {
        id: "brumiz-" + state.variant + "-" + state.pack,
        name: "Ventiflow-Brumiz",
        meta: state.variantName + " · " + state.packName + " (" + state.qty + " unité" + (state.qty > 1 ? "s" : "") + ")",
        price: state.price,
        qty: 1
      };
    };
    document.getElementById("addToCart").addEventListener("click", function () {
      addToCart(buildItem());
    });
    document.getElementById("stickyAdd").addEventListener("click", function () {
      addToCart(buildItem());
    });

    /* Sticky Add To Cart */
    var stickyAtc = document.getElementById("stickyAtc");
    var buyBox = document.getElementById("buyBox");
    var atcIO = new IntersectionObserver(function (entries) {
      var e = entries[0];
      var below = e.boundingClientRect.top < 0;
      var show = !e.isIntersecting && below;
      stickyAtc.classList.toggle("visible", show);
      stickyAtc.setAttribute("aria-hidden", show ? "false" : "true");
    }, { threshold: 0 });
    atcIO.observe(buyBox);
  }

  /* ------------------------------------------------------------------
     7. Newsletter
  ------------------------------------------------------------------ */
  document.querySelectorAll("[data-newsletter]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = form.querySelector('input[type="email"]');
      if (!email.value || email.value.indexOf("@") < 1) {
        email.focus();
        toast("Entrez une adresse e-mail valide.");
        return;
      }
      form.hidden = true;
      var fb = form.parentElement.querySelector(".form-feedback");
      if (fb) fb.hidden = false;
    });
  });

  /* ------------------------------------------------------------------
     8. Pop-up d'intention de sortie (desktop, 1 fois par session)
  ------------------------------------------------------------------ */
  var exitModal = document.getElementById("exitModal");
  var closeExit = function () { exitModal.classList.remove("open"); };
  document.getElementById("exitClose").addEventListener("click", closeExit);
  exitModal.addEventListener("click", function (e) {
    if (e.target === exitModal) closeExit();
  });

  var exitArmed = false;
  setTimeout(function () { exitArmed = true; }, 6000);
  document.addEventListener("mouseout", function (e) {
    if (!exitArmed) return;
    if (e.relatedTarget || e.clientY > 0) return;
    if (sessionStorage.getItem("ventiflow_exit_shown")) return;
    sessionStorage.setItem("ventiflow_exit_shown", "1");
    exitModal.classList.add("open");
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeCart();
      closeExit();
    }
  });

  /* ------------------------------------------------------------------
     9. Divers
  ------------------------------------------------------------------ */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
