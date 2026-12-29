const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const db = require('./database');
const wa = require('./whatsapp');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.json')) res.setHeader('Content-Type', 'application/json');
  }
}));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
app.use('/uploads', express.static(uploadsDir));

// --- DASHBOARD ---
app.get('/api/dashboard', (req, res) => {
  res.json(db.getDashboardStats());
});

app.get('/api/home', (req, res) => {
  res.json(db.getHomeStats());
});

app.patch('/api/services/:id', (req, res) => {
  const updated = db.updateService(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Serviço não encontrado' });
  res.json(updated);
});

// --- CLIENTS ---
app.get('/api/clients', (req, res) => {
  const { status, search } = req.query;
  res.json(db.getClients({ status, search }));
});

app.get('/api/clients/:id', (req, res) => {
  const client = db.getClient(req.params.id);
  if (!client) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(client);
});

app.post('/api/clients', (req, res) => {
  const { name, phone } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Nome e telefone são obrigatórios' });
  res.status(201).json(db.createClient(req.body));
});

app.put('/api/clients/:id', (req, res) => {
  const updated = db.updateClient(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(updated);
});

app.patch('/api/clients/:id/blacklist', (req, res) => {
  const { reason } = req.body;
  const updated = db.toggleBlacklist(req.params.id, reason);
  if (!updated) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(updated);
});

app.delete('/api/clients/:id', (req, res) => {
  db.deleteClient(req.params.id);
  res.json({ ok: true });
});

// --- SERVICES ---
app.get('/api/clients/:id/services', (req, res) => {
  res.json(db.getServices(req.params.id));
});

app.post('/api/services', (req, res) => {
  const { clientId, type, date } = req.body;
  if (!clientId || !type || !date) {
    return res.status(400).json({ error: 'clientId, type e date são obrigatórios' });
  }
  res.status(201).json(db.createService(req.body));
});

// --- REMINDERS ---
app.get('/api/reminders', (req, res) => {
  const { status, clientId, dateFrom, dateTo } = req.query;
  res.json(db.getReminders({ status, clientId, dateFrom, dateTo }));
});

app.get('/api/reminders/today', (req, res) => {
  res.json(db.getTodayReminders());
});

app.get('/api/reminders/upcoming', (req, res) => {
  const days = parseInt(req.query.days) || 7;
  res.json(db.getUpcomingReminders(days));
});

app.patch('/api/reminders/:id/status', (req, res) => {
  const { status, notes } = req.body;
  if (!['sent', 'refused', 'accepted', 'cancelled', 'skipped'].includes(status)) {
    return res.status(400).json({ error: 'Status inválido' });
  }
  const updated = db.updateReminderStatus(req.params.id, status, notes);
  if (!updated) return res.status(404).json({ error: 'Lembrete não encontrado' });
  res.json(updated);
});

// --- QUEUE ---
app.get('/api/queue', (req, res) => {
  res.json(db.getQueue());
});

// --- BATCH ---
app.post('/api/batch/clients', (req, res) => {
  const { clients } = req.body;
  if (!Array.isArray(clients) || clients.length === 0) {
    return res.status(400).json({ error: 'Array de clientes é obrigatório' });
  }
  const results = db.batchCreateClients(clients);
  res.status(201).json({ created: results.filter(r => r.isNew).length, updated: results.filter(r => !r.isNew).length, results });
});

// --- FEEDBACK ---
app.get('/api/feedback', (req, res) => {
  res.json(db.getAllFeedback());
});

app.get('/api/feedback/:clientId', (req, res) => {
  res.json(db.getFeedback(req.params.clientId));
});

// --- COMPANY ---
app.get('/api/company', (req, res) => {
  res.json(db.getCompany());
});

app.put('/api/company', (req, res) => {
  res.json(db.saveCompany(req.body));
});

// --- CATALOG ---
app.get('/api/catalog', (req, res) => {
  const { category, search } = req.query;
  res.json(db.getCatalog({ category, search }));
});

app.get('/api/catalog/:id', (req, res) => {
  const item = db.getCatalogItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Item não encontrado' });
  res.json(item);
});

app.post('/api/catalog', (req, res) => {
  const { name, price } = req.body;
  if (!name) return res.status(400).json({ error: 'Nome é obrigatório' });
  res.status(201).json(db.createCatalogItem(req.body));
});

app.put('/api/catalog/:id', (req, res) => {
  const updated = db.updateCatalogItem(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Item não encontrado' });
  res.json(updated);
});

app.delete('/api/catalog/:id', (req, res) => {
  db.deleteCatalogItem(req.params.id);
  res.json({ ok: true });
});

// --- QUOTES ---
app.get('/api/quotes', (req, res) => {
  const { status, clientId } = req.query;
  res.json(db.getQuotes({ status, clientId }));
});

app.get('/api/quotes/:id', (req, res) => {
  const quote = db.getQuote(req.params.id);
  if (!quote) return res.status(404).json({ error: 'Orçamento não encontrado' });
  res.json(quote);
});

app.post('/api/quotes', (req, res) => {
  res.status(201).json(db.createQuote(req.body));
});

app.put('/api/quotes/:id', (req, res) => {
  const updated = db.updateQuote(req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Orçamento não encontrado' });
  res.json(updated);
});

app.patch('/api/quotes/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['draft', 'sent', 'accepted', 'refused', 'expired'].includes(status)) {
    return res.status(400).json({ error: 'Status inválido' });
  }
  const updated = db.updateQuoteStatus(req.params.id, status);
  if (!updated) return res.status(404).json({ error: 'Orçamento não encontrado' });
  res.json(updated);
});

app.delete('/api/quotes/:id', (req, res) => {
  db.deleteQuote(req.params.id);
  res.json({ ok: true });
});

// --- WHATSAPP LINK ---
app.get('/api/whatsapp/:reminderId', (req, res) => {
  const { template } = req.query;
  const result = db.generateWhatsAppLink(req.params.reminderId, template);
  if (!result) return res.status(404).json({ error: 'Lembrete não encontrado' });
  res.json(result);
});

// --- WHATSAPP CONNECTION ---
app.get('/api/wa/status', (req, res) => {
  res.json(wa.getStatus());
});

app.post('/api/wa/connect', async (req, res) => {
  try {
    await wa.connectWhatsApp();
    res.json({ ok: true, message: 'Conexão iniciada — escaneie o QR code' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wa/disconnect', async (req, res) => {
  try {
    await wa.disconnect();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wa/send', async (req, res) => {
  const { phone, text } = req.body;
  if (!phone || !text) return res.status(400).json({ error: 'phone e text são obrigatórios' });
  try {
    const result = await wa.sendMessage(phone, text);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/quote-image', (req, res) => {
  const { imageData, fileName } = req.body;
  if (!imageData) return res.status(400).json({ error: 'Sem imagem' });
  const base64 = imageData.replace(/^data:image\/\w+;base64,/, '');
  const name = (fileName || `orcamento_${Date.now()}.png`).replace(/[^a-zA-Z0-9_.-]/g, '');
  fs.writeFileSync(path.join(uploadsDir, name), base64, 'base64');
  res.json({ url: `/uploads/${name}` });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando em http://0.0.0.0:${PORT}`);
});
