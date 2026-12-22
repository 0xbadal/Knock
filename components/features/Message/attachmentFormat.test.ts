import test from "node:test"
import assert from "node:assert/strict"
import { formatFileSize, formatDuration, truncateMiddle } from "./attachmentFormat"

test("binary units and precision", () => {
    assert.deepEqual([0, 17, 1536, 184 * 1024, 2.4 * 1024 ** 2, 1.1 * 1024 ** 3].map(formatFileSize),
        ["0 B", "17 B", "2 KB", "184 KB", "2.4 MB", "1.1 GB"])
})
test("duration rolls over minutes and hours", () => {
    assert.deepEqual([0, 42.8, 725, 3729, Infinity].map(formatDuration),
        ["0:00", "0:42", "12:05", "1:02:09", "0:00"])
})
test("middle truncation keeps the suffix", () => {
    assert.equal(truncateMiddle("a.pdf"), "a.pdf")
    assert.equal(truncateMiddle("Annual-report-final-2026.pdf"), "Annual-repo…2026.pdf")
    assert.equal(truncateMiddle("abcdefghijkl", 8), "abcd…jkl")
    assert.ok(truncateMiddle("archive-of-photos.longextension").endsWith(".longextension"))
})
