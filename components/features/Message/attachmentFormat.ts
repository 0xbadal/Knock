export const AUTO_DOWNLOAD_LIMIT = 10 * 1024 ** 2

export function formatFileSize(bytes: number) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
    const unit = Math.min(3, Math.floor(Math.log2(Math.max(1, bytes)) / 10))
    const value = bytes / 1024 ** unit
    return `${Number(value.toFixed(bytes < 10240 ? 0 : 1))} ${["B", "KB", "MB", "GB"][unit]}`
}

export function formatDuration(seconds: number) {
    const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor(total / 60) % 60
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${hours ? hours + ":" + pad(minutes) : minutes}:${pad(total % 60)}`
}

export function truncateMiddle(filename: string, limit = 20) {
    const chars = Array.from(filename)
    if (chars.length <= limit) return filename
    const dot = chars.lastIndexOf(".")
    const tail = Math.min(limit - 2, Math.max(Math.floor(limit * .4), dot > 0 ? chars.length - dot : 0))
    return chars.slice(0, limit - tail - 1).join("") + "…" + chars.slice(-tail).join("")
}
