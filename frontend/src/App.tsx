import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { Shell } from "./components/layout/Shell";
import { TooltipProvider } from "./components/ui/Tooltip";
import { FormHost } from "./components/forms/FormHost";
import { ConfirmDeleteHost } from "./components/ui/ConfirmDelete";
import ContactDetail from "./pages/ContactDetail";
import Contacts from "./pages/Contacts";
import DealDetail from "./pages/DealDetail";
import Deals from "./pages/Deals";
import NotFound from "./pages/NotFound";
import OrganizationDetail from "./pages/OrganizationDetail";
import { CommandPalette } from "./components/search/CommandPalette";
import { ShortcutsPanel } from "./components/search/ShortcutsPanel";
import Dashboard from "./pages/Dashboard";
import Organizations from "./pages/Organizations";
import Pipeline from "./pages/Pipeline";
import "./styles/global.css";
import { UIProvider } from "./ui";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 5_000, retry: 1, refetchOnWindowFocus: false },
      mutations: { retry: 0 },
    },
  });
}

export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [qc] = useState(() => client ?? makeQueryClient());
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <UIProvider>
          {children}
          <Toaster position="bottom-right" toastOptions={{ className: "toast" }} />
        </UIProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <Shell
            hosts={
              <>
                <FormHost />
                <ConfirmDeleteHost />
                <CommandPalette />
                <ShortcutsPanel />
              </>
            }
          />
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationDetail />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactDetail />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealDetail />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Providers>
        <AppRoutes />
      </Providers>
    </BrowserRouter>
  );
}
