import { Button } from "@/components/ui/button"
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer"
import { ChevronLeft, Images } from "lucide-react";
import { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { TabBar } from "./tabBar"
import { useContactMediaData } from "../handler/media-handler";

type MediaViewerProps = {
    isMobile: boolean;
    swipeDirection: SwipeDirection;
    open: boolean;
    onOpenChange: Dispatch<SetStateAction<boolean>>;
}

type SwipeDirection = "left" | "right" | "up" | "down";
const tabs = ["Media", "Links", "Docs"] as const;
type Tab = (typeof tabs)[number];

/**
 * @dev This viewer is used to render, media files such as images, videos, and docs.
 * @dev This is being used inside navbarContactInfo function "media, link, and docs" button.
 */
export function MediaViewer({ open, onOpenChange, isMobile, swipeDirection }: MediaViewerProps) {
    const [active, setActive] = useState<Tab>("Media");
    const { error, userContactMediaData } = useContactMediaData();
    
    return (
        <Drawer open={open} onOpenChange={onOpenChange} swipeDirection={swipeDirection}>
            <DrawerTrigger render={
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close contact info"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                    <Images />
                </Button>
            } />
            <DrawerContent className="max-md:w-full max-md:max-w-full">
                <DrawerHeader className="flex flex-row items-center gap-1 px-3 py-2">
                    <DrawerClose
                        render={
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Close contact info"
                                className="shrink-0 text-muted-foreground hover:text-foreground"
                            >
                                <ChevronLeft />
                            </Button>
                        }
                    />
                    <div className="flex flex-col">
                        <DrawerTitle>Media, links, and docs</DrawerTitle>
                        <DrawerDescription>View the world of memories</DrawerDescription>
                    </div>
                </DrawerHeader>

                {/* Tab bar (pass active + setActive) */}
                <TabBar active={active} onTabChange={setActive} />

                {/* Content area */}
                <div className="flex-1 overflow-y-auto px-4 py-3">
                    <div className={active === "Media" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* media */}
                        {mediaData
                            ? "hello"
                            : <div className="flex flex-col items-center pb-12">
                                <p className="text-2xl">No Media</p>
                                <p className="italic">Media shared in this chat appear here</p>
                            </div>
                        }
                    </div>
                    <div className={active === "Links" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* links */}
                        {linkData
                            ? "link data shows here"
                            : <div className="flex flex-col items-center pb-12">
                                <p className="text-2xl">No Links</p>
                                <p className="italic">Links shared in this chat appear here</p>
                            </div>
                        }
                    </div>
                    <div className={active === "Docs" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* docs */}
                        {docsData
                            ? "docs data shows here"
                            : <div className="flex flex-col items-center pb-12">
                                <p className="text-2xl">No Docs</p>
                                <p className="italic">Docs shared in this chat appear here</p>
                            </div>
                        }
                    </div>
                </div>
            </DrawerContent>
        </Drawer>
    );
}
