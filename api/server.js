import express from 'express'
import cors from 'cors'
import mqtt from 'mqtt'
import { WebSocketServer } from 'ws'
import { createServer } from 'http'
import { authRouter } from './controller/routes/auth-route.ts'
import { dataRouter } from './controller/routes/data-route.ts'

const app = express()
const port = process.env.PORT || 3000

app.use(cors({
    origin: ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000", "http://127.0.0.1:3001"],
    credentials: true,
}))
app.use(express.json())

const httpServer = createServer(app)
const wss = new WebSocketServer({ server: httpServer })

const BROKER = process.env.BROKER | "127.0.0.1"
const BROKER_PORT = process.env.BROKER_PORT | 1883

const mqttClient = mqtt.connect(`mqtt://${BROKER}:${BROKER_PORT}`, {
    clientId: `web-bridge-${Date.now()}`,
    keepalive: 60,
    connectTimeout: 30000,
    reconnectPeriod: 5000,
    clean: true,
})

const clients = new Map()

// The bridge shares one MQTT connection across every websocket client, so a
// room is subscribed once and reference-counted: every socket in the room
// receives its messages, and the subscription survives until the last one leaves.
const roomSubs = new Map()

function acquireRoom(room) {
    const count = roomSubs.get(room) ?? 0
    if (count === 0) {
        mqttClient.subscribe(`chat/${room}/+/status`)
        mqttClient.subscribe(`chat/${room}/+/receive`)
    }
    roomSubs.set(room, count + 1)
}

function releaseRoom(room) {
    const count = roomSubs.get(room) ?? 0
    if (count > 1) {
        roomSubs.set(room, count - 1)
        return
    }
    roomSubs.delete(room)
    if (count === 1) {
        mqttClient.unsubscribe(`chat/${room}/+/status`)
        mqttClient.unsubscribe(`chat/${room}/+/receive`)
    }
}

mqttClient.on('connect', () => {
    console.log('Connected to MQTT broker')
})

mqttClient.on('error', (err) => {
    console.error('MQTT error:', err.message)
})

mqttClient.on('SIGINT', () => {
  console.log('Shutting down...');
  server.close(() => mqttClient.exit(0));
});   

wss.on('connection', (ws, req) => {
    let username = null
    let room = null

    ws.on('message', (data) => {
        const msg = JSON.parse(data)

        if (msg.type === 'join') {
            username = msg.username
            room = msg.room
            if (!username || !room) return

            const existing = clients.get(ws)
            if (existing?.room !== room) {
                if (existing) releaseRoom(existing.room)
                acquireRoom(room)
            }

            const statusTopic = `chat/${room}/${username}/status`

            mqttClient.publish(statusTopic, JSON.stringify({
                status: "Online",
                timestamp: Math.floor(Date.now() / 1000),
            }), { qos: 1, retain: true })

            clients.set(ws, { username, room, statusTopic })

            ws.send(JSON.stringify({ type: 'status', user: username, status: 'Online' }))

            console.log(`${username} joined room ${room}`)
        }

        if (msg.type === 'message') {
            const { to, text } = msg
            const clientInfo = clients.get(ws)
            if (!clientInfo) return

            const { room: r, username: u } = clientInfo

            const payload = JSON.stringify({
                id: crypto.randomUUID(),
                from: u,
                to: to,
                message: text,
            })

            const topic = `chat/${r}/${to}/receive`
            mqttClient.publish(topic, payload, { qos: 1 })
        }
    })

    ws.on('close', () => {
        const clientInfo = clients.get(ws)
        if (clientInfo) {
            const { statusTopic, username: u, room: r } = clientInfo

            mqttClient.publish(statusTopic, JSON.stringify({
                status: "Offline",
                timestamp: Math.floor(Date.now() / 1000),
            }), { qos: 1, retain: true })

            releaseRoom(r)

            clients.delete(ws)
            console.log(`${u} left`)
        }
    })
})

mqttClient.on('message', (topic, payload) => {
    const msg = JSON.parse(payload.toString())
    const parts = topic.split('/')
    const room = parts[1]

    if (topic.includes('/status')) {
        const user = parts[2]
        wss.clients.forEach((client) => {
            const info = clients.get(client)
            if (!info || info.room !== room) return
            // this socket already posted its own status on join
            if (info.username === user) return
            if (client.readyState === client.OPEN) {
                client.send(JSON.stringify({ type: 'status', user, status: msg.status, retain: msg.retain }))
            }
        })
    }

    if (topic.includes('/receive')) {
        // the sender already added its own copy locally when it sent the message
        const from = typeof msg.from === 'string' ? msg.from : null
        wss.clients.forEach((client) => {
            const info = clients.get(client)
            if (!info || info.room !== room) return
            if (from && info.username === from) return
            if (client.readyState === client.OPEN) {
                client.send(JSON.stringify({
                    type: 'message',
                    id: msg.id,
                    from: msg.from,
                    to: msg.to,
                    message: msg.message,
                }))
            }
        })
    }
})

app.use(authRouter);
app.use(dataRouter);

httpServer.listen(port, () => {
    console.log(`Server listening on port ${port}`)
})
