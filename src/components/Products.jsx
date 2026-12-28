import React, { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import ResponsiveProductImage from "./ResponsiveProductImage";
import {
  FiChevronLeft,
  FiChevronRight,
  FiFilter,
  FiCheck,
  FiX,
  FiChevronDown,
  FiChevronUp,
} from "react-icons/fi";
import { MdPushPin } from "react-icons/md";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { CATEGORIES, SUB_CATEGORIES } from "../constants/categories";
import { collectionPath, RETRO_COLLECTION, productImageType } from "../utils/seo";

const ProductDrawer = lazy(() => import("./ProductDrawer"));

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const Products = ({ externalFilter, setExternalFilter }) => {
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState(null);
  const [expandedCategory, setExpandedCategory] = useState("top-quality"); // Accordion state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const productsPerPage = 12;
  const categories = [{ id: null, label: "All Collections" }, ...CATEGORIES];
  const subCategories = SUB_CATEGORIES;

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  // Scroll to the top of the products section once the new page has loaded
  const lastLoadedPage = useRef(1);
  useEffect(() => {
    if (loading) return;
    if (currentPage === lastLoadedPage.current) return;
    lastLoadedPage.current = currentPage;
    const section = document.getElementById("products");
    if (section) {
      const offset = section.offsetTop - 80;
      window.scrollTo({
        top: offset,
        behavior: "smooth",
      });
    }
  }, [loading, currentPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(productsPerPage),
        });
        if (debouncedSearch.trim())
          params.set("search", debouncedSearch.trim());
        if (selectedCategory) params.set("category", selectedCategory);
        if (selectedSubCategory)
          params.set("sub_category", selectedSubCategory);
        const response = await fetch(
          `${API_URL}/products/?${params.toString()}`,
        );
        if (!response.ok) throw new Error("Failed to fetch products");
        const data = await response.json();
        setFilteredProducts(data.items);
        setTotalPages(data.pages);
      } catch (err) {
        console.error("Error:", err);
        setError(
          "⚠️ Backend Connection Error. Please ensure the backend is running.",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [currentPage, debouncedSearch, selectedCategory, selectedSubCategory]);

  useEffect(() => {
    if (externalFilter) {
      if (typeof externalFilter === "object") {
        setSelectedCategory(externalFilter.category);
        setSelectedSubCategory(externalFilter.subCategory);
        if (externalFilter.category === "top-quality") {
          setExpandedCategory("top-quality");
        }
      } else {
        setSelectedCategory(externalFilter);
        setSelectedSubCategory(null);
      }
      setCurrentPage(1);
    }
  }, [externalFilter]);

  const handleCategoryChange = (val, subVal = null) => {
    setSelectedCategory(val);
    setSelectedSubCategory(subVal);
    setCurrentPage(1);
    setIsFilterOpen(false);
    if (setExternalFilter) setExternalFilter(null);
  };

  const visibleProducts = loading && (selectedCategory || selectedSubCategory)
    ? filteredProducts.filter((product) =>
        (!selectedCategory || String(product.category || "").toLowerCase() === selectedCategory.toLowerCase()) &&
        (!selectedSubCategory || String(product.sub_category || "").toLowerCase() === selectedSubCategory.toLowerCase()),
      )
    : filteredProducts;

  if (loading && filteredProducts.length === 0)
    return (
      <div className="flex items-center justify-center py-20">
        <div role="status" aria-label="Loading products" className="animate-spin rounded-full h-12 w-12 border-2 border-gray-300 border-t-gray-900 mx-auto mb-4"></div>
      </div>
    );

  if (error)
    return (
      <div className="text-center py-20">
        <p className="text-red-600 mb-4">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-2 bg-gray-900 text-white rounded-lg"
        >
          Retry
        </button>
      </div>
    );

  return (
    <div id="products" className="py-16 md:py-24 px-4 bg-transparent">
      <div className="max-w-6xl mx-auto">
        {/* Section heading */}
        <div className="mb-16 text-center">
          <h2 className="text-2xl md:text-5xl text-gray-600 mb-4 uppercase">
            {selectedSubCategory
              ? selectedSubCategory
              : selectedCategory?.replace("-", " ") || "Our Collection"}
          </h2>
          <div className="flex items-center justify-center gap-4 mb-6">
            <div className="flex-1 max-w-xs h-px bg-gradient-to-r from-transparent to-gray-400"></div>
            <div className="w-1.5 h-1.5 bg-gray-600 rounded-full"></div>
            <div className="flex-1 max-w-xs h-px bg-gradient-to-l from-transparent to-gray-400"></div>
          </div>
          <nav className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm" aria-label="Shop collections">
            {CATEGORIES.map((category) => (
              <Link reloadDocument className="underline underline-offset-4" key={category.id} to={collectionPath(category.id)}>
                {category.id === "jackets" ? "Football jackets & windbreakers" : `${category.label} jerseys`}
              </Link>
            ))}
            <Link reloadDocument className="underline underline-offset-4" to={collectionPath(RETRO_COLLECTION.id)}>Retro &amp; vintage jerseys</Link>
          </nav>
        </div>

        {/* Search Bar and Filter */}
        <div className="mb-12 max-w-4xl mx-auto">
          <div className="flex flex-row gap-3 sm:gap-4">
            <div className="relative flex-1">
              <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-14 pr-6 py-4 border-2 border-gray-300 rounded-md bg-white focus:outline-none focus:border-gray-900 focus:ring-4 focus:ring-gray-900/10 transition-all h-[56px] text-gray-900 placeholder-gray-500 font-medium shadow-md"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <button
              onClick={() => setIsFilterOpen(true)}
              className="w-[56px] h-[56px] flex items-center justify-center border-2 border-gray-300 rounded-md bg-white hover:border-gray-900 hover:bg-gray-50 text-gray-700 transition-all shrink-0 shadow-md hover:shadow-lg active:scale-95"
            >
              <FiFilter className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Products Grid */}
        {loading && <p role="status" className="mb-4 text-center text-sm text-gray-600">Updating this collection…</p>}
        {visibleProducts.length === 0 && loading ? (
          <div className="flex items-center justify-center py-12" role="status">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 border-t-gray-900" aria-label="Loading collection"></div>
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            No products found.
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6" aria-busy={loading}>
            {visibleProducts.map((product, index) => (
                <div
                  key={index}
                  onClick={() => product.stock && setSelectedProduct(product)}
                  className={`group bg-[#faf7f2]/80 backdrop-blur-xl rounded-md overflow-hidden border border-[#e5e1da] shadow-xl hover:shadow-2xl transition-shadow duration-300 flex flex-col cursor-pointer ${!product.stock ? "opacity-75 grayscale-[0.5]" : ""}`}
                >
                  <div className="relative aspect-square m-3 rounded-md overflow-hidden bg-white flex items-center justify-center">
                    {product.image1 ? (
                      <ResponsiveProductImage
                        src={product.image1}
                        alt={`${product.title} ${productImageType(product)}`}
                        loading="lazy"
                        decoding="async"
                        mobileSize="sm"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-gray-400">No Image</span>
                    )}
                    {product.pinned && (
                      <div
                        className="absolute top-2 right-2 z-10 bg-[#faf7f2] rounded-full w-7 h-7 flex items-center justify-center shadow-md border border-[#e5e1da]"
                        title="Pinned"
                      >
                        <MdPushPin className="w-3.5 h-3.5 text-gray-900 rotate-45" />
                      </div>
                    )}
                    {product.free_delivery && (
                      <div
                        className={`absolute right-2 bg-gray-900 text-white text-[8px] px-2 py-1 rounded-full uppercase font-bold tracking-widest ${product.pinned ? "top-9" : "top-2"}`}
                      >
                        Free Delivery
                      </div>
                    )}
                    {!product.stock && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <span className="bg-white text-black px-4 py-2 font-black text-[10px] uppercase tracking-[0.2em] rounded-sm">
                          Sold Out
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 sm:p-6 flex-1 flex flex-col">
                    <div className="flex justify-between items-start mb-1">
                      <span className="text-[9px] sm:text-[10px] font-bold text-gray-900 uppercase tracking-widest font-built" style={{ fontFamily: "'BuiltTitlingSB', sans-serif" }}>
                        {product.sub_category ||
                          product.category?.replace("-", " ")}
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-gray-900 mb-2 line-clamp-1">
                      {product.title}
                    </h3>
                    {product.stock && product.stock_left > 0 && (
                      <span className="lg:hidden text-[9px] font-black text-red-500 bg-red-50 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                        {product.stock_left} Left
                      </span>
                    )}

                    <div className="mt-auto pt-3 sm:pt-4 border-t border-gray-200 flex items-end justify-between">
                      {/* Desktop Stock Info */}
                      <div className="hidden lg:block text-left">
                        {product.stock && product.stock_left > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></span>
                            <span className="text-[10px] font-bold text-red-600 uppercase tracking-widest">
                              {product.stock_left} items left
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="text-right flex-1">
                        <div className="flex items-baseline justify-end gap-2 font-sans">
                          {product.original_price &&
                            product.original_price > product.price && (
                              <span
                                className="text-xs sm:text-sm text-gray-400 line-through font-medium opacity-60"
                                style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif", letterSpacing: "0em" }}
                              >
                                ₹{product.original_price}
                              </span>
                            )}
                          <span
                            className="text-base sm:text-xl font-semibold text-black"
                            style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif", letterSpacing: "0em" }}
                          >
                            ₹{product.price}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-16 flex items-center justify-center gap-4">
            <button
              onClick={() => handlePageChange(Math.max(currentPage - 1, 1))}
              disabled={currentPage === 1}
              className="w-12 h-12 border-2 border-gray-200 rounded-lg flex items-center justify-center disabled:opacity-30"
            >
              <FiChevronLeft size={24} />
            </button>
            <div className="px-6 h-12 bg-white border-2 border-gray-200 rounded-lg flex items-center justify-center font-bold">
              {currentPage} / {totalPages}
            </div>
            <button
              onClick={() => handlePageChange(Math.min(currentPage + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="w-12 h-12 border-2 border-gray-200 rounded-lg flex items-center justify-center disabled:opacity-30"
            >
              <FiChevronRight size={24} />
            </button>
          </div>
        )}

        <Suspense fallback={null}>
          <ProductDrawer
            product={selectedProduct}
            isOpen={!!selectedProduct}
            onClose={() => setSelectedProduct(null)}
          />
        </Suspense>
      </div>

      <AnimatePresence>
        {isFilterOpen && (
          <>
            {/* Backdrop */}
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFilterOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            />

            {/* Popup Content */}
            <Motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none"
            >
              <div
                className="relative bg-white rounded-xl shadow-xl max-w-sm w-full mx-4 overflow-hidden pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-4 pb-2 flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Filter Collection
                  </h3>
                  <button
                    onClick={() => setIsFilterOpen(false)}
                    className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <FiX className="w-4 h-4 text-gray-500" />
                  </button>
                </div>

                {/* Options */}
                <div className="p-4 space-y-2">
                  {/* All Collections */}
                  <button
                    onClick={() => handleCategoryChange(null)}
                    className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
                      !selectedCategory && !selectedSubCategory
                        ? "border-[#c5bbae] bg-[#faf7f2]"
                        : "border-gray-200 hover:border-[#c5bbae] hover:bg-[#faf7f2]"
                    }`}
                  >
                    <div className="font-medium text-gray-900">
                      All Collections
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      View all products
                    </div>
                  </button>

                  {/* Categories (top-quality expands into sub-categories) */}
                  {categories.filter((cat) => cat.id).map((cat) =>
                    cat.hasSubCategories ? (
                      <div key={cat.id} className="space-y-1">
                        <button
                          onClick={() =>
                            setExpandedCategory(
                              expandedCategory === cat.id ? null : cat.id,
                            )
                          }
                          className={`w-full text-left p-3 rounded-lg border transition-all duration-200 flex items-center justify-between ${
                            expandedCategory === cat.id ||
                            (selectedCategory === cat.id &&
                              !selectedSubCategory)
                              ? "border-[#c5bbae] bg-[#faf7f2]"
                              : "border-gray-200 hover:border-[#c5bbae] hover:bg-[#faf7f2]"
                          }`}
                        >
                          <div>
                            <div className="font-medium text-gray-900">
                              {cat.label}
                            </div>
                            <div className="text-sm text-gray-500">
                              {subCategories.length} variations available
                            </div>
                          </div>
                          {expandedCategory === cat.id ? (
                            <FiChevronUp className="w-4 h-4 text-gray-500" />
                          ) : (
                            <FiChevronDown className="w-4 h-4 text-gray-500" />
                          )}
                        </button>

                        <AnimatePresence>
                          {expandedCategory === cat.id && (
                            <Motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="bg-gray-50 rounded-lg overflow-hidden"
                            >
                              {subCategories.map((sub) => (
                                <button
                                  key={sub.id || "all-sub"}
                                  onClick={() =>
                                    handleCategoryChange(cat.id, sub.id)
                                  }
                                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors border-l-2 ${
                                    selectedCategory === cat.id &&
                                    selectedSubCategory === sub.id
                                      ? "text-[#c5bbae] bg-white border-[#c5bbae]"
                                      : "text-gray-700 hover:text-[#c5bbae] hover:bg-white border-transparent hover:border-[#c5bbae]"
                                  }`}
                                >
                                  {sub.label}
                                </button>
                              ))}
                            </Motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <button
                        key={cat.id}
                        onClick={() => handleCategoryChange(cat.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
                          selectedCategory === cat.id && !selectedSubCategory
                            ? "border-[#c5bbae] bg-[#faf7f2]"
                            : "border-gray-200 hover:border-[#c5bbae] hover:bg-[#faf7f2]"
                        }`}
                      >
                        <div className="font-medium text-gray-900">
                          {cat.label}
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          {cat.description}
                        </div>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </Motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Products;
