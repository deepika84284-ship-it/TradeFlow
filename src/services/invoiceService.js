import { apiRequest } from "./api";

// Get all invoices
export const getInvoices = () => {
  return apiRequest("/invoices/");
};

// Get single invoice by ID
export const getInvoice = (invoiceId) => {
  return apiRequest(`/invoices/${invoiceId}`);
};

// Create new invoice
export const createInvoice = (invoiceData) => {
  return apiRequest("/invoices/", {
    method: "POST",
    body: JSON.stringify(invoiceData),
  });
};

// Update invoice payment status (Paid / Unpaid)
export const updatePaymentStatus = (invoiceId, status) => {
  return apiRequest(`/invoices/${invoiceId}/payment?status=${encodeURIComponent(status)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
};
