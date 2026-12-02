import { isSupabaseConfigured, supabase } from "./supabaseClient.js";

const signInPanel = document.querySelector("#sign-in-panel");
const resetPanel = document.querySelector("#password-reset-panel");
const dashboard = document.querySelector("#owner-dashboard");
const loginForm = document.querySelector("#login-form");
const productForm = document.querySelector("#product-form");
const productList = document.querySelector("#admin-product-list");
const configWarning = document.querySelector("#config-warning");
const authMessage = document.querySelector("#auth-message");
const resetMessage = document.querySelector("#reset-message");
const formMessage = document.querySelector("#product-form-message");
const dashboardMessage = document.querySelector("#dashboard-message");
const saveButton = document.querySelector("#save-product");
let passwordRecoveryPending = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
  element.hidden = false;
}

function clearMessage(element) {
  element.textContent = "";
  element.classList.remove("is-error");
  element.hidden = true;
}

function showLogin(message = "") {
  signInPanel.hidden = false;
  resetPanel.hidden = true;
  dashboard.hidden = true;
  clearMessage(resetMessage);
  if (message) {
    showMessage(authMessage, message);
  } else {
    clearMessage(authMessage);
  }
}

function showPasswordReset() {
  signInPanel.hidden = true;
  resetPanel.hidden = false;
  dashboard.hidden = true;
  clearMessage(resetMessage);
  document.querySelector("#new-password").focus();
}

function showListMessage(message, isError = false) {
  const status = document.createElement("p");
  status.className = isError ? "admin-message is-error" : "admin-message";
  status.textContent = message;
  productList.replaceChildren(status);
}

function formatPrice(price) {
  if (price === null) {
    return "Price by enquiry";
  }
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(Number(price));
}

function getPublicImageUrl(imagePath) {
  if (!imagePath) {
    return "";
  }
  return supabase.storage.from("product-images").getPublicUrl(imagePath).data.publicUrl;
}

function createAdminProductRow(product) {
  const row = document.createElement("article");
  row.className = "admin-product-row";

  if (product.image_path) {
    const image = document.createElement("img");
    image.className = "admin-product-thumbnail";
    image.src = getPublicImageUrl(product.image_path);
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => {
      const unavailable = document.createElement("span");
      unavailable.className = "admin-product-thumbnail image-unavailable";
      unavailable.textContent = "No photo";
      row.replaceChild(unavailable, image);
    }, { once: true });
    row.append(image);
  }

  const details = document.createElement("div");
  details.className = "admin-product-details";
  const name = document.createElement("h4");
  name.textContent = product.name;
  const metadata = document.createElement("p");
  metadata.textContent = `${product.category || "Uncategorised"} · ${formatPrice(product.price)}`;
  const availability = document.createElement("span");
  availability.className = product.is_available ? "availability-tag" : "availability-tag is-hidden";
  availability.textContent = product.is_available ? "Available" : "Hidden from menu";
  details.append(name, metadata, availability);

  const actions = document.createElement("div");
  actions.className = "admin-product-actions";
  const editButton = document.createElement("button");
  editButton.className = "admin-secondary-button";
  editButton.type = "button";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => editProduct(product));
  const deleteButton = document.createElement("button");
  deleteButton.className = "admin-delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", () => {
    void deleteProduct(product);
  });
  actions.append(editButton, deleteButton);
  row.append(details, actions);
  return row;
}

async function loadAdminProducts() {
  productList.setAttribute("aria-busy", "true");
  showListMessage("Loading products…");
  try {
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, description, category, price, currency, image_path, is_available")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load products in the owner dashboard.", error);
      showListMessage("Could not load products. Check your connection and try again.", true);
      return;
    }

    if (products.length === 0) {
      showListMessage("No products yet. Add your first product using the form.");
      return;
    }

    productList.replaceChildren(...products.map(createAdminProductRow));
  } catch (error) {
    console.error("Could not connect to the owner catalogue.", error);
    showListMessage("Could not connect to the catalogue. Check your connection and try again.", true);
  } finally {
    productList.setAttribute("aria-busy", "false");
  }
}

async function showDashboard(user) {
  const { data: isStoreAdmin, error } = await supabase.rpc("is_store_admin");
  if (error) {
    console.error("Could not verify owner access.", error);
    await supabase.auth.signOut();
    showLogin("Could not verify owner access. Check that the Supabase setup is complete.");
    return;
  }
  if (!isStoreAdmin) {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not end a non-owner session.", signOutError);
    }
    showLogin("This account has not been granted owner access.");
    return;
  }

  signInPanel.hidden = true;
  resetPanel.hidden = true;
  dashboard.hidden = false;
  document.querySelector("#owner-email").textContent = user.email || "";
  clearMessage(dashboardMessage);
  await loadAdminProducts();
}

function resetProductEditor() {
  productForm.reset();
  document.querySelector("#product-id").value = "";
  document.querySelector("#existing-image-path").value = "";
  document.querySelector("#product-available").checked = true;
  document.querySelector("#product-editor-title").textContent = "Add a product or package";
  saveButton.textContent = "Add product";
  document.querySelector("#cancel-edit").hidden = true;
  clearMessage(formMessage);
}

function editProduct(product) {
  document.querySelector("#product-id").value = product.id;
  document.querySelector("#existing-image-path").value = product.image_path || "";
  document.querySelector("#product-name").value = product.name;
  document.querySelector("#product-category").value = product.category;
  document.querySelector("#product-description").value = product.description;
  document.querySelector("#product-price").value = product.price ?? "";
  document.querySelector("#product-available").checked = product.is_available;
  document.querySelector("#product-editor-title").textContent = `Edit ${product.name}`;
  saveButton.textContent = "Save changes";
  document.querySelector("#cancel-edit").hidden = false;
  clearMessage(formMessage);
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
  document.querySelector("#product-name").focus({ preventScroll: true });
}

async function uploadProductImage(file) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  if (!extensions[file.type]) {
    throw new Error("Choose a JPG, PNG or WebP image.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("The photo must be 5 MB or smaller.");
  }

  const path = `products/${crypto.randomUUID()}.${extensions[file.type]}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  if (error) {
    throw new Error(`Photo upload failed: ${error.message}`);
  }
  return path;
}

async function removeProductImage(path) {
  const { error } = await supabase.storage.from("product-images").remove([path]);
  return error;
}

async function saveProduct(event) {
  event.preventDefault();
  clearMessage(formMessage);
  saveButton.disabled = true;
  let uploadedPath = "";
  const productId = document.querySelector("#product-id").value;
  const oldImagePath = document.querySelector("#existing-image-path").value;
  const imageFile = document.querySelector("#product-image").files[0];
  const priceValue = document.querySelector("#product-price").value.trim();
  const price = priceValue === "" ? null : Number(priceValue);

  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    showMessage(formMessage, "Enter a valid non-negative price.", true);
    saveButton.disabled = false;
    return;
  }

  try {
    if (imageFile) {
      uploadedPath = await uploadProductImage(imageFile);
    }

    const product = {
      name: document.querySelector("#product-name").value.trim(),
      category: document.querySelector("#product-category").value.trim(),
      description: document.querySelector("#product-description").value.trim(),
      price,
      currency: "NGN",
      image_path: uploadedPath || oldImagePath || null,
      is_available: document.querySelector("#product-available").checked,
    };
    const result = productId
      ? await supabase.from("products").update(product).eq("id", productId).select("id").single()
      : await supabase.from("products").insert(product).select("id").single();

    if (result.error) {
      if (uploadedPath) {
        const cleanupError = await removeProductImage(uploadedPath);
        if (cleanupError) {
          console.error("Could not clean up an unused uploaded product photo.", cleanupError);
          throw new Error(`${result.error.message} The uploaded photo also could not be removed.`);
        }
      }
      throw new Error(result.error.message);
    }

    let successMessage = productId ? "Product updated." : "Product added.";
    if (uploadedPath && oldImagePath && uploadedPath !== oldImagePath) {
      const cleanupError = await removeProductImage(oldImagePath);
      if (cleanupError) {
        console.error("Product saved, but its previous photo could not be removed.", cleanupError);
        successMessage += " The previous photo could not be removed.";
      }
    }

    resetProductEditor();
    showMessage(formMessage, successMessage);
    await loadAdminProducts();
  } catch (error) {
    console.error("Could not save product.", error);
    showMessage(formMessage, error.message || "Could not save product. Please try again.", true);
  } finally {
    saveButton.disabled = false;
  }
}

async function deleteProduct(product) {
  if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
    return;
  }

  clearMessage(dashboardMessage);
  try {
    const { error } = await supabase.from("products").delete().eq("id", product.id).select("id").single();
    if (error) {
      throw new Error(error.message);
    }

    let message = `${product.name} was deleted.`;
    if (product.image_path) {
      const cleanupError = await removeProductImage(product.image_path);
      if (cleanupError) {
        console.error("Product deleted, but its photo could not be removed.", cleanupError);
        message += " Its photo could not be removed.";
      }
    }
    showMessage(dashboardMessage, message);
    await loadAdminProducts();
  } catch (error) {
    console.error("Could not delete product.", error);
    showMessage(dashboardMessage, error.message || "Could not delete product. Please try again.", true);
  }
}

if (!isSupabaseConfigured) {
  configWarning.hidden = false;
  document.querySelector("#login-submit").disabled = true;
  showMessage(authMessage, "Connect the Supabase project before signing in.");
} else {
  supabase.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      passwordRecoveryPending = true;
      showPasswordReset();
    }
  });

  void (async () => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error("Could not restore the owner session.", error);
        showMessage(authMessage, "Could not check your sign-in. Please refresh and try again.", true);
      } else if (data.session && passwordRecoveryPending) {
        showPasswordReset();
      } else if (data.session) {
        await showDashboard(data.session.user);
      }
    } catch (error) {
      console.error("Could not connect to owner sign-in.", error);
      showMessage(authMessage, "Could not connect to sign-in. Please refresh and try again.", true);
    }
  })();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    return;
  }
  clearMessage(authMessage);
  const email = document.querySelector("#login-email").value.trim();
  const password = document.querySelector("#login-password").value;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      showMessage(authMessage, "Sign-in failed. Check your email and password.", true);
      return;
    }
    await showDashboard(data.user);
  } catch (error) {
    console.error("Owner sign-in failed.", error);
    showMessage(authMessage, "Could not sign in. Check your connection and try again.", true);
  }
});

document.querySelector("#forgot-password").addEventListener("click", async () => {
  if (!supabase) {
    return;
  }
  const email = document.querySelector("#login-email").value.trim();
  if (!email) {
    showMessage(authMessage, "Enter your owner email address first.", true);
    document.querySelector("#login-email").focus();
    return;
  }

  clearMessage(authMessage);
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin.html`,
    });
    if (error) {
      console.error("Could not send a password reset email.", error);
      showMessage(authMessage, "Could not send the reset email. Please try again.", true);
      return;
    }
    showMessage(authMessage, "If that owner account exists, a password reset link is on its way.");
  } catch (error) {
    console.error("Could not send a password reset email.", error);
    showMessage(authMessage, "Could not send the reset email. Check your connection and try again.", true);
  }
});

document.querySelector("#password-reset-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    return;
  }
  clearMessage(resetMessage);
  const password = document.querySelector("#new-password").value;
  const confirmation = document.querySelector("#confirm-password").value;
  if (password.length < 12) {
    showMessage(resetMessage, "Use a password with at least 12 characters.", true);
    return;
  }
  if (password !== confirmation) {
    showMessage(resetMessage, "The passwords do not match.", true);
    return;
  }

  try {
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) {
      console.error("Could not update the owner password.", error);
      showMessage(resetMessage, "Could not update the password. Please try again.", true);
      return;
    }
    passwordRecoveryPending = false;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    await showDashboard(data.user);
  } catch (error) {
    console.error("Could not update the owner password.", error);
    showMessage(resetMessage, "Could not update the password. Check your connection and try again.", true);
  }
});

productForm.addEventListener("submit", saveProduct);
document.querySelector("#cancel-edit").addEventListener("click", resetProductEditor);
document.querySelector("#sign-out").addEventListener("click", async () => {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Could not sign out.", error);
      showMessage(dashboardMessage, "Could not sign out. Please try again.", true);
      return;
    }
    resetProductEditor();
    showLogin("You have signed out.");
  } catch (error) {
    console.error("Could not sign out.", error);
    showMessage(dashboardMessage, "Could not sign out. Check your connection and try again.", true);
  }
});
