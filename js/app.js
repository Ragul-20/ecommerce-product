(() => {
  'use strict';

  /* ==========================================================================
     Product Data & Configuration
     ========================================================================== */

  const PRODUCT = {
    id: 'fall-limited-edition-sneakers',
    company: 'Sneaker Company',
    name: 'Fall Limited Edition Sneakers',
    price: 125,
    originalPrice: 250,
    discount: 50,
    thumbnail: './images/image-product-1-thumbnail.jpg',
    images: [
      {
        full: './images/image-product-1.jpg',
        thumb: './images/image-product-1-thumbnail.jpg',
        alt: 'Fall Limited Edition Sneakers standing on a beige surface against a burnt orange backdrop, with a second shoe inverted to show its ribbed white rubber sole.'
      },
      {
        full: './images/image-product-2.jpg',
        thumb: './images/image-product-2-thumbnail.jpg',
        alt: 'Pair of Fall Limited Edition Sneakers displayed beside smooth white stones and a wooden branch on an orange and white surface.'
      },
      {
        full: './images/image-product-3.jpg',
        thumb: './images/image-product-3-thumbnail.jpg',
        alt: 'Single Fall Limited Edition Sneaker balanced on stacked white stones over curved orange paper.'
      },
      {
        full: './images/image-product-4.jpg',
        thumb: './images/image-product-4-thumbnail.jpg',
        alt: 'Side profile of the Fall Limited Edition Sneaker highlighting its suede toe, white leather panel, orange heel accent, and thick white rubber sole.'
      }
    ]
  };

  const STORAGE_KEY = 'sneaker_company_cart_v1';
  const MIN_QUANTITY = 1;
  const MAX_QUANTITY = 99;
  const DESKTOP_BREAKPOINT = window.matchMedia('(min-width: 768px)');
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(', ');

  /* ==========================================================================
     State
     ========================================================================== */

  const state = {
    activeImageIndex: 0,
    selectedQuantity: MIN_QUANTITY,
    cart: loadCartFromStorage(),
    isCartOpen: false,
    isMobileNavOpen: false,
    isLightboxOpen: false,
    isCheckoutOpen: false
  };

  let lastFocusedElement = null;
  let toastTimerId = null;
  let imageSwitchTimerId = null;
  let lightboxSwitchTimerId = null;
  let touchStartX = null;

  /* ==========================================================================
     DOM References
     ========================================================================== */

  const elements = {
    // Header & Nav
    menuToggle: document.getElementById('menuToggle'),
    mobileNavOverlay: document.getElementById('mobileNavOverlay'),
    mobileNav: document.getElementById('mobileNav'),
    mobileNavClose: document.getElementById('mobileNavClose'),
    navLinks: document.querySelectorAll('[data-nav-link]'),
    avatarBtn: document.getElementById('avatarBtn'),

    // Cart
    cartToggle: document.getElementById('cartToggle'),
    cartBadge: document.getElementById('cartBadge'),
    cartDropdown: document.getElementById('cartDropdown'),
    cartBody: document.getElementById('cartBody'),

    // Gallery
    mainImageBtn: document.getElementById('mainImageBtn'),
    mainProductImage: document.getElementById('mainProductImage'),
    galleryPrevBtn: document.getElementById('galleryPrevBtn'),
    galleryNextBtn: document.getElementById('galleryNextBtn'),
    galleryThumbs: document.querySelectorAll('[data-thumb-index]'),

    // Lightbox
    lightbox: document.getElementById('lightbox'),
    lightboxClose: document.getElementById('lightboxClose'),
    lightboxImage: document.getElementById('lightboxImage'),
    lightboxPrev: document.getElementById('lightboxPrev'),
    lightboxNext: document.getElementById('lightboxNext'),
    lightboxThumbs: document.querySelectorAll('[data-lightbox-thumb]'),

    // Purchase Controls
    qtyDecrease: document.getElementById('qtyDecrease'),
    qtyIncrease: document.getElementById('qtyIncrease'),
    qtyValue: document.getElementById('qtyValue'),
    addToCartBtn: document.getElementById('addToCartBtn'),

    // Checkout Modal & Toast
    checkoutModal: document.getElementById('checkoutModal'),
    checkoutSummary: document.getElementById('checkoutSummary'),
    checkoutCloseBtn: document.getElementById('checkoutCloseBtn'),
    toast: document.getElementById('toast')
  };

  /* ==========================================================================
     Utilities
     ========================================================================== */

  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  function loadCartFromStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      return parsed
        .filter((item) => item && typeof item === 'object' && item.id === PRODUCT.id)
        .map((item) => {
          const quantity = Number.parseInt(item.quantity, 10);
          return {
            id: PRODUCT.id,
            name: PRODUCT.name,
            price: PRODUCT.price,
            thumbnail: PRODUCT.thumbnail,
            quantity: Number.isFinite(quantity) && quantity >= MIN_QUANTITY
              ? Math.min(quantity, MAX_QUANTITY)
              : MIN_QUANTITY
          };
        });
    } catch {
      return [];
    }
  }

  function saveCartToStorage() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
    } catch {
      // Ignore storage quota or private browsing errors gracefully.
    }
  }

  function getTotalCartQuantity() {
    return state.cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  function getTotalCartPrice() {
    return state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }

  function syncBodyLock() {
    const shouldLock = state.isMobileNavOpen || state.isLightboxOpen || state.isCheckoutOpen;
    document.body.classList.toggle('is-locked', shouldLock);
  }

  function trapFocus(event, container) {
    if (event.key !== 'Tab') return;

    const focusable = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR))
      .filter((el) => el.offsetParent !== null);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function showToast(message) {
    clearTimeout(toastTimerId);
    elements.toast.textContent = message;
    elements.toast.hidden = false;

    window.requestAnimationFrame(() => {
      elements.toast.classList.add('is-visible');
    });

    toastTimerId = window.setTimeout(() => {
      elements.toast.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!elements.toast.classList.contains('is-visible')) {
          elements.toast.hidden = true;
        }
      }, REDUCED_MOTION.matches ? 0 : 250);
    }, 2800);
  }

  function preloadGalleryImages() {
    PRODUCT.images.forEach((image) => {
      const preloader = new Image();
      preloader.src = image.full;
    });
  }

  /* ==========================================================================
     Overlay Show/Hide Helpers (Smooth CSS Transitions)
     ========================================================================== */

  function revealOverlay(el, activeClass = 'is-open') {
    el.hidden = false;
    // Force layout flush so opacity/transform transitions trigger reliably.
    void el.offsetWidth;
    el.classList.add(activeClass);
  }

  function hideOverlay(el, activeClass = 'is-open', delayMs = 240) {
    el.classList.remove(activeClass);
    const timeout = REDUCED_MOTION.matches ? 0 : delayMs;
    window.setTimeout(() => {
      if (!el.classList.contains(activeClass)) {
        el.hidden = true;
      }
    }, timeout);
  }

  /* ==========================================================================
     Navigation
     ========================================================================== */

  function setActiveNavLink(targetHref) {
    elements.navLinks.forEach((link) => {
      const isMatch = link.getAttribute('href') === targetHref;
      link.classList.toggle('is-active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function openMobileNav() {
    if (state.isMobileNavOpen) return;
    closeCart();
    lastFocusedElement = document.activeElement;
    state.isMobileNavOpen = true;
    elements.menuToggle.setAttribute('aria-expanded', 'true');
    elements.mobileNav.setAttribute('aria-hidden', 'false');
    revealOverlay(elements.mobileNavOverlay);
    syncBodyLock();
    elements.mobileNavClose.focus();
  }

  function closeMobileNav() {
    if (!state.isMobileNavOpen) return;
    state.isMobileNavOpen = false;
    elements.menuToggle.setAttribute('aria-expanded', 'false');
    elements.mobileNav.setAttribute('aria-hidden', 'true');
    hideOverlay(elements.mobileNavOverlay, 'is-open', 320);
    syncBodyLock();
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  /* ==========================================================================
     Gallery & Lightbox
     ========================================================================== */

  function swapImageWithTransition(imgElement, nextImage, timerRef) {
    clearTimeout(timerRef);

    if (REDUCED_MOTION.matches || imgElement.getAttribute('src') === nextImage.full) {
      imgElement.src = nextImage.full;
      imgElement.alt = nextImage.alt;
      imgElement.classList.remove('is-switching');
      return null;
    }

    imgElement.classList.add('is-switching');
    return window.setTimeout(() => {
      imgElement.src = nextImage.full;
      imgElement.alt = nextImage.alt;
      imgElement.classList.remove('is-switching');
    }, 120);
  }

  function updateThumbnailState(buttons, activeIndex) {
    buttons.forEach((btn, idx) => {
      const isActive = idx === activeIndex;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-current', String(isActive));
    });
  }

  function setActiveImage(index) {
    const total = PRODUCT.images.length;
    const normalizedIndex = ((index % total) + total) % total;
    state.activeImageIndex = normalizedIndex;

    const current = PRODUCT.images[normalizedIndex];
    imageSwitchTimerId = swapImageWithTransition(elements.mainProductImage, current, imageSwitchTimerId);
    lightboxSwitchTimerId = swapImageWithTransition(elements.lightboxImage, current, lightboxSwitchTimerId);

    updateThumbnailState(elements.galleryThumbs, normalizedIndex);
    updateThumbnailState(elements.lightboxThumbs, normalizedIndex);
  }

  function showPreviousImage() {
    setActiveImage(state.activeImageIndex - 1);
  }

  function showNextImage() {
    setActiveImage(state.activeImageIndex + 1);
  }

  function openLightbox() {
    if (!DESKTOP_BREAKPOINT.matches || state.isLightboxOpen) return;
    closeCart();
    lastFocusedElement = document.activeElement;
    state.isLightboxOpen = true;

    const current = PRODUCT.images[state.activeImageIndex];
    elements.lightboxImage.src = current.full;
    elements.lightboxImage.alt = current.alt;
    updateThumbnailState(elements.lightboxThumbs, state.activeImageIndex);

    revealOverlay(elements.lightbox);
    syncBodyLock();
    elements.lightboxClose.focus();
  }

  function closeLightbox() {
    if (!state.isLightboxOpen) return;
    state.isLightboxOpen = false;
    hideOverlay(elements.lightbox);
    syncBodyLock();
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  /* ==========================================================================
     Quantity Selector
     ========================================================================== */

  function updateQuantityUI(animate = false) {
    elements.qtyValue.textContent = String(state.selectedQuantity);
    elements.qtyDecrease.disabled = state.selectedQuantity <= MIN_QUANTITY;
    elements.qtyIncrease.disabled = state.selectedQuantity >= MAX_QUANTITY;

    if (animate && !REDUCED_MOTION.matches) {
      elements.qtyValue.classList.remove('is-bumped');
      void elements.qtyValue.offsetWidth;
      elements.qtyValue.classList.add('is-bumped');
      window.setTimeout(() => {
        elements.qtyValue.classList.remove('is-bumped');
      }, 160);
    }
  }

  function changeQuantity(delta) {
    const next = Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, state.selectedQuantity + delta));
    if (next === state.selectedQuantity) return;
    state.selectedQuantity = next;
    updateQuantityUI(true);
  }

  /* ==========================================================================
     Shopping Cart & Demo Checkout
     ========================================================================== */

  function renderCart(animateBadge = false) {
    const totalQty = getTotalCartQuantity();

    // Update badge
    if (totalQty > 0) {
      elements.cartBadge.textContent = String(totalQty);
      elements.cartBadge.hidden = false;
      if (animateBadge && !REDUCED_MOTION.matches) {
        elements.cartBadge.style.animation = 'none';
        void elements.cartBadge.offsetWidth;
        elements.cartBadge.style.animation = '';
      }
      elements.cartToggle.setAttribute(
        'aria-label',
        `${state.isCartOpen ? 'Close' : 'Open'} shopping cart, ${totalQty} ${totalQty === 1 ? 'item' : 'items'}`
      );
    } else {
      elements.cartBadge.hidden = true;
      elements.cartBadge.textContent = '0';
      elements.cartToggle.setAttribute(
        'aria-label',
        `${state.isCartOpen ? 'Close' : 'Open'} shopping cart, empty`
      );
    }

    // Clear and rebuild cart body safely without raw string interpolation vulnerabilities
    elements.cartBody.replaceChildren();

    if (state.cart.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.className = 'cart-empty';
      emptyMessage.textContent = 'Your cart is empty.';
      elements.cartBody.appendChild(emptyMessage);
      return;
    }

    const fragment = document.createDocumentFragment();

    state.cart.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cart-item';

      const thumb = document.createElement('img');
      thumb.className = 'cart-item__thumb';
      thumb.src = item.thumbnail;
      thumb.alt = item.name;
      thumb.width = 50;
      thumb.height = 50;

      const details = document.createElement('div');
      details.className = 'cart-item__details';

      const name = document.createElement('p');
      name.className = 'cart-item__name';
      name.textContent = item.name;

      const priceLine = document.createElement('p');
      priceLine.className = 'cart-item__price-line';

      const mathText = document.createElement('span');
      mathText.textContent = `${formatCurrency(item.price)} × ${item.quantity}`;

      const total = document.createElement('strong');
      total.className = 'cart-item__total';
      total.textContent = formatCurrency(item.price * item.quantity);

      priceLine.append(mathText, total);
      details.append(name, priceLine);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'cart-item__remove';
      removeBtn.dataset.removeId = item.id;
      removeBtn.setAttribute('aria-label', `Remove ${item.name} from cart`);
      removeBtn.innerHTML = `
        <svg width="14" height="16" viewBox="0 0 14 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M0 2.625V1.75C0 1.334.334 1 .75 1h3.5l.294-.584A.741.741 0 0 1 5.213 0h3.571a.75.75 0 0 1 .672.416L9.75 1h3.5c.416 0 .75.334.75.75v.875a.376.376 0 0 1-.375.375H.375A.376.376 0 0 1 0 2.625Zm13 1.75V14.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 1 14.5V4.375C1 4.169 1.169 4 1.375 4h11.25c.206 0 .375.169.375.375ZM4.5 6.5c0-.275-.225-.5-.5-.5s-.5.225-.5.5v7c0 .275.225.5.5.5s.5-.225.5-.5v-7Zm3 0c0-.275-.225-.5-.5-.5s-.5.225-.5.5v7c0 .275.225.5.5.5s.5-.225.5-.5v-7Zm3 0c0-.275-.225-.5-.5-.5s-.5.225-.5.5v7c0 .275.225.5.5.5s.5-.225.5-.5v-7Z" fill="currentColor" fill-rule="nonzero"/>
        </svg>
      `;

      row.append(thumb, details, removeBtn);
      fragment.appendChild(row);
    });

    const checkoutBtn = document.createElement('button');
    checkoutBtn.type = 'button';
    checkoutBtn.className = 'btn-primary';
    checkoutBtn.dataset.checkoutBtn = 'true';
    checkoutBtn.textContent = 'Checkout';
    fragment.appendChild(checkoutBtn);

    elements.cartBody.appendChild(fragment);
  }

  function addSelectedToCart() {
    const qtyToAdd = Math.max(MIN_QUANTITY, state.selectedQuantity);
    const existingItem = state.cart.find((item) => item.id === PRODUCT.id);

    if (existingItem) {
      existingItem.quantity = Math.min(MAX_QUANTITY, existingItem.quantity + qtyToAdd);
    } else {
      state.cart.push({
        id: PRODUCT.id,
        name: PRODUCT.name,
        price: PRODUCT.price,
        thumbnail: PRODUCT.thumbnail,
        quantity: qtyToAdd
      });
    }

    saveCartToStorage();
    renderCart(true);

    // Brief visual confirmation on button
    elements.addToCartBtn.classList.add('is-confirmed');
    window.setTimeout(() => {
      elements.addToCartBtn.classList.remove('is-confirmed');
    }, 600);

    showToast(`Added ${qtyToAdd} × ${PRODUCT.name} to your cart.`);

    // Reset selector back to default minimum (1)
    state.selectedQuantity = MIN_QUANTITY;
    updateQuantityUI(false);
  }

  function removeFromCart(productId) {
    const previousLength = state.cart.length;
    state.cart = state.cart.filter((item) => item.id !== productId);
    if (state.cart.length === previousLength) return;

    saveCartToStorage();
    renderCart();
    showToast('Item removed from cart.');

    // Keep keyboard focus inside the cart dropdown
    if (state.isCartOpen) {
      elements.cartToggle.focus();
    }
  }

  function openCart() {
    if (state.isCartOpen) return;
    state.isCartOpen = true;
    elements.cartToggle.setAttribute('aria-expanded', 'true');
    elements.cartDropdown.setAttribute('aria-hidden', 'false');
    revealOverlay(elements.cartDropdown);
    renderCart();
  }

  function closeCart() {
    if (!state.isCartOpen) return;
    state.isCartOpen = false;
    elements.cartToggle.setAttribute('aria-expanded', 'false');
    elements.cartDropdown.setAttribute('aria-hidden', 'true');
    hideOverlay(elements.cartDropdown);
    renderCart();
  }

  function toggleCart() {
    if (state.isCartOpen) {
      closeCart();
    } else {
      openCart();
    }
  }

  function openCheckoutConfirmation() {
    const totalQty = getTotalCartQuantity();
    const totalPrice = getTotalCartPrice();
    if (totalQty === 0) return;

    const orderRef = `SNK-${String(Math.floor(100000 + Math.random() * 900000))}`;
    elements.checkoutSummary.textContent =
      `Order ${orderRef}: ${totalQty} ${totalQty === 1 ? 'pair' : 'pairs'} of ${PRODUCT.name} (${formatCurrency(totalPrice)}).`;

    closeCart();
    state.cart = [];
    saveCartToStorage();
    renderCart();

    lastFocusedElement = elements.cartToggle;
    state.isCheckoutOpen = true;
    revealOverlay(elements.checkoutModal);
    syncBodyLock();
    elements.checkoutCloseBtn.focus();
  }

  function closeCheckoutConfirmation() {
    if (!state.isCheckoutOpen) return;
    state.isCheckoutOpen = false;
    hideOverlay(elements.checkoutModal);
    syncBodyLock();
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  /* ==========================================================================
     Event Listeners
     ========================================================================== */

  function bindEvents() {
    // Active navigation indicator
    elements.navLinks.forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const href = link.getAttribute('href');
        setActiveNavLink(href);
        if (state.isMobileNavOpen) {
          closeMobileNav();
        }
        showToast(`Viewing ${link.textContent.trim()} section.`);
      });
    });

    // Avatar profile button
    elements.avatarBtn.addEventListener('click', () => {
      closeCart();
      showToast('Demo account — signed in as guest shopper.');
    });

    // Mobile nav drawer
    elements.menuToggle.addEventListener('click', openMobileNav);
    elements.mobileNavClose.addEventListener('click', closeMobileNav);
    elements.mobileNavOverlay.addEventListener('click', (event) => {
      if (event.target === elements.mobileNavOverlay) {
        closeMobileNav();
      }
    });

    // Gallery thumbnails & mobile controls
    elements.galleryThumbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const index = Number.parseInt(btn.dataset.thumbIndex, 10);
        setActiveImage(index);
      });
    });

    elements.galleryPrevBtn.addEventListener('click', showPreviousImage);
    elements.galleryNextBtn.addEventListener('click', showNextImage);
    elements.mainImageBtn.addEventListener('click', openLightbox);

    // Touch swipe support on mobile gallery
    elements.mainProductImage.addEventListener('touchstart', (event) => {
      if (DESKTOP_BREAKPOINT.matches) return;
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });

    elements.mainProductImage.addEventListener('touchend', (event) => {
      if (DESKTOP_BREAKPOINT.matches || touchStartX === null) return;
      const deltaX = event.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(deltaX) > 40) {
        if (deltaX < 0) {
          showNextImage();
        } else {
          showPreviousImage();
        }
      }
    }, { passive: true });

    // Lightbox controls
    elements.lightboxClose.addEventListener('click', closeLightbox);
    elements.lightboxPrev.addEventListener('click', showPreviousImage);
    elements.lightboxNext.addEventListener('click', showNextImage);
    elements.lightboxThumbs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const index = Number.parseInt(btn.dataset.lightboxThumb, 10);
        setActiveImage(index);
      });
    });

    elements.lightbox.addEventListener('click', (event) => {
      if (event.target === elements.lightbox) {
        closeLightbox();
      }
    });

    // Close lightbox cleanly if viewport resizes to mobile
    DESKTOP_BREAKPOINT.addEventListener('change', (event) => {
      if (!event.matches && state.isLightboxOpen) {
        closeLightbox();
      }
    });

    // Quantity selector & Add to Cart
    elements.qtyDecrease.addEventListener('click', () => changeQuantity(-1));
    elements.qtyIncrease.addEventListener('click', () => changeQuantity(1));
    elements.addToCartBtn.addEventListener('click', addSelectedToCart);

    // Cart toggle & delegated remove / checkout buttons
    elements.cartToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleCart();
    });

    elements.cartBody.addEventListener('click', (event) => {
      const removeBtn = event.target.closest('[data-remove-id]');
      if (removeBtn) {
        removeFromCart(removeBtn.dataset.removeId);
        return;
      }

      const checkoutBtn = event.target.closest('[data-checkout-btn]');
      if (checkoutBtn) {
        openCheckoutConfirmation();
      }
    });

    // Close cart when clicking outside
    document.addEventListener('click', (event) => {
      if (!state.isCartOpen) return;
      const clickedInsideCart = elements.cartDropdown.contains(event.target);
      const clickedToggle = elements.cartToggle.contains(event.target);
      if (!clickedInsideCart && !clickedToggle) {
        closeCart();
      }
    });

    // Checkout confirmation modal
    elements.checkoutCloseBtn.addEventListener('click', closeCheckoutConfirmation);
    elements.checkoutModal.addEventListener('click', (event) => {
      if (event.target === elements.checkoutModal) {
        closeCheckoutConfirmation();
      }
    });

    // Global keyboard handling
    document.addEventListener('keydown', (event) => {
      if (state.isCheckoutOpen) {
        if (event.key === 'Escape') {
          closeCheckoutConfirmation();
        } else {
          trapFocus(event, elements.checkoutModal);
        }
        return;
      }

      if (state.isLightboxOpen) {
        if (event.key === 'Escape') {
          closeLightbox();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          showPreviousImage();
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          showNextImage();
        } else {
          trapFocus(event, elements.lightbox);
        }
        return;
      }

      if (state.isMobileNavOpen) {
        if (event.key === 'Escape') {
          closeMobileNav();
        } else {
          trapFocus(event, elements.mobileNav);
        }
        return;
      }

      if (state.isCartOpen && event.key === 'Escape') {
        closeCart();
        elements.cartToggle.focus();
      }
    });
  }

  /* ==========================================================================
     Initialization
     ========================================================================== */

  function init() {
    updateQuantityUI(false);
    renderCart();
    setActiveImage(0);
    bindEvents();
    preloadGalleryImages();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
