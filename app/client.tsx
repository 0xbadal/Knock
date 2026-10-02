"use client"

import { useState, useRef } from 'react'

function Client() {
    const [username, setUsername] = useState("")
    const [roomName, setRoomName] = useState("")
    const [message, setMessage] = useState("")
    const [messages, setMessages] = useState<Message[]>([])
    const [statuses, setStatuses] = useState<Record<string, string>>({})
    const wsRef = useRef<WebSocket | null>(null)
    const connectedRef = useRef(false)

    interface Message {
      from: string,
      text: string
    }

    const connect = () => {
        if (connectedRef.current) return
        const ws = new WebSocket('ws://localhost:3000')
        wsRef.current = ws

        ws.onopen = () => {
            connectedRef.current = true
            if (username && roomName) {
                ws.send(JSON.stringify({ type: 'join', username, room: roomName }))
            }
        }

        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data)
            if (msg.type === 'status') {
                setStatuses(prev => ({ ...prev, [msg.user]: msg.status }))
            }
            if (msg.type === 'message') {
                setMessages(prev => [...prev, { from: msg.from, text: msg.message }])
            }
        }

        ws.onclose = () => {
            connectedRef.current = false
        }

        ws.onerror = () => {
            connectedRef.current = false
        }
    }

    const handleJoin = (e) => {
        e.preventDefault()
        if (!username || !roomName) return
        if (!connectedRef.current) connect()
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'join', username, room: roomName }))
        }
    }

    const handleSend = (e) => {
        e.preventDefault()
        if (!message || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
        wsRef.current.send(JSON.stringify({ type: 'message', to: username, text: message }))
        setMessage("")
    }

    return (
        <>
            <form onSubmit={handleJoin}>
                <input type="text" value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username" />
                <input type="text" value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Enter room name" />
                <button type="submit">Join Room</button>
            </form>

            <div>
                <h3>Online:</h3>
                {Object.entries(statuses).map(([user, status]) => (
                    <p key={user}>{user} is {status}</p>
                ))}
            </div>

            <form onSubmit={handleSend}>
                <input type="text" value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your message..." />
                <button type="submit">Send</button>
            </form>

            <div>
                {messages.map((m, i) => (
                    <p key={i}><strong>{m.from}:</strong> {m.text}</p>
                ))}
            </div>
        </>
    )
}

export default Client
