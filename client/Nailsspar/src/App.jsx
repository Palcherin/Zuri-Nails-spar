import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import Navbar from './Components/layout/Navbar.jsx';
import Footer from './Components/layout/Footer.jsx';
import InspoDetail from './Components/inspo/inspoDetails.jsx';

import HomePage      from './Pages/HomePage.jsx';
import InspoPage     from './Pages/inspoPage.jsx';
import ServicesIndex from './Pages/ServicesIndex.jsx';
import ServicePage   from './Pages/ServicePage.jsx'; 
import TeamPage      from './Pages/TeamPage.jsx';
import ShopPage      from './Pages/ShopPage.jsx';
import { Pricing } from './Components/Pricing.jsx';
import PricingPage from './Pages/pricingPage.jsx';
import More from './Pages/More.jsx';
import MoreSections from './Pages/moreSections.jsx';
import { ScrollToHash } from './Pages/moreSections.jsx';
import Booking from './Components/Booking.jsx';
import BookingFlow from './Components/Booking/BookingFlow.jsx';
import Contact from './Pages/Contact.jsx';
import AdminApp from './Components/admins/sections/adminApp.jsx';
import AdminLogin from './Components/admins/sections/adminLogin.jsx';
import AdminLayout from './Components/admins/sections/AdminLayout.jsx';
import AdminDashboard from './Components/admins/adminDashboard.jsx';
import RequireAuth from './Components/admins/sections/requireAuth.jsx';






// A new page opens at the top, like a normal website.
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
};
<ScrollToHash />

const NotFound = () => (
  <div className='wrap grid justify-items-start gap-4 py-20'>
    <h1 className='text-4xl'>Page not found</h1>
    <p className='text-muted'>That address doesn't match any page on this site.</p>
    <div className='flex gap-3'>
      <Link className='btn' to='/'>Back to home</Link>
      <Link className='btn-ghost' to='/inspo'>Browse inspo</Link>
    </div>
  </div>
);

// Separate inner component, lives inside <BrowserRouter>
const AppLayout = () => {
  return (
    <>
      <ScrollToTop />
      <Navbar />

      <Routes>
        {/* Public routes */}
        <Route path='/'         element={<HomePage />} />
        <Route path='/home'         element={<HomePage />} />
        <Route path='/inspo'    element={<InspoPage />} />
        <Route path='/inspo/:id' element={<InspoDetail />} />
        <Route path='/services' element={<ServicesIndex />} />
        <Route path='/services/:slug' element={<ServicePage />} />
        <Route path="/inspo/:id" element={<InspoDetail />} />
        <Route path='/services' element={<ServicesIndex />} />
        <Route path='/services/:slug' element={<ServicePage />} />
        <Route path='/shop'        element={<ShopPage />} />
        <Route path='/team'        element={<TeamPage />} />
        <Route path='/team/:slug'   element={<TeamPage />} />
        <Route path='/pricing' element ={<PricingPage/>}/>
        <Route path='more' element={<MoreSections/>}/>
        <Route path='more/:slug' element={<MoreSections/>}/>
        <Route path="/more" element={<More />} />
        <Route path="/admin/login" element={<AdminLogin/>} />
        <Route path="/admin" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
        <Route path="/admin/*" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
        {/* <Route path='/admin/*' element={<AdminLayout/>} /> */}
        
      
        <Route path='/contact' element={<Contact
  onSubmit={async (m) => {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(m),
    })
    if (!res.ok) throw new Error('failed')
  }}
/>}/>
        <Route path='/booking' element={<BookingFlow/>} />
    

        {/* Coming soon
        
        <Route path='/book'        element={<BookPage />} />
        <Route path='/manage/:ref' element={<ManageBookingPage />} />
        */}

        <Route path='*' element={<NotFound />} />
      </Routes>

      <Footer />
    </>
  );
};

// App just provides the Router
function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;