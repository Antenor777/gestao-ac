const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, 'data');
const CLIENTS_FILE = path.join(DB_PATH, 'clients.json');
const SERVICES_FILE = path.join(DB_PATH, 'services.json');
const REMINDERS_FILE = path.join(DB_PATH, 'reminders.json');
const FEEDBACK_FILE = path.join(DB_PATH, 'feedback.json');
const COMPANY_FILE = path.join(DB_PATH, 'company.json');
const CATALOG_FILE = path.join(DB_PATH, 'catalog.json');
const QUOTES_FILE = path.join(DB_PATH, 'quotes.json');

function ensureDataDir() {
  if (!fs.existsSync(DB_PATH)) fs.mkdirSync(DB_PATH, { recursive: true });
  if (!fs.existsSync(CLIENTS_FILE)) fs.writeFileSync(CLIENTS_FILE, '[]');
  if (!fs.existsSync(SERVICES_FILE)) fs.writeFileSync(SERVICES_FILE, '[]');
  if (!fs.existsSync(REMINDERS_FILE)) fs.writeFileSync(REMINDERS_FILE, '[]');
  if (!fs.existsSync(FEEDBACK_FILE)) fs.writeFileSync(FEEDBACK_FILE, '[]');
  if (!fs.existsSync(COMPANY_FILE)) fs.writeFileSync(COMPANY_FILE, '{}');
  if (!fs.existsSync(CATALOG_FILE)) fs.writeFileSync(CATALOG_FILE, '[]');
  if (!fs.existsSync(QUOTES_FILE)) fs.writeFileSync(QUOTES_FILE, '[]');
}

function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function addMonths(dateStr, months) {
  const d = new Date(dateStr + 'T12:00:00');
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

function today() {
  return new Date().toISOString().split('T')[0];
}

// --- CLIENTS ---

function getClients(filters = {}) {
  let clients = readJSON(CLIENTS_FILE);
  if (filters.status) clients = clients.filter(c => c.status === filters.status);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    clients = clients.filter(c =>
      c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }
  return clients.sort((a, b) => a.name.localeCompare(b.name));
}

function getClient(id) {
  return readJSON(CLIENTS_FILE).find(c => c.id === id) || null;
}

function createClient(data) {
  const clients = readJSON(CLIENTS_FILE);
  const client = {
    id: uuidv4(),
    name: data.name,
    phone: data.phone,
    email: data.email || '',
    address: data.address || '',
    notes: data.notes || '',
    status: 'active',
    blacklistReason: '',
    createdAt: today(),
    updatedAt: today()
  };
  clients.push(client);
  writeJSON(CLIENTS_FILE, clients);
  return client;
}

function updateClient(id, data) {
  const clients = readJSON(CLIENTS_FILE);
  const idx = clients.findIndex(c => c.id === id);
  if (idx === -1) return null;
  Object.assign(clients[idx], data, { updatedAt: today() });
  writeJSON(CLIENTS_FILE, clients);
  return clients[idx];
}

function toggleBlacklist(id, reason = '') {
  const clients = readJSON(CLIENTS_FILE);
  const idx = clients.findIndex(c => c.id === id);
  if (idx === -1) return null;
  const isBlacklisted = clients[idx].status === 'blacklisted';
  clients[idx].status = isBlacklisted ? 'active' : 'blacklisted';
  clients[idx].blacklistReason = isBlacklisted ? '' : reason;
  clients[idx].updatedAt = today();
  writeJSON(CLIENTS_FILE, clients);

  if (!isBlacklisted) {
    cancelClientReminders(id);
  }

  return clients[idx];
}

function deleteClient(id) {
  let clients = readJSON(CLIENTS_FILE);
  clients = clients.filter(c => c.id !== id);
  writeJSON(CLIENTS_FILE, clients);

  let services = readJSON(SERVICES_FILE);
  services = services.filter(s => s.clientId !== id);
  writeJSON(SERVICES_FILE, services);

  let reminders = readJSON(REMINDERS_FILE);
  reminders = reminders.filter(r => r.clientId !== id);
  writeJSON(REMINDERS_FILE, reminders);
}

// --- SERVICES ---

function getServices(clientId) {
  return readJSON(SERVICES_FILE)
    .filter(s => s.clientId === clientId)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function getLastService(clientId) {
  const services = getServices(clientId);
  return services.length > 0 ? services[0] : null;
}

function updateService(id, data) {
  const services = readJSON(SERVICES_FILE);
  const idx = services.findIndex(s => s.id === id);
  if (idx === -1) return null;
  Object.assign(services[idx], data);
  writeJSON(SERVICES_FILE, services);
  return services[idx];
}

function getAllServices() {
  return readJSON(SERVICES_FILE);
}

function getHomeStats() {
  const services = readJSON(SERVICES_FILE);
  const clients = readJSON(CLIENTS_FILE);
  const quotes = readJSON(QUOTES_FILE);
  const t = today();

  const todayServices = services.filter(s => s.date === t);
  const monthServices = services.filter(s => s.date && s.date.substring(0, 7) === t.substring(0, 7));

  const todayRevenue = todayServices.reduce((sum, s) => sum + (s.value || 0), 0);
  const monthRevenue = monthServices.reduce((sum, s) => sum + (s.value || 0), 0);
  const pendingPayments = services.filter(s => s.paymentStatus === 'pending').length;
  const pendingPaymentTotal = services.filter(s => s.paymentStatus === 'pending').reduce((sum, s) => sum + (s.value || 0), 0);

  const activeQuotes = quotes.filter(q => q.status === 'sent').length;
  const quotesTotal = quotes.filter(q => q.status === 'sent').reduce((sum, q) => sum + (q.total || 0), 0);

  const recentServices = services
    .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt))
    .slice(0, 20)
    .map(s => {
      const client = clients.find(c => c.id === s.clientId);
      return { ...s, clientName: client ? client.name : 'Desconhecido' };
    });

  return {
    todayServices: todayServices.length,
    todayRevenue,
    monthRevenue,
    monthServices: monthServices.length,
    pendingPayments,
    pendingPaymentTotal,
    activeQuotes,
    quotesTotal,
    totalClients: clients.filter(c => c.status === 'active').length,
    recentServices
  };
}

function createService(data) {
  const services = readJSON(SERVICES_FILE);
  const service = {
    id: uuidv4(),
    clientId: data.clientId,
    type: data.type,
    description: data.description || '',
    value: data.value || 0,
    paymentStatus: data.paymentStatus || 'pending',
    date: data.date,
    createdAt: today()
  };
  services.push(service);
  writeJSON(SERVICES_FILE, services);

  const client = getClient(data.clientId);
  if (client && client.status === 'active') {
    cancelClientReminders(data.clientId);
    createReminder({
      clientId: data.clientId,
      serviceId: service.id,
      scheduledDate: addMonths(data.date, 4),
      attempt: 1
    });
  }

  return service;
}

// --- REMINDERS ---

function getReminders(filters = {}) {
  let reminders = readJSON(REMINDERS_FILE);
  if (filters.status) reminders = reminders.filter(r => r.status === filters.status);
  if (filters.clientId) reminders = reminders.filter(r => r.clientId === filters.clientId);

  if (filters.dateFrom || filters.dateTo) {
    reminders = reminders.filter(r => {
      if (filters.dateFrom && r.scheduledDate < filters.dateFrom) return false;
      if (filters.dateTo && r.scheduledDate > filters.dateTo) return false;
      return true;
    });
  }

  const clients = readJSON(CLIENTS_FILE);
  const clientMap = {};
  clients.forEach(c => { clientMap[c.id] = c; });

  return reminders
    .map(r => ({ ...r, client: clientMap[r.clientId] || null }))
    .filter(r => r.client && r.client.status !== 'blacklisted')
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}

function getTodayReminders() {
  return getReminders({ status: 'pending' }).filter(r => r.scheduledDate <= today());
}

function getUpcomingReminders(days = 7) {
  const endDate = addMonths(today(), 0);
  const d = new Date(today() + 'T12:00:00');
  d.setDate(d.getDate() + days);
  const end = d.toISOString().split('T')[0];

  return getReminders({ status: 'pending' })
    .filter(r => r.scheduledDate > today() && r.scheduledDate <= end);
}

function createReminder(data) {
  const reminders = readJSON(REMINDERS_FILE);
  const reminder = {
    id: uuidv4(),
    clientId: data.clientId,
    serviceId: data.serviceId,
    scheduledDate: data.scheduledDate,
    status: 'pending',
    attempt: data.attempt || 1,
    sentAt: null,
    responseAt: null,
    notes: data.notes || '',
    createdAt: today()
  };
  reminders.push(reminder);
  writeJSON(REMINDERS_FILE, reminders);
  return reminder;
}

function updateReminderStatus(id, status, notes = '') {
  const reminders = readJSON(REMINDERS_FILE);
  const idx = reminders.findIndex(r => r.id === id);
  if (idx === -1) return null;

  reminders[idx].status = status;
  reminders[idx].notes = notes || reminders[idx].notes;

  if (status === 'sent') {
    reminders[idx].sentAt = today();
  }
  if (status === 'refused' || status === 'accepted' || status === 'skipped') {
    reminders[idx].responseAt = today();
  }

  writeJSON(REMINDERS_FILE, reminders);

  if (status === 'refused' && reminders[idx].attempt === 1) {
    createReminder({
      clientId: reminders[idx].clientId,
      serviceId: reminders[idx].serviceId,
      scheduledDate: addMonths(today(), 1),
      attempt: 2
    });
  }

  if (status === 'accepted') {
    createService({
      clientId: reminders[idx].clientId,
      type: 'maintenance',
      description: 'Manutenção preventiva agendada via lembrete',
      date: today()
    });
  }

  if (status === 'skipped') {
    recordFeedback(reminders[idx].clientId, id, 'skipped', notes);
  }

  return reminders[idx];
}

function skipReminder(id, reason) {
  return updateReminderStatus(id, 'skipped', reason);
}

function cancelClientReminders(clientId) {
  const reminders = readJSON(REMINDERS_FILE);
  reminders.forEach(r => {
    if (r.clientId === clientId && r.status === 'pending') {
      r.status = 'cancelled';
    }
  });
  writeJSON(REMINDERS_FILE, reminders);
}

// --- DASHBOARD ---

function getDashboardStats() {
  const clients = readJSON(CLIENTS_FILE);
  const allPending = getReminders({ status: 'pending' });
  const t = today();
  const overdue = allPending.filter(r => r.scheduledDate < t);
  const todayR = allPending.filter(r => r.scheduledDate === t);
  const upcoming = getUpcomingReminders(7);

  return {
    totalClients: clients.filter(c => c.status === 'active').length,
    blacklistedClients: clients.filter(c => c.status === 'blacklisted').length,
    todayContacts: todayR.length,
    overdueContacts: overdue.length,
    upcomingWeek: upcoming.length,
    today: todayR,
    overdue: overdue,
    upcoming: upcoming
  };
}

// --- WHATSAPP ---

function generateWhatsAppLink(reminderId, messageTemplate) {
  const reminders = readJSON(REMINDERS_FILE);
  const reminder = reminders.find(r => r.id === reminderId);
  if (!reminder) return null;

  const client = getClient(reminder.clientId);
  if (!client) return null;

  let phone = client.phone.replace(/\D/g, '');
  if (!phone.startsWith('55')) phone = '55' + phone;

  const firstName = client.name.split(' ')[0];
  const lastService = getLastService(client.id);
  const serviceType = lastService?.type === 'installation' ? 'instalação' : 'manutenção';

  let message = messageTemplate ||
    (reminder.attempt === 1
      ? `Olá ${firstName}! Aqui é da *{empresa}*. Passando para lembrar que já se passaram 4 meses desde a última ${serviceType} do seu ar-condicionado. A manutenção preventiva regular garante o bom funcionamento e economia de energia. Podemos agendar uma visita para esta semana? 😊`
      : `Olá ${firstName}! Entramos em contato há um mês sobre a manutenção do seu ar-condicionado. Gostaríamos de saber se agora é um bom momento para agendar. Estamos à disposição! 😊`);

  const encoded = encodeURIComponent(message);
  return {
    url: `https://wa.me/${phone}?text=${encoded}`,
    message,
    client,
    reminder
  };
}

// --- FEEDBACK ---

function recordFeedback(clientId, reminderId, action, reason) {
  const feedback = readJSON(FEEDBACK_FILE);
  feedback.push({
    id: uuidv4(),
    clientId,
    reminderId,
    action,
    reason: reason || '',
    date: today()
  });
  writeJSON(FEEDBACK_FILE, feedback);
}

function getFeedback(clientId) {
  return readJSON(FEEDBACK_FILE).filter(f => f.clientId === clientId);
}

function getAllFeedback() {
  const feedback = readJSON(FEEDBACK_FILE);
  const clients = readJSON(CLIENTS_FILE);
  const clientMap = {};
  clients.forEach(c => { clientMap[c.id] = c; });
  return feedback.map(f => ({ ...f, client: clientMap[f.clientId] || null }));
}

// --- BATCH ---

function batchCreateClients(entries) {
  const results = [];
  for (const entry of entries) {
    const existing = readJSON(CLIENTS_FILE).find(c =>
      c.phone.replace(/\D/g, '') === entry.phone.replace(/\D/g, '')
    );

    let client;
    if (existing) {
      client = existing;
    } else {
      client = createClient({
        name: entry.name,
        phone: entry.phone,
        email: entry.email || '',
        address: entry.address || '',
        notes: entry.notes || ''
      });
    }

    if (entry.serviceType && entry.serviceDate) {
      createService({
        clientId: client.id,
        type: entry.serviceType,
        date: entry.serviceDate,
        description: entry.serviceDescription || ''
      });
    }

    results.push({ client, isNew: !existing });
  }
  return results;
}

// --- QUEUE ---

function getQueue() {
  const allPending = getReminders({ status: 'pending' });
  const t = today();
  const ready = allPending.filter(r => r.scheduledDate <= t);

  return ready.map(r => {
    const lastService = getLastService(r.clientId);
    const serviceType = lastService?.type === 'installation' ? 'instalação' : 'manutenção';
    const firstName = r.client?.name?.split(' ')[0] || '';
    const clientFeedback = getFeedback(r.clientId);

    return {
      ...r,
      serviceType,
      serviceDate: lastService?.date,
      firstName,
      feedbackCount: clientFeedback.length,
      lastFeedback: clientFeedback.length > 0 ? clientFeedback[clientFeedback.length - 1] : null
    };
  });
}

// --- COMPANY PROFILE ---

function getCompany() {
  const data = readJSON(COMPANY_FILE);
  return Array.isArray(data) ? {} : data;
}

function saveCompany(data) {
  const current = getCompany();
  const updated = { ...current, ...data, updatedAt: today() };
  writeJSON(COMPANY_FILE, updated);
  return updated;
}

// --- CATALOG ---

function getCatalog(filters = {}) {
  let items = readJSON(CATALOG_FILE);
  if (filters.category) items = items.filter(i => i.category === filters.category);
  if (filters.search) {
    const q = filters.search.toLowerCase();
    items = items.filter(i => i.name.toLowerCase().includes(q));
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

function getCatalogItem(id) {
  return readJSON(CATALOG_FILE).find(i => i.id === id) || null;
}

function createCatalogItem(data) {
  const items = readJSON(CATALOG_FILE);
  const item = {
    id: uuidv4(),
    name: data.name,
    category: data.category || 'material',
    price: parseFloat(data.price) || 0,
    unit: data.unit || 'un',
    photo: data.photo || '',
    description: data.description || '',
    createdAt: today()
  };
  items.push(item);
  writeJSON(CATALOG_FILE, items);
  return item;
}

function updateCatalogItem(id, data) {
  const items = readJSON(CATALOG_FILE);
  const idx = items.findIndex(i => i.id === id);
  if (idx === -1) return null;
  if (data.price !== undefined) data.price = parseFloat(data.price) || 0;
  Object.assign(items[idx], data);
  writeJSON(CATALOG_FILE, items);
  return items[idx];
}

function deleteCatalogItem(id) {
  let items = readJSON(CATALOG_FILE);
  items = items.filter(i => i.id !== id);
  writeJSON(CATALOG_FILE, items);
}

// --- QUOTES ---

function getQuotes(filters = {}) {
  let quotes = readJSON(QUOTES_FILE);
  if (filters.status) quotes = quotes.filter(q => q.status === filters.status);
  if (filters.clientId) quotes = quotes.filter(q => q.clientId === filters.clientId);
  return quotes.sort((a, b) => b.number - a.number);
}

function getQuote(id) {
  return readJSON(QUOTES_FILE).find(q => q.id === id) || null;
}

function getNextQuoteNumber() {
  const quotes = readJSON(QUOTES_FILE);
  if (quotes.length === 0) return 1;
  return Math.max(...quotes.map(q => q.number || 0)) + 1;
}

function createQuote(data) {
  const quotes = readJSON(QUOTES_FILE);
  const number = getNextQuoteNumber();
  const validDays = data.validDays || 15;
  const d = new Date(today() + 'T12:00:00');
  d.setDate(d.getDate() + validDays);
  const validUntil = d.toISOString().split('T')[0];

  const items = (data.items || []).map(item => ({
    catalogId: item.catalogId || null,
    name: item.name,
    description: item.description || '',
    photo: item.photo || '',
    quantity: parseFloat(item.quantity) || 1,
    unitPrice: parseFloat(item.unitPrice) || 0,
    total: (parseFloat(item.quantity) || 1) * (parseFloat(item.unitPrice) || 0)
  }));

  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const discount = parseFloat(data.discount) || 0;

  const quote = {
    id: uuidv4(),
    number,
    clientId: data.clientId || null,
    clientName: data.clientName || '',
    clientPhone: data.clientPhone || '',
    clientAddress: data.clientAddress || '',
    clientDocument: data.clientDocument || '',
    items,
    subtotal,
    discount,
    total: subtotal - discount,
    notes: data.notes || '',
    validDays,
    validUntil,
    status: 'draft',
    createdAt: today(),
    sentAt: null
  };
  quotes.push(quote);
  writeJSON(QUOTES_FILE, quotes);
  return quote;
}

function updateQuote(id, data) {
  const quotes = readJSON(QUOTES_FILE);
  const idx = quotes.findIndex(q => q.id === id);
  if (idx === -1) return null;

  if (data.items) {
    data.items = data.items.map(item => ({
      catalogId: item.catalogId || null,
      name: item.name,
      description: item.description || '',
      photo: item.photo || '',
      quantity: parseFloat(item.quantity) || 1,
      unitPrice: parseFloat(item.unitPrice) || 0,
      total: (parseFloat(item.quantity) || 1) * (parseFloat(item.unitPrice) || 0)
    }));
    data.subtotal = data.items.reduce((s, i) => s + i.total, 0);
    data.discount = parseFloat(data.discount) || quotes[idx].discount || 0;
    data.total = data.subtotal - data.discount;
  }

  Object.assign(quotes[idx], data);
  writeJSON(QUOTES_FILE, quotes);
  return quotes[idx];
}

function updateQuoteStatus(id, status) {
  const quotes = readJSON(QUOTES_FILE);
  const idx = quotes.findIndex(q => q.id === id);
  if (idx === -1) return null;
  quotes[idx].status = status;
  if (status === 'sent') quotes[idx].sentAt = today();
  writeJSON(QUOTES_FILE, quotes);
  return quotes[idx];
}

function deleteQuote(id) {
  let quotes = readJSON(QUOTES_FILE);
  quotes = quotes.filter(q => q.id !== id);
  writeJSON(QUOTES_FILE, quotes);
}

ensureDataDir();

module.exports = {
  getClients, getClient, createClient, updateClient, toggleBlacklist, deleteClient,
  getServices, getAllServices, getLastService, createService, updateService,
  getHomeStats,
  getReminders, getTodayReminders, getUpcomingReminders,
  createReminder, updateReminderStatus, skipReminder, cancelClientReminders,
  getDashboardStats,
  generateWhatsAppLink,
  recordFeedback, getFeedback, getAllFeedback,
  batchCreateClients,
  getQueue,
  getCompany, saveCompany,
  getCatalog, getCatalogItem, createCatalogItem, updateCatalogItem, deleteCatalogItem,
  getQuotes, getQuote, createQuote, updateQuote, updateQuoteStatus, deleteQuote
};
