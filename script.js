import { isSupabaseConfigured, supabase } from "./supabaseClient.js";

const productList = document.querySelector("#product-list");

function showCatalogMessage(message, isError = false) {
  productList.setAttribute("aria-busy", "false");
  const status = document.createElement("p");
  status.id = "catalog-message";
  status.className = isError ? "catalog-message catalog-error" : "catalog-message";
  status.setAttribute("role", isError ? "alert" : "status");
  status.textContent = message;
  productList.replaceChildren(status);
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const media = document.createElement("div");
  media.className = "product-media";
  if (product.image_path) {
    const image = document.createElement("img");
    image.alt = product.name;
    image.loading = "lazy";
    image.src = supabase.storage.from("product-images").getPublicUrl(product.image_path).data.publicUrl;
    image.addEventListener("error", () => {
      media.classList.add("product-media-error");
      media.textContent = "Product photo unavailable";
    }, { once: true });
    media.append(image);
  } else {
    media.classList.add("product-media-placeholder");
    media.textContent = "Delight Culinova";
  }
  card.append(media);

  const content = document.createElement("div");
  content.className = "product-content";
  if (product.category) {
    const category = document.createElement("p");
    category.className = "product-category";
    category.textContent = product.category;
    content.append(category);
  }

  const title = document.createElement("h3");
  title.textContent = product.name;
  content.append(title);

  const description = document.createElement("p");
  description.className = "product-description";
  description.textContent = product.description || "Ask us for details about this item.";
  content.append(description);

  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = product.price === null
    ? "Ask for pricing"
    : new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: product.currency,
    }).format(Number(product.price));
  content.append(price);

  const inquiry = document.createElement("a");
  inquiry.className = "product-inquiry";
  inquiry.textContent = "Ask about this item";
  inquiry.href = `https://wa.me/2349017798604?text=${encodeURIComponent(`Hello Delight Culinova, I’d like to ask about ${product.name}.`)}`;
  inquiry.target = "_blank";
  inquiry.rel = "noreferrer";
  content.append(inquiry);
  card.append(content);
  return card;
}

async function loadProducts() {
  if (!isSupabaseConfigured) {
    showCatalogMessage("The online catalogue is being set up. Contact us for current menu and package options.");
    return;
  }

  productList.setAttribute("aria-busy", "true");
  try {
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, description, category, price, currency, image_path")
      .eq("is_available", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load the product catalogue.", error);
      showCatalogMessage("We couldn’t load the catalogue just now. Please contact us for current options.", true);
      return;
    }

    if (products.length === 0) {
      showCatalogMessage("Our owner is preparing the catalogue. Contact us to ask about current options.");
      return;
    }

    productList.setAttribute("aria-busy", "false");
    productList.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    console.error("Could not connect to the product catalogue.", error);
    showCatalogMessage("We couldn’t connect to the catalogue just now. Please try again later.", true);
  }
}

void loadProducts();

const welcomeIntro = document.querySelector("#welcome-intro");

if (welcomeIntro && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const skipIntroButton = welcomeIntro.querySelector(".welcome-skip");
  let autoCloseTimer;

  const closeIntro = () => {
    if (!welcomeIntro.open || welcomeIntro.classList.contains("is-leaving")) {
      return;
    }

    window.clearTimeout(autoCloseTimer);
    welcomeIntro.classList.add("is-leaving");
    window.setTimeout(() => {
      welcomeIntro.close();
      welcomeIntro.classList.remove("is-leaving");
    }, 450);
  };

  welcomeIntro.showModal();
  autoCloseTimer = window.setTimeout(closeIntro, 5600);
  skipIntroButton.addEventListener("click", closeIntro);
  welcomeIntro.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeIntro();
  });
}

const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-navigation");

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.querySelector(".sr-only").textContent = isExpanded ? "Open navigation menu" : "Close navigation menu";
  navigation.classList.toggle("is-open", !isExpanded);
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.querySelector(".sr-only").textContent = "Open navigation menu";
    navigation.classList.remove("is-open");
  }
});

document.querySelector("#current-year").textContent = new Date().getFullYear();

document.querySelector("#enquiry-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const name = form.get("name").toString().trim();
  const occasion = form.get("occasion").toString();
  const details = form.get("details").toString().trim();
  const message = [
    `Hello Delight Culinova, my name is ${name}.`,
    `I'd like to enquire about: ${occasion}.`,
    details ? `A little more about it: ${details}` : "",
  ].filter(Boolean).join("\n");
  const whatsappUrl = `https://wa.me/2349017798604?text=${encodeURIComponent(message)}`;
  window.open(whatsappUrl, "_blank", "noopener,noreferrer");
});
