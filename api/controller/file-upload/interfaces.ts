export interface ParsedFile {
    filename: string;
    mimeType: string;
    size: number;
    filePath: string; // where it was saved (S3 key here)
    thumbPath: string;
}

export interface ParsedForm {
    fields: Record<string, string>; // metadata
    files: ParsedFile[]; // files
}
