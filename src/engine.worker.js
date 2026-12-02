import { Chess } from 'chess.js';
import { chooseMove } from './engine.js';
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ id: data.id, move: chooseMove(new Chess(data.fen), data.level) });
  } catch (error) {
    self.postMessage({ id: data.id, error: error.message });
  }
};
