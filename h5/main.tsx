import React from "react";
import { createRoot } from "react-dom/client";
import "./h5.css";
import { H5GameApp } from "./H5GameApp";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <H5GameApp />
    </React.StrictMode>
  );
}
