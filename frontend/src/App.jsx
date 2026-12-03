
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search, Plus, Pencil, Trash2, Package, RefreshCw, X,
  SlidersHorizontal, LogOut, LockKeyhole, UserRound
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const emptyForm = { name: "", description: "", price: "", category: "", stock: "" };

const money = (value) =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0
  }).format(value);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("marketplaceUser") || "null");
  } catch {
    return null;
  }
}

export default function App() {
  // Authentication state
  const [token, setToken] = useState(() => localStorage.getItem("marketplaceToken") || "");
  const [user, setUser] = useState(readStoredUser);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Product dashboard state
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [limit, setLimit] = useState("10");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams({ sort, limit });
    if (search.trim()) params.set("search", search.trim());
    if (category !== "all") params.set("category", category);
    if (minPrice !== "") params.set("minPrice", minPrice);
    if (maxPrice !== "") params.set("maxPrice", maxPrice);
    return params.toString();
  }, [search, category, minPrice, maxPrice, sort, limit]);

  const logoutForExpiredToken = useCallback((message) => {
    localStorage.removeItem("marketplaceToken");
    localStorage.removeItem("marketplaceUser");
    setToken("");
    setUser(null);
    setProducts([]);
    setShowForm(false);
    setAuthMode("login");
    setAuthError(message || "Your session has expired. Please login again.");
  }, []);

  const loadProducts = useCallback(async () => {
    if (!token) {
      setProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API}/products?${query}`);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not load products");
      }

      setProducts(result.data || []);
    } catch (err) {
      setError(`${err.message}. Check that the backend is running and MongoDB is connected.`);
    } finally {
      setLoading(false);
    }
  }, [query, token]);

  useEffect(() => {
    if (token) {
      loadProducts();
    } else {
      setProducts([]);
      setLoading(false);
    }
  }, [loadProducts, token]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  async function submitAuth(event) {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");

    try {
      const endpoint = authMode === "signup" ? "/auth/signup" : "/auth/login";
      const body = authMode === "signup"
        ? authForm
        : { email: authForm.email, password: authForm.password };

      const response = await fetch(`${API}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Authentication failed");
      }

      if (!result.token) {
        throw new Error("The server did not return a JWT token.");
      }

      localStorage.setItem("marketplaceToken", result.token);
      localStorage.setItem("marketplaceUser", JSON.stringify(result.user || null));

      setToken(result.token);
      setUser(result.user || null);
      setAuthForm({ name: "", email: "", password: "" });
      setAuthError("");
      setNotice(authMode === "signup" ? "Account created successfully." : "Login successful.");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("marketplaceToken");
    localStorage.removeItem("marketplaceUser");
    setToken("");
    setUser(null);
    setProducts([]);
    setShowForm(false);
    setNotice("");
    setError("");
    setAuthError("");
    setAuthMode("login");
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(product) {
    setEditingId(product._id);
    setForm({
      name: product.name,
      description: product.description,
      price: String(product.price),
      category: product.category,
      stock: String(product.stock)
    });
    setShowForm(true);
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setError("");

    try {
      const payload = {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock)
      };

      const response = await fetch(`${API}/products${editingId ? `/${editingId}` : ""}`, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (response.status === 401) {
        logoutForExpiredToken(result.message);
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || "Could not save product");
      }

      setShowForm(false);
      setNotice(editingId ? "Product updated successfully." : "Product added successfully.");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return;

    setNotice("");
    setError("");

    try {
      const response = await fetch(`${API}/products/${product._id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const result = await response.json();

      if (response.status === 401) {
        logoutForExpiredToken(result.message);
        return;
      }

      if (!response.ok) {
        throw new Error(result.message || "Could not delete product");
      }

      setNotice("Product deleted successfully.");
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  function resetFilters() {
    setSearch("");
    setCategory("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    setLimit("10");
  }

  // Authentication screen
  if (!token) {
    return (
      <div className="app-shell auth-shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark"><Package size={21} /></span>
            <span>Market<span className="brand-accent">Place</span></span>
          </div>
          <span className="topbar-tag">PRODUCT MANAGEMENT</span>
        </header>

        <main className="auth-page">
          <section className="auth-card">
            <div className="auth-icon"><LockKeyhole size={23} /></div>
            <p className="eyebrow">WELCOME TO MARKETPLACE</p>
            <h1>{authMode === "signup" ? "Create your account" : "Welcome back"}</h1>
            <p className="auth-subtitle">
              {authMode === "signup"
                ? "Sign up to manage your product catalog."
                : "Login to access your product management dashboard."}
            </p>

            {authError && <div className="error-banner auth-error">{authError}</div>}

            <form className="auth-form" onSubmit={submitAuth}>
              {authMode === "signup" && (
                <label>
                  Full name
                  <input
                    type="text"
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    placeholder="Your name"
                    autoComplete="name"
                  />
                </label>
              )}

              <label>
                Email address
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  required
                  minLength="6"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="Enter your password"
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                />
              </label>

              <button className="primary-btn auth-submit" disabled={authLoading}>
                {authLoading
                  ? "Please wait..."
                  : authMode === "signup" ? "Create account" : "Login"}
              </button>
            </form>

            <p className="auth-switch">
              {authMode === "signup" ? "Already have an account?" : "Don't have an account?"}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === "signup" ? "login" : "signup");
                  setAuthError("");
                }}
              >
                {authMode === "signup" ? "Login" : "Sign up"}
              </button>
            </p>
          </section>
          <footer>MarketPlace <span>·</span> Secure product management</footer>
        </main>
      </div>
    );
  }

  // Product dashboard
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><Package size={21} /></span>
          <span>Market<span className="brand-accent">Place</span></span>
        </div>
        <div className="topbar-account">
          <span className="topbar-user"><UserRound size={15} /> {user?.name || user?.email || "Account"}</span>
          <button className="logout-btn" onClick={logout}><LogOut size={15} /> Logout</button>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div>
            <p className="eyebrow">YOUR INVENTORY, IN CONTROL</p>
            <h1>Products</h1>
            <p className="subtitle">Manage your catalog, track stock, and keep everything organized.</p>
          </div>
          <button className="primary-btn" onClick={openCreate}><Plus size={18} /> Add product</button>
        </section>

        <section className="stats-row">
          <div className="stat-card">
            <span className="stat-label">Products shown</span>
            <strong>{products.length}</strong>
            <span className="stat-note">Based on current filters</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Units in stock</span>
            <strong>{products.reduce((sum, p) => sum + Number(p.stock || 0), 0).toLocaleString()}</strong>
            <span className="stat-note">Across shown products</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Catalog value</span>
            <strong>{money(products.reduce((sum, p) => sum + Number(p.price || 0) * Number(p.stock || 0), 0))}</strong>
            <span className="stat-note">Price × stock, shown products</span>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Product catalog</h2>
              <p>Search, filter, sort, and manage your products.</p>
            </div>
            <button className="icon-btn" onClick={loadProducts} title="Refresh"><RefreshCw size={17} /></button>
          </div>

          <div className="toolbar">
            <label className="search-box">
              <Search size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." />
            </label>
            <div className="filter-title"><SlidersHorizontal size={16} /> Filters</div>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className="small-input" type="number" min="0" placeholder="Min price" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            <input className="small-input" type="number" min="0" placeholder="Max price" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="name-az">Name: A to Z</option>
              <option value="name-za">Name: Z to A</option>
            </select>
            <select className="limit-select" value={limit} onChange={(e) => setLimit(e.target.value)} aria-label="Result limit">
              <option value="5">5 rows</option>
              <option value="10">10 rows</option>
              <option value="20">20 rows</option>
              <option value="50">50 rows</option>
              <option value="100">100 rows</option>
            </select>
            <button className="text-btn" onClick={resetFilters}>Reset</button>
          </div>

          {notice && <div className="notice">{notice}</div>}
          {error && <div className="error-banner">{error}<button onClick={() => setError("")}><X size={15} /></button></div>}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PRODUCT</th><th>CATEGORY</th><th>PRICE</th><th>STOCK</th><th>STATUS</th>
                  <th className="actions-head">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" className="empty-state">Loading products...</td></tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="empty-state">
                      <div className="empty-icon"><Package size={25} /></div>
                      <strong>No products found</strong>
                      <span>Try changing your filters or add a product.</span>
                    </td>
                  </tr>
                ) : products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="product-cell">
                        <div className="product-avatar">{p.name?.trim()?.charAt(0)?.toUpperCase() || "P"}</div>
                        <div><strong>{p.name}</strong><span>{p.description}</span></div>
                      </div>
                    </td>
                    <td><span className="category-pill">{p.category}</span></td>
                    <td className="price-cell">{money(p.price)}</td>
                    <td>{p.stock}</td>
                    <td>
                      {p.stock === 0
                        ? <span className="status out">Out of stock</span>
                        : p.stock < 6
                          ? <span className="status low">Low stock</span>
                          : <span className="status in">In stock</span>}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="action-btn edit" onClick={() => openEdit(p)} title="Edit"><Pencil size={16} /></button>
                        <button className="action-btn delete" onClick={() => deleteProduct(p)} title="Delete"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <span>Showing <b>{products.length}</b> product{products.length === 1 ? "" : "s"} (maximum {limit})</span>
            <span>Connected to your API</span>
          </div>
        </section>

        <footer>MarketPlace <span>·</span> Product management dashboard</footer>
      </main>

      {showForm && (
        <div className="modal-backdrop" onMouseDown={(e) => {
          if (e.target === e.currentTarget) setShowForm(false);
        }}>
          <form className="modal" onSubmit={submitForm}>
            <div className="modal-head">
              <div>
                <p className="eyebrow">{editingId ? "UPDATE YOUR CATALOG" : "GROW YOUR CATALOG"}</p>
                <h2>{editingId ? "Edit product" : "Add a product"}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setShowForm(false)}><X size={19} /></button>
            </div>

            <label>Product name
              <input required maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Wireless headphones" />
            </label>
            <label>Description
              <textarea required rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="A short description of the product" />
            </label>
            <div className="form-grid">
              <label>Price (PKR)
                <input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="25000" />
              </label>
              <label>Stock quantity
                <input required type="number" min="0" step="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="15" />
              </label>
            </div>
            <label>Category
              <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Electronics" />
            </label>
            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="primary-btn" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Save changes" : "Create product"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
