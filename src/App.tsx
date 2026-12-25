import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './lib/auth'
import { RequireAuth, SiteLayout } from './components/Layout'
import Home from './pages/Home'
import Gallery from './pages/Gallery'
import TemplateDetail from './pages/TemplateDetail'
import { LIcon } from './components/Icon'
import Login from './pages/Login'
import Editor from './pages/Editor'
import Checkout from './pages/Checkout'
import Account from './pages/Account'
import GiftView from './pages/GiftView'
import { Privacy, Terms } from './pages/Legal'
import AdminLayout from './admin/AdminLayout'
import Dashboard from './admin/Dashboard'
import Orders from './admin/Orders'
import Templates from './admin/Templates'
import TemplateEdit from './admin/TemplateEdit'
import Customers from './admin/Customers'
import MusicAdmin from './admin/MusicAdmin'
import Settings from './admin/Settings'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Recipient view: full screen, no header, no login */}
          <Route path="/g/:token" element={<GiftView />} />

          <Route element={<SiteLayout />}>
            <Route index element={<Home />} />
            <Route path="templates" element={<Gallery />} />
            <Route path="t/:slug" element={<TemplateDetail />} />
            <Route path="login" element={<Login />} />
            <Route path="create/:slug" element={<Editor />} />
            <Route path="edit/:projectId" element={<RequireAuth><Editor /></RequireAuth>} />
            <Route path="checkout/:projectId" element={<RequireAuth><Checkout /></RequireAuth>} />
            <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="*" element={<div className="container section center stack" style={{ justifyItems: 'center' }}><LIcon name="searchHeart" size={80} trigger="loop" /><h2>ไม่พบหน้านี้</h2></div>} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="templates" element={<Templates />} />
            <Route path="templates/:id" element={<TemplateEdit />} />
            <Route path="customers" element={<Customers />} />
            <Route path="music" element={<MusicAdmin />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
