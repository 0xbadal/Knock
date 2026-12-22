// Pure helpers for the file upload UI — no React state lives here.
// State + handlers live in ./hooks/useFileUpload.ts

/**
 * Mirrors the `accept` attribute on the file input in input-box.tsx.
 * Used for drag & drop, where the browser gives us no accept filter.
 */
export const isAcceptedFile = (file: File) =>
    /^(image|video|audio)\//.test(file.type) ||
    file.type === "application/pdf" ||
    /\.(pdf|docx?|xlsx?|zip)$/i.test(file.name);

/** Kinds we can embed with an object URL (see FileUploadPreview). */
export const PREVIEWABLE = /^image\/|^video\/|^application\/pdf/;

export const fileExtension = (name: string) => {
    const i = name.lastIndexOf(".");
    const ext = i > -1 ? name.slice(i + 1) : "";
    return ext.toUpperCase() || "FILE";
};

export const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
