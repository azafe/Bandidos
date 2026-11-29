// src/App.jsx
import { Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import EmployeeStatementPage from "./pages/employees/EmployeeStatementPage";
import ChatPage from "./pages/chat/ChatPage";
import { ChatProvider } from "./context/ChatContext";

import DashboardHome from "./pages/DashboardHome";
import ServicesListPage from "./pages/services/ServicesListPage";
import ServiceFormPage from "./pages/services/ServiceFormPage";
import AgendaPage from "./pages/agenda/AgendaPage";
import PlanillaPage from "./pages/agenda/planilla/PlanillaPage";
import DailyExpensesPage from "./pages/expenses/DailyExpensesPage";
import FixedExpensesPage from "./pages/expenses/FixedExpensesPage";
import DailyIncomesPage from "./pages/expenses/DailyIncomesPage";
import SuppliersPage from "./pages/suppliers/SuppliersPage";
import SupplierDetailPage from "./pages/suppliers/SupplierDetailPage";
import TrasladosSettingsPage from "./pages/traslados/TrasladosSettingsPage";
import TrasladosResultadosPage from "./pages/traslados/TrasladosResultadosPage";
import TrasladosRendicionesPage from "./pages/traslados/TrasladosRendicionesPage";
import BandimovilesLayout, { BandimovilesIndex, BandimovilesRutas } from "./pages/traslados/BandimovilesLayout";
import EmployeesPage from "./pages/employees/EmployeesPage";
import EmployeeDetailPage from "./pages/employees/EmployeeDetailPage";
import LoginPage from "./pages/auth/LoginPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import SuspendedPage from "./pages/auth/SuspendedPage";
import CustomersPage from "./pages/customers/CustomersPage";
import PetsPage from "./pages/pets/PetsPage";
import PetDetailPage from "./pages/pets/PetDetailPage";
import ServiceTypesPage from "./pages/catalog/ServiceTypesPage";
import PaymentMethodsPage from "./pages/catalog/PaymentMethodsPage";
import ExpenseCategoriesPage from "./pages/catalog/ExpenseCategoriesPage";
import UsersPage from "./pages/admin/UsersPage";
import SuperAdminPage from "./pages/admin/SuperAdminPage";
import PetShopPage from "./pages/petshop/PetShopPage";
import PetshopStockPage from "./pages/petshop/stock/PetshopStockPage";
import TiendaPedidosPage from "./pages/petshop/pedidos/TiendaPedidosPage";
import ComunicacionesPage from "./pages/comunicaciones/ComunicacionesPage";
import BookingSettingsPage from "./pages/booking/BookingSettingsPage";
import NuevaSucursalPage from "./pages/sucursal/NuevaSucursalPage";
import InversoresPage from "./pages/inversores/InversoresPage";
import InversorPage from "./pages/inversores/InversorPage";
import PresentacionInversorPage from "./pages/inversores/PresentacionInversorPage";
import PublicBookingPage from "./pages/public/PublicBookingPage";
import ReservationManagePage from "./pages/public/ReservationManagePage";
import TiendaPage from "./pages/public/TiendaPage";

import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import { isModuleEnabled } from "./lib/modules";
import ThemeApplier from "./components/ui/ThemeApplier";
import ErrorDialog from "./components/ui/ErrorDialog";

function DashboardHomeWrapper() {
  const { user } = useAuth();
  if (user?.role === "super_admin") {
    return <Navigate to="/admin/super" replace />;
  }
  if (user?.role === "staff") {
    return <Navigate to="/agenda" replace />;
  }
  return <DashboardHome />;
}

function StaffGuard({ children, redirectTo = "/agenda" }) {
  const { user } = useAuth();
  if (user?.role === "staff") {
    return <Navigate to={redirectTo} replace />;
  }
  return children;
}

// Pantallas de configuración que solo ve el admin del local.
function AdminGuard({ children }) {
  const { user } = useAuth();
  if (user?.role !== "admin") {
    return <Navigate to="/agenda" replace />;
  }
  return children;
}

// Pantalla de un módulo apagado para este local: vuelve al inicio.
function ModuleGuard({ module, children }) {
  const { user } = useAuth();
  if (!isModuleEnabled(user, module)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function App() {
  return (
    <AuthProvider>
      <ChatProvider>
      <ThemeApplier />
      <ErrorDialog />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/suspended" element={<SuspendedPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* Web de reservas: pública, sin login ni menú del panel. */}
        <Route path="/reservar/:slug" element={<PublicBookingPage />} />
        {/* Modo inversor: a pantalla completa, sin el menú de la app. */}
        <Route
          path="/presentacion/inversores/:id"
          element={<ProtectedRoute><ModuleGuard module="inversores"><AdminGuard><PresentacionInversorPage /></AdminGuard></ModuleGuard></ProtectedRoute>}
        />
        <Route path="/reservar/:slug/turno/:token" element={<ReservationManagePage />} />
        {/* Tienda online del local: pública, pedido por WhatsApp (ver docs/tienda-online.md). */}
        <Route path="/tienda/:slug" element={<TiendaPage />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <MainLayout>
                <Routes>
                  <Route path="/" element={<DashboardHomeWrapper />} />
                  <Route path="/services" element={<StaffGuard><ServicesListPage /></StaffGuard>} />
                  <Route path="/services/new" element={<StaffGuard><ServiceFormPage /></StaffGuard>} />
                  <Route path="/services/:id" element={<StaffGuard><ServiceFormPage /></StaffGuard>} />
                  <Route path="/mi-cuenta" element={<EmployeeStatementPage />} />
                  <Route path="/chat" element={<ChatPage />} />
                  <Route path="/employees/:id/liquidacion" element={<AdminGuard><EmployeeStatementPage /></AdminGuard>} />
                  {/* La planilla del día reemplaza a la agenda. Para volver a la anterior,
                      intercambiar los elementos de estas dos rutas (ver docs/planilla-del-dia.md). */}
                  <Route path="/agenda" element={<PlanillaPage />} />
                  <Route path="/agenda/clasica" element={<AgendaPage />} />
                  <Route path="/traslados" element={<ModuleGuard module="traslados"><BandimovilesLayout /></ModuleGuard>}>
                    <Route index element={<BandimovilesIndex />} />
                    <Route path="dia" element={<BandimovilesRutas />} />
                    <Route path="resultados" element={<AdminGuard><TrasladosResultadosPage /></AdminGuard>} />
                    <Route path="rendiciones" element={<AdminGuard><TrasladosRendicionesPage /></AdminGuard>} />
                    <Route path="configuracion" element={<AdminGuard><TrasladosSettingsPage /></AdminGuard>} />
                  </Route>
                  <Route path="/reservas-online" element={<AdminGuard><BookingSettingsPage /></AdminGuard>} />
                  <Route path="/nueva-sucursal" element={<ModuleGuard module="inversores"><AdminGuard><NuevaSucursalPage /></AdminGuard></ModuleGuard>} />
                  <Route path="/inversores" element={<ModuleGuard module="inversores"><AdminGuard><InversoresPage /></AdminGuard></ModuleGuard>} />
                  <Route path="/inversores/:id" element={<ModuleGuard module="inversores"><AdminGuard><InversorPage /></AdminGuard></ModuleGuard>} />
                  <Route path="/customers" element={<CustomersPage />} />
                  <Route path="/pets" element={<PetsPage />} />
                  <Route path="/pets/:id" element={<PetDetailPage />} />
                  <Route path="/expenses/daily-incomes" element={<DailyIncomesPage />} />
                  <Route path="/expenses/daily" element={<DailyExpensesPage />} />
                  <Route path="/expenses/fixed" element={<StaffGuard><FixedExpensesPage /></StaffGuard>} />
                  <Route path="/employees" element={<StaffGuard><EmployeesPage /></StaffGuard>} />
                  <Route path="/employees/:id" element={<StaffGuard><EmployeeDetailPage /></StaffGuard>} />
                  <Route path="/suppliers" element={<ModuleGuard module="suppliers"><StaffGuard><SuppliersPage /></StaffGuard></ModuleGuard>} />
                  <Route path="/suppliers/:id" element={<ModuleGuard module="suppliers"><StaffGuard><SupplierDetailPage /></StaffGuard></ModuleGuard>} />
                  <Route
                    path="/catalog/service-types"
                    element={<ServiceTypesPage />}
                  />
                  <Route
                    path="/catalog/payment-methods"
                    element={<StaffGuard><PaymentMethodsPage /></StaffGuard>}
                  />
                  <Route
                    path="/catalog/expense-categories"
                    element={<StaffGuard><ExpenseCategoriesPage /></StaffGuard>}
                  />
                  <Route path="/admin/users" element={<UsersPage />} />
                  <Route path="/admin/super" element={<SuperAdminPage />} />
                  <Route path="/petshop" element={<ModuleGuard module="petshop"><PetShopPage /></ModuleGuard>} />
                  <Route path="/petshop/stock" element={<ModuleGuard module="petshop"><PetshopStockPage /></ModuleGuard>} />
                  <Route path="/petshop/pedidos" element={<ModuleGuard module="petshop"><TiendaPedidosPage /></ModuleGuard>} />
                  <Route path="/comunicaciones" element={<ModuleGuard module="comunicaciones"><ComunicacionesPage /></ModuleGuard>} />
                  <Route path="/recordatorios" element={<Navigate to="/comunicaciones" replace />} />
                </Routes>
              </MainLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
      </ChatProvider>
    </AuthProvider>
  );
}

export default App;
