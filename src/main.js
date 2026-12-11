import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { requestPersistentStorage } from './lib/db.js';
import { initPwaUpdates } from './lib/pwa-update.svelte.js';

requestPersistentStorage();
initPwaUpdates();

export default mount(App, { target: document.getElementById('app') });
