import http from "http";
import express from "express";
import path from "path";
import { WebSocketServer } from "ws";
import net from "net";

const app = express();
const server = http.createServer(app);

const wss = new WebSocketServer({ server });

const clientPath = path.join(__dirname, "../client");

app.use(express.static(clientPath));

app.use((_req, res) => {
    res.sendFile(path.join(clientPath, "index.html"));
});

class Rcon {
    private socket: net.Socket;
    private id = 0;

    constructor(
        private host: string,
        private port: number,
        private password: string,
    ) {
        this.socket = new net.Socket();
    }

    connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.socket.connect(this.port, this.host, () => {
                this.sendPacket(3, this.password);
            });

            this.socket.on("data", (data) => {
                if (typeof data === "string") return; // ignore unexpected

                const id = data.readInt32LE(4);

                if (id === -1) reject("Auth failed");
                else resolve();
            });

            this.socket.on("error", reject);
        });
    }

    send(command: string): Promise<string> {
        return new Promise((resolve) => {
            this.sendPacket(2, command);

            this.socket.once("data", (data) => {
                if (typeof data === "string") return resolve("");

                const body = data.toString("utf8", 12, data.length - 2);
                resolve(body);
            });
        });
    }

    private sendPacket(type: number, body: string) {
        const id = this.id++;
        const bodyBuf = Buffer.from(body, "utf8");
        const packetSize = 4 + 4 + bodyBuf.length + 2;

        const buffer = Buffer.alloc(4 + packetSize);

        buffer.writeInt32LE(packetSize, 0);
        buffer.writeInt32LE(id, 4);
        buffer.writeInt32LE(type, 8);
        bodyBuf.copy(buffer, 12);
        buffer.writeInt16LE(0, 12 + bodyBuf.length);

        this.socket.write(buffer);
    }
}

wss.on("connection", (ws) => {
    let rcon: Rcon | null = null;

    ws.on("message", async (msg) => {
        try {
            const data = JSON.parse(msg.toString());

            if (data.type === "connect") {
                rcon = new Rcon(data.host, data.port, data.password);
                await rcon.connect();
                ws.send(
                    JSON.stringify({ type: "status", message: "Connected" }),
                );
            }

            if (data.type === "command" && rcon) {
                const res = await rcon.send(data.command);
                ws.send(JSON.stringify({ type: "response", data: res }));
            }
        } catch (err) {
            ws.send(JSON.stringify({ type: "error", error: String(err) }));
        }
    });
});

server.listen(8080, "localhost", () => {
    console.log("Server running on 3000");
});
