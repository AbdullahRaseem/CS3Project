// Looks up packaged foods in Open Food Facts (openfoodfacts.org, Open Database License).
// Only the barcode number is sent.
const endpoint = "https://world.openfoodfacts.org/api/v2/product/";
const fields = "product_name,product_name_en,brands,serving_size,serving_quantity,product_quantity_unit,nutriments";

// The last digit of a retail barcode is a checksum, which catches misreads and typos.
export function validBarcode(value) {
  if (!/^(\d{8}|\d{12,13})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === check;
}

// The same product can be read as 12 digits (UPC-A) or 13 with a leading zero.
export const sameBarcode = (first, second) => Boolean(first && second) && first.padStart(13, "0") === second.padStart(13, "0");

const amount = (value) => {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return Number.isFinite(number) && number >= 0 && number <= 10000 ? Math.round(number * 10) / 10 : undefined;
};

export function productFood(product, barcode) {
  const name = (product.product_name_en || product.product_name || "").trim().slice(0, 80);
  if (!name) return null;
  const values = product.nutriments ?? {};
  const read = (suffix) => Object.fromEntries([
    ["calories", amount(values["energy-kcal" + suffix]) ?? amount(values["energy-kj" + suffix] / 4.184)],
    ["protein", amount(values["proteins" + suffix])],
    ["carbs", amount(values["carbohydrates" + suffix])],
    ["fat", amount(values["fat" + suffix])],
  ].filter(([, value]) => value !== undefined));
  const perServing = Number(product.serving_quantity) > 0 && product.serving_size ? read("_serving") : {};
  const useServing = Object.keys(perServing).length > 0;
  const brand = (product.brands || "").split(",")[0].trim().slice(0, 80);
  return {
    name, ...(brand && { brand }), barcode,
    serving: useServing ? String(product.serving_size).trim().slice(0, 80) : product.product_quantity_unit === "ml" ? "100 ml" : "100 g",
    ...(useServing ? perServing : read("_100g")),
  };
}

// Returns null when the product isn't listed, and throws when the lookup itself fails.
export async function lookUpBarcode(barcode, signal) {
  const response = await fetch(`${endpoint}${barcode}?fields=${fields}`, { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Lookup failed");
  const { product } = await response.json();
  return product ? productFood(product, barcode) : null;
}
