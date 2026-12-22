"use client"

import { useRef, useState } from "react"
import { Download, FileArchive, FileText, Pause, Play, RotateCw, X } from "lucide-react"
import type { UploadedFileProps as Attachment } from "@/app/api/_lib/interfaces"
import { AUTO_DOWNLOAD_LIMIT, formatDuration, formatFileSize, truncateMiddle } from "./attachmentFormat"
import { fileExtension } from "./Input-Box/file-upload"
import css from "./messageAttachment.module.css"

type Transfer = NonNullable<Attachment["upload"]>

function Cancel({ upload, size }: { upload: Transfer; size: number }) {
    const fraction = upload.loaded / Math.max(1, size)
    return <button type="button" className={css.control} aria-label="Cancel upload" onClick={upload.cancel}>
        <svg className={css.ring} viewBox="0 0 46 46" aria-hidden="true">
            <circle cx="23" cy="23" r="21" fill="none" stroke="currentColor" strokeWidth="3"
                pathLength="1" strokeDasharray={`${fraction} 1`} />
        </svg>
        <X size={18} />
    </button>
}

function progressText(upload: Transfer, size: number) {
    const total = formatFileSize(size)
    const [amount, unit] = formatFileSize(upload.loaded).split(" ")
    return `${total.endsWith(" " + unit) ? amount : amount + " " + unit} / ${total}`
}

function FileRow({ file, gated, enable }: { file: Attachment; gated: boolean; enable(): void }) {
    const { fileName: name, upload, size, fileUrl } = file
    const audio = file.mimeType.startsWith("audio/") && !upload && !gated
    const player = useRef<HTMLAudioElement>(null)
    const [playing, setPlaying] = useState(false)
    const [duration, setDuration] = useState(0)
    const [position, setPosition] = useState(0)
    const [error, setError] = useState(false)
    const [busy, setBusy] = useState(false)
    const ext = fileExtension(name)
    const bytes = formatFileSize(size)
    const label = `Download ${name}, ${bytes}`
    const failed = upload?.failed
    const filename = truncateMiddle(name, 16)
    const suffix = filename.lastIndexOf(".")

    async function download() {
        if (file.mimeType.startsWith("audio/") && gated) return enable()
        setBusy(true)
        setError(false)
        try {
            const response = await fetch(fileUrl, { cache: "no-store" })
            if (!response.ok) throw new Error()
            const link = document.createElement("a")
            link.href = URL.createObjectURL(await response.blob())
            link.download = name
            link.click()
            setTimeout(() => URL.revokeObjectURL(link.href), 30000)
        } catch { setError(true) }
        finally { setBusy(false) }
    }

    function toggle() {
        const el = player.current
        if (!el) return
        if (el.paused) void el.play().catch(() => setError(true))
        else el.pause()
    }

    return <div className={css.row} data-failed={failed}>
        {audio ? <>
            <audio ref={player} src={fileUrl} preload="metadata"
                onLoadedMetadata={e => {
                    // MediaRecorder WebM may omit the duration until the first seek.
                    if (e.currentTarget.duration === Infinity) e.currentTarget.currentTime = 1e10
                }}
                onDurationChange={e => {
                    const el = e.currentTarget
                    if (Number.isFinite(el.duration)) {
                        setDuration(el.duration)
                        if (el.paused && el.currentTime >= el.duration) el.currentTime = 0
                    }
                }}
                onTimeUpdate={e => setPosition(e.currentTarget.currentTime)}
                onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
                onError={() => setError(true)} />
            <button type="button" className={css.voice} aria-label={`${playing ? "Pause" : "Play"} ${name}, ${formatDuration(duration)}`} onClick={toggle}>
                {playing ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}
            </button>
        </> : <span className={css.tile}>
            {failed || ext.length > 4 ? <FileText size={21} /> : ext === "ZIP" ? <FileArchive size={21} /> : ext}
        </span>}
        <div className={css.details}>
            <strong title={name} aria-label={name}>
                <span>{suffix > 0 ? filename.slice(0, suffix) : filename}</span>
                {suffix > 0 && filename.slice(suffix)}
            </strong>
            {audio && <div className={css.wave}>
                <span aria-hidden="true">{Array.from({ length: 28 }, (_, i) =>
                    <i key={i} style={{ height: 4 + (i * 13 + i * i) % 15, opacity: i / 28 < position / duration ? 1 : .55 }} />)}
                </span>{formatDuration(duration)}
            </div>}
            {error ? <button type="button" aria-label="Retry loading file" onClick={() => {
                setError(false)
                if (audio) player.current?.load()
                else void download()
            }}><span role="alert">Couldn’t load · Retry</span></button>
                : failed ? <span role="alert">Upload failed · {bytes}</span>
                    : upload ? <>{progressText(upload, size)}<progress value={upload.loaded} max={size || 1} /></>
                        : gated ? <button type="button" className={css.pill} aria-label={label} onClick={download} disabled={busy}>Download {bytes}</button>
                            : <span>{bytes} · {ext.length <= 6 ? ext : "File"}</span>}
        </div>
        {failed ? <button type="button" className={css.control} aria-label="Retry upload" onClick={upload.retry}><RotateCw size={17} /></button>
            : upload ? <Cancel upload={upload} size={size} />
                : !gated && <button type="button" className={css.control} aria-label={label} disabled={busy} onClick={download}><Download size={17} /></button>}
    </div>
}

function Media({ file, gated, enable }: { file: Attachment; gated: boolean; enable(): void }) {
    const { fileName, fileUrl, thumbUrl, upload, size } = file
    const video = file.mimeType.startsWith("video/")
    const player = useRef<HTMLVideoElement>(null)
    const dialog = useRef<HTMLDialogElement>(null)
    const [open, setOpen] = useState(false)
    const [active, setActive] = useState(false)
    const [duration, setDuration] = useState(0)
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const bytes = formatFileSize(size)
    const ratio = file.width && file.height ? file.width / file.height : video ? 16 / 9 : 4 / 3
    const src = attempt ? fileUrl + (fileUrl.includes("?") ? "&" : "?") + "retry=" + attempt : fileUrl
    const fail = () => { setError(true); setActive(false); dialog.current?.close() }

    function show() {
        if (video) {
            setActive(true)
            void player.current?.play().catch(fail)
        } else {
            setOpen(true)
            dialog.current?.showModal()
        }
    }

    return <div className={css.media} style={{ aspectRatio: ratio }} data-loading={!loaded && !error && !gated} data-upload={!!upload} data-wide={ratio > 2.5}>
        {gated ? <button type="button" className={css.pill} aria-label={`Download ${fileName}, ${bytes}`} onClick={enable}>Download {bytes}</button>
            : error && !upload ? <button type="button" className={css.pill} aria-label="Retry loading media"
                onClick={() => { setLoaded(false); setError(false); setAttempt(attempt + 1) }}>
                <span role="alert">Couldn't load · Retry</span>
            </button>
                : video ? <video key={attempt} ref={player} src={thumbUrl || upload ? src : src + "#t=0.001"} poster={thumbUrl || undefined} playsInline
                    preload="metadata" controls={active} onError={fail} onLoadedMetadata={e => {
                        setDuration(e.currentTarget.duration); setLoaded(true)
                    }} onEnded={() => setActive(false)} />
                    : <img src={src} alt={fileName} onLoad={() => setLoaded(true)} onError={fail} />}
        {upload ? <><Cancel upload={upload} size={size} /><span className={css.left}>{progressText(upload, size)}</span></>
            : !gated && !active && <>
                {!error && <button type="button" className={css.open} onClick={show}
                    aria-label={video ? `Play video, ${formatDuration(duration)}` : `Open ${fileName}, ${bytes}`}>
                    {video && <span><Play size={21} fill="currentColor" /></span>}
                </button>}
                {video && !error && <span className={css.left}>{formatDuration(duration)}</span>}
                <span className={video ? css.right : css.left}>{bytes}</span>
            </>}
        {!video && <dialog ref={dialog} className={css.viewer} aria-label={fileName} onClose={() => setOpen(false)}>
            {open && <img src={src} alt={fileName} onError={fail} />}
            <button type="button" className={css.control} aria-label="Close image" onClick={() => dialog.current?.close()}><X /></button>
        </dialog>}
    </div>
}

export function MessageAttachment({ file, sent }: { file: Attachment; sent: boolean }) {
    const [requested, setRequested] = useState(false)
    const gated = !sent && !requested && file.size > AUTO_DOWNLOAD_LIMIT
    const Body = !file.upload?.failed && /^(image|video)\//.test(file.mimeType) ? Media : FileRow
    return <div className={css.attachment} data-sent={sent}>
        <Body file={file} gated={gated} enable={() => setRequested(true)} />
        {file.caption && <div className={css.caption}>{file.caption}</div>}
    </div>
}
