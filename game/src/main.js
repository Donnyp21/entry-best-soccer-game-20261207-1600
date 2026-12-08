// Ember Cup — boot: find the canvas and start the game.
import { createGame } from './game.js';

const canvas = document.getElementById('game');
createGame(canvas);
