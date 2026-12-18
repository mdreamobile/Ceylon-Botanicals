import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBd4xHAyPSznmjjGmNGEjE7rYZYvmjVHEg",
  authDomain: "ceylon-botanicals.firebaseapp.com",
  projectId: "ceylon-botanicals",
  storageBucket: "ceylon-botanicals.firebasestorage.app",
  messagingSenderId: "419041750949",
  appId: "1:419041750949:web:dd3895cc19c343a88d824c",
  measurementId: "G-ETLK8GXTSB"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const categoryMap = {
  "Botanical Care": "Cleansers",
  "Serums": "Serums",
  "Sun Protection": "SPF",
  "Gift Sets": "Moisturizers"
};

let storeConfig = {
  brandName: "Ceylon Botanicals",
  whatsapp: "94772567447",
  currency: "LKR",
  address: "Colombo 07, Sri Lanka",
  email: "hello@ceylonbotanicals.lk",
  facebook: "https://facebook.com/ceylonbotanicals.lk",
  instagram: "https://instagram.com/ceylonbotanicals.lk",
  tiktok: "https://tiktok.com/@ceylonbotanicals.lk",
  youtube: "https://youtube.com/@ceylonbotanicals"
};

const sampleProducts = [
  {
    id: "cb-01",
    name: "Gotu Kola Glow Serum",
    category: "Serums",
    price: 4850,
    skinType: "All Skin Types",
    volume: "30 ml",
    description: "Brightening botanical serum with Gotu Kola extract, 5% Niacinamide, and Vitamin C.",
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "cb-02",
    name: "White Tea Gel Cleanser",
    category: "Cleansers",
    price: 2950,
    skinType: "Oily & Combination",
    volume: "150 ml",
    description: "Gentle sulfate-free foaming gel that removes humidity buildup without stripping moisture.",
    image: "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "cb-03",
    name: "Aloe & Ceramide Hydra Cream",
    category: "Moisturizers",
    price: 3900,
    skinType: "Dry & Sensitive",
    volume: "50 ml",
    description: "Deep barrier-repair moisturizer powered by organic Sri Lankan Aloe and triple ceramides.",
    image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=800&q=80"
  },
  {
    id: "cb-04",
    name: "Invisible Tropical Fluid SPF 50+",
    category: "SPF",
    price: 4200,
    skinType: "All Skin Types",
    volume: "50 ml",
    description: "Zero white-cast broad-spectrum sunscreen enriched with green tea antioxidants.",
    image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=800&q=80"
  }
];

let allProducts = [];
let activeCategory = "All";
let searchQuery = "";
let cart = JSON.parse(localStorage.getItem("cb_cart") || "[]");

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeImageUrl(rawUrl) {
  const fallback = "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80";
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeSocialUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function applySocialLink(elementId, rawUrl) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const clean = sanitizeSocialUrl(rawUrl);
  if (clean) {
    el.href = clean;
    el.classList.remove("hidden");
  } else {
    el.classList.add("hidden");
  }
}

function formatPrice(amount) {
  const num = Number(amount) || 0;
  return `${storeConfig.currency} ${num.toLocaleString("en-LK")}`;
}

async function loadStoreConfig() {
  try {
    const snap = await getDoc(doc(db, "settings", "storeConfig"));
    if (snap.exists()) {
      storeConfig = { ...storeConfig, ...snap.data() };
    }
  } catch (err) {
    console.warn("Using default store config:", err.message);
  }

  const phoneEl = document.getElementById("store-phone-display");
  const emailEl = document.getElementById("store-email");
  const addrEl = document.getElementById("store-address");
  const waFloat = document.getElementById("whatsapp-float");

  if (phoneEl) phoneEl.textContent = `+${storeConfig.whatsapp}`;
  if (emailEl) emailEl.textContent = storeConfig.email;
  if (addrEl) addrEl.textContent = storeConfig.address;
  if (waFloat) {
    waFloat.href = `https://wa.me/${encodeURIComponent(storeConfig.whatsapp)}?text=${encodeURIComponent("Hi Ceylon Botanicals, I would like help choosing skincare.")}`;
  }

  applySocialLink("social-facebook", storeConfig.facebook);
  applySocialLink("social-instagram", storeConfig.instagram);
  applySocialLink("social-tiktok", storeConfig.tiktok);
  applySocialLink("social-youtube", storeConfig.youtube);
}

async function loadProducts() {
  try {
    const snap = await getDocs(collection(db, "products"));
    const items = [];
    snap.forEach((docSnap) => {
      items.push({ id: docSnap.id, ...docSnap.data() });
    });
    allProducts = items.length > 0 ? items : sampleProducts;
  } catch (err) {
    console.warn("Firestore load fallback to sample products:", err.message);
    allProducts = sampleProducts;
  }
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("products-grid");
  if (!grid) return;

  const q = searchQuery.trim().toLowerCase();
  const filtered = allProducts.filter((p) => {
    const matchesCat = activeCategory === "All" || p.category === activeCategory;
    const matchesQuery =
      !q ||
      String(p.name || "").toLowerCase().includes(q) ||
      String(p.category || "").toLowerCase().includes(q) ||
      String(p.skinType || "").toLowerCase().includes(q) ||
      String(p.description || "").toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state"><p>No skincare products matched your filter. Try another category or keyword.</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const id = escapeHtml(p.id);
      const name = escapeHtml(p.name);
      const category = escapeHtml(p.category || "Skincare");
      const skinType = escapeHtml(p.skinType || "");
      const volume = escapeHtml(p.volume || "");
      const desc = escapeHtml(p.description || "");
      const img = sanitizeImageUrl(p.image);
      return `
        <article class="product-card">
          <div class="product-img-wrap" onclick="window.openProductModal('${id}')">
            <img src="${img}" alt="${name}" loading="lazy" />
            <span class="product-cat-badge">${category}</span>
          </div>
          <div class="product-body">
            <h3 class="product-title" onclick="window.openProductModal('${id}')">${name}</h3>
            <div class="product-meta-chips">
              ${skinType ? `<span class="meta-chip">${skinType}</span>` : ""}
              ${volume ? `<span class="meta-chip">${volume}</span>` : ""}
            </div>
            <p class="product-desc">${desc}</p>
            <div class="product-footer">
              <span class="product-price">${formatPrice(p.price)}</span>
              <button class="add-btn" onclick="window.addToCart('${id}')">
                <i class="fa-solid fa-plus"></i> Add
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function saveCart() {
  localStorage.setItem("cb_cart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const countEl = document.getElementById("cart-count");
  const itemsEl = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");

  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (countEl) countEl.textContent = String(totalQty);
  if (totalEl) totalEl.textContent = formatPrice(totalPrice);
  if (!itemsEl) return;

  if (cart.length === 0) {
    itemsEl.innerHTML = `<p class="empty-cart">Your bag is currently empty.</p>`;
    return;
  }

  itemsEl.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <img src="${sanitizeImageUrl(item.image)}" alt="${escapeHtml(item.name)}" />
        <div>
          <div class="cart-item-title">${escapeHtml(item.name)}</div>
          <div class="cart-item-price">${formatPrice(item.price)}</div>
          <div class="qty-controls">
            <button onclick="window.updateCartQty('${escapeHtml(item.id)}', -1)">-</button>
            <span>${item.qty}</span>
            <button onclick="window.updateCartQty('${escapeHtml(item.id)}', 1)">+</button>
          </div>
        </div>
        <button class="icon-close" aria-label="Remove item" onclick="window.removeFromCart('${escapeHtml(item.id)}')">&times;</button>
      </div>
    `
    )
    .join("");
}

function setupShowcaseInteractions() {
  const cards = document.querySelectorAll(".showcase-card");
  cards.forEach((card) => {
    const activate = () => {
      const showcaseKey = card.getAttribute("data-showcase");
      const targetCat = categoryMap[showcaseKey] || "All";
      window.filterByCategory(targetCat);
      document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
    };
    card.addEventListener("click", activate);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });
}

window.filterByCategory = function (cat) {
  activeCategory = cat;
  document.querySelectorAll("#category-pills .pill").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-category") === cat);
  });
  renderProducts();
};

window.handleSearch = function (val) {
  searchQuery = val;
  renderProducts();
};

window.addToCart = function (productId) {
  const product = allProducts.find((p) => p.id === productId);
  if (!product) return;
  const existing = cart.find((i) => i.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      image: product.image,
      qty: 1
    });
  }
  saveCart();
  window.toggleCart(true);
};

window.updateCartQty = function (productId, delta) {
  const item = cart.find((i) => i.id === productId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.id !== productId);
  }
  saveCart();
};

window.removeFromCart = function (productId) {
  cart = cart.filter((i) => i.id !== productId);
  saveCart();
};

window.toggleCart = function (open) {
  document.getElementById("cart-drawer")?.classList.toggle("open", open);
  document.getElementById("cart-overlay")?.classList.toggle("open", open);
  document.getElementById("cart-drawer")?.setAttribute("aria-hidden", String(!open));
};

window.toggleMobileMenu = function () {
  const nav = document.getElementById("nav-links");
  const btn = document.getElementById("hamburger-btn");
  if (!nav || !btn) return;
  const isOpen = nav.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(isOpen));
};

window.openProductModal = function (productId) {
  const p = allProducts.find((item) => item.id === productId);
  const modal = document.getElementById("product-modal");
  const body = document.getElementById("modal-body");
  if (!p || !modal || !body) return;

  body.innerHTML = `
    <img src="${sanitizeImageUrl(p.image)}" alt="${escapeHtml(p.name)}" />
    <div class="modal-details">
      <span class="pill-tag">${escapeHtml(p.category || "Skincare")}</span>
      <h2>${escapeHtml(p.name)}</h2>
      <div class="product-meta-chips">
        ${p.skinType ? `<span class="meta-chip">Skin Type: ${escapeHtml(p.skinType)}</span>` : ""}
        ${p.volume ? `<span class="meta-chip">Volume: ${escapeHtml(p.volume)}</span>` : ""}
      </div>
      <div class="modal-price">${formatPrice(p.price)}</div>
      <p style="color: var(--text-muted); margin-bottom: 22px;">${escapeHtml(p.description || "")}</p>
      <button class="btn btn-primary btn-full" onclick="window.addToCart('${escapeHtml(p.id)}'); window.closeProductModal();">
        <i class="fa-solid fa-bag-shopping"></i> Add to Bag
      </button>
    </div>
  `;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
};

window.closeProductModal = function () {
  const modal = document.getElementById("product-modal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
};

window.handleModalBackdrop = function (event) {
  if (event.target.id === "product-modal") {
    window.closeProductModal();
  }
};

window.checkoutWhatsApp = function () {
  if (cart.length === 0) return;
  const custName = document.getElementById("cust-name")?.value.trim() || "Customer";
  const custAddress = document.getElementById("cust-address")?.value.trim() || "Not provided";
  const lines = cart.map((i) => `- ${i.name} x${i.qty} (${formatPrice(i.price * i.qty)})`);
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  const message =
    `Hello ${storeConfig.brandName},\n` +
    `I would like to place an order:\n\n` +
    `${lines.join("\n")}\n\n` +
    `Total: ${formatPrice(total)}\n` +
    `Name: ${custName}\n` +
    `Delivery Address: ${custAddress}`;

  window.open(`https://wa.me/${encodeURIComponent(storeConfig.whatsapp)}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
};

window.handleContactSubmit = function (event) {
  event.preventDefault();
  const name = document.getElementById("contact-name").value.trim();
  const phone = document.getElementById("contact-phone").value.trim();
  const msg = document.getElementById("contact-message").value.trim();
  const text = `Hi ${storeConfig.brandName},\nName: ${name}\nPhone: ${phone}\nMessage: ${msg}`;
  window.open(`https://wa.me/${encodeURIComponent(storeConfig.whatsapp)}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
};

document.addEventListener("DOMContentLoaded", async () => {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  setupShowcaseInteractions();
  renderCart();
  await loadStoreConfig();
  await loadProducts();
});