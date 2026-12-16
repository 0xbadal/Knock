import { Redis } from "ioredis";

/**
 * @dev Multiple WebSocket servers used to track whether a user is online.⁠ Each server still tracks its own local connections (WebSocket presence), 
 * Server A has no way to know if a user is connected to Server B. 
 * It provides the shared presence store relay⁠ and propagate connect/disconnect events to all instances. 
 */

export interface Presence {
  userId: string;
  status: "online" | "away" | "offline";
  lastSeen: string | null;
}

export interface PresenceUpdate {
  type: "presence_update";
  presence: Presence;
}

type UpdateHandler = (update: PresenceUpdate) => void;

export class RedisPresenceStore {
  private redis: Redis;
  private PRESENCE_TTL: number;
  private updateHandlers: Set<UpdateHandler>;

  constructor(redisUrl: string) {
    // Create separate connections for pub/sub and commands
    this.redis = new Redis(redisUrl);

    // Presence key TTL in seconds
    this.PRESENCE_TTL = 60;

    // Local handlers for presence updates from other servers
    this.updateHandlers = new Set();

    this.setupSubscriber();
  }

  // Set up Redis pub/sub subscriber
//   private setupSubscriber(): void {
//     this.subscriber.subscribe("presence:updates");

//     this.subscriber.on("message", (channel: string, message: string) => {
//       if (channel === "presence:updates") {
//         const update: PresenceUpdate = JSON.parse(message);

//         // Notify local handlers
//         this.updateHandlers.forEach((handler) => {
//           handler(update);
//         });
//       }
//     });
//   }

  // Register handler for presence updates; returns an unsubscribe function
  onUpdate(handler: UpdateHandler): () => void {
    this.updateHandlers.add(handler);

    return () => {
      this.updateHandlers.delete(handler);
    };
  }

  // Set user presence
  async setPresence(userId: string, presence: Presence): Promise<void> {
    const key = `presence:${userId}`;

    // Store presence data with TTL
    await this.redis.setex(
      key,
      this.PRESENCE_TTL,
      JSON.stringify(presence)
    );

    // Publish update to all servers
    // await this.publisher.publish(
    //   "presence:updates",
    //   JSON.stringify({
    //     type: "presence_update" as const,
    //     presence,
    //   } satisfies PresenceUpdate)
    // );
  }

  // Get user presence
  async getPresence(userId: string): Promise<Presence> {
    const key = `presence:${userId}`;
    const data = await this.redis.get(key);

    if (data) {
      return JSON.parse(data) as Presence;
    }

    return {
      userId,
      status: "offline",
      lastSeen: null,
    };
  }

  // Get multiple users' presence
  async getMultiplePresence(userIds: string[]): Promise<Presence[]> {
    const pipeline = this.redis.pipeline();

    userIds.forEach((userId) => {
      pipeline.get(`presence:${userId}`);
    });

    const results = await pipeline.exec();

    return userIds.map((userId, index) => {
      const data = results?.[index]?.[1];

      if (data) {
        return JSON.parse(data as string) as Presence;
      }

      return {
        userId,
        status: "offline" as const,
        lastSeen: null,
      };
    });
  }

  // Refresh presence TTL (heartbeat)
  async refreshPresence(userId: string): Promise<void> {
    const key = `presence:${userId}`;
    await this.redis.expire(key, this.PRESENCE_TTL);
  }

  // Remove user presence
  async removePresence(userId: string): Promise<void> {
    const key = `presence:${userId}`;

    // Get current presence for last_seen
    const current = await this.getPresence(userId);

    // Delete the presence key
    await this.redis.del(key);

    // Publish offline update
    // await this.publisher.publish(
    //   "presence:updates",
    //   JSON.stringify({
    //     type: "presence_update" as const,
    //     presence: {
    //       userId,
    //       status: "offline" as const,
    //       lastSeen: current.lastSeen || new Date().toISOString(),
    //     },
    //   } satisfies PresenceUpdate)
    // );
  }

  // Get all online users
  async getOnlineUsers(): Promise<Presence[]> {
    const keys = await this.redis.keys("presence:*");
    const userIds = keys.map((key) => key.replace("presence:", ""));

    if (userIds.length === 0) {
      return [];
    }

    return this.getMultiplePresence(userIds);
  }

  // Clean up connections
  async close(): Promise<void> {
    // await this.subscriber.quit();
    // await this.publisher.quit();
    await this.redis.quit();
  }
}
