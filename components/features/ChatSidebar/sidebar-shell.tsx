import React, { useEffect, useState } from 'react'
import { useUser } from '@/app/api/_providers/user-provider'
import { useChat } from '@/app/api/_providers/chat-provider'
import { MessageSidebar } from './messageSidebar'
import { useSidebar } from '@/components/ui/sidebar'
import { NavItem } from '@/components/types/interfaces'
import { sidebarIcons } from '@/components/types/icons'
import { useSidebarDataProvider } from '@/app/api/_providers/sidebar-provider'
import { InternetConnectivity } from './sidbearConnection'

export function SidebarShell() {
    const { data: userData } = useUser()
    const { setOpen } = useSidebar();
    const { selectedContact, setSelectedContact, messages, sendMessage, connection, loadMore, loadingMore } = useChat()
    const { loading: sidebarLoading, error: SidebarError, data: userSidebarData, refresh } = useSidebarDataProvider();
    const [activeItem, setActiveItem] = React.useState<NavItem>(sidebarIcons.navMain[0]);
    // Shows whether other users has open connection
    const status = connection ? "Online" : "Offline"
    // Shows user connection (internet) state
    const [isConnected, setIsConnected] = useState(true);
    const [mounted, setMounted] = useState(false);

    // Check internet connectivity
    useEffect(() => {
        setIsConnected(navigator.onLine);
        setMounted(true)

        const updateStatus = () => setIsConnected(navigator.onLine);

        window.addEventListener('offline', updateStatus);
        window.addEventListener('online', updateStatus);

        return () => {
            window.removeEventListener('offline', updateStatus);
            window.removeEventListener('online', updateStatus);
        };
    }, []);

    if (!mounted) return null; // render nothing until client is ready

    return (
        <>
            <MessageSidebar
                selectedContact={selectedContact}
                onSelectContact={setSelectedContact}
                userData={userData}
                userSidebarData={userSidebarData}
                sidebarLoading={sidebarLoading}
                activeItem={activeItem}
                setActiveItem={setActiveItem}
                setOpen={setOpen}
                status={status}
                isConnected={isConnected}
            />
        </>
    )
}
