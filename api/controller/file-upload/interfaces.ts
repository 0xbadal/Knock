export interface ParsedFile {
    fieldname: string;
    filename: string;
    captionText: string; // text message (caption) send along with file 
    mimeType: string;
    size: number;
    path: string; // where it was saved (S3 key here)
}

export interface ParsedForm {
    fields: Record<string, string>; // metadata
    files: ParsedFile[]; // files
}
