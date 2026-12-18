import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc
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
const auth = getAuth(app);
const db = getFirestore(app);

let cachedProducts = [];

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

function showLoginBanner(message, type = "error") {
  const banner = document.getElementById("login-error");
  if (!banner) return;
  banner.textContent = message;
  banner.className = `login-alert show ${type}`;
}

function clearLoginBanner() {
  const banner = document.getElementById("login-error");
  if (!banner) return;
  banner.textContent = "";
  banner.className = "login-alert";
}

function setLoginLoading(loading) {
  const btn = document.getElementById("login-submit-btn");
  const text = document.getElementById("login-btn-text");
  if (!btn || !text) return;
  btn.disabled = loading;
  text.innerHTML = loading
    ? `<i class="fa-solid fa-spinner fa-spin"></i> Signing in...`
    : "Login to Dashboard";
}

async function loadProducts() {
  const tbody = document.getElementById("admin-products-tbody");
  if (!tbody) return;
  try {
    const snap = await getDocs(collection(db, "products"));
    cachedProducts = [];
    snap.forEach((docSnap) => cachedProducts.push({ id: docSnap.id, ...docSnap.data() }));

    if (cachedProducts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No products yet. Add your first skincare product above.</td></tr>`;
      return;
    }

    tbody.innerHTML = cachedProducts
      .map(
        (p) => `
        <tr>
          <td><img src="${sanitizeImageUrl(p.image)}" alt="${escapeHtml(p.name)}" class="table-thumb" /></td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.category)}</td>
          <td>${escapeHtml(p.skinType || "-")}</td>
          <td>${escapeHtml(p.volume || "-")}</td>
          <td>LKR ${(Number(p.price) || 0).toLocaleString("en-LK")}</td>
          <td>
            <div class="action-btns">
              <button class="btn btn-outline btn-sm" onclick="window.editProduct('${escapeHtml(p.id)}')">Edit</button>
              <button class="btn btn-danger btn-sm" onclick="window.deleteProduct('${escapeHtml(p.id)}')">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: #fca5a5;">Error loading products: ${escapeHtml(err.message)}</td></tr>`;
  }
}

async function loadSettings() {
  try {
    const snap = await getDoc(doc(db, "settings", "storeConfig"));
    const data = snap.exists()
      ? snap.data()
      : {
          brandName: "Ceylon Botanicals",
          whatsapp: "94772567447",
          currency: "LKR",
          email: "hello@ceylonbotanicals.lk",
          address: "Colombo 07, Sri Lanka",
          facebook: "https://facebook.com/ceylonbotanicals.lk",
          instagram: "https://instagram.com/ceylonbotanicals.lk",
          tiktok: "https://tiktok.com/@ceylonbotanicals.lk",
          youtube: "https://youtube.com/@ceylonbotanicals"
        };

    document.getElementById("set-brand").value = data.brandName || "";
    document.getElementById("set-whatsapp").value = data.whatsapp || "";
    document.getElementById("set-currency").value = data.currency || "LKR";
    document.getElementById("set-email").value = data.email || "";
    document.getElementById("set-address").value = data.address || "";
    document.getElementById("set-facebook").value = data.facebook || "";
    document.getElementById("set-instagram").value = data.instagram || "";
    document.getElementById("set-tiktok").value = data.tiktok || "";
    document.getElementById("set-youtube").value = data.youtube || "";
  } catch (err) {
    console.warn("Could not load settings:", err.message);
  }
}

async function initAdmin() {
  await Promise.all([loadProducts(), loadSettings()]);
}

onAuthStateChanged(auth, async (user) => {
  const loginView = document.getElementById("login-view");
  const dashboardView = document.getElementById("dashboard-view");
  const userEmailEl = document.getElementById("admin-user-email");

  if (user) {
    loginView?.classList.add("hidden");
    dashboardView?.classList.remove("hidden");
    if (userEmailEl) userEmailEl.textContent = user.email || "Authenticated Admin";
    await initAdmin();
  } else {
    dashboardView?.classList.add("hidden");
    loginView?.classList.remove("hidden");
  }
});

window.togglePasswordVisibility = function () {
  const input = document.getElementById("login-password");
  const icon = document.getElementById("toggle-pass-icon");
  if (!input || !icon) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  icon.className = show ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
};

window.handleLogin = async function (event) {
  event.preventDefault();
  clearLoginBanner();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  setLoginLoading(true);
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    showLoginBanner(err.message || "Invalid email or password. Please try again.", "error");
  } finally {
    setLoginLoading(false);
  }
};

window.handlePasswordReset = async function () {
  clearLoginBanner();
  const email = document.getElementById("login-email").value.trim();
  if (!email) {
    showLoginBanner("Enter your admin email address first, then click Forgot Password.", "error");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showLoginBanner(`Password reset link sent to ${email}. Check your inbox.`, "success");
  } catch (err) {
    showLoginBanner(err.message || "Could not send password reset email.", "error");
  }
};

window.handleLogout = async function () {
  await signOut(auth);
};

window.switchTab = function (tab) {
  const isProducts = tab === "products";
  document.getElementById("tab-products")?.classList.toggle("hidden", !isProducts);
  document.getElementById("tab-settings")?.classList.toggle("hidden", isProducts);
  document.getElementById("tab-products-btn")?.classList.toggle("active", isProducts);
  document.getElementById("tab-settings-btn")?.classList.toggle("active", !isProducts);
};

window.resetProductForm = function () {
  document.getElementById("product-form")?.reset();
  document.getElementById("prod-id").value = "";
  document.getElementById("form-heading").textContent = "Add New Product";
  document.getElementById("save-prod-btn").textContent = "Save Product";
  document.getElementById("cancel-edit-btn").classList.add("hidden");
};

window.handleSaveProduct = async function (event) {
  event.preventDefault();
  const id = document.getElementById("prod-id").value.trim();
  const payload = {
    name: document.getElementById("prod-name").value.trim(),
    category: document.getElementById("prod-category").value,
    price: Number(document.getElementById("prod-price").value) || 0,
    skinType: document.getElementById("prod-skin-type").value.trim(),
    volume: document.getElementById("prod-volume").value.trim(),
    image: sanitizeImageUrl(document.getElementById("prod-image").value.trim()),
    description: document.getElementById("prod-desc").value.trim(),
    updatedAt: new Date().toISOString()
  };

  try {
    if (id) {
      await updateDoc(doc(db, "products", id), payload);
    } else {
      await addDoc(collection(db, "products"), payload);
    }
    window.resetProductForm();
    await loadProducts();
  } catch (err) {
    alert(`Error saving product: ${err.message}`);
  }
};

window.editProduct = function (id) {
  const p = cachedProducts.find((item) => item.id === id);
  if (!p) return;
  document.getElementById("prod-id").value = p.id;
  document.getElementById("prod-name").value = p.name || "";
  document.getElementById("prod-category").value = p.category || "Cleansers";
  document.getElementById("prod-price").value = p.price || 0;
  document.getElementById("prod-skin-type").value = p.skinType || "";
  document.getElementById("prod-volume").value = p.volume || "";
  document.getElementById("prod-image").value = p.image || "";
  document.getElementById("prod-desc").value = p.description || "";
  document.getElementById("form-heading").textContent = "Edit Product";
  document.getElementById("save-prod-btn").textContent = "Update Product";
  document.getElementById("cancel-edit-btn").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deleteProduct = async function (id) {
  if (!confirm("Delete this product permanently?")) return;
  try {
    await deleteDoc(doc(db, "products", id));
    await loadProducts();
  } catch (err) {
    alert(`Error deleting product: ${err.message}`);
  }
};

window.handleSaveSettings = async function (event) {
  event.preventDefault();
  const statusEl = document.getElementById("settings-status");
  const payload = {
    brandName: document.getElementById("set-brand").value.trim(),
    whatsapp: document.getElementById("set-whatsapp").value.trim().replace(/\D/g, ""),
    currency: document.getElementById("set-currency").value.trim().toUpperCase(),
    email: document.getElementById("set-email").value.trim(),
    address: document.getElementById("set-address").value.trim(),
    facebook: sanitizeSocialUrl(document.getElementById("set-facebook").value),
    instagram: sanitizeSocialUrl(document.getElementById("set-instagram").value),
    tiktok: sanitizeSocialUrl(document.getElementById("set-tiktok").value),
    youtube: sanitizeSocialUrl(document.getElementById("set-youtube").value),
    updatedAt: new Date().toISOString()
  };

  try {
    await setDoc(doc(db, "settings", "storeConfig"), payload, { merge: true });
    if (statusEl) {
      statusEl.textContent = "Settings saved successfully.";
      setTimeout(() => (statusEl.textContent = ""), 3500);
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = `Error: ${err.message}`;
  }
};