import { useEffect, useRef, useState } from "react";
import ResponsiveProductImage from "./ResponsiveProductImage";

export default function ProductImageZoom({ src, alt, className, mobileSize = "md", mobileSrc, fetchPriority, loading = "lazy", decoding = "async" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const closeButtonRef = useRef(null);
  const lastImageTapRef = useRef(0);
  const zoomToggleTimeoutRef = useRef(null);
  const lastThumbnailTapRef = useRef(0);
  const thumbnailTapTimeoutRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        window.clearTimeout(zoomToggleTimeoutRef.current);
        lastImageTapRef.current = 0;
        setIsOpen(false);
        setIsZoomed(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      window.clearTimeout(zoomToggleTimeoutRef.current);
      lastImageTapRef.current = 0;
    };
  }, [isOpen]);

  useEffect(() => () => window.clearTimeout(thumbnailTapTimeoutRef.current), []);

  const closeViewer = () => {
    window.clearTimeout(zoomToggleTimeoutRef.current);
    lastImageTapRef.current = 0;
    setIsOpen(false);
    setIsZoomed(false);
  };

  const handleZoomTap = (event) => {
    // Keyboard activation should respond immediately; pointer taps get a short
    // window so two quick taps are treated as one zoom toggle.
    if (event.detail === 0) {
      window.clearTimeout(zoomToggleTimeoutRef.current);
      lastImageTapRef.current = 0;
      setIsZoomed((zoomed) => !zoomed);
      return;
    }

    const now = Date.now();
    if (now - lastImageTapRef.current < 300) {
      window.clearTimeout(zoomToggleTimeoutRef.current);
      lastImageTapRef.current = 0;
      setIsZoomed((zoomed) => !zoomed);
      return;
    }

    lastImageTapRef.current = now;
    zoomToggleTimeoutRef.current = window.setTimeout(() => {
      setIsZoomed((zoomed) => !zoomed);
      lastImageTapRef.current = 0;
    }, 300);
  };

  const handleThumbnailPointerUp = (event) => {
    if (event.pointerType === "mouse") {
      setIsOpen(true);
      return;
    }

    const now = Date.now();
    if (now - lastThumbnailTapRef.current < 320) {
      window.clearTimeout(thumbnailTapTimeoutRef.current);
      lastThumbnailTapRef.current = 0;
      setIsZoomed(true);
      setIsOpen(true);
      return;
    }

    lastThumbnailTapRef.current = now;
    thumbnailTapTimeoutRef.current = window.setTimeout(() => {
      setIsOpen(true);
      lastThumbnailTapRef.current = 0;
    }, 320);
  };

  return (
    <>
      <button
        type="button"
        className="group relative block h-full w-full cursor-zoom-in rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a46a] focus-visible:ring-inset"
        aria-label={`Open full-size image to zoom: ${alt}`}
        onClick={(event) => {
          if (event.detail === 0) setIsOpen(true);
        }}
        onPointerUp={handleThumbnailPointerUp}
      >
        <ResponsiveProductImage
          className={className}
          src={src}
          mobileSrc={mobileSrc}
          alt={alt}
          mobileSize={mobileSize}
          fetchPriority={fetchPriority}
          loading={loading}
          decoding={decoding}
        />
        <span aria-hidden="true" className="absolute bottom-3 right-3 rounded-full bg-black/75 px-3 py-1.5 text-xs font-semibold text-white opacity-100 shadow transition sm:opacity-0 sm:group-hover:opacity-100">
          Tap to zoom
        </span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex h-dvh w-screen flex-col bg-black/95 text-white"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed product image: ${alt}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeViewer();
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <p className="text-sm font-medium">Tap or double tap the image to {isZoomed ? "fit to screen" : "zoom in"}</p>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeViewer}
              className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7a46a]"
              aria-label="Close image zoom"
            >
              Close
            </button>
          </div>
          <div className={`min-h-0 flex-1 overflow-auto ${isZoomed ? "text-left" : "flex items-center justify-center"}`}>
            <button
              type="button"
              className={`block cursor-zoom-in ${isZoomed ? "mx-auto w-[180vw] max-w-none cursor-zoom-out sm:w-[120vw] md:w-[90vw]" : "h-full w-full cursor-zoom-in"}`}
              aria-label={isZoomed ? "Fit image to screen" : "Zoom in on product image"}
              onClick={handleZoomTap}
            >
              <img
                src={src}
                alt={alt}
                decoding="async"
                fetchPriority="high"
                className={isZoomed ? "h-auto w-full select-none object-contain" : "h-full w-full select-none object-contain"}
              />
            </button>
          </div>
          <p className="shrink-0 px-4 py-3 text-center text-xs text-white/70">Scroll or swipe to explore when zoomed</p>
        </div>
      )}
    </>
  );
}
