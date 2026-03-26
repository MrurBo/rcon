const ws = new WebSocket(`ws://${location.host}`);

let connected = false;

const log = document.getElementById("log") as HTMLPreElement;
const form = document.getElementById("form") as HTMLFormElement;

ws.onopen = () => {
  console.log("WS connected");
};

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);

  if (msg.type === "response") {
    log.textContent += "\n> " + msg.data;
  }

  if (msg.type === "status") {
    log.textContent += "\n[STATUS] " + msg.message;
  }

  if (msg.type === "error") {
    log.textContent += "\n[ERROR] " + msg.error;
  }
};

form.onsubmit = (e) => {
  e.preventDefault();

  const host = (document.getElementById("host") as HTMLInputElement).value;
  const port = Number((document.getElementById("port") as HTMLInputElement).value);
  const password = (document.getElementById("password") as HTMLInputElement).value;
  const command = (document.getElementById("command") as HTMLInputElement).value;

  if (host && password && !connected) {
    ws.send(JSON.stringify({ type: "connect", host, port, password }));
    connected = true;
  }

  if (command) {
    ws.send(JSON.stringify({ type: "command", command }));
  }
};