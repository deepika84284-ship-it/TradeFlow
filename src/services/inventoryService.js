import { apiRequest } from "./api";

// Get all inventory products
export const getInventory = () => {
  return apiRequest("/inventory/");
};

// Get low stock products (stock <= 5)
export const getLowStockProducts = () => {
  return apiRequest("/inventory/low-stock");
};

// Update stock quantity for a product (PATCH only stock, preserving price and other fields)
export const updateStock = (productId, quantity) => {
  return apiRequest(`/inventory/${productId}/stock`, {
    method: "PATCH",
    body: JSON.stringify({ quantity: Number(quantity) }),
  });
};
