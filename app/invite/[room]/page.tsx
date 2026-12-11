"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CheckIcon, XIcon, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { useJoinRoom } from "@/app/api/_handlers/auth-handlers"

export default function InvitePage() {
    const params = useParams<{ room: string }>()
    const token = typeof params?.room === "string" ? params.room : ""
    const { error, handleJoinRoom } = useJoinRoom()
    const [status, setStatus] = React.useState<"joining" | "joined" | "failed">("joining")
    const startedRef = React.useRef(false)

    React.useEffect(() => {
        if (!token || startedRef.current) return
        startedRef.current = true

        handleJoinRoom(token)
            .then((res) => setStatus(res ? "joined" : "failed"))
            .catch(() => setStatus("failed"))
    }, [token, handleJoinRoom]);

    return (
        <div className="flex min-h-svh items-center justify-center bg-background p-6">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        {status === "joined" && <CheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />}
                        {status === "failed" && <XIcon className="size-4 text-destructive" />}
                        {status === "joining" && <Loader2Icon className="size-4 animate-spin" />}
                        {status === "joined" && "Invite accepted"}
                        {status === "failed" && "Invite not accepted"}
                        {status === "joining" && "Joining room"}
                    </CardTitle>
                    <CardDescription>
                        {status === "joined" && "You are now in the chat room, open the chat to start talking."}
                        {status === "failed" && (error ?? "Could not join this room.")}
                        {status === "joining" && "Checking your invite link…"}
                    </CardDescription>
                </CardHeader>

                {status === "joined" && (
                    <CardContent className="text-muted-foreground">
                        Invite <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{token.slice(0, 8)}…</code>
                    </CardContent>
                )}

                <CardFooter className="gap-2">
                    <Button render={<Link href="/chat" />}>Open chat</Button>
                    <Button variant="outline" render={<Link href="/" />}>Go home</Button>
                </CardFooter>
            </Card>
        </div>
    )
}
