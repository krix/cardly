import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { requestPersistentStorage } from './lib/db.js';

requestPersistentStorage();

export default mount(App, { target: document.getElementById('app') });
