"use client"

import { useRef, useState } from 'react'

export function useInputBox() {
    // text realted fields
    const [text, setText] = useState("");
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

  return { text, setText, textareaRef, fileInputRef }
}
