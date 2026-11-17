import { useEffect } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";

type ImageModalProps = {
  src?: string;
  alt?: string;
  fallbackInitials?: string; // shown full screen when the contact has no photo
  onClose: () => void;
};

/**
 * @dev Full-screen photo viewer. Closes on backdrop click, the ✕ button,
 * or Escape, clicking the photo itself keeps it open. Contacts without
 * a photo get the same big initials as <AvatarFallback> in the stack.
 */
export default function ImageModal({
  src,
  alt = "Contact photo",
  fallbackInitials,
  onClose,
}: ImageModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!src && !fallbackInitials) return null;

  return (
    createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-6"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute top-4 right-4 rounded-full p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        onClick={onClose}
      >
        <X className="size-6" />
      </button>

      <div
        className="flex h-full w-full items-center justify-center"
        onClick={(event) => event.stopPropagation()}
      >
        {src ? (
          <>
            {/* Avatar URLs come from the API at runtime  next/image would need
                remotePatterns configured for them, so use a plain img. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            />
          </>
        ) : (
          /* Same idea as <AvatarFallback> in the stack, scaled to full screen */
          <span
            aria-hidden
            className="flex size-56 shrink-0 items-center justify-center rounded-full bg-muted text-7xl font-semibold text-muted-foreground ring-4 ring-white/10 select-none sm:size-80 sm:text-8xl"
          >
            {fallbackInitials}
          </span>
        )}
      </div>
    </div>, document.body
    )
  );
}
