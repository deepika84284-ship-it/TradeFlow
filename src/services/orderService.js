import { apiRequest } from "./api";

// Get all orders
export const getOrders = () => {
  return apiRequest("/orders/");
};

// Create new order
export const createOrder = (orderData) => {
  return apiRequest("/orders/", {
    method: "POST",
    body: JSON.stringify(orderData),
  });
};

// Get single order details
export const getOrder = (orderId) => {
  return apiRequest(`/orders/${orderId}`);
};

// Update order status
export const updateOrderStatus = (orderId, status) => {
  return apiRequest(`/orders/${orderId}/status?status=${encodeURIComponent(status)}`, {
    method: "PATCH",
  });
};
