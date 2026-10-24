(() => {
  const M = HoverSettings, $ = selector => document.querySelector(selector);
  const local = typeof chrome !== 'undefined' && !!chrome.runtime?.id && !!chrome.storage?.local;
  let settings = { keys: { ...M.defaults }, color: 'auto' }, connected = false, dirty = false, editing = null;
  let hovered = null, moved = false, filter = 'all', connecting = false;
  const examples = {
    pawn: ['e2', 'e4'], pawnLeft: ['e4', 'd5'], pawnRight: ['e4', 'f5'],
    knightLeft: ['b1', 'c3'], knightRight: ['g1', 'f3'], knight: ['g1', 'f3'],
    bishop: ['c1', 'f4'], rookLeft: ['a1', 'a4'], rookRight: ['h1', 'h4'], rook: ['a1', 'a4'],
    queen: ['d1', 'h5'], king: ['e1', 'e2']
  };
  let practiceAction = 'pawn';
  function exchange(action, value) {
    if (local) return (async () => {
      if (action === 'save') await chrome.storage.local.set(M.validate(value));
      const saved = await chrome.storage.local.get(['keys', 'color']);
      return { settings: M.validate({ keys: { ...M.defaults, ...saved.keys }, color: saved.color || 'auto' }), version: chrome.runtime.getManifest().version };
    })();
    return new Promise((resolve, reject) => {
      const id = crypto.randomUUID();
      let retry;
      const cleanup = () => { clearTimeout(timer); clearInterval(retry); window.removeEventListener('message', receive); };
      const timer = setTimeout(() => { cleanup(); reject(new Error('Install or reload version 0.2.0 or newer, then reload this page.')); }, 1800);
      function receive(event) {
        if (event.source !== window || event.origin !== location.origin || event.data?.channel !== 'hover-chess-settings-response' || event.data.id !== id) return;
        cleanup();
        if (event.data.ok) resolve(event.data); else reject(new Error(event.data.error));
      }
      window.addEventListener('message', receive);
      const send = () => window.postMessage({ channel: 'hover-chess-settings-request', id, action, settings: value }, location.origin);
      if (action === 'read') retry = setInterval(send, 200); // Content scripts can start after deferred page scripts.
      send();
    });
  }
  function note(text) { $('#save-note').textContent = text; }
  function updateSave() { $('#save').disabled = !connected || !dirty; }
  function changed() { dirty = true; note(connected ? 'Unsaved changes.' : 'Preview only · connect the extension to save.'); updateSave(); }
  function renderBindings() {
    $('#bindings').replaceChildren(...Object.entries(M.actions).map(([action, [symbol, name, help, group]]) => {
      const row = document.createElement('div'); row.className = 'binding'; row.dataset.group = group;
      row.hidden = filter !== 'all' && filter !== group;
      const icon = document.createElement('span'); icon.className = 'piece-icon'; icon.textContent = symbol; icon.setAttribute('aria-hidden', 'true');
      const copy = document.createElement('div'); copy.className = 'binding-copy';
      const title = document.createElement('strong'); title.textContent = name;
      const hint = document.createElement('p'); hint.textContent = help; copy.append(title, hint);
      const key = document.createElement('button'); key.className = 'key-button'; key.textContent = M.display(settings.keys[action]);
      key.dataset.action = action; key.setAttribute('aria-label', `Change ${name} shortcut, currently ${M.display(settings.keys[action])}`);
      key.addEventListener('click', () => {
        editing = action; $('#key-title').textContent = name;
        $('#key-preview').textContent = M.display(settings.keys[action]);
        $('#key-error').textContent = 'Escape cancels. Backspace clears this shortcut.';
        $('#key-dialog').showModal();
      });
      row.append(icon, copy, key); return row;
    }));
    $('#color').value = settings.color;
  }
  async function connect() {
    if (connecting) return;
    connecting = true;
    $('#connection-title').textContent = 'Looking for your extension…'; $('#reconnect').hidden = true;
    try {
      const result = await exchange('read'); connected = true;
      if (!dirty) settings = M.validate(result.settings);
      $('#connection').dataset.state = 'connected';
      $('#connection-title').textContent = `Extension connected · v${result.version}`;
      $('#connection-detail').textContent = 'Save here to update this browser’s shortcuts. No account needed.';
      note(dirty ? 'Unsaved changes.' : 'Loaded from your extension.'); renderBindings(); renderPractice();
    } catch (error) {
      connected = false; $('#connection').dataset.state = 'offline';
      $('#connection-title').textContent = 'Extension not connected'; $('#connection-detail').textContent = error.message;
      $('#reconnect').hidden = false; note('Preview mode · install the extension to save.');
    } finally { connecting = false; updateSave(); }
  }
  function renderPractice() {
    moved = false; hovered = null;
    const [from, dest] = examples[practiceAction], symbol = M.actions[practiceAction][0];
    const key = settings.keys[practiceAction];
    $('#practice-copy').replaceChildren(document.createTextNode('Hover the highlighted square and press '));
    const kbd = document.createElement('kbd'); kbd.textContent = M.display(key); $('#practice-copy').append(kbd, document.createTextNode(' to move the ' + M.actions[practiceAction][3] + '.'));
    if (!key) $('#practice-copy').textContent = 'This shortcut is cleared. Assign a key to try it here.';
    $('#practice-result').textContent = 'Just a practice board. No game, no opponent.';
    $('#practice-board').replaceChildren();
    for (let rank = 8; rank >= 1; rank--) for (let file = 0; file < 8; file++) {
      const sq = String.fromCharCode(97 + file) + rank;
      const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'square'; cell.dataset.square = sq;
      if ((file + rank) % 2 === 0) cell.classList.add('dark');
      if (sq === dest) cell.classList.add('target');
      if (sq === from) cell.textContent = symbol;
      if (sq === dest && practiceAction.startsWith('pawn') && practiceAction !== 'pawn') cell.textContent = '♟';
      cell.setAttribute('aria-label', sq + (sq === from ? ', source piece' : sq === dest ? ', target square' : ''));
      cell.addEventListener('mouseenter', () => { hovered = sq; if (document.activeElement === $('#practice-piece')) document.activeElement.blur(); });
      cell.addEventListener('focus', () => { hovered = sq; });
      cell.addEventListener('click', () => { hovered = sq; if (sq === dest) $('#practice-result').textContent = 'Square selected. Now press ' + M.display(key) + '.'; });
      $('#practice-board').append(cell);
    }
  }
  document.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if ($('#key-dialog').open && editing) {
      if (['Escape', 'Tab', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      const key = ['Backspace', 'Delete'].includes(event.key) ? '' : event.key.length === 1 ? event.key.toLowerCase() : event.key;
      try {
        settings = M.validate({ ...settings, keys: { ...settings.keys, [editing]: key } });
        $('#key-dialog').close(); editing = null; changed(); renderBindings(); renderPractice();
      } catch (error) { $('#key-preview').textContent = M.display(key); $('#key-error').textContent = error.message; }
      return;
    }
    if (event.target instanceof HTMLElement && (event.target.matches('input,select,textarea') || event.target.isContentEditable)) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const [from, dest] = examples[practiceAction];
    if (!moved && hovered === dest && key === settings.keys[practiceAction]) {
      event.preventDefault(); moved = true;
      $(`[data-square="${from}"]`).textContent = '';
      const cell = $(`[data-square="${dest}"]`); cell.textContent = M.actions[practiceAction][0]; cell.classList.remove('target'); cell.classList.add('moved');
      $('#practice-result').textContent = `Nice. ${from} → ${dest}. That’s the whole idea.`;
    }
  }, true);
  $('#key-dialog').addEventListener('close', () => { editing = null; });
  $('#key-cancel').addEventListener('click', () => $('#key-dialog').close());
  $('#practice-board').addEventListener('mouseleave', () => { hovered = null; });
  window.addEventListener('blur', () => { hovered = null; });
  $('#reconnect').addEventListener('click', connect);
  $('#practice-reset').addEventListener('click', renderPractice);
  $('#reset').addEventListener('click', () => { settings.keys = { ...M.defaults }; changed(); note(connected ? 'Original piece keys restored. Click Save to extension.' : 'Original piece keys previewed. Connect the extension to save.'); renderBindings(); renderPractice(); });
  $('#color').addEventListener('change', event => { settings.color = event.target.value; changed(); });
  $('.filter').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]'); if (!button) return;
    filter = button.dataset.filter;
    for (const b of document.querySelectorAll('[data-filter]')) { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); }
    renderBindings();
  });
  $('#save').addEventListener('click', async () => {
    const submitted = M.validate(settings), signature = JSON.stringify(submitted);
    $('#save').disabled = true; note('Saving…');
    try {
      await exchange('save', submitted);
      dirty = JSON.stringify(settings) !== signature;
      note(dirty ? 'Newer changes are not saved yet.' : 'Saved to your extension. Ready when you are.');
    } catch (error) { connected = false; note(error.message); $('#connection').dataset.state = 'offline'; $('#connection-title').textContent = 'Connection lost · reconnect to save'; $('#reconnect').hidden = false; }
    finally { updateSave(); }
  });
  const practiceSelect = document.createElement('select'); practiceSelect.id = 'practice-piece'; practiceSelect.setAttribute('aria-label', 'Practice shortcut');
  for (const [action, [, name]] of Object.entries(M.actions)) { const option = document.createElement('option'); option.value = action; option.textContent = name; practiceSelect.append(option); }
  practiceSelect.addEventListener('change', () => { practiceAction = practiceSelect.value; renderPractice(); });
  $('#practice-title').after(practiceSelect);
  for (const [selector, values] of [['.files', 'abcdefgh'], ['.ranks', '87654321']]) {
    $(selector).replaceChildren(...[...values].map(value => { const span = document.createElement('span'); span.textContent = value; return span; }));
  }
  if (local) { $('#download').href = 'https://duuberian.com/chess/hover-chess-keys.zip'; }
  renderBindings(); renderPractice(); connect();
})();
