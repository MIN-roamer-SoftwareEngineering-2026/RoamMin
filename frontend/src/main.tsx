
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./i18n";
import "./index.css";
import "./account.css";
import "./destination.css";
import "./themes.css";
import "./atlas.css";
import "./atlas-app.css";
import "./motion.css";
import "./showcase.css";
import "./field-guide/guide.css";
import { applyTheme, readTheme } from "./theme";

applyTheme(readTheme());

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
