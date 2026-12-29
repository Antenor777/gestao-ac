const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const path = require('path');
const QRCode = require('qrcode');

const AUTH_DIR = path.join(__dirname, 'data', 'whatsapp-auth');

let sock = null;
let qrCodeData = null;
let connectionStatus = 'disconnected';
let statusListeners = [];

function onStatusChange(fn) {
  statusListeners.push(fn);
}

function notifyStatus() {
  statusListeners.forEach(fn => fn({ status: connectionStatus, qr: qrCodeData }));
}

async function connectWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: true,
    browser: ['Manutenção Preventiva', 'Chrome', '1.0.0'],
    syncFullHistory: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrCodeData = await QRCode.toDataURL(qr);
      connectionStatus = 'qr';
      notifyStatus();
      console.log('[WhatsApp] QR code gerado — escaneie pelo app');
    }

    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      qrCodeData = null;

      if (reason === DisconnectReason.loggedOut) {
        connectionStatus = 'logged_out';
        notifyStatus();
        console.log('[WhatsApp] Desconectado — sessão encerrada');
      } else {
        connectionStatus = 'reconnecting';
        notifyStatus();
        console.log('[WhatsApp] Reconectando...');
        setTimeout(connectWhatsApp, 3000);
      }
    }

    if (connection === 'open') {
      connectionStatus = 'connected';
      qrCodeData = null;
      notifyStatus();
      console.log('[WhatsApp] Conectado!');
    }
  });

  return sock;
}

function getStatus() {
  return { status: connectionStatus, qr: qrCodeData };
}

function getSocket() {
  return sock;
}

async function getChats() {
  if (!sock || connectionStatus !== 'connected') return [];
  try {
    const chats = await sock.groupFetchAllParticipating();
    return Object.values(chats);
  } catch {
    return [];
  }
}

async function getContacts() {
  if (!sock || connectionStatus !== 'connected') return [];
  try {
    const store = sock.store;
    return store?.contacts || {};
  } catch {
    return {};
  }
}

async function getChatMessages(jid, limit = 50) {
  if (!sock || connectionStatus !== 'connected') return [];
  try {
    const messages = await sock.fetchMessagesFromWA(jid, limit);
    return messages || [];
  } catch {
    return [];
  }
}

async function sendMessage(phone, text) {
  if (!sock || connectionStatus !== 'connected') {
    throw new Error('WhatsApp não conectado');
  }
  let jid = phone.replace(/\D/g, '');
  if (!jid.startsWith('55')) jid = '55' + jid;
  jid = jid + '@s.whatsapp.net';

  await sock.sendMessage(jid, { text });
  return { sent: true, jid, text };
}

async function disconnect() {
  if (sock) {
    await sock.logout();
    sock = null;
    connectionStatus = 'disconnected';
    qrCodeData = null;
    notifyStatus();
  }
}

module.exports = {
  connectWhatsApp,
  getStatus,
  getSocket,
  getChats,
  getContacts,
  getChatMessages,
  sendMessage,
  disconnect,
  onStatusChange
};
