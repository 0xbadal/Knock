import express from 'express'
import cors from 'cors'
import path from 'path'
import compression from 'compression'
import { parseCookie } from 'cookie'
import { jwtVerify } from 'jose'
import { WebSocket } from 'ws'
import { v4 as uuidv4 } from 'uuid'
import { createServer } from 'http'

import { authRouter } from '@/api/controller/routes/auth-route.ts'
import { dataRouter } from '@/api/controller/routes/data-route.ts'
import { roomRouter } from '@/api/controller/routes/room-routes'
import { mediaRouter } from '@/api/controller/routes/media-route'
import { jwtSecret, requireAuth } from '@/api/controller/middleware/auth'

import { broadcastToRoom, INSTANCE_ID, mqttClient, sendError, wss } from './webSockets/context'
import { MqttPayload, MessageTypes, SocketVars, userIdBySocket, WsMessage } from './webSockets/interfaces'
import { handleAuthenticate } from './webSockets/auth'
import { handleDisconnect, handleJoin, handleLeave } from './webSockets/connections'
import { handleHistory, handleMarkRead, handleMessage } from './webSockets/messages'
import { handleAddMember, handleCreateGroup, handleRemoveMember } from './webSockets/room'
import { handleGetPresence, handleSubscribe, handleUnsubscribe } from './webSockets/Tracker/presence'
import { handleSetStatus } from './webSockets/Tracker/status'
import { handleHeartbeat, stopHeartbeatChecker } from './webSockets/Tracker/heartbeat'
import { prisma } from './lib/prisma'
import { historyRouter } from './controller/routes/history-route'
import { contactActionsRouter } from './controller/routes/contact-actions-route'

const app = express()
const port = process.env.PORT || 3000

// Browsers send Origin on the WS handshake; anything not listed is turned away
// before we even look at the cookie.
const WS_ORIGINS = (process.env.WS_ORIGINS ??
    "http://localhost:3001,http://127.0.0.1:3001")
    .split(',').map((s) => s.trim()).filter(Boolean)

const httpServer = createServer(app)

app.use(cors({
    origin: WS_ORIGINS,
    credentials: true,
}))
app.use(express.json())
app.use(compression())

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
})

// --- Connections ----------------------------------------------------------
wss.on('connection', (ws) => {
    // Identity was established by the upgrade handler, before 'connection'.
    const userId = userIdBySocket.get(ws)
    if (!userId) {
        ws.close(4001, 'Unauthorized request')
        return
    }

    const sessionId = uuidv4()

    SocketVars.set(ws, {
        sessionId,
        userId,
        isAlive: true,
        subscribedUsers: new Set<string>(),
    })

    // Per-socket dispatch queue (see the 'message' handler below).
    let queue: Promise<void> = Promise.resolve()

    console.log(`New connection: ${sessionId} (user ${userId})`)

    // The cookie is already verified, so presence can be registered right away.
    try {
        handleAuthenticate(ws)
    } catch (err) {
        console.error('Presence registration failed:', err instanceof Error ? err.message : err)
    }

    ws.on('message', (raw, isBinary) => {
        if (isBinary) {
            sendError(ws, 'Binary frames are not supported; upload files over HTTP')
            return
        }

        let msg: WsMessage
        try {
            msg = JSON.parse(raw.toString())
        } catch {
            sendError(ws, 'Invalid JSON format')
            return
        }

        if (!msg || typeof msg.type !== 'string') {
            sendError(ws, 'Missing message type')
            return
        }

        // Frames from one socket are processed in order. `join` is async (DB
        // membership check), so without this a `history` sent right after it
        // could run first and be rejected as "join a room first". Other sockets
        // are unaffected.
        queue = queue
            .then(() => dispatch(ws, msg))
            .catch((err) => {
                console.error(`WS ${msg.type} failed:`, err instanceof Error ? err.message : err)
                sendError(ws, 'Something went wrong')
            })
    })

    ws.on('close', () => {
        handleDisconnect(ws)
    })

    // Pong responses keep the heartbeat from terminating a live connection.
    ws.on('pong', () => {
        const vars = SocketVars.get(ws)
        if (vars) vars.isAlive = true
    })

    ws.on('error', (error) => {
        console.error(`WebSocket error for ${sessionId}:`, error.message)
    })
})

wss.on('error', (err) => {
    console.error('WebSocket server error:', err.message)
})

type Handler = (ws: WebSocket, msg: WsMessage) => void | Promise<void>

const routes: Record<string, Handler> = {
    [MessageTypes.JOIN]: (ws, msg) => handleJoin(ws, msg),
    [MessageTypes.LEAVE]: (ws) => handleLeave(ws),
    [MessageTypes.MESSAGE]: (ws, msg) => handleMessage(ws, msg),
    [MessageTypes.MARK_READ]: (ws, msg) => handleMarkRead(ws, msg),
    [MessageTypes.HISTORY]: (ws, msg) => handleHistory(ws, msg),
    [MessageTypes.REMOVE_MEMBER]: (ws, msg) => handleRemoveMember(ws, msg),
    [MessageTypes.ADD_MEMBER]: (ws, msg) => handleAddMember(ws, msg),
    [MessageTypes.CREATE_GROUP]: (ws, msg) => handleCreateGroup(ws, msg),
    [MessageTypes.AUTHENTICATE]: (ws) => handleAuthenticate(ws),
    [MessageTypes.SET_STATUS]: (ws, msg) => handleSetStatus(ws, msg.status),
    [MessageTypes.HEARTBEAT]: (ws) => handleHeartbeat(ws),
    [MessageTypes.GET_PRESENCE]: (ws, msg) => handleGetPresence(ws, msg.userIds),
    [MessageTypes.SUBSCRIBE]: (ws, msg) => handleSubscribe(ws, msg.userIds),
    [MessageTypes.UNSUBSCRIBE]: (ws, msg) => handleUnsubscribe(ws, msg.userIds),
}

function dispatch(ws: WebSocket, msg: WsMessage) {
    const handler = routes[msg.type]
    if (!handler) {
        sendError(ws, `Unknown message type: ${msg.type}`)
        return
    }
    return handler(ws, msg)
}

// --- MQTT -> WebSocket ----------------------------------------------------
/**
 * Topics are `chat/<roomId>/<userId>/<kind>`, so the segments are read by
 * position instead of a suffix match.
 */
mqttClient.on('message', (topic, payload) => {
    const [, roomId, topicUser, kind] = topic.split('/')
    if (!roomId || !kind) return

    let msg: MqttPayload
    try {
        msg = JSON.parse(payload.toString())
    } catch {
        return
    }

    if (kind === 'receive') {
        // This instance's own publish was already broadcast locally right
        // after commit. Skipping the echo avoids sending every message twice.
        if (msg.origin === INSTANCE_ID) return

        // Fan out to sockets in the room. With several server instances, this
        // is how one instance's message reaches sockets on the others.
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

    if (kind === 'status') {
        // Retained presence: replayed by the broker whenever a room is subscribed.
        broadcastToRoom(roomId, {
            type: 'status',
            user: topicUser,
            status: msg.status,
        })
    }
})

// --- Server setup --------------------------------------------------------

async function startServer() {
    try {
        // Establish database connection before accepting requests
        await prisma.$connect();

        console.log("Database connected successfully");

        httpServer.listen(port, () => {
            console.log(`Server listening on port ${port}`);
        });

    } catch (error) {
        console.error("Database connection failed:", error);
        
process.exit(1);
    }
}

startServer();

// --- HTTP ----------------------------------------------------------------

app.disable("x-powered-by");
// Endpoints that must be reachable before a session exists. Everything else is
// gated by requireAuth, which sets req.userId for the routers below.
const PUBLIC_PATHS = new Set([
    '/api/users/signup',
    '/api/users/login',
    '/api/users/googleAuthSignup',
    '/api/users/otp/status',
    '/api/users/otp/send',
    '/api/users/otp/verify',
    '/api/users/logout',
    '/api/users/forgetPassword',
    '/api/users/resetPassword',
    '/api/users/validateResetLink',
]);

app.use((req, res, next) => {
    const path = req.path.replace(/\/+$/, '') || '/';
    if (PUBLIC_PATHS.has(path)) return next();
    return requireAuth(req, res, next);
});
app.use(authRouter)
app.use(dataRouter)
app.use(roomRouter)
app.use(mediaRouter)
app.use(historyRouter)
app.use(contactActionsRouter)
app.use('/local-s3/uploads', express.static(path.resolve('./local-s3/uploads')))
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err); // full detail stays server-side
    res.status(500).json({ error: "Something went wrong, please try again" });
})

// --- Maintenance ------------------------------------------------------------
app.disable("maintenanceMode");

app.use("/api", (req, res, next) => {
    if (app.enabled("maintenanceMode")) {
        res.status(503).json({
            error: "Server under maintenance"
        });

        return;
    }

    next();
});

// --- Shutdown ------------------------------------------------------------
let shuttingDown = false

function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return
    shuttingDown = true
    console.log(`${signal} received, shutting down`)

    for (const client of wss.clients) client.close(1001, 'Server shutting down')

    stopHeartbeatChecker()
    wss.close()
    mqttClient.end(true)
    httpServer.close(() => process.exit(0))

    // Never hang forever on a stuck socket.
    setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
