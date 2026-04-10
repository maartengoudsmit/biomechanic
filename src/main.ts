import { mount } from 'svelte';
import App from './App.svelte';
import { gameLoop } from './engine.js';

// Start the engine — loads save, applies offline progress, begins ticking
gameLoop.start();

mount(App, { target: document.getElementById('app')! });
