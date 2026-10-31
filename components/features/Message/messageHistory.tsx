import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar"
import {
    Bubble,
    BubbleContent,
    BubbleGroup,
    BubbleReactions,
} from "@/components/ui/bubble"
import { Marker, MarkerContent } from "@/components/ui/marker"
import {
    Message,
    MessageAvatar,
    MessageContent,
    MessageFooter,
} from "@/components/ui/message"
import { useMessages } from '@/app/api/_providers/message-provider';
import { MessageContext, UserInfo } from "../../types/interfaces";

type MessageHistoryProps = {
    user: UserInfo | undefined;
    contactId: string | null;
    mine?: (msg: MessageContext) => boolean;
}

export default function MessageHistory({ user, contactId = null }: MessageHistoryProps) {
    const { loading, loadingMore, error, messages: historyMessages, hasMore, loadMore } = useMessages({ toUserId: contactId });

    return (
        <>
            <div className="flex w-full max-w-sm flex-col gap-6 py-12">
                <Message align="end">
                    <MessageAvatar>
                        <Avatar>
                            <AvatarImage src={user?.avatar} alt="@me" />
                            <AvatarFallback>
                                {/* {mine
                                ? user?.username.split(' ')
                                        .map(word => word.charAt(0).toUpperCase())
                                .join('')
                                : msg.from.split(' ')
                                        .map(word => word.charAt(0).toUpperCase())
                                        .join('')} */}
                            </AvatarFallback>
                        </Avatar>
                    </MessageAvatar>
                    <MessageContent>
                        <Bubble>
                            <BubbleContent>
                                {loading &&
                                    historyMessages?.messages.map((msg) =>
                                        <span key={msg.id}>{msg.text}</span>
                                    )
                                }
                            </BubbleContent>
                            {/* For future feature implementation */}
                            {/* <MessageFooter>Delivered</MessageFooter> */}
                            {/* <BubbleReactions aria-label="Reactions: thumbs up">
                                <span>👍</span>
                            </BubbleReactions> */}
                        </Bubble>
                    </MessageContent>
                </Message>
            </div>
        </>
    );
}
