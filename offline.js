const KEY = 'daktent-inventaris.offline.v1';
const SESSION_KEY = 'daktent-supabase-session';
const canUseWorker = () => Boolean(navigator.serviceWorker?.controller);
const byId = (session) => typeof session?.user?.id === 'string' ? session.user.id : null;

function read(session) {
  const owner = byId(session);
  if (!owner) return null;
  try {
    const copy = JSON.parse(localStorage.getItem(KEY) || 'null');
    return copy?.owner === owner && Array.isArray(copy.items) && Number.isFinite(copy.savedAt) ? copy : null;
  } catch {
    return null;
  }
}

function currentLocation(item) {
  const location = item.currentLocation || 'Onbekend';
  return item.box ? location + ' · Box ' + item.box : location;
}

function save(session, data, savedAt) {
  const owner = byId(session);
  if (!owner) throw new Error('Log opnieuw in om offline bewaren in te schakelen.');
  const items = data.items.map(({ name, quantity, currentLocation, box }) => ({
    name: String(name ?? ''),
    quantity: Number.isFinite(Number(quantity)) ? Number(quantity) : 1,
    currentLocation: String(currentLocation ?? ''),
    box: Number.isInteger(Number(box)) && Number(box) > 0 ? Number(box) : null
  }));
  localStorage.setItem(KEY, JSON.stringify({ owner, savedAt, items }));
}

function clear() {
  localStorage.removeItem(KEY);
}

const dateLabel = (time) => new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' }).format(time);
const normalize = (value) => String(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('nl');

function status(session) {
  const copy = read(session);
  return copy ? 'Opgeslagen op ' + dateLabel(copy.savedAt) + '. Alleen lezen; zonder foto’s.'
    : canUseWorker() ? 'Naam, aantal, locatie en box. Gebruik dit alleen op je eigen apparaat.'
      : 'Offlinefunctie wordt geladen. Vernieuw de app als deze melding blijft staan.';
}

function render(root, copy, retry, signOut, remove) {
  root.innerHTML = '<main class="offline-inventory"><p class="eyebrow pink">Offline · alleen lezen</p><h1>Offline inventaris</h1><p data-offline-time></p><p>Dit zijn de laatst bekende locaties. Wijzigingen op een ander apparaat zijn hier nog niet zichtbaar.</p><label class="offline-search">Zoek op artikel, locatie of box<input type="search" placeholder="Bijv. ducttape of box 1" spellcheck="false"></label><p data-offline-count role="status"></p><ul data-offline-list></ul><div class="offline-actions"><button type="button" class="primary" data-offline-retry>Opnieuw verbinden</button><button type="button" class="secondary" data-offline-remove>Offline kopie verwijderen</button><button type="button" class="secondary" data-offline-signout>Uitloggen</button></div></main>';
  root.querySelector('[data-offline-time]').textContent = 'Bijgewerkt op ' + dateLabel(copy.savedAt);
  const input = root.querySelector('input');
  const list = root.querySelector('[data-offline-list]');
  const count = root.querySelector('[data-offline-count]');
  const items = [...copy.items].sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  function filter() {
    const terms = normalize(input.value).trim().split(/\s+/).filter(Boolean);
    const results = items.filter((item) => {
      const text = normalize(item.name + ' ' + currentLocation(item));
      return terms.every((term) => text.includes(term));
    });
    count.textContent = results.length === 0 ? 'Geen artikelen gevonden.' : results.length === 1 ? '1 artikel' : results.length + ' artikelen';
    list.replaceChildren(...results.map((item) => {
      const li = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = item.name;
      const details = document.createElement('span');
      details.textContent = 'Aantal: ' + item.quantity + ' · ' + currentLocation(item);
      li.append(title, details);
      return li;
    }));
  }
  input.addEventListener('input', filter);
  root.querySelector('[data-offline-retry]').onclick = retry;
  root.querySelector('[data-offline-signout]').onclick = signOut;
  root.querySelector('[data-offline-remove]').onclick = remove;
  filter();
}

export const offline = { read, save, clear, status, render, canUseWorker, sessionKey: SESSION_KEY, key: KEY };
