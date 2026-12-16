import ReactDOM from 'react-dom/client';
import { io } from 'socket.io-client';
import init from './init.jsx';
import { initMonitoring } from './monitoring.js';

initMonitoring();

const start = async () => {
  const root = ReactDOM.createRoot(document.querySelector('#chat'));
  const socket = io();
  root.render(await init(socket));
};

start();
