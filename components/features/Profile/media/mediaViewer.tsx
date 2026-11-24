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
import { ChevronLeft, Images, Video } from "lucide-react";
import { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import { TabBar } from "./tabBar"
import { useContactMediaData } from "../../../../app/api/_providers/media-provider";
import Image from "next/image";
import ReactPlayer from 'react-player';
import img from '@/public/evilrabbit.png'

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
    // const { error, userContactMediaData } = useContactMediaData();
    const [mediaData, setMediaData] = useState({
        mediaFiles: null,
        LinkFiles: null,
        DocsFiles: null
    });

    const handleMediaFileChange = (e) => {
        const file = e.target.files[0]
        setMediaData((prevData) => ({
            ...prevData,
            mediaFiles: file,
        }))
    }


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
                <div className="flex-1 overflow-y-auto px-4 py-3 relative">
                    <div className={active === "Media" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* media */}
                        {/* <Image src={image} alt="B" width={150} height={150}/> */}
                        {!mediaData.mediaFiles
                            ?
                            <div>
                                <p className="pb-4">
                                    {"createdAt: today"}
                                </p>
                                <div className="flex flex-wrap absolute top-0 left-4 gap-2 p-2">
                                    <Image src={img} alt="B" width={100} height={100} />
                                    <div key={i} className="w-[100px] h-[100px] overflow-hidden">
                                        <ReactPlayer url={file.url} controls width="100%" height="100%" />
                                    </div>
                                    {mediaData.mediaFiles === 'image' &&
                                        <Image src={mediaData.mediaFiles} alt="B" width={100} height={100} />}
                                    {mediaData.mediaFiles === 'video' &&
                                        <ReactPlayer oEmbedUrl={mediaData.mediaFiles ?? ""} controls />}
                                </div>
                                {/* <div> {mediaData.mediaFiles} </div> */}
                            </div>
                            : <div className="flex flex-col items-center pb-12">
                                <p className="text-2xl">No Media</p>
                                <p className="italic">Media shared in this chat appear here</p>
                            </div>
                        }
                    </div>
                    <div className={active === "Links" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* links */}
                        {mediaData.LinkFiles
                            ? <div> {mediaData.LinkFiles} </div>
                            : <div className="flex flex-col items-center pb-12">
                                <p className="text-2xl">No Links</p>
                                <p className="italic">Links shared in this chat appear here</p>
                            </div>
                        }
                    </div>
                    <div className={active === "Docs" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {/* docs */}
                        {mediaData.DocsFiles
                            ? <div> {mediaData.DocsFiles} </div>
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
