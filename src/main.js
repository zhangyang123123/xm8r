import './style.css';
import { GameEngine } from './game/GameEngine.js';
import { UIController } from './ui/UIController.js';

const gameEngine = new GameEngine();
const uiController = new UIController(gameEngine);

document.addEventListener('DOMContentLoaded', () => {
  uiController.init();
});
