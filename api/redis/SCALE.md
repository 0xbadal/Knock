

## design a server architecture

Browser clients (WebSocket connections)
     |
Load balancer
     |
WebSocket servers
     |
 -----------------------
 |          |          |
Server 1  Server 2  Server 3
  |         |         |
 -------------------------
  |                    |
Redis (Presence)      MQTT
- Connection         - Event distribution
- tracking,          - Chat events
- online status,     - presence notifications
- expiration
    |                        | 
 -------------------------------
               |
           Database
- Permanent chat history
- and application data

Conceptual separation of responsibilities. Not every operation needs to contact every service.
- For example:

| Operation                                   | Technology |
| ------------------------------------------- | ---------- |
| Alice sends a chat message                  | WebSocket  |
| Save chat history                           | Database   |
| Distribute chat event to other servers      | MQTT       |
| Track Alice's active connections            | Redis      |
| Check whether Alice is online               | Redis      |
| Notify other servers that Alice came online | MQTT       |
| Retrieve older messages                     | Database   |
