"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const ws_1 = require("ws");
const net_1 = __importDefault(require("net"));
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const wss = new ws_1.WebSocketServer({ server });
const clientPath = path_1.default.join(__dirname, "../client");
app.use(express_1.default.static(clientPath));
app.use((_req, res) => {
    res.sendFile(path_1.default.join(clientPath, "index.html"));
});
class Rcon {
    constructor(host, port, password) {
        this.host = host;
        this.port = port;
        this.password = password;
        this.id = 0;
        this.socket = new net_1.default.Socket();
    }
    connect() {
        return new Promise((resolve, reject) => {
            this.socket.connect(this.port, this.host, () => {
                this.sendPacket(3, this.password);
            });
            this.socket.on("data", (data) => {
                if (typeof data === "string")
                    return; // ignore unexpected
                const id = data.readInt32LE(4);
                if (id === -1)
                    reject("Auth failed");
                else
                    resolve();
            });
            this.socket.on("error", reject);
        });
    }
    send(command) {
        return new Promise((resolve) => {
            this.sendPacket(2, command);
            this.socket.once("data", (data) => {
                if (typeof data === "string")
                    return resolve("");
                const body = data.toString("utf8", 12, data.length - 2);
                resolve(body);
            });
        });
    }
    sendPacket(type, body) {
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
    let rcon = null;
    ws.on("message", async (msg) => {
        try {
            const data = JSON.parse(msg.toString());
            if (data.type === "connect") {
                rcon = new Rcon(data.host, data.port, data.password);
                await rcon.connect();
                ws.send(JSON.stringify({ type: "status", message: "Connected" }));
            }
            if (data.type === "command" && rcon) {
                const res = await rcon.send(data.command);
                ws.send(JSON.stringify({ type: "response", data: res }));
            }
        }
        catch (err) {
            ws.send(JSON.stringify({ type: "error", error: String(err) }));
        }
    });
});
server.listen(8080, "localhost", () => {
    console.log("Server running on 3000");
});
