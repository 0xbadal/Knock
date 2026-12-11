import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyButton } from "@/components/ui/copy-button";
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
}: ShareDialogProps) {

  const open = shareOpen;
  const setOpen = (next: boolean) => {
    if (shareOpen === undefined) onOpenChange(next);
    onOpenChange?.(next);
  };

  const trigger = (
    <Link onClick={(e) => { e.preventDefault(); setOpen(true); }} href="#" className="group relative inline-block text-primary hover:text-primary/80 transition-colors">
      Invite
      <span className="absolute bottom-0 left-0 h-0.5 w-0 bg-primary transition-all duration-300 group-hover:w-full" />
    </Link>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger && <DialogTrigger nativeButton={false} render={trigger} />}
      <DialogContent className="sm:max-w-100">
        <DialogHeader>
           <DrawerTitle className={`text-foreground ${isMobile && "text-2xl m-4 font-bold text-foreground text-left"}`}>
              Share
            </DrawerTitle>
          <DialogDescription className={`text-muted-foreground ${isMobile && "text-xl m-4 text-muted-foreground text-left"}`}>
            Share this link via
            </DialogDescription>
        </DialogHeader>
        <ShareDialogComponent 
        title={title} 
        url={url} 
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

function ShareDialogComponent({ url, title }: ShareDialogComponentProps) {
  const shareText = encodeURIComponent(title ? `${title}\n${url}` : url);

  const channels = [
    {
      name: "X (Twitter)",
      icon: <SiX className="h-5 w-5" />,
      color: "text-foreground hover:bg-muted",
      href: `https://twitter.com/intent/tweet?text=${shareText}`,
    },
    {
      name: "Facebook",
      icon: <SiFacebook className="h-5 w-5" />,
      color: "text-[#1877F2] hover:bg-muted",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      name: "WhatsApp",
      icon: <SiWhatsapp className="h-5 w-5" />,
      color: "text-[#25D366] hover:bg-muted",
      href: `https://wa.me/?text=${shareText}`,
    },
    {
      name: "Reddit",
      icon: <SiReddit className="h-5 w-5" />,
      color: "text-[#FF4500] hover:bg-muted",
      href: `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title || "")}`,
    },
    {
      name: "Email",
      icon: <SiGmail className="h-5 w-5" />,
      color: "text-foreground hover:bg-muted",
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
            className={`flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card transition-colors duration-200 ${c.color}`}
          >
            {c.icon}
          </a>
        ))}
      </div>

      <div>
        <div className="mb-1 text-sm text-foreground">Page link</div>
        <div className="flex items-center gap-2">
          <Input readOnly value={url} className="text-sm text-muted-foreground" />
          <CopyButton value={url} label="Copy link" copiedLabel="Link copied" />
        </div>
      </div>
    </div>
  );
}
