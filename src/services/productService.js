import { apiRequest } from "./api";

// Get all products
export const getProducts = () => {
  return apiRequest("/products/");
};

// Add new product
export const createProduct = (productData) => {
  return apiRequest("/products/", {
    method: "POST",
    body: JSON.stringify(productData),
  });
};

// Update product
export const updateProduct = (productId, productData) => {
  return apiRequest(`/products/${productId}`, {
    method: "PUT",
    body: JSON.stringify(productData),
  });
};

// Delete product
export const deleteProduct = (productId) => {
  return apiRequest(`/products/${productId}`, {
    method: "DELETE",
  });
};
