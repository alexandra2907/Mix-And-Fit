// Change the currency here and it changes everywhere in the app
export const CURRENCY = "RON";

export const SOURCES = [
  "Second-hand (e.g. Vinted)",
  "Store / mall",
  "Online shop",
  "Gift",
  "Other",
];

export const OUTFIT_CATEGORIES = ["Casual", "Night out", "Work", "Sport", "Formal"];

// Clothing categories, grouped so the list stays easy to scan.
// Keep the names of the first six: the random outfit uses them.
export const CATEGORY_GROUPS = [
  {
    label: "Everyday",
    categories: [
      "Tops",
      "Bottoms",
      "Dresses",
      "Outerwear",
      "Shoes",
      "Accessories",
      "Bags",
      "Jewelry",
    ],
  },
  {
    label: "Active and seasonal",
    categories: ["Sportswear", "Swimwear", "Snow & ski"],
  },
  {
    label: "Basics and home",
    categories: ["Sleepwear", "Underwear"],
  },
];

export const CATEGORIES = CATEGORY_GROUPS.flatMap((group) => group.categories);

// Optional detail: the type of item inside a category
const TYPES = {
  Tops: ["T-shirt", "Shirt", "Blouse", "Sweater", "Hoodie", "Tank top", "Crop top"],
  Bottoms: ["Jeans", "Trousers", "Skirt", "Shorts", "Leggings"],
  Dresses: ["Mini", "Midi", "Maxi", "Jumpsuit"],
  Outerwear: ["Jacket", "Coat", "Blazer", "Cardigan", "Vest"],
  Shoes: ["Sneakers", "Boots", "Heels", "Flats", "Sandals"],
  Accessories: ["Belt", "Scarf", "Hat", "Sunglasses", "Gloves"],
  Bags: ["Handbag", "Backpack", "Crossbody", "Clutch"],
  Jewelry: ["Necklace", "Earrings", "Ring", "Bracelet", "Watch"],
  Sportswear: ["Sports top", "Sports bra", "Leggings", "Shorts", "Tracksuit"],
  Swimwear: ["Bikini", "One-piece", "Swim trunks", "Cover-up"],
  "Snow & ski": ["Ski jacket", "Ski pants", "Base layer", "Gloves", "Helmet"],
  Sleepwear: ["Pajamas", "Nightgown", "Robe"],
  Underwear: ["Bra", "Briefs", "Socks", "Tights"],
};

export function typesFor(category) {
  return TYPES[category] || [];
}

const CLOTHING_SIZES = [
  "XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL",
  "34", "36", "38", "40", "42", "44", "46", "48", "50",
  "One size",
];
const SHOE_SIZES = Array.from({ length: 14 }, (_, i) => String(34 + i));
const SMALL_SIZES = ["XS", "S", "M", "L", "XL", "One size"];

// null means: this category has no size, so the field is hidden
export function sizesFor(category) {
  if (category === "Shoes") return SHOE_SIZES;
  if (category === "Accessories") return SMALL_SIZES;
  if (category === "Bags" || category === "Jewelry") return null;
  return CLOTHING_SIZES;
}

// The store name only makes sense when the item was bought
export function asksForStore(source) {
  return Boolean(source) && source !== "Gift";
}

export function formatPrice(value) {
  return value.toFixed(2) + " " + CURRENCY;
}