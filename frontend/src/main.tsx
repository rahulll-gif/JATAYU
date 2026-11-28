import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './nature-theme.css';
import { initFirebase } from './config/firebase';

initFirebase();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
import './language-layout.css';

import './color-theme.css';
