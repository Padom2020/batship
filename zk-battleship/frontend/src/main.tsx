import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import initNoirC from '@noir-lang/noirc_abi';
import initACVM from '@noir-lang/acvm_js';

// Initialize WASM modules before rendering
async function init() {
  try {
    await Promise.all([
      initACVM(),
      initNoirC()
    ]);
    console.log('✅ WASM modules initialized');
  } catch (error) {
    console.error('❌ Failed to initialize WASM modules:', error);
  }
  
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

init();
