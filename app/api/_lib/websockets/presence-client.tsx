interface PresenceOptions {
  heartbeatInterval?: number;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

export interface Presence {
  userId: string;
  status: string;
  [key: string]: unknown;
}

interface PresenceMessage {
  type: string;
  presence?: Presence;
  presences?: Presence[];
  message?: string;
  [key: string]: unknown;
}

/**
 * @dev Real-time user presence tracking (e.g., who's online, typing, away).
 * It connects to a presence server, authenticates, maintains the connection via heartbeats,
 * auto-reconnects on failure, and lets the app subscribe to presence updates for specific users.
 */
export class PresenceClient {
  private serverUrl: string;
  private options: Required<PresenceOptions>;
  private ws: WebSocket | null = null;
  private userId: string | null = null;
  private token: string | null = null;
  private isAuthenticated = false;
  private reconnectAttempts = 0;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private subscribedUsers: Set<string> = new Set();

  // Event handlers
  onPresenceUpdate: ((presence: Presence) => void) | null = null;
  onConnectionChange: ((state: 'connected' | 'disconnected') => void) | null = null;
  onError: ((error: Error | Event) => void) | null = null;

  constructor(serverUrl: string, options: PresenceOptions = {}) {
    this.serverUrl = serverUrl;
    this.options = {
      heartbeatInterval: options.heartbeatInterval ?? 25000,
      reconnectInterval: options.reconnectInterval ?? 3000,
      maxReconnectAttempts: options.maxReconnectAttempts ?? 10,
    };
  }

    // Connect to the presence server
    connect(userId: string, token: string) {
        this.userId = userId;
        this.token = token;

        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.serverUrl);

                this.ws.onopen = () => {
                    console.log('WebSocket connected');
                    this.reconnectAttempts = 0;
                    this.authenticate();

                    if (this.onConnectionChange) {
                        this.onConnectionChange('connected');
                    }
                };

                this.ws.onmessage = (event) => {
                    const message = JSON.parse(event.data);
                    this.handleMessage(message, resolve, reject);
                };

                this.ws.onclose = () => {
                    console.log('WebSocket disconnected');
                    this.isAuthenticated = false;
                    this.stopHeartbeat();

                    if (this.onConnectionChange) {
                        this.onConnectionChange('disconnected');
                    }

                    this.attemptReconnect();
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);

                    if (this.onError) {
                        this.onError(error);
                    }
                };
            } catch (error) {
                reject(error);
            }
        });
    }

    // Send authentication message
    authenticate() {
        this.send({
            type: 'authenticate',
            userId: this.userId,
            token: this.token
        });
    }

    // Handle incoming messages
    handleMessage(message: PresenceMessage, resolveConnect: (presence?: Presence) => void, rejectConnect: (error?: Error) => void) {
        switch (message.type) {
            case 'authenticated':
                this.isAuthenticated = true;
                this.startHeartbeat();

                // Resubscribe to previously subscribed users
                if (this.subscribedUsers.size > 0) {
                    this.subscribe(Array.from(this.subscribedUsers));
                }

                if (resolveConnect) {
                    resolveConnect(message.presence);
                }
                break;

            case 'presence_update':
              if (this.onPresenceUpdate && message.presence) {
                    this.onPresenceUpdate(message.presence);
                }
                break;

            case 'presence_list':
             if (this.onPresenceUpdate && message.presence) {
                message.presences?.forEach(presence => {
                    if (this.onPresenceUpdate) {
                        this.onPresenceUpdate(presence);
                    }
                });
            }
                break;

            case 'error':
                console.error('Server error:', message.message);

                if (this.onError) {
                    this.onError(new Error(message.message));
                }

                if (rejectConnect && !this.isAuthenticated) {
                    rejectConnect(new Error(message.message));
                }
                break;

            case 'heartbeat_ack':
                // Heartbeat acknowledged
                break;
        }
    }

    // Send message to server
    send(message: PresenceMessage) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        }
    }

    // Set user status
    setStatus(status: Presence) {
        this.send({
            type: 'set_status',
            status: status
        });
    }

    // Subscribe to presence updates for users
    subscribe(userIds: string[]): void {
        userIds.forEach(id => this.subscribedUsers.add(id));

        this.send({
            type: 'subscribe',
            userIds: userIds
        });
    }

    // Unsubscribe from presence updates
    unsubscribe(userIds: string[]): void {
        userIds.forEach(id => this.subscribedUsers.delete(id));

        this.send({
            type: 'unsubscribe',
            userIds: userIds
        });
    }

    // Get presence for specific users
    getPresence(userIds: string[]): void {
        this.send({
            type: 'get_presence',
            userIds: userIds
        });
    }

    // Start heartbeat timer
    startHeartbeat() {
        this.stopHeartbeat();

        this.heartbeatTimer = setInterval(() => {
            this.send({ type: 'heartbeat' });
        }, this.options.heartbeatInterval);
    }

    // Stop heartbeat timer
    stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    }

    // Attempt to reconnect
    attemptReconnect() {
        if (this.reconnectAttempts >= this.options.maxReconnectAttempts) {
            console.error('Max reconnection attempts reached');
            return;
        }

        this.reconnectAttempts++;

        console.log(`Reconnecting in ${this.options.reconnectInterval}ms (attempt ${this.reconnectAttempts})`);

        setTimeout(() => {
            if (this.userId && this.token) {
                this.connect(this.userId, this.token);
            }
        }, this.options.reconnectInterval);
    }

    // Disconnect from server
    disconnect() {
        this.stopHeartbeat();

        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }

        this.isAuthenticated = false;
    }
}

// Export for use in browser
if (typeof window !== 'undefined') {
  (window as Window & { PresenceClient?: typeof PresenceClient }).PresenceClient = PresenceClient;
}

// Export for Node.js
if (typeof module !== 'undefined') {
    module.exports = PresenceClient;
}
