"use client"

import { cn } from "cn";
import { useEffect, useRef, useState } from "react";

const tabs = ["Media", "Links", "Docs"] as const;
type Tab = (typeof tabs)[number];

/**
 * 
 * @dev Tab buttons used in media, links, and docs button
 */
export function TabBar({ active, onTabChange }: {
    active: Tab;
    onTabChange: (tab: Tab) => void;
}) {
    const refs = useRef<Record<Tab, HTMLButtonElement | null>>({});
    const [indicator, setIndicator] = useState({ left: 0, width: 0 });

    useEffect(() => {
        const el = refs.current[active];
        if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    }, [active]);

    return (
        <div className="flex-1 px-4 pt-6">
            <div className="relative flex rounded-xl bg-muted/60 p-1">
                {/* Sliding pill */}
                <span
                    className="absolute top-1 bottom-1 rounded-lg bg-background 
                    shadow-sm ring-1 ring-border/50 transition-all duration-300 
                    ease-[cubic-bezier(0.4,0,0.2,1)]"
                    style={{ left: indicator.left, width: indicator.width }}
                    aria-hidden
                />

                {tabs.map((tab) => (
                    <button
                        key={tab}
                        ref={(el) => { refs.current[tab] = el; }}
                        type="button"
                        aria-label={`show-${tab.toLowerCase()}`}
                        aria-selected={active === tab}
                        onClick={() => onTabChange(tab)}
                        className={cn(
                            "relative z-10 flex-1 rounded-lg px-4 py-2 text-sm font-medium",
                            "transition-colors duration-200",
                            active === tab
                                ? "text-foreground"
                                : "text-muted-foreground hover:text-foreground",
                        )}
                    >
                        {tab}
                    </button>
                ))}
            </div>
        </div>
    );
}
