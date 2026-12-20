// מאגר נתונים בזיכרון. משמש בבדיקות ובהדגמה בדפדפן.
// המאגר הקבוע בשרת (sqlite-store.js) מממש בדיוק את אותן פונקציות.

export function createMemoryStore() {
  const conversations = new Map();
  const bookings = new Map();
  const events = [];
  const meta = new Map();
  let nextId = 1;
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  return {
    getConversation(phone) {
      return clone(conversations.get(phone)) || null;
    },
    saveConversation(conv) {
      conversations.set(conv.phone, clone(conv));
    },
    listConversations() {
      return [...conversations.values()].map(clone);
    },
    createBooking(booking) {
      const id = nextId;
      nextId += 1;
      bookings.set(id, clone({ ...booking, id }));
      return id;
    },
    getBooking(id) {
      return clone(bookings.get(Number(id))) || null;
    },
    updateBooking(id, patch) {
      const current = bookings.get(Number(id));
      if (!current) return null;
      const next = { ...current, ...clone(patch) };
      bookings.set(Number(id), next);
      return clone(next);
    },
    listBookings() {
      return [...bookings.values()].map(clone);
    },
    logEvent(type, data, at) {
      events.push({ type, data: clone(data), at });
    },
    listEvents(sinceMs = 0) {
      return events.filter((e) => e.at >= sinceMs).map(clone);
    },
    getMeta(key) {
      return meta.has(key) ? clone(meta.get(key)) : null;
    },
    setMeta(key, value) {
      meta.set(key, clone(value));
    },
  };
}
