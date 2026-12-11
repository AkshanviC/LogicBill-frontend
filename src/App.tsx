// import { useState } from 'react'
// import reactLogo from './assets/react.svg'
// import viteLogo from '/vite.svg'
import './App.css'
import AVBInvoice from './pages/invoices/avb'
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import CreateInvoice from './pages/invoices/createInvoice';
import InvoiceListComponent from './pages/invoices/InvoiceList';
import { ToastContainer } from 'react-toastify';
import CreateUser from './pages/signup/signup';
import AuthScreens from './pages/signin/login';
import ProtectedRoute from './protectedRoutes';
import CreateTrailer from './pages/trailer/create';
import TrailerListComponent from './pages/trailer/list';
import CreateDriver from './pages/driver/create';
import DriverListComponent from './pages/driver/list';
import CreateAddress from "./pages/address/create";
import AddressList from "./pages/address/list";
import { ROUTES } from './utils/routes';
import ClientList from './pages/client/list';
import CreateClient from './pages/client/create';


function App() {
  // const [count, setCount] = useState(0)
  const router = createBrowserRouter([
    {
      path: "/avb",
      element: <ProtectedRoute><AVBInvoice /></ProtectedRoute>,
    },
    {
      path: "/create-invoice",
      element: <ProtectedRoute><CreateInvoice /></ProtectedRoute>,
    },
    {
      path: "/invoiceList",
      element: <ProtectedRoute><InvoiceListComponent /></ProtectedRoute>
    },
    {
      path: "/create-user",
      element: <ProtectedRoute adminOnly><CreateUser /></ProtectedRoute>
    },
    {
      path: "/",
      element: <AuthScreens />
    },
    {
      path: "/create-trailer",
      element: <ProtectedRoute><CreateTrailer /></ProtectedRoute>
    },
    {
      path: "/list-trailer",
      element: <ProtectedRoute><TrailerListComponent /></ProtectedRoute>
    },
    {
      path: "/create-driver",
      element: <ProtectedRoute><CreateDriver /></ProtectedRoute>
    },
    {
      path: "/list-driver",
      element: <ProtectedRoute><DriverListComponent /></ProtectedRoute>
    },
    {
      path:`${ROUTES.createAddress}`,
      element:<ProtectedRoute><CreateAddress /></ProtectedRoute>
    },
    {
      path:`${ROUTES.addressList}`,
      element: <ProtectedRoute><AddressList /></ProtectedRoute>
    },
    {
      path:`${ROUTES.clientList}`,
      element: <ProtectedRoute><ClientList /></ProtectedRoute>
    },
    {
      path:`${ROUTES.createClient}`,
      element: <ProtectedRoute><CreateClient /></ProtectedRoute>
    },
  ])
  return (
    <>
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover theme="light" />
      <RouterProvider router={router} />
    </>
  )
}

export default App
