import { apiRequest } from "./api";

// Get all customers
export const getCustomers = () => {
  return apiRequest("/customers/");
};

// Add customer
export const createCustomer = (customerData) => {
  return apiRequest("/customers/", {
    method: "POST",
    body: JSON.stringify(customerData),
  });
};

// Update customer
export const updateCustomer = (customerId, customerData) => {
  return apiRequest(`/customers/${customerId}`, {
    method: "PUT",
    body: JSON.stringify(customerData),
  });
};

// Delete customer
export const deleteCustomer = (customerId) => {
  return apiRequest(`/customers/${customerId}`, {
    method: "DELETE",
  });
};
