import { useState } from "react";

interface CopyButtonProps {
  param: string;
  link: string;
}

export function CopyButton({param, link}: CopyButtonProps) {
  const [copy, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  
  const handleCopy = async () => {
    try {
      if (!link) {
        setCopyFailed(true);
        setTimeout(() => setCopyFailed(false), 2000);
        return;
      }
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setCopyFailed(true);
      setTimeout(() => setCopyFailed(false), 2000);
      console.error('Failed to copy link:', err);
    }
  }

  return (
    <div onClick={handleCopy}> {copy ? "Copied!" : copyFailed ? "Copy failed" : param} </div>
  )
}