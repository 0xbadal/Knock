import express from 'express'
import cors from 'cors'
import mqtt from 'mqtt'
import { parseCookie } from 'cookie'
import { jwtVerify } from 'jose'
import { v4 as uuidv4 } from 'uuid'
import { RawData, WebSocket, WebSocketServer } from 'ws'
import { createServer } from 'http'
import { authRouter } from '@/api/controller/routes/auth-route.ts'
import { dataRouter } from '@/api/controller/routes/data-route.ts'
import { roomRouter } from '@/api/controller/routes/room-routes'
import { mediaRouter } from '@/api/controller/routes/media-route'
import { jwtSecret } from '@/api/controller/middleware/auth'
import db from '@/api/controller/utils/rooms.ts'
import fsp from 'fs/promises';
import fs from 'fs'
import path from 'path'
import { uploadFileInDatabase } from './db/fileUpload'

const app = express()
const port = process.env.PORT || 3000
const BROKER = process.env.BROKER || "127.0.0.1"
const BROKER_PORT = process.env.BROKER_PORT || 1883

// Browsers send Origin on the WS handshake; anything not listed is turned away
// before we even look at the cookie.
const WS_ORIGINS = (process.env.WS_ORIGINS ??
    "http://localhost:3001,http://127.0.0.1:3001")
    .split(',').map((s) => s.trim()).filter(Boolean)

const httpServer = createServer(app)

// noServer, not `{ server }`: with `{ server }` ws accepts every upgrade itself
// and never emits 'upgrade', so a listener there would never run.
const wss = new WebSocketServer({ noServer: true })

// Attach to app.locals so routes can reach it
app.locals.wss = wss;

app.use(cors({
    origin: ["http://localhost:3001", "http://127.0.0.1:3001"],
    credentials: true,
}))
app.use(express.json())

const mqttClient = mqtt.connect(`mqtt://${BROKER}:${BROKER_PORT}`, {
    clientId: `web-bridge-${Date.now()}`,
    keepalive: 60,
    connectTimeout: 30000,
    reconnectPeriod: 5000,
    clean: true,
});

type SocketInfo = { fromUsername: string, fromUserId: string, toUserId: string, roomId: string, statusTopic: string }

// Everything a client may send us. Kept loose on purpose each handler
// validates the fields it actually needs.
type WsMessage = {
    type?: string
    text?: string
    file: FileList | File[]
    record?: FormData
    toUserId?: string
    roomId?: string
    name?: string
    beforeSeq?: number
    lastSeq?: number
}

// What we publish to the broker and read back.
type MqttPayload = {
    id?: string
    from?: string
    text?: string
    file: FileList | File[]
    seq?: number
    timestamp?: number
    status?: string
}

type FileUpload = {
    name: string;
    size: number;
    type: string;
    stream: fs.WriteStream;
    received: number;
}

interface FileMeta {
    name: string;
    size: number;
    mimeType: string;
    lastModified: number;
}

// Per-connection state to pair metadata with the following binary frame
let pendingMeta: { name: string; size: number; mimeType: string; lastModified: number } | null = null;

const clients = new Map<WebSocket, SocketInfo>()
// Identity is established while upgrading, before 'connection' fires.
const userIdBySocket = new WeakMap<WebSocket, string>()
// File upload chunk functionality 
const uploads = new Map<WebSocket, FileUpload>()

// The bridge shares one MQTT connection across every websocket client, so a
// roomId is subscribed once and reference-counted: every socket in the roomId
// receives its messages, and the subscription survives until the last one leaves.
const roomIdSubs = new Map<string, number>()

function acquireRoom(roomId: string) {
    const count = roomIdSubs.get(roomId) ?? 0
    if (count === 0) {
        mqttClient.subscribe(`chat/${roomId}/+/status`)
        mqttClient.subscribe(`chat/${roomId}/+/receive`)
    }
    roomIdSubs.set(roomId, count + 1)
}

function releaseRoom(roomId: string) {
    const count = roomIdSubs.get(roomId) ?? 0
    if (count > 1) {
        roomIdSubs.set(roomId, count - 1)
        return
    }
    roomIdSubs.delete(roomId)
    if (count === 1) {
        mqttClient.unsubscribe(`chat/${roomId}/+/status`)
        mqttClient.unsubscribe(`chat/${roomId}/+/receive`)
    }
}

function broadcastToRoom(roomId: string, payload: unknown) {
    const data = JSON.stringify(payload);
    wss.clients.forEach((client) => {
        const info = clients.get(client);
        if (!info || info.roomId !== roomId || client.readyState !== WebSocket.OPEN) return;
        client.send(data);
    });
}

function findSocketByUserId(toUserId: string) {
    for (const [socket, info] of clients) {
        if (info.fromUserId === toUserId && socket.readyState === WebSocket.OPEN) {
            return socket;
        }
    }
    return null;
}

function sendError(ws: WebSocket, message: string) {
    ws.send(JSON.stringify({ type: 'error', message }))
}

mqttClient.on('connect', () => {
    console.log('Connected to MQTT broker')
})

mqttClient.on('error', (err) => {
    console.error('MQTT error:', err.message)
})

mqttClient.on('offline', () => {
    console.log('offline...');
});

// --- Authentication -------------------------------------------------------
/**
 * Login sets an HttpOnly `token` cookie (auth-route.ts). The browser replays it
 * on the WS handshake on its own, so client JS never has to read it and we do
 * not need a ?token= query param. 
 */
httpServer.on('upgrade', async (request, socket, head) => {
    const reject = (status: number, reason: string) => {
        if (socket.destroyed) return
        socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\n\r\n`)
        socket.destroy()
    }

    const origin = request.headers.origin
    if (origin && !WS_ORIGINS.includes(origin)) {
        console.warn(`WS upgrade rejected: bad origin ${origin}`)
        return reject(403, 'Forbidden')
    }

    const cookies = parseCookie(request.headers.cookie ?? '')
    if (!cookies.token) {
        return reject(401, 'Unauthorized')
    }

    try {
        // Same secret auth.ts signs with, so a cookie from /login verifies here.
        const { payload } = await jwtVerify(cookies.token, jwtSecret, {
            algorithms: ['HS256'],
        })
        const userId = payload.sub
        if (!userId) throw new Error('Token has no subject')

        wss.handleUpgrade(request, socket, head, (ws) => {
            userIdBySocket.set(ws, userId)
            wss.emit('connection', ws, request)
        })
    } catch (err) {
        console.error('WS upgrade rejected:', err instanceof Error ? err.message : err)
        reject(401, 'Unauthorized')
    }
});

// --- Connections ----------------------------------------------------------
wss.on('connection', (ws) => {
    const fromId = userIdBySocket.get(ws)

    if (!fromId) {
        ws.close(4001, 'Unauthorized')
        return
    }

    const fromUserId: string = fromId;

    // A throw here would become an unhandled rejection (async listener), so
    // every handler failure is caught and reported to that one socket.
    ws.on('message', (raw, isBinary) => {
        handleFileUpload(raw, isBinary).catch((err) => {
            console.error('WS file upload failed:', err.message);
            sendError(ws, 'Something went wrong');
        });
        handleMessage(raw, isBinary).catch((err) => {
            console.error('WS message failed:', err instanceof Error ? err.message : err)
            sendError(ws, 'Something went wrong')
        })
    })

    async function ensureDirExists(dirPath: string) {
        try {
            await fsp.access(dirPath);
        } catch (err: unknown) {
            if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
                await fsp.mkdir(dirPath, { recursive: true });
                console.log('Directory created.');
            } else {
                throw err;
            }
        }
    }

    async function handleFileUpload(raw: RawData, isBinary: boolean) {
        const info = clients.get(ws);
        const upload = uploads.get(ws);
        const dir = 'temp/uploads'
        if (!info) return console.error("Failed to get Socket Info");

        // Handle files such as images, videos, and docs etc from client
        if (!isBinary) {
            const msg = JSON.parse(raw.toString());

            // --- Text frame: parse JSON metadata ---
            switch (msg.type) {
                // --- direct method small files ---
                case 'file': {
                    pendingMeta = {
                        name: msg.name,
                        size: msg.size,
                        mimeType: msg.mimeType,
                        lastModified: msg.lastModified
                    };
                    break
                }

                // --- chunk method for large files ---
                case 'file_start': {
                    // ensure directory exists FIRST
                    ensureDirExists(dir);
                    const filePath = path.join(dir, msg.name);

                    // create the write stream (synchronous)
                    const stream = fs.createWriteStream(filePath, { flags: 'w' });

                    // Catch stream errors so they don't become unhandled rejections
                    stream.on('error', (err) => {
                        console.error(`Stream error for ${upload?.name}:`, err.message);
                        sendError(ws, 'File write failed');
                        uploads.delete(ws);
                    });

                    stream.on('finish', () => console.log(`upload completed for ${upload?.name}.`));

                    const upload: FileUpload = {
                        name: msg.name,
                        size: msg.size,
                        type: msg.mimeType,
                        stream,
                        received: 0,
                    };
                    uploads.set(ws, upload);
                    break;
                }

                case 'file_end': {
                    const upload = uploads.get(ws);
                    if (upload) {
                        upload.stream.end(() => {
                            const filePath = path.join(dir, upload.name);
                            console.log(`Saved: ${upload.name} (${upload.received} bytes)`);
                            uploadFileInDatabase(
                                info.fromUserId,
                                info.toUserId,
                                info.roomId,
                                upload.name,
                                filePath,
                                upload.size,
                                upload.type
                            );
                        });
                        uploads.delete(ws);
                    }
                    break;
                }
            }
        } else {
            // --- Binary frame: this is the file content ---
            // Handle file upload below 1 MB case
            if (pendingMeta) {
                const fileName = pendingMeta.name;   // "photo.jpg"
                const fileSize = pendingMeta.size;   // 123456
                const fileType = pendingMeta.mimeType;    // type of file e.g. image, video, docs, pdf etc.

                // create directory if it doesn't exist
                ensureDirExists(dir);
                const filePath = path.join(dir, pendingMeta.name);

                // save to disk
                try {
                    fsp.writeFile(filePath, raw); // raw is already a Buffer
                    console.log(`Received file: ${fileName} (${fileSize} bytes)`);
                } catch (err) {
                    console.error('Write failed:', err);
                }

                // save the file into databse
                uploadFileInDatabase(
                    info.fromUserId,
                    info.toUserId,
                    info.roomId,
                    fileName,
                    filePath,
                    fileSize,
                    fileType
                );

                pendingMeta = null; // reset
                return
            } else if (upload) {
                // Handle file upload between 1 MB to 100 MB with binary chunk method.
                const buffer = raw as Buffer;
                ensureDirExists(dir)

                // Guard: skip if stream is already closed/destroyed
                if (!upload.stream.writable) {
                    console.warn('Stream no longer writable, dropping chunk');
                    uploads.delete(ws);
                    return;
                }

                upload.received += buffer.length;
                upload.stream.write(buffer);
                console.log(`${upload.name}: ${upload.received}/${upload.size} bytes`);
                return
            } else {
                // Unexpected binary frame with no prior metadata
                console.warn('Received binary frame without metadata');
            }
        }
    }

    async function handleMessage(raw: RawData, isBinary: boolean) {
        if (!isBinary) {
            let msg: WsMessage
            msg = JSON.parse(raw.toString())

            if (msg.type === 'join') {
                let room: string;
                console.log("connection established");

                if (msg.toUserId) {
                    // DM: derive from the pair (O(1), no DB)
                    room = db.getDirectRoomId(fromUserId, msg.toUserId);
                    console.log("toUserId", room);
                } else if (msg.roomId) {
                    // Group: trust the ID, validate membership
                    room = msg.roomId;
                } else if (fromUserId === msg.toUserId) {
                    // DM: self room, personal room of user
                    room = db.getPersonalRoomId(fromUserId);
                    console.log("fromUserId", room);
                } else {
                    sendError(ws, 'Missing room identifier');
                    return;
                }

                // Validate the user is actually in this room
                if (!(await db.isUserInRoom(room, fromUserId))) {
                    sendError(ws, 'Not authorized for this room');
                    return;
                }

                const userDetails = await db.getUserDetails(fromUserId)
                const fromUsername = userDetails.username;

                // Room membership comes from the verified token, never the client.
                if (!(await db.isUserInRoom(room, fromUserId))) {
                    sendError(ws, 'Not authorized for this room')
                    return
                }

                const existing = clients.get(ws)
                if (existing?.roomId !== room) {
                    if (existing) releaseRoom(existing.roomId)
                    acquireRoom(room)
                }

                const statusTopic = `chat/${room}/${fromUsername}/status`
                mqttClient.publish(statusTopic, JSON.stringify({
                    status: "Online",
                    timestamp: Math.floor(Date.now() / 1000),
                }), { qos: 1, retain: true })

                const toUserId: string = msg.toUserId ?? "Unknown";
                clients.set(ws, { fromUsername: fromUsername, roomId: room, fromUserId, toUserId, statusTopic })

                ws.send(JSON.stringify({ type: 'status', user: fromUsername, status: 'Online' }))

                for (const [socket, info] of clients) {
                    if (socket === ws || info.fromUserId === fromUserId, info.toUserId === toUserId) continue
                    socket.send(JSON.stringify({ type: 'user-joined', fromUserId, username: fromUsername }))
                }
                return
            }

            // Everything below requires a successful join first.
            const info = clients.get(ws)
            if (!info) return

            if (msg.type === 'message') {
                const { text } = msg
                const room = info.roomId
                console.log("reached message realm")
                if (!(await db.isUserInRoom(room, fromUserId))) {
                    sendError(ws, 'Not in room')
                    return
                }

                // Handle text (UTF-8) data, received from client
                if (text) {
                    console.log("Entered text message area")
                    await handleTextMessage(ws, msg).catch((err) => {
                        console.error('WS message failed:', err.message);
                        sendError(ws, 'Something went wrong');
                    });
                }

                return
            }

            if (msg.type === 'history') {
                const limit = 50
                const beforeSeq = Number(msg.beforeSeq)
                const lastSeq = Number(msg.lastSeq ?? 0)

                // Older page: walk backwards from the oldest message the client
                // already has (scroll-to-top pagination).
                if (Number.isFinite(beforeSeq) && beforeSeq > 0) {
                    const page = await db.getMessagesBefore(info.roomId, beforeSeq, limit)
                    ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
                    return
                }

                // Forward backfill from a known seq (reconnect / gap fill).
                if (Number.isFinite(lastSeq) && lastSeq > 0) {
                    const messages = await db.getMessagesAfter(info.roomId, lastSeq)
                    ws.send(JSON.stringify({ type: 'history', messages, hasMore: messages.length >= limit }))
                    return
                }

                // No cursor: open on the newest page, not the oldest one.
                const page = await db.getMessagesBefore(info.roomId, undefined, limit)
                ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
                return
            }

            if (msg.type === 'create-group') {
                await db.createGroupRoom(fromUserId, String(msg.name ?? ''))
                ws.send(JSON.stringify({ type: 'group-created' }))
                return
            }

            if (msg.type === 'add-member') {
                const { toUserId } = msg
                const room = info.roomId
                if (!toUserId || !(await db.isUserInRoom(room, fromUserId))) {
                    sendError(ws, 'Not in room')
                    return
                }

                try {
                    await db.addGroupMember(room, toUserId)
                } catch (e) {
                    sendError(ws, e instanceof Error ? e.message : 'Could not add member')
                    return
                }

                broadcastToRoom(room, { type: 'member-added', userId: toUserId })

                const targetSocket = findSocketByUserId(toUserId)
                if (targetSocket) {
                    targetSocket.send(JSON.stringify({ type: 'invited', invitedBy: fromUserId }))
                }
                return
            }

            if (msg.type === 'remove-member') {
                const { toUserId } = msg
                const room = info.roomId
                if (!toUserId || !(await db.isUserInRoom(room, fromUserId))) {
                    sendError(ws, 'Not in room')
                    return
                }

                try {
                    await db.removeGroupMember(room, toUserId)
                } catch (e) {
                    sendError(ws, e instanceof Error ? e.message : 'Could not remove member')
                    return
                }

                broadcastToRoom(room, { type: 'member-removed', userId: toUserId })

                const targetSocket = findSocketByUserId(toUserId)
                if (targetSocket && clients.get(targetSocket)?.roomId === room) {
                    targetSocket.send(JSON.stringify({ type: 'kicked' }))
                }
            }
        }
    }

    async function handleTextMessage(ws: WebSocket, msg: WsMessage) {
        const info = clients.get(ws)
        if (!info) return

        const { text } = msg
        if (typeof text !== 'string' || !text.trim()) return

        const room = info.roomId
        const id = uuidv4()
        const seq = await db.nextSeqForRoom(room)
        const timestamp = Date.now()

        // Persist first: if MQTT is down the message still exists for backfill.
        await db.insertMessage({ id, roomId: room, fromId: fromUserId, toId: info.toUserId, text, seq, timestamp: new Date(timestamp) })

        // Publish under the wildcard the room subscribed to (chat/<room>/+/receive)
        // so the broker echoes it back to every socket in the room, us included.
        mqttClient.publish(`chat/${room}/${info.fromUsername}/receive`, JSON.stringify({
            id,
            from: fromUserId,
            text,
            seq,
            timestamp,
        }), { qos: 1 })
        return
    }

    ws.on('close', () => {
        const info = clients.get(ws);
        if (!info) return;

        mqttClient.publish(info.statusTopic, JSON.stringify({
            status: "Offline",
            timestamp: Math.floor(Date.now() / 1000),
        }), { qos: 1, retain: true });

        releaseRoom(info.roomId)

        for (const [socket, other] of clients) {
            if (socket !== ws && other.roomId === info.roomId) {
                socket.send(JSON.stringify({ type: 'user-left', userId: info.fromUserId }))
            }
        }

        const upload = uploads.get(ws);
        if (upload) {
            upload.stream.destroy();
            uploads.delete(ws);
            // Optionally delete the partial file
            fsp.unlink(path.join('temp/uploads', upload.name)).catch(() => { });
        }

        userIdBySocket.delete(ws);
        clients.delete(ws);
    });
});

// --- MQTT -> WebSocket ----------------------------------------------------
mqttClient.on('message', (topic, payload) => {
    const parts = topic.split('/')
    const roomId = parts[1]
    if (!roomId) return

    let msg: MqttPayload
    try {
        msg = JSON.parse(payload.toString())
    } catch {
        return
    }

    if (topic.endsWith('/receive')) {
        // Fan out to every socket in the room, INCLUDING the sender. The client
        // dedupes on seq, so echoing back to us is what confirms the message.
        broadcastToRoom(roomId, {
            type: 'message',
            id: msg.id,
            from: msg.from,
            text: msg.text,
            seq: msg.seq,
            timestamp: msg.timestamp,
        })
        return
    }

    if (topic.endsWith('/status')) {
        // Retained presence: replayed by the broker whenever a room is subscribed.
        broadcastToRoom(roomId, {
            type: 'status',
            user: parts[2],
            status: msg.status,
        })
    }
});

app.use(authRouter);
app.use(dataRouter);
app.use(roomRouter);
app.use(mediaRouter);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err); // full detail stays server-side
    res.status(500).json({ error: "Something went wrong, please try again" });
});

httpServer.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});
