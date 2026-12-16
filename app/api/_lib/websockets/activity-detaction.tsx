export type PresenceStatus = 'online' | 'away' | 'busy';

interface DetectorOptions {
    idleTimeout?: number;
    awayTimeout?: number;
}

/**
 * @dev The detector only needs to be able to send a status; the room socket
 * adapter implements this. Typing the string union (instead of the full
 * Presence object) is what the server's `set_status` expects.
 */
export interface StatusSender {
    setStatus(status: PresenceStatus): void;
}

// Activity detection for automatic away status
export class ActivityDetector {
    private client: StatusSender;
    private options: Required<DetectorOptions>;
    private lastActivity: number;
    private currentStatus: PresenceStatus;
    private checkInterval: ReturnType<typeof setInterval> | null = null;
    // Kept so destroy() can actually remove them; the old version leaked one
    // set of document listeners per contact switch.
    private removeListeners: (() => void) | null = null;

    constructor(presenceClient: StatusSender, options: DetectorOptions = {}) {
        this.client = presenceClient;
        this.options = {
            // use this when we need 3 tier system ('online' | 'idle' | 'away')
            idleTimeout: options.idleTimeout ?? 300000, // 5 minutes
            awayTimeout: options.awayTimeout ?? 600000, // 10 minutes
        };

        this.lastActivity = Date.now();
        this.currentStatus = 'online';
        this.checkInterval = null;

        this.setupListeners();
        this.startChecking();
    }

    // Set up activity listeners
    setupListeners() {
        const activityEvents = [
            'mousedown',
            'mousemove',
            'keydown',
            'scroll',
            'touchstart',
            'click',
        ];

        const handleActivity = () => {
            this.lastActivity = Date.now();

            // If user was away, set back to online
            if (this.currentStatus !== 'online') {
                this.setStatus('online');
            }
        };

        const handleVisibility = () => {
            if (document.hidden) {
                this.checkActivity();
            } else {
                handleActivity();
            }
        };

        for (const event of activityEvents) {
            document.addEventListener(event, handleActivity, { passive: true });
        }
        document.addEventListener('visibilitychange', handleVisibility);

        this.removeListeners = () => {
            for (const event of activityEvents) {
                document.removeEventListener(event, handleActivity);
            }
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }

    // Start periodic activity check
    startChecking() {
        this.checkInterval = setInterval(() => {
            this.checkActivity();
        }, 30000); // Check every 30 seconds
    }

    // Check activity and update status
    checkActivity() {
        const idle = Date.now() - this.lastActivity;

        if (idle >= this.options.awayTimeout && this.currentStatus !== 'away') {
            this.setStatus('away');
        }
    }

    // Set presence status
    setStatus(status: PresenceStatus) {
        if (this.currentStatus !== status) {
            this.currentStatus = status;
            this.client.setStatus(status);
        }
    }

    // Clean up
    destroy() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
        this.removeListeners?.();
        this.removeListeners = null;
    }
}
