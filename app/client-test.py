import asyncio
import aiomqtt
import uuid
import json
import time
import threading
import sys

async def make_client(
    username: str,
    room: str,
    broker: str = "test.mosquitto.org",
    port: int = 1883,
):

    client_id = f"python-mqtt-client-{uuid.uuid4()}"

    status_topic = f"chat/{room}/{username}/status"
    receive_topic = f"chat/{room}/{username}/receive"
    status_wildcard = f"chat/{room}/+/status"

    async def run():

        loop = asyncio.get_running_loop()

        # Messages typed by the user are placed here.
        input_queue = asyncio.Queue()

        # Set when the user types "quit".
        shutdown_event = asyncio.Event()

        # Controls the one and only stdin thread.
        stdin_stop = threading.Event()

        # Prevent multiple threads from writing to the terminal at once.
        stdout_lock = threading.Lock()

        # Used to ignore duplicate QoS 1 deliveries.
        seen_message_ids = set()

        # ---------------------------------------------------------
        # Terminal helpers
        # ---------------------------------------------------------

        def write_stdout(text: str, end: str = ""):
            with stdout_lock:
                sys.stdout.write(text + end)
                sys.stdout.flush()

        def show_prompt():
            write_stdout(f"[{username} Msg]: ")

        def show_message(text: str):
            with stdout_lock:
                # Move to a new line so an incoming message does not
                # appear on the same line as the input prompt.
                sys.stdout.write("\r\n")
                sys.stdout.write(text + "\r\n")
                sys.stdout.write(f"[{username} Msg]: ")
                sys.stdout.flush()

        # ---------------------------------------------------------
        # Read keyboard input in one background thread
        # ---------------------------------------------------------

        def stdin_thread():
            while not stdin_stop.is_set():

                try:
                    show_prompt()

                    msg = sys.stdin.readline()

                    # EOF / Ctrl-D
                    if msg == "":
                        break

                    msg = msg.strip()

                    if not msg:
                        continue

                    if msg.lower() == "quit":
                        stdin_stop.set()

                        # Tell the async side that the user wants to exit.
                        loop.call_soon_threadsafe(shutdown_event.set)

                        # Wake send_loop if it is waiting on the queue.
                        asyncio.run_coroutine_threadsafe(
                            input_queue.put(None),
                            loop,
                        )

                        break

                    write_stdout("To: ")

                    to = sys.stdin.readline()

                    if to == "":
                        break

                    to = to.strip()

                    if not to:
                        continue

                    # Send the message into asyncio safely.
                    asyncio.run_coroutine_threadsafe(
                        input_queue.put((msg, to)),
                        loop,
                    )

                except (EOFError, OSError):
                    loop.call_soon_threadsafe(shutdown_event.set)
                    break

        # Start ONE stdin thread for the lifetime of the program.
        stdin = threading.Thread(
            target=stdin_thread,
            daemon=True,
        )
        stdin.start()

        # ---------------------------------------------------------
        # MQTT handlers
        # ---------------------------------------------------------

        async def on_connect(client):
            payload = json.dumps({
                "status": "Online",
                "timestamp": int(time.time()),
            }).encode()

            await client.publish(
                status_topic,
                payload=payload,
                qos=1,
                retain=True,
            )

            show_message(f"{username} is Online...")

        async def publish_offline(client):
            payload = json.dumps({
                "status": "Offline",
                "timestamp": int(time.time()),
            }).encode()

            await client.publish(
                status_topic,
                payload=payload,
                qos=1,
                retain=True,
            )

        async def on_status(client, message):

            try:
                data = json.loads(message.payload)
            except (json.JSONDecodeError, UnicodeDecodeError):
                show_message(
                    f"[Status] Invalid JSON: {message.payload!r}"
                )
                return

            parts = message.topic.value.split("/")

            if len(parts) < 4:
                return

            user = parts[2]

            status = data.get("status", "Unknown")
            timestamp = data.get("timestamp", 0)

            # Retained "Online" messages with old timestamps are stale
            # (the user disconnected but the broker kept the message).
            if message.retain and status == "Online":
                age = int(time.time()) - timestamp
                if age > 120:
                    return

            retained = " [retained]" if message.retain else ""

            show_message(
                f"[Status] {user} is {status}"
                f"{retained}"
            )

        async def on_receive(client, message):

            try:
                data = json.loads(message.payload)
            except (json.JSONDecodeError, UnicodeDecodeError):
                show_message(
                    f"[Receive] Invalid JSON: {message.payload!r}"
                )
                return

            # Every message gets a unique application-level ID.
            message_id = data.get("id")

            # QoS 1 is "at least once", so the same packet can
            # legitimately arrive more than once.
            if message_id is not None:

                if message_id in seen_message_ids:
                    return

                seen_message_ids.add(message_id)

            sender = data.get("from", "Unknown")
            text = data.get("message", "")

            show_message(
                f"[{sender}]: {text}"
            )

        handlers = {
            status_wildcard: on_status,
            receive_topic: on_receive,
        }

        # ---------------------------------------------------------
        # Main reconnect loop
        # ---------------------------------------------------------

        try:

            while not shutdown_event.is_set():

                try:

                    print(
                        f"\nConnecting to {broker}:{port}..."
                    )

                    async with aiomqtt.Client(
                        hostname=broker,
                        port=port,
                        identifier=client_id,

                        # MQTT Last Will.
                        will=aiomqtt.Will(
                            topic=status_topic,
                            payload=json.dumps({
                                "status": "Offline",
                                "timestamp": 0,
                            }).encode(),
                            qos=1,
                            retain=True,
                        ),
                    ) as client:

                        await on_connect(client)

                        # Subscribe to private messages.
                        await client.subscribe(receive_topic)

                        # Subscribe to room status messages.
                        await client.subscribe(status_wildcard)

                        # -------------------------------------------------
                        # Send loop
                        # -------------------------------------------------

                        async def send_loop():

                            while True:

                                item = await input_queue.get()

                                # User typed "quit".
                                if item is None:
                                    return

                                msg, to = item

                                payload = json.dumps({
                                    "id": str(uuid.uuid4()),
                                    "from": username,
                                    "to": to,
                                    "message": msg,
                                }).encode()

                                topic = (
                                    f"chat/{room}/{to}/receive"
                                )

                                await client.publish(
                                    topic,
                                    payload=payload,
                                    qos=1,
                                )

                        # -------------------------------------------------
                        # Receive loop
                        # -------------------------------------------------

                        async def receive_loop():

                            async for message in client.messages:

                                for pattern, handler in handlers.items():

                                    if message.topic.matches(pattern):
                                        await handler(
                                            client,
                                            message,
                                        )
                                        break

                        # Create both tasks.
                        send_task = asyncio.create_task(
                            send_loop()
                        )

                        receive_task = asyncio.create_task(
                            receive_loop()
                        )

                        # Wait until either:
                        #   - connection/receive loop stops
                        #   - user types quit
                        done, pending = await asyncio.wait(
                            {send_task, receive_task},
                            return_when=asyncio.FIRST_COMPLETED,
                        )

                        # Check completed tasks for exceptions.
                        for task in done:
                            task.result()

                        # If user requested shutdown, publish Offline
                        # before closing the connection.
                        if shutdown_event.is_set():
                            try:
                                await publish_offline(client)
                            except Exception:
                                pass

                        # Stop whichever task is still running.
                        for task in pending:
                            task.cancel()

                        # Make sure cancellation is processed.
                        await asyncio.gather(
                            *pending,
                            return_exceptions=True,
                        )

                        break

                except Exception as e:

                    if shutdown_event.is_set():
                        break

                    show_message(
                        f"[Connection] Lost: {e!r}"
                    )

                    show_message(
                        "[Connection] Reconnecting in 5 seconds..."
                    )

                    # Wait 5 seconds, but wake immediately if user quits.
                    try:
                        await asyncio.wait_for(
                            shutdown_event.wait(),
                            timeout=5,
                        )
                    except asyncio.TimeoutError:
                        pass

        finally:

            # Stop stdin thread.
            stdin_stop.set()

            # Give the thread a chance to finish.
            # It is a daemon thread, so this is only cleanup.
            stdin.join(timeout=0.2)

            print("\nGoodbye.")

    await run()


# -------------------------------------------------------------
# Start application
# -------------------------------------------------------------

user = input("Enter your username: ").strip()
room = input("Enter your room name: ").strip()
host_ip = input("Enter your host IP: ")
if not user or not room:
    raise SystemExit("Username and room cannot be empty.")

asyncio.run(
    make_client(user, room, host_ip))
