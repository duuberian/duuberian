/* Piece geometry only: Chessground remains responsible for move legality. */
globalThis.HoverGeometry = (() => {
  const roles = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const defaults = {
    pawn: 'w', pawnLeft: 'q', pawnRight: 'e',
    knightLeft: 'a', knightRight: 'd', knight: 'n',
    bishop: ' ', rookLeft: '1', rookRight: '3', rook: 'r',
    queen: 's', king: 'Shift'
  };
  function squareAt(x, y, rect, black) {
    const col = Math.floor((x - rect.left) * 8 / rect.width);
    const row = Math.floor((y - rect.top) * 8 / rect.height);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return String.fromCharCode(97 + (black ? 7 - col : col)) + (black ? row + 1 : 8 - row);
  }
  function center(square, rect, black) {
    const file = square.charCodeAt(0) - 97, rank = Number(square[1]) - 1;
    return { x: rect.left + ((black ? 7 - file : file) + .5) * rect.width / 8,
      y: rect.top + ((black ? rank : 7 - rank) + .5) * rect.height / 8 };
  }
  function candidates(pieces, dest, action, color, black) {
    const role = action.startsWith('pawn') ? 'pawn' : action.startsWith('knight') ? 'knight'
      : action.startsWith('rook') ? 'rook' : action;
    const own = pieces.filter(p => p.role === role && p.color === color).sort((a, b) =>
      (black ? -1 : 1) * a.square.localeCompare(b.square));
    // Left/right is always from the player's current screen perspective.
    let sources = own;
    if (action.endsWith('Left') && role !== 'pawn') sources = own.slice(0, 1);
    if (action.endsWith('Right') && role !== 'pawn') sources = own.length > 1 ? own.slice(-1) : [];
    const occupied = new Map(pieces.map(p => [p.square, p]));
    return sources.filter(p => {
      const dx = dest.charCodeAt(0) - p.square.charCodeAt(0);
      const dy = Number(dest[1]) - Number(p.square[1]);
      const ax = Math.abs(dx), ay = Math.abs(dy), target = occupied.get(dest);
      if (!ax && !ay) return false;
      const castle = role === 'king' && dy === 0 && (p.square[1] === '1' || p.square[1] === '8') &&
        ((ax === 2 && !target) || (target?.role === 'rook' && target.color === color));
      if (target?.color === color && !castle) return false;
      if (castle) return true; // Chessground checks castling rights and check.
      if (role === 'knight') return ax * ay === 2;
      if (role === 'king') return Math.max(ax, ay) === 1;
      if (role === 'pawn') {
        const forward = color === 'white' ? 1 : -1;
        if (action === 'pawnLeft' || action === 'pawnRight') {
          const screenDx = black ? -dx : dx;
          if (screenDx !== (action === 'pawnLeft' ? -1 : 1)) return false;
          // Empty diagonals are allowed as candidates for en passant/premoves.
          return ax === 1 && dy === forward;
        }
        return dx === 0 && !target && (dy === forward ||
          (dy === 2 * forward && Number(p.square[1]) === (color === 'white' ? 2 : 7) &&
            !occupied.has(p.square[0] + (Number(p.square[1]) + forward))));
      }
      if (role === 'bishop' && ax !== ay) return false;
      if (role === 'rook' && dx !== 0 && dy !== 0) return false;
      if (role === 'queen' && ax !== ay && dx !== 0 && dy !== 0) return false;
      const steps = Math.max(ax, ay);
      for (let i = 1; i < steps; i++) {
        const sq = String.fromCharCode(p.square.charCodeAt(0) + Math.sign(dx) * i) +
          (Number(p.square[1]) + Math.sign(dy) * i);
        if (occupied.has(sq)) return false;
      }
      return true;
    });
  }
  return { roles, defaults, squareAt, center, candidates };
})();
