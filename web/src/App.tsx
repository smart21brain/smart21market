import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from '@/components/Layout';
import { LoadingScreen, Skeleton } from '@/components/ui';
import { useApp } from '@/state/AppState';
import Home from '@/pages/Home';
import Shop from '@/pages/Shop';
import Product from '@/pages/Product';
import Cart from '@/pages/Cart';
import { Categories, Brands, Sell, Legal, Help, NotFound } from '@/pages/Misc';

// Code-split the heavier, less-visited areas so the storefront stays fast.
const Checkout = lazy(() => import('@/pages/Checkout'));
const Orders = () => import('@/pages/Orders');
const Account = () => import('@/pages/Account');
const Seller = () => import('@/pages/seller/Seller');
const Admin = () => import('@/pages/admin/Admin');
const named = <T extends Record<string, any>>(loader: () => Promise<T>, key: keyof T) => lazy(() => loader().then((m) => ({ default: m[key] })));

const OrderConfirmation = named(Orders, 'OrderConfirmation'), OrdersList = named(Orders, 'OrdersList'), OrderDetail = named(Orders, 'OrderDetail');
const AccountLayout = named(Account, 'AccountLayout'), Profile = named(Account, 'Profile'), Wishlist = named(Account, 'Wishlist'), Addresses = named(Account, 'Addresses'), HistoryPage = named(Account, 'HistoryPage'), Notifications = named(Account, 'Notifications'), Security = named(Account, 'Security');
const SellerLayout = named(Seller, 'SellerLayout'), SellerOverview = named(Seller, 'SellerOverview'), SellerProducts = named(Seller, 'SellerProducts'), ProductForm = named(Seller, 'ProductForm'), SellerInventory = named(Seller, 'SellerInventory'), SellerOrders = named(Seller, 'SellerOrders'), SellerCustomers = named(Seller, 'SellerCustomers'), SellerReports = named(Seller, 'SellerReports'), SellerEarnings = named(Seller, 'SellerEarnings'), SellerStore = named(Seller, 'SellerStore');
const AdminLayout = named(Admin, 'AdminLayout'), AdminOverview = named(Admin, 'AdminOverview'), AdminSellers = named(Admin, 'AdminSellers'), AdminCustomers = named(Admin, 'AdminCustomers'), AdminProducts = named(Admin, 'AdminProducts'), AdminCategories = named(Admin, 'AdminCategories'), AdminOrders = named(Admin, 'AdminOrders'), AdminRefunds = named(Admin, 'AdminRefunds'), AdminPayments = named(Admin, 'AdminPayments'), AdminDiscounts = named(Admin, 'AdminDiscounts'), AdminBanners = named(Admin, 'AdminBanners'), AdminDelivery = named(Admin, 'AdminDelivery'), AdminReports = named(Admin, 'AdminReports'), AdminSettings = named(Admin, 'AdminSettings');

const Fallback = () => <div className="mx-auto max-w-6xl space-y-4 p-6"><Skeleton className="h-16" /><Skeleton className="h-96" /></div>;

export default function App() {
  const { authReady } = useApp();
  // animated loading screen: shown until the session/cart are restored (min. 600ms so it never flashes)
  const [minDone, setMinDone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMinDone(true), 600); return () => clearTimeout(t); }, []);
  if (!authReady || !minDone) return <LoadingScreen />;

  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="category/:slug" element={<Shop />} />
          <Route path="flash-deals" element={<Shop mode="flash" />} />
          <Route path="new-arrivals" element={<Shop mode="new" />} />
          <Route path="categories" element={<Categories />} />
          <Route path="brands" element={<Brands />} />
          <Route path="product/:slug" element={<Product />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:number" element={<OrderConfirmation />} />
          <Route path="sell" element={<Sell />} />
          <Route path="help" element={<Help />} />
          <Route path="legal/:kind" element={<Legal />} />
          <Route path="account" element={<AccountLayout />}>
            <Route index element={<Profile />} />
            <Route path="orders" element={<OrdersList />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="addresses" element={<Addresses />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="security" element={<Security />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="seller" element={<SellerLayout />}>
          <Route index element={<SellerOverview />} />
          <Route path="products" element={<SellerProducts />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="inventory" element={<SellerInventory />} />
          <Route path="orders" element={<SellerOrders />} />
          <Route path="customers" element={<SellerCustomers />} />
          <Route path="reports" element={<SellerReports />} />
          <Route path="earnings" element={<SellerEarnings />} />
          <Route path="store" element={<SellerStore />} />
        </Route>

        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="sellers" element={<AdminSellers />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="refunds" element={<AdminRefunds />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="discounts" element={<AdminDiscounts />} />
          <Route path="banners" element={<AdminBanners />} />
          <Route path="delivery" element={<AdminDelivery />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
