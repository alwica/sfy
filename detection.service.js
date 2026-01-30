// detection.service.js
let conn = null;

const $ = (id) => document.getElementById(id);
const logEl = $("log");

const setStatus = (text, ok) => {
  const s = $("status");
  s.textContent = text;
  s.className = "pill " + (ok ? "ok" : "bad");
};

const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const addLog = (type, payload) => {
  const div = document.createElement("div");
  div.className = "item";
  div.innerHTML = `
    <div class="meta">
      <span class="pill ok">${esc(type)}</span>
      <span class="ts">${new Date().toISOString()}</span>
    </div>
    <pre>${esc(JSON.stringify(payload, null, 2))}</pre>
  `;
  logEl.prepend(div);
};

const asArray = (v) => (Array.isArray(v) ? v : [v]);
const fixTs = (o) => {
  if (o?.timestamp && typeof o.timestamp === "string") {
    const d = new Date(o.timestamp);
    if (!Number.isNaN(d.getTime())) o.timestamp = d;
  }
};

const hubUrlFromApi = (raw) => {
  const base = raw.trim().replace(/\/+$/, "");
  if (!base) throw new Error("Missing apiUrl");
  // backend: /api/notify
  return base.endsWith("/api") ? `${base}/notify` : `${base}/api/notify`;
};

const wire = (c) => {
  const onEvt = (name) =>
    c.on(name, (dtos) => {
      for (const dto of asArray(dtos)) {
        fixTs(dto);
        addLog(name, dto);
      }
    });

  onEvt("DetectionEvent");
  onEvt("FusedDetectionEvent");

  c.onclose((err) => {
    if (err) console.warn("[SignalR] closed", err);
    setStatus("Disconnected", false);
    $("btnConnect").disabled = false;
    $("btnDisconnect").disabled = true;
  });

  c.onreconnected(() => setStatus("Connected", true));
};

async function connect() {
  const hubUrl = hubUrlFromApi($("apiUrl").value);
  const token = $("token").value.trim();

  conn = new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, { accessTokenFactory: () => token })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.Warning)
    .build();

  wire(conn);

  await conn.start();

  setStatus(`Connected`, true);
  $("btnConnect").disabled = true;
  $("btnDisconnect").disabled = false;
}

async function disconnect() {
  try {
    await conn?.stop();
  } finally {
    setStatus("Disconnected", false);
    $("btnConnect").disabled = false;
    $("btnDisconnect").disabled = true;
  }
}

$("btnConnect").addEventListener("click", () => {
  connect().catch((e) => {
    console.error(e);
    addLog("ERROR", { message: e?.message ?? String(e) });
    setStatus("Error", false);
  });
});

$("btnDisconnect").addEventListener("click", () => {
  disconnect().catch(console.error);
});
