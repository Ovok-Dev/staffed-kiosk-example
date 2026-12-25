import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource-variable/open-sans/index.css";

import { config } from "./lib/config";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html needs a #root element");

const Kiosk = lazy(() => (config.mode === "caregiver-tablet" ? import("./components/TabletApp") : import("./App")));

createRoot(root).render(
  <StrictMode>
    <Suspense>
      <Kiosk />
    </Suspense>
  </StrictMode>,
);
