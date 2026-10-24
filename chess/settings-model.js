globalThis.HoverSettings = (() => {
  const defaults = HoverGeometry.defaults;
  const actions = {
    pawn: ['♙', 'Pawn forward', 'One square. Or two from its starting rank.', 'pawn'],
    pawnLeft: ['♙', 'Capture left', 'A diagonal capture to your screen’s left.', 'pawn'],
    pawnRight: ['♙', 'Capture right', 'A diagonal capture to your screen’s right.', 'pawn'],
    knightLeft: ['♘', 'Left knight', 'The knight on the left of your screen.', 'knight'],
    knightRight: ['♘', 'Right knight', 'The knight on the right of your screen.', 'knight'],
    knight: ['♘', 'Any knight · optional', 'Extra shortcut. Unassigned in the original layout.', 'knight'],
    bishop: ['♗', 'Bishop', 'A diagonal move to your hovered square.', 'bishop'],
    rookLeft: ['♖', 'Left rook', 'The rook on the left of your screen.', 'rook'],
    rookRight: ['♖', 'Right rook', 'The rook on the right of your screen.', 'rook'],
    rook: ['♖', 'Any rook · optional', 'Extra shortcut. Unassigned in the original layout.', 'rook'],
    queen: ['♕', 'Queen', 'Straight lines and diagonals.', 'queen'],
    king: ['♔', 'King', 'One square, or a permitted castling move.', 'king']
  };
  function validate(value) {
    if (!value || typeof value !== 'object' || !value.keys || typeof value.keys !== 'object') throw new Error('Invalid settings.');
    if (!['auto', 'white', 'black'].includes(value.color)) throw new Error('Choose a valid piece colour.');
    const keys = {}, used = new Set();
    for (const action of Object.keys(defaults)) {
      const key = value.keys[action];
      if (typeof key !== 'string' || !(key === '' || key === ' ' || key === 'Shift' || /^[a-z0-9]$/.test(key)))
        throw new Error('Use a letter, number, Space or Shift for each shortcut.');
      if (key && used.has(key)) throw new Error('Each shortcut needs a different key. Clear the other binding first.');
      if (key) used.add(key);
      keys[action] = key;
    }
    return { keys, color: value.color };
  }
  return { defaults, actions, validate, display: key => key === ' ' ? 'Space' : key ? key.length === 1 ? key.toUpperCase() : key : '—' };
})();
