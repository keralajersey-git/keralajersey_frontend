import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import ProductImageZoom from "../components/ProductImageZoom";
import { CATEGORIES } from "../constants/categories";
import { collectionPath, productPath, setPageMetadata, SITE_ORIGIN, RETRO_COLLECTION, isRetroProduct, isJacketProduct, retroProductTitle, retroProductDescription, jacketProductDescription, collectionCategoryLabel, productImageType } from "../utils/seo";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const matchesProductId = (product, id) => product && String(product.$id || product.id) === id;
const getInitialProduct = (id) => {
  const dataTag = document.getElementById("initial-product-data");
  if (!dataTag) return null;
  try {
    const initialProduct = JSON.parse(dataTag.textContent || "null");
    return matchesProductId(initialProduct, id) ? initialProduct : null;
  } catch {
    return null;
  }
};

export default function ProductPage() {
  const { id } = useParams();
  const location = useLocation();
  const linkedProduct = location.state?.product;
  const [product, setProduct] = useState(() => matchesProductId(linkedProduct, id) ? linkedProduct : getInitialProduct(id));
  const [failedId, setFailedId] = useState(null);
  const [sizeSelection, setSizeSelection] = useState({ productId: id, size: "" });
  const [sizeErrorProductId, setSizeErrorProductId] = useState(null);
  const selectedSize = sizeSelection.productId === id ? sizeSelection.size : "";
  const sizeError = sizeErrorProductId === id;
  const currentProduct = matchesProductId(product, id) ? product : matchesProductId(linkedProduct, id) ? linkedProduct : null;
  const productImages = currentProduct ? [currentProduct.image1, currentProduct.image2, currentProduct.image3].filter(Boolean) : [];
  const localMobileImage = currentProduct?.localPrimaryImageSource === productImages[0] ? currentProduct.localPrimaryImage : null;

  useEffect(() => {
    let active = true;
    const cachedProduct = matchesProductId(location.state?.product, id) ? location.state.product : getInitialProduct(id);
    fetch(`${API_URL}/products/${encodeURIComponent(id)}`)
      .then((response) => {
        if (!response.ok) throw new Error("Product not found");
        return response.json();
      })
      .then((data) => {
        if (active) {
          setProduct({
            ...data,
            ...(cachedProduct?.image1 === data.image1 && cachedProduct.localPrimaryImage
              ? { localPrimaryImage: cachedProduct.localPrimaryImage, localPrimaryImageSource: data.image1 }
              : {}),
          });
          setFailedId(null);
        }
      })
      .catch(() => {
        if (active && !cachedProduct) setFailedId(id);
      });
    return () => { active = false; };
  }, [id, location.state]);

  useEffect(() => {
    if (!currentProduct) return;
    const isRetro = isRetroProduct(currentProduct);
    const isJacket = isJacketProduct(currentProduct);
    const title = isRetro ? retroProductTitle(currentProduct) : `${currentProduct.title.trim()} | Kerala Jersey`;
    const description = (isRetro ? retroProductDescription(currentProduct) : isJacket ? jacketProductDescription(currentProduct) : currentProduct.description || `Shop ${currentProduct.title.trim()} at Kerala Jersey. Order online with delivery across India.`).trim().slice(0, 155);
    const path = productPath(currentProduct);
    const category = CATEGORIES.find((item) => item.id === currentProduct.category);
    const availability = currentProduct.stock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
    setPageMetadata({
      title,
      description,
      path,
      image: localMobileImage ? `${SITE_ORIGIN}${localMobileImage}` : currentProduct.image1 || currentProduct.image2 || currentProduct.image3 || `${SITE_ORIGIN}/kerala-jersey-og-optimized.jpg`,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Product",
        name: currentProduct.title.trim(),
        description,
        ...(isJacket && category ? { category: collectionCategoryLabel(category) } : {}),
        image: [currentProduct.image1, currentProduct.image2, currentProduct.image3].filter(Boolean),
        sku: currentProduct.$id || currentProduct.id,
        brand: { "@type": "Brand", name: "Kerala Jersey" },
        offers: {
          "@type": "Offer",
          url: `${SITE_ORIGIN}${path}`,
          priceCurrency: "INR",
          price: String(currentProduct.price),
          availability,
        },
      },
    });
  }, [currentProduct, localMobileImage]);

  if (!currentProduct && failedId !== id) return <main className="min-h-screen p-8 text-gray-700">Loading product…</main>;
  if (!currentProduct) return <main className="min-h-screen p-8 text-gray-900"><h1 className="text-3xl font-bold">Product unavailable</h1><p className="mt-3">This product may no longer be listed.</p><Link className="mt-6 inline-block underline" to="/">Browse Kerala Jersey</Link></main>;

  const category = CATEGORIES.find((item) => item.id === currentProduct.category);
  const isRetro = isRetroProduct(currentProduct);
  const isJacket = isJacketProduct(currentProduct);
  const productDescription = isRetro ? retroProductDescription(currentProduct) : currentProduct.description;
  const categoryName = collectionCategoryLabel(category) || currentProduct.category?.replaceAll("-", " ") || "Jerseys";
  const handleWhatsAppOrder = () => {
    if (currentProduct.available_sizes?.length > 0 && !selectedSize) {
      setSizeErrorProductId(id);
      return;
    }
    setSizeErrorProductId(null);
    const sizeLine = selectedSize ? `\nSize: ${selectedSize}` : "";
    const intent = currentProduct.stock ? "I'd like to order" : "I'd like to check availability for";
    const message = encodeURIComponent(`Hi, ${intent} the ${currentProduct.title.trim()}.${sizeLine}\nPrice: ₹${currentProduct.price}. Please confirm availability and delivery details.`);
    window.open(`https://wa.me/918848027778?text=${message}`, "_blank", "noopener,noreferrer");
  };
  const productImageAspect = isRetro ? "aspect-square" : "aspect-[3/4]";

  return (
    <main className="min-h-screen bg-[#faf7f2] text-gray-900">
      <nav className="mx-auto flex max-w-6xl gap-2 px-5 py-6 text-sm" aria-label="Breadcrumb">
        <Link to="/">Home</Link><span aria-hidden="true">/</span>{isRetro ? <Link reloadDocument to={collectionPath(RETRO_COLLECTION.id)}>{RETRO_COLLECTION.label}</Link> : category ? <Link reloadDocument to={collectionPath(category.id)}>{categoryName}</Link> : <span>{categoryName}</span>}<span aria-hidden="true">/</span><span>{currentProduct.title.trim()}</span>
      </nav>
      <article className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 md:grid-cols-2">
        <div className="space-y-4">
          {productImages[0] && <div className={`${productImageAspect} overflow-hidden rounded-lg bg-white`}><ProductImageZoom className="h-full w-full object-contain" src={productImages[0]} mobileSrc={localMobileImage} alt={`${currentProduct.title.trim()} ${productImageType(currentProduct)}`} fetchPriority="high" loading="eager" decoding="async" mobileSize="md" /></div>}
          <div className="grid grid-cols-2 gap-4">{productImages.slice(1).map((image) => <div key={image} className={`${productImageAspect} overflow-hidden rounded-lg bg-white`}><ProductImageZoom className="h-full w-full object-contain" src={image} alt={`${currentProduct.title.trim()} ${isJacket ? "jacket" : "jersey"} detail`} loading="lazy" fetchPriority="low" decoding="async" mobileSize="md" /></div>)}</div>
        </div>
        <div className="self-start md:sticky md:top-8">
          <p className="text-sm font-bold uppercase tracking-widest">{currentProduct.sub_category || categoryName}</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">{currentProduct.title.trim()}</h1>
          <p className="mt-5 text-2xl font-semibold">₹{currentProduct.price}</p>
          {currentProduct.available_sizes?.length > 0 && <fieldset className="mt-7">
            <legend className="text-sm font-bold uppercase tracking-[0.16em] text-gray-900">Select size <span className="normal-case tracking-normal text-gray-500">(required)</span></legend>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {currentProduct.available_sizes.map((size) => <button key={size} type="button" aria-pressed={selectedSize === size} onClick={() => { setSizeSelection({ productId: id, size }); setSizeErrorProductId(null); }} className={`min-w-12 rounded-lg border px-4 py-3 text-sm font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a46a] focus-visible:ring-offset-2 ${selectedSize === size ? "border-gray-900 bg-gray-900 text-white shadow-md ring-2 ring-[#c7a46a] ring-offset-1" : "border-gray-300 bg-white text-gray-800 hover:border-gray-900 hover:bg-gray-50"}`}>{size}</button>)}
            </div>
            <p className="mt-2 text-xs text-gray-500">Choose your size to include it with your WhatsApp order.</p>
            {sizeError && <p className="mt-2 text-sm font-medium text-red-700" role="alert">Please select a size before ordering.</p>}
          </fieldset>}
          {productDescription && <p className="mt-6 whitespace-pre-line leading-7 text-gray-700">{productDescription}</p>}
          <p className="mt-4">{currentProduct.stock ? "Available to order" : "Currently out of stock"}</p>
          <button type="button" onClick={handleWhatsAppOrder} className="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#111827] to-[#202b3c] px-6 py-4 text-center font-semibold text-white shadow-lg shadow-gray-900/15 transition duration-200 hover:-translate-y-0.5 hover:from-[#1f2937] hover:to-[#111827] hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a46a] focus-visible:ring-offset-2 sm:w-auto">
            <img src="/whatsapp.svg" alt="" aria-hidden="true" className="h-5 w-5" />
            <span>{currentProduct.stock ? "Order through WhatsApp" : "Ask about availability on WhatsApp"}</span>
          </button>
          {isRetro ? <p className="mt-6"><Link reloadDocument className="underline" to={collectionPath(RETRO_COLLECTION.id)}>Browse retro &amp; vintage football jerseys</Link></p> : category && <p className="mt-6"><Link reloadDocument className="underline" to={collectionPath(category.id)}>Browse more {categoryName.toLowerCase()}</Link></p>}
        </div>
      </article>
    </main>
  );
}
