const { Client, LocalAuth } = require("whatsapp-web.js");
const express = require("express");
const axios = require("axios");
const qrcode = require("qrcode-terminal");
const path = require('path');

const app = express();

// Variable to store the QR code data temporarily
let lastQr = null;

// ✅ Initialize WhatsApp Client
const client = new Client({
  authStrategy: new LocalAuth(),
});

// ✅ QR Code for first-time login
client.on("qr", (qr) => {
  qrcode.generate(qr, { small: true });
  lastQr = qr; // Store the QR code data
});

// ✅ Ready event
client.on("ready", () => {
  console.log("✅ WhatsApp Client is ready!");
  lastQr = null; // Clear the QR code once ready
});

// ✅ Incoming WhatsApp messages handler
client.on("message_create", async (msg) => {
  console.log("📩 MESSAGE RECEIVED:", msg.from, msg.body);

  // Ignore own messages
  if (msg.id.fromMe) {
    console.log("⏩ Ignored: Message sent by me");
    return;
  }

  // ✅ Handle only personal chats (@c.us), not groups
  if (msg.from.endsWith("@c.us")) {
    await respond_to_message(msg);
  } else {
    console.log("🚫 Ignored: Group message");
  }
});

// ✅ Function to send received message to n8n and reply back
async function respond_to_message(msg) {
  if (!msg.body) {
    console.log("⚠️ No message body");
    return;
  }

  const data = {
    msg: msg.body,
    from: msg.from,
    from_name: msg._data?.notifyName || "Unknown",
  };

  console.log("➡️ Sending data to n8n:", data);

  try {
    const response = await axios.post(
      "https://n8n.aiunboxlab.com/webhook/custom_wa_bot",
      data
    );

    console.log("⬅️ Response from n8n:", response.data.output);

    if (response.data.output) {
      await msg.reply(response.data.output);
    } else {
      console.log("⚠️ No response from n8n");
    }
  } catch (err) {
    console.error("❌ Error calling n8n:", err.message);
  }
}

// ✅ Start WhatsApp client
client.initialize();

// ✅ API to get bot status and QR code
app.get("/api/qr", (req, res) => {
    if (client.isReady) {
        return res.json({ status: "ready" });
    } else if (lastQr) {
        return res.json({ status: "qr", qrCode: lastQr });
    } else {
        return res.json({ status: "waiting" });
    }
});


// ✅ API to send message manually
app.get("/api/send", async (req, res) => {
  try {
    const { number, message, type } = req.query;

    if (!number || !message) {
      return res.status(400).json({ error: "number and message are required" });
    }

    if (type !== "text") {
      return res
        .status(400)
        .json({ error: "Only type=text is supported right now" });
    }

    // Format number for WhatsApp
    const chatId = number.includes("@c.us") ? number : number + "@c.us";

    // Send message
    await client.sendMessage(chatId, message);

    console.log(`✅ Sent message to ${chatId}: ${message}`);
    res.json({ success: true, to: chatId, message });
  } catch (error) {
    console.error("❌ Error sending message:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ✅ Start Express server
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 API server running at http://localhost:${PORT}`);
});



// ... your existing code ...

// ✅ Serve the HTML file for the frontend
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ... your existing app.listen code ...