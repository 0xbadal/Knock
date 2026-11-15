import { Dispatch, SetStateAction } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Check } from "lucide-react";
import { SiX, SiFacebook, SiWhatsapp, SiReddit, SiGmail } from '@icons-pack/react-simple-icons';
import Link from "next/link";
import { DrawerFooter, DrawerTitle, DrawerClose } from "@/components/ui/drawer";
import { ShareDialogComponentProps, ShareDialogProps } from "../interfaces";

export function ShareDialog({
  url,
  title,
  shareOpen,
  onOpenChange,
  showTrigger = true,
  isMobile,
  copied,
  setCopied,
}: ShareDialogProps) {

  const open = shareOpen;
  const setOpen = (next: boolean) => {
    if (shareOpen === undefined) onOpenChange(next);
    onOpenChange?.(next);
  };

  const trigger = (
    <Link onClick={(e) => { e.preventDefault(); setOpen(true); }} href="#" className="group relative inline-block text-blue-600 hover:text-blue-800 transition-colors">
      Invite
      <span className="absolute bottom-0 left-0 h-0.5 w-0 bg-blue-600 transition-all duration-300 group-hover:w-full" />
    </Link>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger && <DialogTrigger nativeButton={false} render={trigger} />}
      <DialogContent className="sm:max-w-100">
        <DialogHeader>
           <DrawerTitle className={`text-black ${isMobile && "text-2xl m-4 font-bold text-black text-left"}`}>
              Share
            </DrawerTitle>
          <DialogDescription className={`text-black ${isMobile && "text-xl m-4 text-black text-left"}`}>
            Share this link via
            </DialogDescription>
        </DialogHeader>
        <ShareDialogComponent 
        title={title} 
        url={url} 
        copied={copied}
        setCopied={setCopied}
        />
        <DrawerFooter>
          {isMobile &&
            <DrawerClose className="m-2" render={<Button>Close</Button>} />
          }
        </DrawerFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShareDialogComponent({ url, title, copied, setCopied }: ShareDialogComponentProps) {
  const shareText = encodeURIComponent(title ? `${title}\n${url}` : url);

  const copy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const channels = [
    {
      name: "X (Twitter)",
      icon: <SiX className="h-5 w-5" />,
      color: "text-black hover:bg-black/5",
      href: `https://twitter.com/intent/tweet?text=${shareText}`,
    },
    {
      name: "Facebook",
      icon: <SiFacebook className="h-5 w-5" />,
      color: "text-[#1877F2] hover:bg-blue-50",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      name: "WhatsApp",
      icon: <SiWhatsapp className="h-5 w-5" />,
      color: "text-[#25D366] hover:bg-green-50",
      href: `https://wa.me/?text=${shareText}`,
    },
    {
      name: "Reddit",
      icon: <SiReddit className="h-5 w-5" />,
      color: "text-[#FF4500] hover:bg-orange-50",
      href: `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title || "")}`,
    },
    {
      name: "Email",
      icon: <SiGmail className="h-5 w-5" />,
      color: "text-gray-700 hover:bg-gray-100",
      href: `mailto:?subject=${encodeURIComponent(title || "Check this out")}&body=${shareText}`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-2 py-2">
        {channels.map((c) => (
          <a
            key={c.name}
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.name}
            title={c.name}
            className={`flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white transition-colors ${c.color}`}
          >
            {c.icon}
          </a>
        ))}
      </div>

      <div>
        <div className="mb-1 text-sm text-black">Page link</div>
        <div className="flex items-center gap-2">
          <Input readOnly value={url} className="text-sm text-muted-foreground" />

          {/* group + relative now wraps ONLY the button */}
          <div className="group relative">
            <Button variant="ghost" size="icon" onClick={copy}>
              {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
            </Button>

            <div className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-gray-900 px-3 py-1.5 text-xs text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              Copy
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
