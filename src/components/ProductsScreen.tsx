import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { Product, ProductStatus } from '../types/tradeflow';
import {
  getInventory,
  getLowStockProducts,
  updateStock,
} from '../services/inventoryService';
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from '../services/productService';

interface ProductsScreenProps {
  products?: Product[];
  onSaveProduct?: (
    product: Omit<Product, 'id' | 'status'>,
    existingId?: string
  ) => void;
  onDeleteProduct?: (productId: string) => void;
}

const FILTER_TABS: { key: 'all' | ProductStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'in-stock', label: 'In Stock' },
  { key: 'low-stock', label: 'Low Stock' },
  { key: 'out-of-stock', label: 'Out of Stock' },
];

const PAGE_SIZE = 4;

const ProductFallbackArtwork: React.FC<{ category: string; sku: string }> = ({
  category,
  sku,
}) => {
  const isScanner = sku.includes('4105');
  return (
    <div className="w-16 h-16 rounded-lg bg-surface-container-low border border-outline-variant/30 flex items-center justify-center text-secondary shrink-0">
      {isScanner ? (
        <svg
          viewBox="0 0 40 40"
          fill="none"
          className="w-9 h-9"
          aria-hidden="true"
        >
          <rect
            x="6"
            y="8"
            width="28"
            height="24"
            rx="4"
            className="fill-primary-container"
          />
          <path
            d="M12 15v10M16 15v10M20 15v10M24 15v10M28 15v10"
            stroke="#e2dfff"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="9"
            y1="20"
            x2="31"
            y2="20"
            stroke="#645efb"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <div className="flex flex-col items-center gap-0.5">
          <Package className="w-5 h-5" />
          <span className="text-[9px] font-mono uppercase text-on-surface-variant">
            {category.slice(0, 4)}
          </span>
        </div>
      )}
    </div>
  );
};

export const ProductsScreen: React.FC<ProductsScreenProps> = ({
  onSaveProduct,
  onDeleteProduct,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | ProductStatus>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formCategory, setFormCategory] = useState('Warehouse');
  const [formPrice, setFormPrice] = useState('149.00');
  const [formStock, setFormStock] = useState('40');
  const [formMaxStock, setFormMaxStock] = useState('100');
  const [formWarehouse, setFormWarehouse] = useState('Warehouse A · West');

  // Stock Adjustment Modal state (connected to PATCH /inventory/{id}/stock)
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [adjustQuantity, setAdjustQuantity] = useState<string>('0');
  const [stockAdjustError, setStockAdjustError] = useState<string | null>(null);
  const [isUpdatingStock, setIsUpdatingStock] = useState(false);

  const normalizeList = (data: any[]): Product[] => {
    return data.map((item: any) => {
      const stock = typeof item.stock === 'number' ? item.stock : Number(item.stock) || 0;
      const maxStock =
        typeof item.maxStock === 'number' && item.maxStock > 0
          ? item.maxStock
          : Math.max(stock, 100);
      const computedStatus: ProductStatus =
        item.status === 'in-stock' || item.status === 'low-stock' || item.status === 'out-of-stock'
          ? item.status
          : stock <= 0
          ? 'out-of-stock'
          : stock / maxStock <= 0.2 || stock <= 5
          ? 'low-stock'
          : 'in-stock';

      return {
        id: String(item.id || item._id),
        sku: item.sku || '',
        name: item.name || '',
        category: item.category || 'Warehouse',
        price: typeof item.price === 'number' ? item.price : Number(item.price) || 0,
        stock,
        maxStock,
        status: computedStatus,
        warehouse: item.warehouse || 'Warehouse A · West',
        imageUrl: item.imageUrl || undefined,
      };
    });
  };

  const loadProducts = useCallback(async (filterOverride?: 'all' | ProductStatus) => {
    setIsLoading(true);
    setError(null);
    const filter = filterOverride !== undefined ? filterOverride : activeFilter;
    try {
      let data: any[];
      // If low-stock tab is chosen, fetch directly from low-stock endpoint (Requirement 6)
      if (filter === 'low-stock') {
        data = await getLowStockProducts();
      } else {
        data = await getInventory();
      }
      const list = Array.isArray(data) ? data : [];
      setProducts(normalizeList(list));
    } catch (err: any) {
      console.error('Failed to load inventory from server:', err);
      setError(err?.message || 'Failed to load inventory from server');
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleTabChange = (key: 'all' | ProductStatus) => {
    setActiveFilter(key);
    setCurrentPage(1);
    loadProducts(key);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((prod) => {
      // If already fetched via low-stock endpoint, no need to re-filter
      const matchesFilter =
        activeFilter === 'all' ||
        activeFilter === 'low-stock' ||
        prod.status === activeFilter;
      const matchesSearch =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [products, searchQuery, activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedProducts = filteredProducts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openAddModal = () => {
    setEditingId(undefined);
    setFormError(null);
    setFormName('');
    setFormSku(`SKU-TF-${Math.floor(4200 + Math.random() * 5000)}`);
    setFormCategory('Warehouse');
    setFormPrice('149.00');
    setFormStock('50');
    setFormMaxStock('100');
    setFormWarehouse('Warehouse A · West');
    setModalOpen(true);
  };

  const openEditModal = (prod: Product) => {
    setEditingId(prod.id);
    setFormError(null);
    setFormName(prod.name);
    setFormSku(prod.sku);
    setFormCategory(prod.category);
    setFormPrice(String(prod.price));
    setFormStock(String(prod.stock));
    setFormMaxStock(String(prod.maxStock));
    setFormWarehouse(prod.warehouse);
    setModalOpen(true);
  };

  const openStockModal = (prod: Product) => {
    setStockProduct(prod);
    setAdjustQuantity(String(prod.stock));
    setStockAdjustError(null);
    setStockModalOpen(true);
  };

  // Stock Adjustment via PATCH /inventory/{product_id}/stock (Preserves price & other details)
  const handleStockUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockProduct) return;

    const parsedQty = Math.max(0, Math.round(Number(adjustQuantity) || 0));
    setIsUpdatingStock(true);
    setStockAdjustError(null);

    try {
      await updateStock(stockProduct.id, parsedQty);
      setStockModalOpen(false);
      setSuccessMsg(`Stock for "${stockProduct.name}" updated to ${parsedQty} units.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      await loadProducts();
    } catch (err: any) {
      console.error('Failed to update stock:', err);
      setStockAdjustError(err?.message || 'Failed to update stock');
    } finally {
      setIsUpdatingStock(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Math.max(0.01, Number(formPrice) || 1);
    const maxStock = Math.max(1, Math.round(Number(formMaxStock) || 50));
    const stock = Math.max(0, Math.round(Number(formStock) || 0));
    const existing = editingId ? products.find((p) => p.id === editingId) : undefined;

    const payload = {
      name: formName.trim(),
      sku: formSku.trim().toUpperCase(),
      category: formCategory.trim(),
      price,
      stock,
      maxStock: Math.max(stock, maxStock),
      warehouse: formWarehouse.trim() || 'Warehouse A · West',
      imageUrl: existing?.imageUrl,
      description: formCategory.trim() + ' product',
    };

    setIsSubmitting(true);
    setFormError(null);
    try {
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        await createProduct(payload);
      }
      setModalOpen(false);
      setSuccessMsg(editingId ? `Product updated successfully.` : `Product added to inventory.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      await loadProducts();
      if (onSaveProduct) {
        onSaveProduct(payload, editingId);
      }
    } catch (err: any) {
      console.error('Error saving product:', err);
      setFormError(err?.message || 'Failed to save product');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (prod: Product) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete ${prod.name} (${prod.sku})?`);
    if (!confirmDelete) return;

    setError(null);
    try {
      await deleteProduct(prod.id);
      setSuccessMsg(`Deleted ${prod.name} from inventory.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      await loadProducts();
      if (onDeleteProduct) {
        onDeleteProduct(prod.id);
      }
    } catch (err: any) {
      console.error('Error deleting product:', err);
      setError(err?.message || 'Failed to delete product');
    }
  };

  const getStatusBadge = (status: ProductStatus) => {
    switch (status) {
      case 'in-stock':
        return {
          label: 'In Stock',
          classes: 'bg-primary-fixed text-on-primary-fixed',
          barColor: 'bg-secondary',
          textColor: 'text-on-surface',
        };
      case 'low-stock':
        return {
          label: 'Low Stock',
          classes: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
          barColor: 'bg-on-tertiary-container',
          textColor: 'text-on-tertiary-fixed-variant',
        };
      case 'out-of-stock':
        return {
          label: 'Out of Stock',
          classes: 'bg-error-container text-on-error-container',
          barColor: 'bg-error',
          textColor: 'text-error',
        };
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="font-display text-2xl font-semibold text-on-surface tracking-tight truncate">
            Inventory & Products
          </h1>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums whitespace-nowrap">
            {products.length} SKUs
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="Refresh from database"
            aria-label="Refresh inventory"
            onClick={() => loadProducts()}
            disabled={isLoading}
            className="w-10 h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            id="add-product-btn"
            onClick={openAddModal}
            className="h-10 px-4 rounded-lg bg-secondary text-on-secondary text-sm font-semibold flex items-center gap-1.5 shadow-xs hover:bg-secondary-container active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successMsg && (
        <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-secondary text-xs flex items-center justify-between gap-2">
          <span className="font-medium">{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Error Banner */}
      {error && (
        <div className="p-3 rounded-lg bg-error-container/60 border border-error/30 text-on-error-container text-xs flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadProducts()}
            className="px-2.5 py-1 rounded bg-error-container font-medium hover:bg-error/20 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Stock Filter Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex items-center w-full lg:max-w-md bg-surface-container-lowest border border-outline-variant/40 rounded-lg px-3 h-10">
          <Search className="w-4 h-4 text-on-surface-variant mr-2.5 shrink-0" />
          <input
            id="product-search"
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, SKU, or category..."
            className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              id="clear-search"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="w-7 h-7 flex items-center justify-center rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          id="filter-pills"
          role="tablist"
          aria-label="Filter products by stock status"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {FILTER_TABS.map((tab) => {
            const isSelected = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-filter={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`px-3.5 h-8 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-secondary text-on-secondary shadow-xs'
                    : 'bg-surface-container-lowest border border-outline-variant/40 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Cards Grid / Loading / Empty */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-4 bg-surface-container-lowest border border-outline-variant/40 rounded-xl gap-3">
          <div className="w-8 h-8 border-2 border-secondary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-on-surface-variant">
            {activeFilter === 'low-stock'
              ? 'Loading low-stock items from MongoDB (/inventory/low-stock)...'
              : 'Loading inventory from MongoDB database (/inventory/)...'}
          </p>
        </div>
      ) : pagedProducts.length > 0 ? (
        <section id="product-list" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {pagedProducts.map((prod) => {
            const badge = getStatusBadge(prod.status);
            const pct = Math.min(100, Math.round((prod.stock / prod.maxStock) * 100));
            const showImg = Boolean(prod.imageUrl) && !failedImages[prod.id];

            return (
              <article
                key={prod.id}
                className="product-card bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-4 flex flex-col justify-between gap-3.5 hover:border-outline-variant transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  {showImg ? (
                    <img
                      src={prod.imageUrl}
                      alt={prod.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [prod.id]: true }))
                      }
                      className="w-16 h-16 rounded-lg object-cover bg-surface-container shrink-0"
                    />
                  ) : (
                    <ProductFallbackArtwork category={prod.category} sku={prod.sku} />
                  )}

                  <div className="flex flex-col flex-1 min-w-0 gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                        {prod.sku}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <h2 className="font-display text-base font-semibold text-on-surface truncate">
                      {prod.name}
                    </h2>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-on-surface-variant truncate">
                        {prod.category} · {prod.warehouse}
                      </span>
                      <span className="font-mono text-sm font-semibold text-on-surface tabular-nums shrink-0">
                        ${prod.price.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-2 border-t border-outline-variant/30">
                  <div
                    onClick={() => openStockModal(prod)}
                    title="Click to adjust stock"
                    className="flex flex-col flex-1 gap-1.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-on-surface-variant group-hover:text-secondary transition-colors">
                        Stock Level (click to adjust)
                      </span>
                      <span className={`font-mono font-medium tabular-nums ${badge.textColor}`}>
                        {prod.stock} / {prod.maxStock} units
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${badge.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title="Adjust Stock Quantity"
                      aria-label={`Adjust stock for ${prod.name}`}
                      onClick={() => openStockModal(prod)}
                      className="w-9 h-9 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${prod.name}`}
                      onClick={() => openEditModal(prod)}
                      className="w-9 h-9 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${prod.name}`}
                      onClick={() => handleDelete(prod)}
                      className="w-9 h-9 rounded-lg bg-surface-container-low text-error hover:bg-error-container hover:text-on-error-container flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div
          id="empty-state"
          className="flex flex-col items-center justify-center text-center py-10 px-4 bg-surface-container-lowest border border-outline-variant/40 rounded-xl gap-3"
        >
          <div className="w-12 h-12 rounded-xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
            <Package className="w-6 h-6" />
          </div>
          <h3 className="font-display text-base font-semibold text-on-surface">
            {activeFilter === 'low-stock'
              ? 'No low-stock products found'
              : products.length === 0
              ? 'No inventory items in database'
              : 'No matching products'}
          </h3>
          <p className="text-xs text-on-surface-variant max-w-xs">
            {activeFilter === 'low-stock'
              ? 'Great! All products currently have healthy inventory levels above the threshold.'
              : products.length === 0
              ? 'Your MongoDB database does not have any inventory items yet. Click "Add Product" above to create one.'
              : 'Try adjusting your search or clearing the active stock filter.'}
          </p>
          {activeFilter !== 'all' && (
            <button
              type="button"
              id="reset-filters-btn"
              onClick={() => handleTabChange('all')}
              className="mt-1 px-4 h-9 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-secondary-container transition-colors cursor-pointer"
            >
              Show All Inventory
            </button>
          )}
        </div>
      )}

      {/* Pagination Footer */}
      {filteredProducts.length > PAGE_SIZE && (
        <nav
          aria-label="Products pagination"
          className="flex items-center justify-between bg-surface-container-lowest border border-outline-variant/40 rounded-xl px-4 py-2.5"
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="h-9 px-3 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold flex items-center gap-1 hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  safePage === pageNum
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {pageNum}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="h-9 px-3 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold flex items-center gap-1 hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}

      {/* Quick Stock Adjustment Modal (PATCH /inventory/{product_id}/stock) */}
      {stockModalOpen && stockProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUpdatingStock) setStockModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-modal-title"
            className="w-full max-w-md rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="stock-modal-title" className="font-display text-lg font-semibold text-on-surface">
                  Adjust Inventory Stock
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {stockProduct.name} ({stockProduct.sku})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                disabled={isUpdatingStock}
                onClick={() => setStockModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {stockAdjustError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
                {stockAdjustError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-surface-container-low text-xs">
              <div>
                <span className="text-on-surface-variant block">Current Stock</span>
                <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                  {stockProduct.stock} units
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant block">Price (Protected)</span>
                <span className="font-mono text-base font-semibold text-on-surface tabular-nums">
                  ${stockProduct.price.toFixed(2)}
                </span>
              </div>
            </div>

            <form onSubmit={handleStockUpdateSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="adjust-qty" className="text-xs font-medium text-on-surface-variant">
                  New Available Stock Quantity
                </label>
                <input
                  id="adjust-qty"
                  type="number"
                  min="0"
                  required
                  disabled={isUpdatingStock}
                  value={adjustQuantity}
                  onChange={(e) => setAdjustQuantity(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-base font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              {/* Quick Adjustment Shortcuts */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-on-surface-variant">Quick adjust:</span>
                {[+10, +5, -5, -10].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    disabled={isUpdatingStock}
                    onClick={() =>
                      setAdjustQuantity((prev) =>
                        String(Math.max(0, (Number(prev) || 0) + delta))
                      )
                    }
                    className="px-2 py-1 rounded-md bg-surface-container-low border border-outline-variant/40 text-xs font-mono font-medium hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
                <button
                  type="button"
                  disabled={isUpdatingStock}
                  onClick={() => setStockModalOpen(false)}
                  className="h-10 px-4 rounded-lg bg-surface-container-low text-on-surface text-sm font-medium hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingStock}
                  className="h-10 px-5 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isUpdatingStock && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-primary/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="w-full max-w-lg rounded-t-2xl sm:rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 id="product-modal-title" className="font-display text-lg font-semibold text-on-surface">
                {editingId ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="prod-name" className="text-xs font-medium text-on-surface-variant">
                  Product Name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Industrial Label Dispenser"
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="prod-sku" className="text-xs font-medium text-on-surface-variant">
                    SKU Code
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    disabled={isSubmitting}
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="prod-category" className="text-xs font-medium text-on-surface-variant">
                    Category
                  </label>
                  <select
                    id="prod-category"
                    disabled={isSubmitting}
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  >
                    <option value="Warehouse">Warehouse</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Packaging">Packaging</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="prod-price" className="text-xs font-medium text-on-surface-variant">
                    Price (USD)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    disabled={isSubmitting}
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="prod-stock" className="text-xs font-medium text-on-surface-variant">
                    Current Stock
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    required
                    disabled={isSubmitting}
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="prod-max" className="text-xs font-medium text-on-surface-variant">
                    Max Capacity
                  </label>
                  <input
                    id="prod-max"
                    type="number"
                    min="1"
                    required
                    disabled={isSubmitting}
                    value={formMaxStock}
                    onChange={(e) => setFormMaxStock(e.target.value)}
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm font-mono text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="prod-warehouse" className="text-xs font-medium text-on-surface-variant">
                  Warehouse Location
                </label>
                <input
                  id="prod-warehouse"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formWarehouse}
                  onChange={(e) => setFormWarehouse(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-secondary disabled:opacity-50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-lg bg-surface-container-low text-on-surface text-sm font-medium hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 px-5 rounded-lg bg-secondary text-on-secondary text-sm font-semibold hover:bg-secondary-container transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingId ? 'Save Changes' : 'Add Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
