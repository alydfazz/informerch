'use client';

import { useState, useEffect } from 'react';
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  ArrowUpRight,
  Sparkles,
  Shirt,
  Tag,
  PenTool,
  Laptop,
  CheckCircle2,
  PackageCheck,
  Search,
  ReceiptText,
  Store,
  Boxes,
  AlertTriangle,
  LogIn,
  LogOut,
  ShieldCheck,
  User,
  Pencil,
  Trash2,
} from 'lucide-react';

export default function InformerchApp() {
  const [activeTab, setActiveTab] = useState('STORE');
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // State Form Login / Register
  const [authMode, setAuthMode] = useState('LOGIN');
  const [loginRole, setLoginRole] = useState('CUSTOMER');
  const [authEmail, setAuthEmail] = useState('');
  const [authPasscode, setAuthPasscode] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [orders, setOrders] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [dbError, setDbError] = useState('');

  // Checkout State
  const [orderType, setOrderType] = useState('ONLINE');
  const [selectedCust, setSelectedCust] = useState('');
  const [selectedEmp, setSelectedEmp] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('');
  const [shipCourier, setShipCourier] = useState('COD');
  const [shipAddress, setShipAddress] = useState('');
  const [shipCity, setShipCity] = useState('Purbalingga');

  // Form Tambah Produk Baru
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState('1');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdStock, setNewProdStock] = useState('10');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [invMsg, setInvMsg] = useState('');

  // State Modal Edit Produk
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [orderSuccess, setOrderSuccess] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Ambil keranjang milik user dari database TiDB Cloud
  const fetchUserCart = async (user) => {
    if (!user) return;
    try {
      const res = await fetch(
        `/api/cart?user_role=${user.role}&user_id=${user.id}`
      );
      const data = await res.json();
      if (res.ok && data.items) {
        setCart(data.items);
      }
    } catch {
      // Abaikan jika gagal memuat keranjang
    }
  };

  // Simpan satu item keranjang langsung ke tabel cart_items di TiDB Cloud
  const syncCartItemToDb = async (user, prod_id, qty) => {
    if (!user) return;
    try {
      await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_role: user.role,
          user_id: user.id,
          prod_id,
          qty,
        }),
      });
    } catch {
      // Silent sync
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('informerch_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        applyUserSession(parsed);
      } catch {
        localStorage.removeItem('informerch_user');
      }
    }
  }, []);

  const applyUserSession = (user) => {
    setCurrentUser(user);
    localStorage.setItem('informerch_user', JSON.stringify(user));
    if (user.role === 'CUSTOMER') {
      setOrderType('ONLINE');
      setSelectedCust(String(user.id));
      setShipAddress(user.address || '');
      setActiveTab('STORE');
    } else if (user.role === 'EMPLOYEE') {
      setOrderType('KASIR');
      setSelectedEmp(String(user.id));
    }
    fetchUserCart(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCart([]);
    setIsCartOpen(false);
    localStorage.removeItem('informerch_user');
    setActiveTab('STORE');
  };

  const openLoginModal = () => {
    setAuthMode('LOGIN');
    setAuthEmail('');
    setAuthPasscode('');
    setAuthError('');
    setIsAuthModalOpen(true);
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const payload =
        authMode === 'REGISTER'
          ? {
              action: 'REGISTER',
              email: authEmail,
              cust_name: regName,
              cust_phone: regPhone,
              cust_add: regAddress,
            }
          : {
              action: 'LOGIN',
              role: loginRole,
              email: authEmail,
              passcode: authPasscode,
            };

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Autentikasi gagal');

      // Jika sebelum login user sempat memasukkan item ke keranjang lokal, pindahkan ke database
      if (cart.length > 0) {
        for (const item of cart) {
          await syncCartItemToDb(data.user, item.prod_id, item.qty);
        }
      }

      applyUserSession(data.user);
      setIsAuthModalOpen(false);
      setAuthEmail('');
      setAuthPasscode('');
      fetchAllData();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    setDbError('');
    try {
      const [storeRes, orderRes] = await Promise.all([
        fetch('/api/store'),
        fetch('/api/orders'),
      ]);
      const storeData = await storeRes.json();
      const orderData = await orderRes.json();

      if (!storeRes.ok) {
        throw new Error(storeData.error || 'Gagal terhubung ke database MySQL');
      }

      if (storeData.products) setProducts(storeData.products);
      if (storeData.categories) {
        setCategories(storeData.categories);
        if (storeData.categories.length > 0) setNewProdCat(String(storeData.categories[0].cat_id));
      }
      if (storeData.paymentMethods) {
        setPaymentMethods(storeData.paymentMethods);
        if (storeData.paymentMethods.length > 0 && !selectedMethod) {
          setSelectedMethod(storeData.paymentMethods[0].met_id);
        }
      }
      if (orderData.orders) setOrders(orderData.orders);
    } catch (err) {
      setDbError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setInvMsg('');
    try {
      const res = await fetch('/api/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cat_id: newProdCat,
          prod_name: newProdName,
          prod_desc: newProdDesc,
          prod_price: newProdPrice,
          st_qty: newProdStock,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setInvMsg(`Produk "${newProdName}" berhasil ditambahkan ke database.`);
      setNewProdName('');
      setNewProdPrice('');
      setNewProdDesc('');
      fetchAllData();
    } catch (err) {
      setInvMsg(`Error: ${err.message}`);
    }
  };

  const handleUpdateStock = async (prod_id, currentQty, delta) => {
    const nextQty = Number(currentQty) + delta;
    if (nextQty < 0) return;

    setProducts((prev) =>
      prev.map((p) => (p.prod_id === prod_id ? { ...p, st_qty: nextQty } : p))
    );

    try {
      const res = await fetch('/api/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prod_id, st_qty: nextQty }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengupdate stok di database');
      }
    } catch (err) {
      alert(`Gagal update stok: ${err.message}`);
      fetchAllData();
    }
  };

  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prod_id: editingProduct.prod_id,
          cat_id: editingProduct.cat_id,
          prod_name: editingProduct.prod_name,
          prod_desc: editingProduct.prod_desc,
          prod_price: editingProduct.prod_price,
          st_qty: editingProduct.st_qty,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui produk');

      setInvMsg(`Produk "${editingProduct.prod_name}" berhasil diperbarui.`);
      setEditingProduct(null);
      fetchAllData();
    } catch (err) {
      alert(`Gagal update produk: ${err.message}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    const ok = window.confirm(
      `Yakin ingin menghapus produk "${product.prod_name}" (#${product.prod_id}) secara permanen dari database?`
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/store?prod_id=${product.prod_id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus produk');

      setProducts((prev) => prev.filter((p) => p.prod_id !== product.prod_id));
      setInvMsg(`Produk "${product.prod_name}" berhasil dihapus.`);
    } catch (err) {
      alert(err.message);
    }
    const text = await res.text();
const data = text ? JSON.parse(text) : {};

if (!res.ok) {
  alert(data.error || `Gagal memproses permintaan (Status ${res.status})`);
  return;
}
  };

  const handleUpdateOrderStatus = async (order_id, newOrderStatus, newShipStatus) => {
    setOrders((prev) =>
      prev.map((ord) =>
        ord.order_id === order_id
          ? {
              ...ord,
              order_status: newOrderStatus || ord.order_status,
              ship_status: newShipStatus || ord.ship_status,
            }
          : ord
      )
    );

    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id,
          order_status: newOrderStatus,
          ship_status: newShipStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan perubahan status ke database');
      }
    } catch (err) {
      alert(`Gagal update status: ${err.message}`);
      fetchAllData();
    }
  };

  // Tambah ke keranjang sekaligus simpan ke database TiDB Cloud (tabel cart_items)
  const addToCart = (product) => {
    if (Number(product.st_qty) <= 0) return;
    setOrderSuccess(null);

    const existing = cart.find((item) => item.prod_id === product.prod_id);
    const nextQty = existing ? Number(existing.qty) + 1 : 1;
    if (nextQty > Number(product.st_qty)) return;

    setCart((prev) => {
      if (existing) {
        return prev.map((item) =>
          item.prod_id === product.prod_id ? { ...item, qty: nextQty } : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });

    if (currentUser) {
      syncCartItemToDb(currentUser, product.prod_id, nextQty);
    }
    setIsCartOpen(true);
  };

  const updateQty = (prod_id, delta) => {
    const target = cart.find((item) => item.prod_id === prod_id);
    if (!target) return;

    const nextQty = Number(target.qty) + delta;
    if (nextQty > Number(target.st_qty)) return;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.prod_id === prod_id) {
            if (nextQty <= 0) return null;
            return { ...item, qty: nextQty };
          }
          return item;
        })
        .filter(Boolean)
    );

    if (currentUser) {
      syncCartItemToDb(currentUser, prod_id, nextQty);
    }
  };

  const totalItems = cart.reduce((acc, i) => acc + Number(i.qty), 0);
  const totalAmount = cart.reduce((sum, item) => sum + Number(item.prod_price) * Number(item.qty), 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      setIsCartOpen(false);
      openLoginModal();
      return;
    }
    if (cart.length === 0) return;
    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_type: orderType,
          cust_id: orderType === 'ONLINE' ? selectedCust : null,
          emp_id: orderType === 'KASIR' ? selectedEmp : null,
          met_id: selectedMethod,
          items: cart,
          ship_courier: shipCourier,
          ship_address: shipAddress,
          ship_city: shipCity,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Checkout gagal');

      setOrderSuccess({
        orderId: result.order_id,
        total: result.total,
        type: orderType,
      });
      setCart([]);
      fetchAllData();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatOrderDate = (ord) => {
    const rawDate = ord.order_date || ord.created_at || ord.pay_date;
    if (!rawDate) return '-';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return String(rawDate);
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getCategoryVisual = (catId) => {
    switch (Number(catId)) {
      case 1:
        return {
          icon: <Shirt className="w-11 h-11 text-zinc-900 stroke-[1.4]" />,
          bg: 'bg-[#E8ECEF]',
          tag: 'APPAREL // 01',
        };
      case 2:
        return {
          icon: <Tag className="w-11 h-11 text-zinc-900 stroke-[1.4]" />,
          bg: 'bg-[#F3EFEA]',
          tag: 'MERCH // 02',
        };
      case 3:
        return {
          icon: <PenTool className="w-11 h-11 text-zinc-900 stroke-[1.4]" />,
          bg: 'bg-[#E9EFEA]',
          tag: 'DESK GEAR // 03',
        };
      default:
        return {
          icon: <Laptop className="w-11 h-11 text-zinc-900 stroke-[1.4]" />,
          bg: 'bg-[#ECE9F3]',
          tag: 'CARRY // 04',
        };
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchCat = selectedCategory === 'ALL' || String(p.cat_id) === String(selectedCategory);
    const matchSearch =
      p.prod_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.prod_desc && p.prod_desc.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchCat && matchSearch;
  });

  const displayedOrders =
    currentUser?.role === 'CUSTOMER'
      ? orders.filter(
          (ord) =>
            ord.order_type === 'ONLINE' &&
            String(ord.cust_id) === String(currentUser.id)
        )
      : orders;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 selection:bg-lime-300 selection:text-zinc-950 font-sans">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-30 bg-[#FAFAFA]/85 backdrop-blur-md border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-zinc-950 text-lime-300 flex items-center justify-center font-black text-sm tracking-tighter">
              IF
            </div>
            <span className="font-extrabold tracking-tight text-lg hidden md:inline">
              INFORMERCH<span className="text-zinc-400 font-normal">.STORE</span>
            </span>
          </div>

          {currentUser && (
            <div className="flex items-center gap-1 bg-zinc-200/70 p-1 rounded-full">
              <button
                onClick={() => setActiveTab('STORE')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  activeTab === 'STORE'
                    ? 'bg-zinc-950 text-white'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Catalog</span>
              </button>

              {currentUser.role === 'EMPLOYEE' && (
                <button
                  onClick={() => setActiveTab('INVENTORY')}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    activeTab === 'INVENTORY'
                      ? 'bg-zinc-950 text-white'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  <Boxes className="w-3.5 h-3.5" />
                  <span>Produk & Stok</span>
                </button>
              )}

              <button
                onClick={() => setActiveTab('HISTORY')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  activeTab === 'HISTORY'
                    ? 'bg-zinc-950 text-white'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                <ReceiptText className="w-3.5 h-3.5" />
                <span>
                  {currentUser.role === 'CUSTOMER'
                    ? `Pesanan Saya (${displayedOrders.length})`
                    : `Orders (${displayedOrders.length})`}
                </span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            {currentUser ? (
              <div className="flex items-center gap-2 bg-white border border-zinc-200 pl-3 pr-1.5 py-1 rounded-full">
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    currentUser.role === 'EMPLOYEE'
                      ? 'bg-amber-300 text-zinc-950'
                      : 'bg-lime-300 text-zinc-950'
                  }`}
                >
                  {currentUser.role}
                </span>
                <span className="text-xs font-bold max-w-[110px] truncate hidden sm:inline">
                  {currentUser.name}
                </span>
                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-1.5 rounded-full hover:bg-zinc-100 text-zinc-500 hover:text-red-600 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={openLoginModal}
                className="flex items-center gap-1.5 bg-white border border-zinc-300 text-zinc-900 px-3.5 py-2 rounded-full text-xs font-bold hover:border-zinc-950 transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </button>
            )}

            <button
              onClick={() => setIsCartOpen(true)}
              className="flex items-center gap-2 bg-zinc-950 text-white px-3.5 py-2 rounded-full text-sm font-medium hover:bg-zinc-800 transition active:scale-95"
            >
              <ShoppingBag className="w-4 h-4 text-lime-300" />
              <span className="bg-lime-300 text-zinc-950 text-xs font-bold px-2 py-0.5 rounded-full">
                {totalItems}
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Banner Error Koneksi Database */}
      {dbError && (
        <div className="max-w-7xl mx-auto px-5 pt-6">
          <div className="bg-red-50 border border-red-300 text-red-900 p-4 rounded-2xl flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm">Koneksi Database MySQL Belum Terhubung</p>
              <p className="font-mono bg-red-100 px-2 py-1 rounded">{dbError}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'STORE' && (
        <>
          <section className="max-w-7xl mx-auto px-5 pt-8 pb-10">
            <div className="bg-zinc-950 text-white rounded-3xl p-8 md:p-14 relative overflow-hidden">
              <div className="relative z-10 max-w-2xl">
                <div className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-800 text-lime-300 text-xs font-semibold px-3.5 py-1.5 rounded-full mb-6">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>OFFICIAL MERCHANDISE DROP — INFORMATICS APPAREL</span>
                </div>
                <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.05] mb-5">
                  WEAR THE CODE. <br />
                  <span className="text-zinc-400">REP THE CORPS.</span>
                </h1>
                <p className="text-zinc-400 text-sm md:text-base max-w-lg leading-relaxed mb-8">
                  Koleksi korsa lapangan, jaket pengurus, kaos edisi khusus, hingga perlengkapan meja kerja dengan sistem manajemen stok real-time.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href="#catalog"
                    className="inline-flex items-center gap-2 bg-lime-300 text-zinc-950 font-bold text-sm px-6 py-3.5 rounded-full hover:bg-lime-400 transition"
                  >
                    <span>Explore Drop</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                  {!currentUser && (
                    <button
                      onClick={openLoginModal}
                      className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-700 text-white font-semibold text-sm px-5 py-3.5 rounded-full hover:border-lime-300 transition"
                    >
                      <LogIn className="w-4 h-4 text-lime-300" />
                      <span>Login untuk Simpan Keranjang</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="hidden lg:block absolute right-10 bottom-10 text-right opacity-20 select-none pointer-events-none">
                <p className="font-mono text-7xl font-black tracking-tighter">INFOR</p>
                <p className="font-mono text-5xl font-black tracking-tighter">2026//IF</p>
              </div>
            </div>
          </section>

          <div className="border-y border-zinc-200 bg-white py-3 overflow-hidden mb-10">
            <div className="animate-marquee flex gap-8 text-xs font-bold uppercase tracking-widest text-zinc-400">
              {Array(6)
                .fill('INFORMERCH OFFICIAL STORE • INFOR 2026 EDITION • KORSA & APPAREL • REALTIME STOCK •')
                .map((text, idx) => (
                  <span key={idx}>{text}</span>
                ))}
            </div>
          </div>

          <main id="catalog" className="max-w-7xl mx-auto px-5 pb-24">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
              <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
                <button
                  onClick={() => setSelectedCategory('ALL')}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition ${
                    selectedCategory === 'ALL'
                      ? 'bg-zinc-950 text-white'
                      : 'bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  All ({products.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.cat_id}
                    onClick={() => setSelectedCategory(cat.cat_id)}
                    className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap transition ${
                      String(selectedCategory) === String(cat.cat_id)
                        ? 'bg-zinc-950 text-white'
                        : 'bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    {cat.cat_name}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari korsa, lanyard, stiker..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white border border-zinc-200 rounded-full text-sm focus:outline-none focus:border-zinc-950 transition"
                />
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="h-80 bg-zinc-200/60 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-20 px-5 bg-white rounded-3xl border border-zinc-200">
                <Search className="w-10 h-10 text-zinc-300 mx-auto mb-3 stroke-[1.5]" />
                <p className="text-base font-extrabold text-zinc-900">
                  {searchQuery
                    ? `Produk "${searchQuery}" tidak ditemukan`
                    : 'Belum ada produk di kategori ini'}
                </p>
                <p className="text-xs text-zinc-500 mt-1 mb-5">
                  Coba gunakan kata kunci lain atau tampilkan kembali seluruh katalog produk.
                </p>
                <div className="flex items-center justify-center gap-3">
                  {(searchQuery || selectedCategory !== 'ALL') && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('ALL');
                      }}
                      className="px-5 py-2.5 bg-zinc-950 text-lime-300 text-xs font-bold rounded-full hover:bg-zinc-800 transition"
                    >
                      Reset Pencarian
                    </button>
                  )}
                  {currentUser?.role === 'EMPLOYEE' && (
                    <button
                      onClick={() => setActiveTab('INVENTORY')}
                      className="px-5 py-2.5 bg-zinc-100 text-zinc-900 text-xs font-bold rounded-full hover:bg-zinc-200 transition"
                    >
                      + Tambah Produk Baru
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => {
                  const visual = getCategoryVisual(product.cat_id);
                  const isOut = Number(product.st_qty) <= 0;

                  return (
                    <div
                      key={product.prod_id}
                      className="group bg-white rounded-2xl border border-zinc-200/80 overflow-hidden flex flex-col justify-between hover:border-zinc-950 transition-all duration-300"
                    >
                      <div>
                        <div className={`${visual.bg} h-44 p-5 flex flex-col justify-between relative`}>
                          <div className="flex justify-between items-center">
                            <span className="font-mono text-[11px] font-bold tracking-wider text-zinc-600 bg-white/80 backdrop-blur px-2.5 py-1 rounded-md">
                              {visual.tag}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-md ${
                                isOut
                                  ? 'bg-red-500 text-white'
                                  : Number(product.st_qty) <= 10
                                  ? 'bg-amber-300 text-zinc-950'
                                  : 'bg-zinc-950 text-white'
                              }`}
                            >
                              {isOut ? 'SOLD OUT' : `${product.st_qty} LEFT`}
                            </span>
                          </div>

                          <div className="self-center my-auto transform group-hover:scale-110 transition-transform duration-300">
                            {visual.icon}
                          </div>
                        </div>

                        <div className="p-5">
                          <p className="text-xs font-medium text-zinc-400 mb-1">{product.cat_name}</p>
                          <h2 className="text-lg font-extrabold text-zinc-950 tracking-tight mb-2">
                            {product.prod_name}
                          </h2>
                          <p className="text-xs text-zinc-500 leading-relaxed line-clamp-2">
                            {product.prod_desc}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-2 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                            Price
                          </span>
                          <span className="text-base font-black text-zinc-950">
                            Rp {Number(product.prod_price).toLocaleString('id-ID')}
                          </span>
                        </div>

                        <button
                          onClick={() => addToCart(product)}
                          disabled={isOut}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-zinc-950 text-white hover:bg-lime-300 hover:text-zinc-950 disabled:bg-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{isOut ? 'Habis' : 'Add'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </>
      )}

      {/* Tab Produk & Stok: Khusus EMPLOYEE */}
      {activeTab === 'INVENTORY' && currentUser?.role === 'EMPLOYEE' && (
        <main className="max-w-7xl mx-auto px-5 py-10 pb-24 grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white rounded-3xl border border-zinc-200 p-6 h-fit">
            <h2 className="text-xl font-black tracking-tight mb-1">TAMBAH PRODUK BARU</h2>
            <p className="text-xs text-zinc-500 mb-5">
              Akses khusus pengurus ({currentUser.name})
            </p>

            {invMsg && (
              <div className="mb-4 p-3 rounded-xl bg-lime-100 border border-lime-300 text-xs font-semibold text-zinc-900">
                {invMsg}
              </div>
            )}

            <form onSubmit={handleAddProduct} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tote Bag Informatics"
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Kategori
                </label>
                <select
                  value={newProdCat}
                  onChange={(e) => setNewProdCat(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.cat_id} value={c.cat_id}>
                      {c.cat_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="50000"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Stok Awal
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newProdStock}
                    onChange={(e) => setNewProdStock(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  rows="3"
                  placeholder="Bahan, ukuran, atau detail produk..."
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-zinc-950 text-lime-300 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition"
              >
                + Simpan ke Database
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white rounded-3xl border border-zinc-200 overflow-hidden h-fit">
            <div className="p-6 border-b border-zinc-200">
              <h2 className="text-xl font-black tracking-tight">KELOLA STOK GUDANG</h2>
              <p className="text-xs text-zinc-500">
                Ubah stok cepat (-/+), edit detail produk, atau hapus produk dari database
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-950 text-white text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Produk</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Harga</th>
                    <th className="py-3 px-4 text-center">Stok</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {products.map((p) => (
                    <tr key={p.prod_id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4 font-mono text-xs">#{p.prod_id}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold">{p.prod_name}</p>
                        {p.prod_desc && (
                          <p className="text-[11px] text-zinc-400 line-clamp-1 max-w-[200px]">
                            {p.prod_desc}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500">{p.cat_name}</td>
                      <td className="py-3 px-4 font-semibold whitespace-nowrap">
                        Rp {Number(p.prod_price).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleUpdateStock(p.prod_id, p.st_qty, -1)}
                            className="w-7 h-7 rounded-lg bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-8 text-center font-mono font-bold">{p.st_qty}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateStock(p.prod_id, p.st_qty, 1)}
                            className="w-7 h-7 rounded-lg bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                prod_id: p.prod_id,
                                cat_id: String(p.cat_id),
                                prod_name: p.prod_name,
                                prod_desc: p.prod_desc || '',
                                prod_price: Number(p.prod_price),
                                st_qty: Number(p.st_qty),
                              })
                            }
                            title="Edit Produk"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 hover:bg-amber-200 text-xs font-bold transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            title="Hapus Produk"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 text-xs font-bold transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* Modal Edit Produk */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setEditingProduct(null)}
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-black text-lg tracking-tight">
                  EDIT PRODUK #{editingProduct.prod_id}
                </h2>
                <p className="text-xs text-zinc-500">Perubahan langsung disimpan</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditProduct} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.prod_name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, prod_name: e.target.value })
                  }
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Kategori
                </label>
                <select
                  value={editingProduct.cat_id}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, cat_id: e.target.value })
                  }
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.cat_id} value={c.cat_id}>
                      {c.cat_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Harga (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={editingProduct.prod_price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, prod_price: e.target.value })
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Jumlah Stok
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={editingProduct.st_qty}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, st_qty: e.target.value })
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  rows="3"
                  value={editingProduct.prod_desc}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, prod_desc: e.target.value })
                  }
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="w-1/3 py-3 bg-zinc-100 text-zinc-700 font-bold text-xs uppercase rounded-xl hover:bg-zinc-200 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="w-2/3 py-3 bg-zinc-950 text-lime-300 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tab Riwayat Pesanan (Dilengkapi Kolom Tanggal) */}
      {activeTab === 'HISTORY' && currentUser && (
        <main className="max-w-7xl mx-auto px-5 py-10 pb-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-black tracking-tight">
                {currentUser.role === 'CUSTOMER'
                  ? 'RIWAYAT PESANAN SAYA'
                  : 'REKAP TRANSAKSI DATABASE'}
              </h2>
              <p className="text-xs text-zinc-500">
                {currentUser.role === 'CUSTOMER'
                  ? `Menampilkan riwayat transaksi milik ${currentUser.name}`
                  : 'Data real-time seluruh transaksi online dan kasir (pilih dropdown untuk ubah status)'}
              </p>
            </div>
            <button
              onClick={fetchAllData}
              className="px-4 py-2 bg-zinc-950 text-white text-xs font-bold rounded-full hover:bg-zinc-800 w-fit"
            >
              Refresh Data
            </button>
          </div>

          {displayedOrders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 p-14 text-center">
              <ReceiptText className="w-10 h-10 text-zinc-300 mx-auto mb-3 stroke-[1.5]" />
              <p className="text-sm font-extrabold text-zinc-900">Belum ada riwayat pesanan</p>
              <p className="text-xs text-zinc-500 mt-1 mb-5">
                Pesanan yang kamu checkout akan otomatis muncul di halaman ini.
              </p>
              <button
                onClick={() => setActiveTab('STORE')}
                className="px-5 py-2.5 bg-zinc-950 text-lime-300 text-xs font-bold rounded-full hover:bg-zinc-800 transition"
              >
                Mulai Belanja
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-950 text-white text-[11px] uppercase tracking-wider">
                      <th className="py-3.5 px-4">ID</th>
                      <th className="py-3.5 px-4">Tanggal</th>
                      <th className="py-3.5 px-4">Tipe</th>
                      <th className="py-3.5 px-4">
                        {currentUser.role === 'CUSTOMER' ? 'Pemesan' : 'Customer / Employee'}
                      </th>
                      <th className="py-3.5 px-4">Metode</th>
                      <th className="py-3.5 px-4">Total</th>
                      <th className="py-3.5 px-4">Status Order</th>
                      <th className="py-3.5 px-4">Pengiriman</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {displayedOrders.map((ord) => (
                      <tr key={ord.order_id} className="hover:bg-zinc-50">
                        <td className="py-3.5 px-4 font-mono font-bold">#{ord.order_id}</td>
                        <td className="py-3.5 px-4 text-xs text-zinc-600 whitespace-nowrap font-mono">
                          {formatOrderDate(ord)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              ord.order_type === 'ONLINE'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ord.order_type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {ord.order_type === 'ONLINE' ? (
                            <span className="font-semibold">{ord.cust_name}</span>
                          ) : (
                            <span className="font-semibold text-zinc-600">
                              Kasir: {ord.emp_name}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-zinc-600">{ord.met_name || '-'}</td>
                        <td className="py-3.5 px-4 font-bold whitespace-nowrap">
                          Rp {Number(ord.pay_sum || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3.5 px-4">
                          {currentUser.role === 'EMPLOYEE' ? (
                            <select
                              value={ord.order_status || 'DIPROSES'}
                              onChange={(e) =>
                                handleUpdateOrderStatus(ord.order_id, e.target.value, null)
                              }
                              className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${
                                ord.order_status === 'SELESAI'
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : ord.order_status === 'DIBATALKAN'
                                  ? 'bg-red-100 text-red-800 border-red-300'
                                  : 'bg-sky-100 text-sky-800 border-sky-300'
                              }`}
                            >
                              <option value="DIPROSES">DIPROSES</option>
                              <option value="SELESAI">SELESAI</option>
                              <option value="DIBATALKAN">DIBATALKAN</option>
                            </select>
                          ) : (
                            <span
                              className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                                ord.order_status === 'SELESAI'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : ord.order_status === 'DIBATALKAN'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {ord.order_status}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-500">
                          {ord.ship_courier ? (
                            currentUser.role === 'EMPLOYEE' ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-zinc-700">
                                  {ord.ship_courier}:
                                </span>
                                <select
                                  value={ord.ship_status || 'DIPROSES'}
                                  onChange={(e) =>
                                    handleUpdateOrderStatus(ord.order_id, null, e.target.value)
                                  }
                                  className="bg-zinc-100 border border-zinc-200 rounded-md px-2 py-1 text-xs font-semibold text-zinc-800 cursor-pointer"
                                >
                                  <option value="DIPROSES">DIPROSES</option>
                                  <option value="DIKIRIM">DIKIRIM</option>
                                  <option value="DITERIMA">DITERIMA</option>
                                </select>
                              </div>
                            ) : (
                              `${ord.ship_courier} (${ord.ship_status})`
                            )
                          ) : (
                            'Langsung di Stand'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      )}

      {/* Modal Login & Register */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAuthModalOpen(false)}
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-zinc-950 text-lime-300 flex items-center justify-center font-black text-xs">
                  IF
                </div>
                <h2 className="font-black text-lg tracking-tight">
                  {authMode === 'LOGIN' ? 'SIGN IN TO INFORMERCH' : 'DAFTAR CUSTOMER BARU'}
                </h2>
              </div>
              <button
                onClick={() => setIsAuthModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authMode === 'LOGIN' && (
              <div className="grid grid-cols-2 gap-2 bg-zinc-100 p-1 rounded-2xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setLoginRole('CUSTOMER');
                    setAuthEmail('');
                    setAuthPasscode('');
                    setAuthError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    loginRole === 'CUSTOMER'
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'text-zinc-600'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginRole('EMPLOYEE');
                    setAuthEmail('');
                    setAuthPasscode('');
                    setAuthError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    loginRole === 'EMPLOYEE'
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'text-zinc-600'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Employee (Pengurus)</span>
                </button>
              </div>
            )}

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'REGISTER' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masukkan nama lengkap"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="nama@email.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              {authMode === 'LOGIN' && loginRole === 'EMPLOYEE' && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                    Kode Akses Pengurus
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Masukkan kode akses"
                    value={authPasscode}
                    onChange={(e) => setAuthPasscode(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              {authMode === 'REGISTER' && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                      Nomor WhatsApp / HP
                    </label>
                    <input
                      type="text"
                      placeholder="+62 812-xxxx-xxxx"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-zinc-500 mb-1">
                      Alamat Pengiriman
                    </label>
                    <input
                      type="text"
                      placeholder="Masukkan alamat lengkap"
                      value={regAddress}
                      onChange={(e) => setRegAddress(e.target.value)}
                      className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 bg-zinc-950 text-lime-300 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition"
              >
                {authLoading
                  ? 'Memverifikasi...'
                  : authMode === 'LOGIN'
                  ? `Masuk sebagai ${loginRole}`
                  : 'Daftar & Masuk'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-zinc-100 text-center text-xs text-zinc-500">
              {authMode === 'LOGIN' ? (
                <>
                  Belum punya akun customer?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('REGISTER');
                      setAuthEmail('');
                      setAuthError('');
                    }}
                    className="font-bold text-zinc-950 underline"
                  >
                    Daftar di sini
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('LOGIN');
                      setAuthEmail('');
                      setAuthError('');
                    }}
                    className="font-bold text-zinc-950 underline"
                  >
                    Login sekarang
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-zinc-950/50 backdrop-blur-xs transition-opacity"
          />

          <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col justify-between shadow-2xl">
            <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                <h2 className="font-black text-lg tracking-tight">YOUR BAG ({totalItems})</h2>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-2 rounded-full hover:bg-zinc-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {orderSuccess && (
                <div className="bg-lime-100 border border-lime-300 rounded-2xl p-4 text-zinc-950">
                  <div className="flex items-center gap-2 font-bold text-sm mb-1">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    <span>
                      Order #{orderSuccess.orderId} ({orderSuccess.type}) Berhasil!
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700">
                    Total{' '}
                    <span className="font-bold">
                      Rp {Number(orderSuccess.total).toLocaleString('id-ID')}
                    </span>{' '}
                    Terima kasih telah berbelanja di INFORMERCH!
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl">
                  {errorMsg}
                </div>
              )}

              {cart.length === 0 ? (
                <div className="text-center py-16">
                  <PackageCheck className="w-12 h-12 text-zinc-300 mx-auto mb-3 stroke-[1.2]" />
                  <p className="text-sm font-semibold text-zinc-500">Keranjangmu masih kosong</p>
                  <p className="text-xs text-zinc-400 mt-1">Pilih produk favoritmu di katalog.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => (
                      <div
                        key={item.prod_id}
                        className="flex items-center justify-between gap-3 bg-zinc-50 p-3.5 rounded-2xl border border-zinc-200/70"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-zinc-950 truncate">{item.prod_name}</p>
                          <p className="text-xs text-zinc-500">
                            Rp {Number(item.prod_price).toLocaleString('id-ID')}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 bg-white border border-zinc-200 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => updateQty(item.prod_id, -1)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-zinc-100"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.prod_id, 1)}
                            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-zinc-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {!currentUser ? (
                    <div className="bg-zinc-100 border border-zinc-200 p-4 rounded-2xl text-center space-y-3">
                      <p className="text-xs font-semibold text-zinc-700">
                        Login terlebih dahulu agar keranjang tersimpan permanen di database dan bisa melanjutkan checkout.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCartOpen(false);
                          openLoginModal();
                        }}
                        className="w-full py-3 bg-zinc-950 text-lime-300 text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition"
                      >
                        Login untuk Checkout
                      </button>
                    </div>
                  ) : (
                    <form id="checkout-form" onSubmit={handleCheckout} className="space-y-4 pt-4 border-t border-zinc-200">
                      <div className="bg-zinc-100 p-3 rounded-xl flex items-center justify-between">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-zinc-400 block">
                            Akun Aktif ({currentUser.role})
                          </span>
                          <span className="text-sm font-bold text-zinc-950">{currentUser.name}</span>
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-zinc-950 text-lime-300">
                          MODE {orderType}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                            Payment Method
                          </label>
                          <select
                            value={selectedMethod}
                            onChange={(e) => setSelectedMethod(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm font-medium"
                            required
                          >
                            {paymentMethods.map((m) => (
                              <option key={m.met_id} value={m.met_id}>
                                {m.met_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {orderType === 'ONLINE' && (
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                              Courier
                            </label>
                            <select
                              value={shipCourier}
                              onChange={(e) => setShipCourier(e.target.value)}
                              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2.5 text-sm font-medium"
                            >
                              <option value="COD">COD Kampus</option>
                              <option value="J&T Express">J&T Express</option>
                              <option value="JNE">JNE</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {orderType === 'ONLINE' && (
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                            Shipping Address
                          </label>
                          <input
                            type="text"
                            value={shipAddress}
                            onChange={(e) => setShipAddress(e.target.value)}
                            className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3.5 py-2.5 text-sm"
                            required
                          />
                        </div>
                      )}
                    </form>
                  )}
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-zinc-200 bg-zinc-50">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Total Payment
                  </span>
                  <span className="text-xl font-black text-zinc-950">
                    Rp {totalAmount.toLocaleString('id-ID')}
                  </span>
                </div>
                {currentUser ? (
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={submitting}
                    className="w-full py-3.5 bg-zinc-950 text-lime-300 font-bold text-sm uppercase tracking-wider rounded-xl hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500 transition"
                  >
                    {submitting ? 'Processing Order...' : 'Confirm & Checkout'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      openLoginModal();
                    }}
                    className="w-full py-3.5 bg-zinc-950 text-lime-300 font-bold text-sm uppercase tracking-wider rounded-xl hover:bg-zinc-800 transition"
                  >
                    Login untuk Checkout
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}