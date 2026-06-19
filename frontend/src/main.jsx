// Point d'entrée React
import React    from "react";
import ReactDOM from "react-dom/client";
import App      from "./App";
import "./styles/library.css";
import "./styles/auth.css";
import "./styles/catalog.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
