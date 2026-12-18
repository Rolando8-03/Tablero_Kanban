(function (root) {
  function today(now = new Date()) {
    const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
    return parts.map((part) => String(part).padStart(2, '0')).join('-');
  }

  function matches(card, search, due, date = today()) {
    const content = [card.title, card.description, ...card.labels].join(' ').toLocaleLowerCase('es');
    const terms = search.toLocaleLowerCase('es').trim().split(/\s+/).filter(Boolean);
    if (!terms.every((term) => content.includes(term))) return false;
    if (due === 'all') return true;
    if (due === 'none') return !card.due;
    if (!card.due) return false;
    if (due === 'late') return card.due < date;
    if (due === 'upcoming') return card.due > date;
    return card.due === date;
  }

  function importBoard(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.lists) || value.lists.length > 100) {
      throw new Error('El archivo debe contener un tablero exportado con la versión 1.');
    }
    const seen = new Set();
    const string = (v, limit) => typeof v === 'string' && v.length <= limit;
    const unique = (id) => {
      if (!string(id, 128) || !id || seen.has(id)) return false;
      seen.add(id);
      return true;
    };
    const validDate = (date) => {
      if (date === '') return true;
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
      const parsed = new Date(`${date}T00:00:00Z`);
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
    };
    return value.lists.map((list) => {
      if (!list || !unique(list.id) || !string(list.title, 200) || !Array.isArray(list.cards) || list.cards.length > 1000) {
        throw new Error('El tablero contiene una lista inválida o repetida.');
      }
      const cards = list.cards.map((card) => {
        if (!card || !unique(card.id) || !string(card.title, 300) || !string(card.description, 12000) ||
            !validDate(card.due) || !Array.isArray(card.labels) || card.labels.length > 30 ||
            !card.labels.every((label) => string(label, 120))) {
          throw new Error('El tablero contiene una tarjeta inválida o repetida.');
        }
        return { id: card.id, title: card.title, description: card.description, due: card.due, labels: card.labels };
      });
      return { id: list.id, title: list.title, cards };
    });
  }

  const tools = { importBoard, matches, today };
  if (typeof module !== 'undefined') module.exports = tools;
  else root.BoardTools = tools;
})(globalThis);
