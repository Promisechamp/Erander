import { useEffect, useRef, useState } from "react";
import { ImageOff, LoaderCircle } from "lucide-react";

import "./chat.css";

/**
 * Loads a cookie-protected chat image as a blob.
 * `lazy` (default) waits until the image is near the viewport before
 * fetching, so the media grid doesn't download a whole history at once.
 */
export default function PrivateChatImage({ src, alt = "Chat image", className = "", tone = "light", lazy = true }) {
  const holderRef = useRef(null);
  const [visible, setVisible] = useState(!lazy);
  const [objectUrl, setObjectUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible) return undefined;
    const node = holderRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    let createdUrl = "";
    setObjectUrl("");
    setFailed(false);

    fetch(src, { credentials: "include", cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Image unavailable");
        return response.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src, visible]);

  const placeholder = `chat-image-placeholder ${tone === "dark" ? "chat-image-placeholder--dark" : ""} ${className}`;

  if (failed) {
    return (
      <div ref={holderRef} className={placeholder}>
        <ImageOff size={15} aria-hidden="true" /> Image unavailable
      </div>
    );
  }
  if (!objectUrl) {
    return (
      <div ref={holderRef} className={placeholder} role="status">
        <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> Loading image…
      </div>
    );
  }
  return <img src={objectUrl} alt={alt} className={className} />;
}
