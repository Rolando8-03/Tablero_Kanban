// Mini Trello - Frontend only (localStorage)
const PASS_PREFIX = 'enc:';
const PASS_SALT = 'mini_trello_salt';
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function encodeBase64(value){
  const bytes = textEncoder.encode(value);
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function decodeBase64(value){
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return textDecoder.decode(bytes);
}

function encryptPassword(plain){
  if(!plain) return '';
  return PASS_PREFIX + encodeBase64(`${PASS_SALT}:${plain}`);
}

function decryptPassword(encoded){
  if(!encoded) return '';
  const payload = encoded.startsWith(PASS_PREFIX) ? encoded.slice(PASS_PREFIX.length) : encoded;
  try{
    const decoded = decodeBase64(payload);
    return decoded.startsWith(`${PASS_SALT}:`) ? decoded.slice(PASS_SALT.length + 1) : decoded;
  } catch {
    return '';
  }
}

function serializeUsersWithEncryption(raw){
  const users = JSON.parse(raw || '[]');
  return JSON.stringify(users.map(user => {
    if(!user || typeof user !== 'object') return user;
    const pass = user.pass || '';
    if(!pass) return {...user, pass: ''};
    if(String(pass).startsWith(PASS_PREFIX)) return {...user, pass: String(pass)};
    return {...user, pass: encryptPassword(String(pass))};
  }));
}

function deserializeUsersWithDecryption(raw){
  const users = JSON.parse(raw || '[]');
  return JSON.stringify(users.map(user => {
    if(!user || typeof user !== 'object') return user;
    const pass = user.pass || '';
    if(!pass) return {...user, pass: ''};
    return {...user, pass: decryptPassword(String(pass))};
  }));
}

const originalSetItem = localStorage.setItem.bind(localStorage);
const originalGetItem = localStorage.getItem.bind(localStorage);

localStorage.setItem = function(key, value){
  let payload = value;
  if(key === 'mini_users'){
    try{
      payload = serializeUsersWithEncryption(value);
    } catch(err){
      console.warn('No se pudo encriptar usuarios antes de guardar.', err);
    }
  }
  return originalSetItem(key, payload);
};

localStorage.getItem = function(key){
  const value = originalGetItem(key);
  if(key !== 'mini_users' || !value) return value;
  try{
    return deserializeUsersWithDecryption(value);
  } catch(err){
    console.warn('No se pudo desencriptar usuarios al leer.', err);
    return value;
  }
};

(function migratePasswordStorage(){
  const legacy = originalGetItem('mini_users');
  if(!legacy) return;
  try{
    const users = JSON.parse(legacy || '[]');
    if(!Array.isArray(users)) return;
    const needsEncryption = users.some(user => user && typeof user === 'object' && user.pass && !String(user.pass).startsWith(PASS_PREFIX));
    if(needsEncryption){
      originalSetItem('mini_users', serializeUsersWithEncryption(JSON.stringify(users)));
    }
  } catch(err){
    console.warn('No se pudo migrar contraseñas existentes.', err);
  }
})();
(function(){
  const SELECTORS = {
    auth: '#auth', boardSection: '#boardSection', board:'#board', btnAddList: '#btnAddList',
    listTemplate:'#listTemplate', cardTemplate:'#cardTemplate', btnLogout:'#btnLogout',
    tabLogin:'#tabLogin', tabRegister:'#tabRegister', loginForm:'#loginForm', registerForm:'#registerForm'
  };

  // Helpers for storage
  const storage = {
    getUsers(){return JSON.parse(localStorage.getItem('mini_users')||'[]')},
    saveUsers(u){localStorage.setItem('mini_users', JSON.stringify(u))},
    getCurrent(){return localStorage.getItem('mini_current')},
    setCurrent(name){localStorage.setItem('mini_current', name)},
    clearCurrent(){localStorage.removeItem('mini_current')},
    getBoard(user){
      const key = 'mini_board_'+user; const raw = localStorage.getItem(key);
      if(raw) return JSON.parse(raw);
      // default 3 lists
      const board = [{id: id(), title:'To Do', cards:[]},{id:id(), title:'In Progress', cards:[]},{id:id(), title:'Done', cards:[]}];
      localStorage.setItem(key, JSON.stringify(board)); return board;
    },
    saveBoard(user, board){localStorage.setItem('mini_board_'+user, JSON.stringify(board))}
  };

  function id(){return Math.random().toString(36).slice(2,9)}

  function validateLoginData(user, pass){
    if(!user){ alert('Debes ingresar tu usuario.'); return false; }
    if(!pass){ alert('Debes ingresar tu contraseña.'); return false; }
    return true;
  }

  function validateRegisterData({user, email, pass}){
    if(!user){ alert('El nombre de usuario es obligatorio.'); return false; }
    if(user.length < 3){ alert('El nombre de usuario debe tener al menos 3 caracteres.'); return false; }
    if(/\s/.test(user)){ alert('El nombre de usuario no puede contener espacios.'); return false; }
    if(!email){ alert('El correo electrónico es obligatorio.'); return false; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if(!emailRegex.test(email)){ alert('Ingresa un correo electrónico válido.'); return false; }
    if(!pass){ alert('La contraseña es obligatoria.'); return false; }
    if(pass.length < 6){ alert('La contraseña debe tener al menos 6 caracteres.'); return false; }
    if(!/[A-Za-z]/.test(pass) || !/\d/.test(pass)){ alert('La contraseña debe incluir letras y números.'); return false; }
    return true;
  }

  // UI refs
  const authEl = document.querySelector(SELECTORS.auth);
  const boardSection = document.querySelector(SELECTORS.boardSection);
  const boardEl = document.querySelector(SELECTORS.board);
  const btnAddList = document.querySelector(SELECTORS.btnAddList);
  const listTpl = document.querySelector(SELECTORS.listTemplate);
  const cardTpl = document.querySelector(SELECTORS.cardTemplate);
  const searchCards = document.getElementById('searchCards');
  const filterDue = document.getElementById('filterDue');
  const boardFeedback = document.getElementById('boardFeedback');

  // Auth refs
  const tabLogin = document.querySelector(SELECTORS.tabLogin);
  const tabRegister = document.querySelector(SELECTORS.tabRegister);
  const loginForm = document.querySelector(SELECTORS.loginForm);
  const registerForm = document.querySelector(SELECTORS.registerForm);
  const btnLogout = document.querySelector(SELECTORS.btnLogout);


  // Initial wiring
  function init(){
    bindAuth();
    searchCards.addEventListener('input', filterCards);
    filterDue.addEventListener('change', filterCards);
    document.getElementById('exportBoard').addEventListener('click', exportBoard);
    document.getElementById('importBoard').addEventListener('change', importBoard);
    const current = storage.getCurrent();
    // Always start at login screen. Clear any previous session so the user must log in explicitly.
    if(current){ storage.clearCurrent(); }
    // ensure header user area hidden until authenticated
    document.getElementById('userArea').style.display = 'none';
    // ensure modal is hidden on startup
    const maybeModal = document.getElementById('cardModal'); if(maybeModal) maybeModal.classList.add('hidden');
  }

  function bindAuth(){
    tabLogin.addEventListener('click', ()=>{tabLogin.classList.add('active'); tabRegister.classList.remove('active'); loginForm.classList.remove('hidden'); registerForm.classList.add('hidden')});
    tabRegister.addEventListener('click', ()=>{tabRegister.classList.add('active'); tabLogin.classList.remove('active'); registerForm.classList.remove('hidden'); loginForm.classList.add('hidden')});

    loginForm.addEventListener('submit', e=>{
      e.preventDefault(); const user = document.getElementById('loginUser').value.trim(); const pass = document.getElementById('loginPass').value;
      if(!validateLoginData(user, pass)) return;
      const users = storage.getUsers(); const found = users.find(u=>u.user.toLowerCase()===user.toLowerCase() && u.pass===pass);
      if(found){ storage.setCurrent(found.user); showBoardFor(found.user); } else { alert('Credenciales incorrectas.'); }
    });

    registerForm.addEventListener('submit', e=>{
      e.preventDefault(); const user = document.getElementById('regUser').value.trim(); const email = document.getElementById('regEmail').value.trim(); const pass = document.getElementById('regPass').value;
      if(!validateRegisterData({user, email, pass})) return;
      const users = storage.getUsers();
      if(users.find(u=>u.user.toLowerCase()===user.toLowerCase())){ alert('El usuario ya existe'); return; }
      if(users.find(u=>(u.email||'').toLowerCase()===email.toLowerCase())){ alert('El correo electrónico ya está registrado'); return; }
      users.push({user, email: email.toLowerCase(), pass}); storage.saveUsers(users); storage.setCurrent(user); alert('Cuenta creada — bienvenido '+user); showBoardFor(user);
    });

    btnLogout.addEventListener('click', ()=>{ storage.clearCurrent(); location.reload(); });

    // no auto-continue UI — login/registro only
  }

  function showBoardFor(user){
    authEl.classList.add('hidden'); boardSection.classList.remove('hidden'); document.getElementById('boardTitle').textContent = user + "'s Tablero";
    // show logout UI
    const userArea = document.getElementById('userArea'); userArea.style.display = 'block'; userArea.querySelector('#btnLogout').style.display='inline-block';
    loadBoard(user);
    btnAddList.addEventListener('click', ()=>{ addListPrompt(user) });
  }

  function loadBoard(user){
    boardEl.innerHTML = '';
    const board = storage.getBoard(user);
    board.forEach(list => renderList(list, user));
    filterCards();
  }

  function filterCards(){
    const cards = [...boardEl.querySelectorAll('.card-item')];
    let visible = 0;
    cards.forEach((node) => {
      const card = {
        title: node.querySelector('.card-title').textContent,
        description: node.querySelector('.card-desc').textContent,
        labels: [...node.querySelectorAll('.chip')].map(chip => chip.textContent),
        due: node.dataset.due,
      };
      node.hidden = !BoardTools.matches(card, searchCards.value, filterDue.value);
      if (!node.hidden) visible += 1;
    });
    boardFeedback.textContent = `${visible} de ${cards.length} tareas`;
  }

  function exportBoard(){
    const user = storage.getCurrent();
    if (!user) return;
    const data = JSON.stringify({ version: 1, lists: collectBoardFromDOM(user) }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tablero-kanban.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importBoard(event){
    const input = event.currentTarget;
    const file = input.files[0];
    const user = storage.getCurrent();
    try {
      if (!file || !user) return;
      if (file.size > 2_000_000) throw new Error('El archivo supera los 2 MB.');
      const lists = BoardTools.importBoard(JSON.parse(await file.text()));
      if (!confirm('¿Reemplazar el tablero actual por el del archivo?')) return;
      storage.saveBoard(user, lists);
      loadBoard(user);
      boardFeedback.textContent = 'Tablero importado.';
    } catch (error) {
      boardFeedback.textContent = `No se pudo importar el tablero. ${error.message}`;
    } finally {
      input.value = '';
    }
  }

  function renderList(list, user){
    const frag = listTpl.content.cloneNode(true);
    const el = frag.querySelector('.list'); el.dataset.id = list.id;
    const title = frag.querySelector('.list-title'); title.textContent = list.title;
    const cardsEl = frag.querySelector('.cards');

    // Add existing cards
    list.cards.forEach(c=>{
      const cardNode = createCardNode(c);
      cardsEl.appendChild(cardNode);
    });

    // actions
    frag.querySelector('.add-task').addEventListener('click', ()=>{
      // open modal to create a task in this list
      openCardModal({listId: list.id});
    });
    frag.querySelector('.remove-list').addEventListener('click', ()=>{
      if(!confirm('Eliminar lista y sus tareas?')) return; removeList(list.id, user);
    });

    // title edit
    title.addEventListener('blur', ()=>{ list.title = title.textContent.trim() || 'Sin título'; storage.saveBoard(user, collectBoardFromDOM(user)); });

    // dragover allow
    cardsEl.addEventListener('dragover', e=>{ e.preventDefault(); const after = getDragAfterElement(cardsEl, e.clientY); const dragging = document.querySelector('.dragging'); if(!dragging) return; if(after==null) cardsEl.appendChild(dragging); else cardsEl.insertBefore(dragging, after); });

    // attach add to DOM
    boardEl.appendChild(frag);

    // wire up card events for newly added cards
    Array.from(boardEl.querySelectorAll('.card-item')).forEach(wireCardEvents);
  }

  function createCardNode(card){
    const node = cardTpl.content.cloneNode(true).querySelector('.card-item');
    node.dataset.id = card.id;
    node.dataset.due = card.due || '';
    node.tabIndex = 0;
    node.setAttribute('aria-describedby', 'moveHint');
    // Title and description
    node.querySelector('.card-title').textContent = card.title || (card.text || 'Sin título');
    node.querySelector('.card-desc').textContent = card.description || '';
    // avatar (initials)
    const avatar = node.querySelector('.avatar');
    const name = (card.title || card.text || 'T');
    const initials = name.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase();
    avatar.textContent = initials;
    // due date
    if(card.due){ node.querySelector('.card-due').textContent = new Date(`${card.due}T12:00:00`).toLocaleDateString(); } else { node.querySelector('.card-due').textContent = ''; }
    // labels
    const labelsEl = node.querySelector('.card-labels'); labelsEl.innerHTML = '';
    (card.labels||[]).forEach(l=>{
      const chip = document.createElement('div'); chip.className = 'chip'; chip.textContent = l.trim();
      // simple color mapping
      const key = l.trim().toLowerCase(); if(key.includes('urg')||key.includes('imp')) chip.classList.add('label-red');
      else if(key.includes('ui')||key.includes('ux')) chip.classList.add('label-purple');
      else if(key.includes('back')||key.includes('api')) chip.classList.add('label-blue');
      else chip.classList.add('label-green');
      labelsEl.appendChild(chip);
    });

    return node;
  }

  function wireCardEvents(card){
    if (card.dataset.wired) return;
    card.dataset.wired = 'true';
    const content = card.querySelector('.card-content');
    const del = card.querySelector('.del-card');

    card.addEventListener('dragstart', ()=>{ card.classList.add('dragging'); });
    card.addEventListener('dragend', ()=>{
      card.classList.remove('dragging'); // save current state
      const user = storage.getCurrent(); storage.saveBoard(user, collectBoardFromDOM(user));
    });
    card.addEventListener('keydown', (event) => {
      if (event.target !== card) return;
      const user = storage.getCurrent();
      if (!user) return;
      const listId = card.closest('.list').dataset.id;
      if (event.key === 'Enter') {
        openCardModal({ listId, cardId: card.dataset.id });
        return;
      }
      if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const lists = collectBoardFromDOM(user);
      const sourceIndex = lists.findIndex(list => list.id === listId);
      const destination = lists[sourceIndex + (event.key === 'ArrowLeft' ? -1 : 1)];
      if (!destination) return;
      const source = lists[sourceIndex];
      const cardIndex = source.cards.findIndex(item => item.id === card.dataset.id);
      if (cardIndex < 0) return;
      destination.cards.push(...source.cards.splice(cardIndex, 1));
      storage.saveBoard(user, lists);
      loadBoard(user);
      [...boardEl.querySelectorAll('.card-item')].find(node => node.dataset.id === card.dataset.id)?.focus();
      boardFeedback.textContent = `Tarjeta movida a ${destination.title}.`;
    });
    // open modal when double-clicking the card (avoids accidental opens)
    card.addEventListener('dblclick', (e)=>{
      if(e.target.classList.contains('del-card')) return; const currentUser = storage.getCurrent(); if(!currentUser) return; openCardModal({listId: card.closest('.list').dataset.id, cardId: card.dataset.id});
    });

    // content editable blur not used in new design
    del.addEventListener('click', ()=>{
      if(!confirm('Eliminar tarea?')) return; const user = storage.getCurrent(); removeCardById(card.dataset.id, user); renderFullBoard(user);
    });
  }

  function getDragAfterElement(container, y){
    const draggableElements = [...container.querySelectorAll('.card-item:not(.dragging):not([hidden])')];
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect(); const offset = y - box.top - box.height/2; if(offset < 0 && offset > closest.offset){ return {offset: offset, element: child}; } else return closest;
    }, {offset: Number.NEGATIVE_INFINITY}).element;
  }

  function collectBoardFromDOM(user){
    const lists = Array.from(boardEl.querySelectorAll('.list')); const out = lists.map(l => {
      const lid = l.dataset.id; const title = l.querySelector('.list-title').textContent.trim(); const cards = Array.from(l.querySelectorAll('.card-item')).map(c=>({
        id:c.dataset.id,
        title: c.querySelector('.card-title').textContent.trim(),
        description: c.querySelector('.card-desc').textContent.trim(),
        labels: Array.from(c.querySelectorAll('.chip')).map(s=>s.textContent.trim()),
        due: c.dataset.due || ''
      })); return {id:lid, title, cards};
    });
    return out;
  }

  function removeList(idToRemove, user){
    const board = collectBoardFromDOM(user).filter(l=>l.id!==idToRemove); storage.saveBoard(user, board); renderFullBoard(user);
  }

  function removeCardById(cardId, user){
    const board = collectBoardFromDOM(user).map(l=>({...l, cards: l.cards.filter(c=>c.id!==cardId)})); storage.saveBoard(user, board);
  }

  function renderListUpdate(listId, user){
    // re-render whole board for simplicity
    renderFullBoard(user);
  }

  function renderFullBoard(user){ boardEl.innerHTML=''; loadBoard(user); }

  function addListPrompt(user){ const title = prompt('Nombre de la nueva lista:'); if(!title) return; const board = storage.getBoard(user); board.push({id:id(), title, cards:[]}); storage.saveBoard(user, board); renderFullBoard(user); }

  // Modal create/edit helpers (created on demand)
  let modalState = {listId:null, cardId:null};
  let modalCreated = false;

  // Helpers for modal change detection and clearing
  function getModalSnapshot(modal){
    if(!modal) return null;
    const title = modal.querySelector('#modalTitle');
    const desc = modal.querySelector('#modalDesc');
    const labels = modal.querySelector('#modalLabels');
    const due = modal.querySelector('#modalDue');
    return {
      title: title ? title.value : '',
      desc: desc ? desc.value : '',
      labels: labels ? labels.value : '',
      due: due ? due.value : ''
    };
  }

  function hasModalChanges(modal, snapshot){
    if(!modal || !snapshot) return false;
    const current = getModalSnapshot(modal);
    return current.title !== snapshot.title || current.desc !== snapshot.desc || current.labels !== snapshot.labels || current.due !== snapshot.due;
  }

  function clearModalFields(modal){
    if(!modal) return;
    ['modalTitle','modalDesc','modalLabels','modalDue'].forEach(id=>{ const el = modal.querySelector('#'+id); if(el) el.value = ''; });
  }

  function ensureModal(){
    if(modalCreated) return;
    const modal = document.createElement('div'); modal.id = 'cardModal'; modal.className = 'modal hidden';
    modal.innerHTML = `
      <div class="modal-panel">
        <h3 id="modalHeading">Nueva tarea</h3>
        <label>Título</label>
        <input id="modalTitle" type="text" placeholder="Título de la tarea" />
        <label>Descripción</label>
        <textarea id="modalDesc" rows="4" placeholder="Descripción detallada (opcional)"></textarea>
        <label>Etiquetas (separadas por comas)</label>
        <input id="modalLabels" type="text" placeholder="p. ej. Urgente,UI" />
        <label>Fecha límite</label>
        <input id="modalDue" type="date" />
        <div class="modal-actions">
          <button id="modalCancel" class="btn ghost">Cancelar</button>
          <button id="modalSave" class="btn primary">Guardar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const modalCancel = modal.querySelector('#modalCancel');
    const modalSave = modal.querySelector('#modalSave');

    // Cancel with confirmation if there are unsaved changes
    modalCancel.addEventListener('click', ()=>{
      const initial = modal._initialSnapshot;
      if(initial && hasModalChanges(modal, initial)){
        if(!confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) return;
      }
      modal.classList.add('hidden');
      modalState = {listId:null,cardId:null};
      clearModalFields(modal);
      modal._initialSnapshot = null;
    });

    modalSave.addEventListener('click', ()=>{
      try{
        const user = storage.getCurrent();
        if(!user) return alert('Sesión no encontrada');
        let board = storage.getBoard(user) || [];
        let list = board.find(l=>l.id===modalState.listId);

        // If list is not found in storage, try to reconstruct from DOM (UI may have been re-rendered) and fallback to first list
        if(!list){
          const fallback = collectBoardFromDOM(user);
          if(fallback && fallback.length){
            // save reconstructed state and try to find the intended list id
            storage.saveBoard(user, fallback);
            board = fallback;
            list = board.find(l=>l.id===modalState.listId) || board[0];
          }
        }

        if(!list) return alert('No hay listas disponibles para guardar la tarjeta');

        const titleEl = modal.querySelector('#modalTitle'); const descEl = modal.querySelector('#modalDesc'); const labelsEl = modal.querySelector('#modalLabels'); const dueEl = modal.querySelector('#modalDue');
        if(modalState.cardId){
          const card = list.cards.find(c=>c.id===modalState.cardId);
          if(card){
            card.title = titleEl.value.trim();
            card.description = descEl.value.trim();
            card.labels = labelsEl.value.split(',').map(s=>s.trim()).filter(Boolean);
            card.due = dueEl.value || '';
          }
        } else {
          const newCard = {id:id(), title: titleEl.value.trim() || 'Sin título', description: descEl.value.trim(), labels: labelsEl.value.split(',').map(s=>s.trim()).filter(Boolean), due: dueEl.value || ''};
          list.cards.unshift(newCard);
        }

        storage.saveBoard(user, board);
        // re-render before closing so UI reflects saved state
        renderFullBoard(user);

        // close modal and cleanup after successful save
        modal.classList.add('hidden');
        modalState = {listId:null,cardId:null};
        clearModalFields(modal);
        modal._initialSnapshot = null;
      } catch(err){
        console.error('Error saving card:', err);
        alert('Error al guardar la tarjeta: ' + (err && err.message ? err.message : err));
      }
    });

    // backdrop (click outside panel) - use same confirm + cleanup as cancel button
    modal.addEventListener('click', (e)=>{
      if(e.target !== modal) return;
      const initial = modal._initialSnapshot;
      if(initial && hasModalChanges(modal, initial)){
        if(!confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) return;
      }
      modal.classList.add('hidden');
      modalState = {listId:null,cardId:null};
      clearModalFields(modal);
      modal._initialSnapshot = null;
    });

    // ESC close - same behavior as cancel/backdrop
    document.addEventListener('keydown', (e)=>{
      if(e.key !== 'Escape') return;
      const m = document.getElementById('cardModal');
      if(!m || m.classList.contains('hidden')) return;
      const initial = m._initialSnapshot;
      if(initial && hasModalChanges(m, initial)){
        if(!confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) return;
      }
      m.classList.add('hidden');
      modalState = {listId:null,cardId:null};
      clearModalFields(m);
      m._initialSnapshot = null;
    });

    modalCreated = true;
  }

  function openCardModal({listId, cardId}){
    ensureModal();
    const modal = document.getElementById('cardModal'); const titleEl = modal.querySelector('#modalTitle'); const descEl = modal.querySelector('#modalDesc'); const labelsEl = modal.querySelector('#modalLabels'); const dueEl = modal.querySelector('#modalDue'); const heading = modal.querySelector('#modalHeading');
    modalState = {listId, cardId};
    heading.textContent = cardId ? 'Editar tarea' : 'Nueva tarea';
    if(cardId){
      const user = storage.getCurrent(); const board = storage.getBoard(user); const list = board.find(l=>l.id===listId); const card = list && list.cards.find(c=>c.id===cardId);
      if(card){ titleEl.value = card.title || ''; descEl.value = card.description || ''; labelsEl.value = (card.labels||[]).join(','); dueEl.value = card.due || ''; }
    } else { titleEl.value = ''; descEl.value = ''; labelsEl.value = ''; dueEl.value = ''; }
    // store initial snapshot to detect unsaved changes on cancel
    modal.classList.remove('hidden');
    modal._initialSnapshot = getModalSnapshot(modal);
    setTimeout(()=>{ titleEl.focus(); },80);
  }

  // on start show/hide proper areas and set up dynamic card wiring when new nodes appear
  // MutationObserver to wire up card events when lists/cards are added
  const mo = new MutationObserver(()=>{ Array.from(document.querySelectorAll('.card-item')).forEach(c=>{ if(!c._wired){ wireCardEvents(c); c._wired = true; }}); });
  mo.observe(document, {childList:true, subtree:true});



  // initialize
  init();

})();
