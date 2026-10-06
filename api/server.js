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

const BROKER = "127.0.0.1"
const BROKER_PORT = 1883

const mqttClient = mqtt.connect(`mqtt://${BROKER}:${BROKER_PORT}`, {
    clientId: `web-bridge-${Date.now()}`,
    keepalive: 60,
    connectTimeout: 30000,
    reconnectPeriod: 5000,
    clean: true,
})

const clients = new Map()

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

            const clientId = `web-${username}-${Date.now()}`
            const statusTopic = `chat/${room}/${username}/status`
            const receiveTopic = `chat/${room}/${username}/receive`
            const statusWildcard = `chat/${room}/+/status`

            mqttClient.subscribe(statusWildcard)
            mqttClient.subscribe(receiveTopic)

            mqttClient.publish(statusTopic, JSON.stringify({
                status: "Online",
                timestamp: Math.floor(Date.now() / 1000),
            }), { qos: 1, retain: true })

            clients.set(ws, { username, room, statusTopic, receiveTopic })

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
            const { statusTopic, username: u } = clientInfo

            mqttClient.publish(statusTopic, JSON.stringify({
                status: "Offline",
                timestamp: Math.floor(Date.now() / 1000),
            }), { qos: 1, retain: true })

            mqttClient.unsubscribe(`${clientInfo.receiveTopic}`)
            mqttClient.unsubscribe(`chat/${clientInfo.room}/+/status`)

            clients.delete(ws)
            console.log(`${u} left`)
        }
    })
})

mqttClient.on('message', (topic, payload) => {
    const msg = JSON.parse(payload.toString())

    if (topic.includes('/status')) {
        const parts = topic.split('/')
        const user = parts[2]
        wss.clients.forEach((client) => {
            if (client.readyState === client.OPEN) {
                client.send(JSON.stringify({ type: 'status', user, status: msg.status, retain: msg.retain }))
            }
        })
    }

    if (topic.includes('/receive')) {
        const parts = topic.split('/')
        const room = parts[1]
        wss.clients.forEach((client) => {
            if (client.readyState === client.OPEN) {
                client.send(JSON.stringify({ type: 'message', from: msg.from, message: msg.message }))
            }
        })
    }
})

app.use(authRouter);
app.use(dataRouter);

httpServer.listen(port, () => {
    console.log(`Server listening on port ${port}`)
})
