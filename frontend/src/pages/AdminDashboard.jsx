import { useEffect, useState } from 'react';
import { productsApi } from '../api/endpoints';
import BottomSheet from '../components/BottomSheet';
import { useAuth } from '../context/AuthContext';
import { useNetworkStatus } from '../context/NetworkStatusContext';
import { formatCurrency } from '../utils/formatters';

const EMPTY_FORM = {
  brand: 'ASUS',
  name: '',
  category: 'components',
  price: '',
  stock: '10',
  description: '',
  imageUrl: ''
};

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    const controller = new AbortController();
    productsApi
      .list({ limit: 100 }, controller.signal)
      .then(({ data }) => setProducts(Array.isArray(data) ? data : data?.items || []))
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
    setSheetOpen(true);
  };

  const openEditModal = (product) => {
    setEditingId(product.id);
    setFeedback(null);
    setForm({
      brand: product.brand || '',
      name: product.name || '',
      category: product.category || 'components',
      price: String(product.price ?? ''),
      stock: String(product.stock ?? 0),
      description: product.description || '',
      imageUrl: product.imageUrl || ''
    });
    setSheetOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const { data } = await productsApi.uploadImage(file);
      setForm((prev) => ({ ...prev, imageUrl: data.url }));
      setFeedback({ type: 'success', text: 'Photo uploaded to Supabase Storage.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      if (editingId) {
        const { data } = await productsApi.update(editingId, form);
        setProducts((prev) => prev.map((p) => (p.id === editingId ? data : p)));
        setFeedback({ type: 'success', text: 'Product updated.' });
      } else {
        const { data } = await productsApi.create(form);
        setProducts((prev) => [data, ...prev]);
        setFeedback({ type: 'success', text: 'New product added.' });
      }
      setSheetOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete ${product.brand} ${product.name}?`)) return;
    try {
      await productsApi.remove(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      setFeedback({ type: 'success', text: 'Product deleted.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  return (
    <section aria-labelledby="admin-heading">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h1 id="admin-heading" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
          Product Manager
        </h1>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!isOnline}
            onClick={openCreateModal}
          >
            + Add
          </button>
          <button type="button" className="btn btn-outline" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <div className="card" style={{ fontSize: '0.875rem' }}>
        Signed in as <strong>{user?.email}</strong> ({user?.role})
      </div>

      {feedback && !sheetOpen && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {loading ? (
        <p>Loading inventory...</p>
      ) : (
        products.map((item) => (
          <article key={item.id} className="card">
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <img
                src={item.imageUrl || '/icons/icon-192x192.png'}
                alt={`${item.brand} ${item.name}`}
                style={{ width: '64px', height: '64px', borderRadius: '10px', objectFit: 'cover', background: '#eef2f7' }}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/icons/icon-192x192.png';
                }}
              />
              <div style={{ flex: 1 }}>
                <span className="badge badge-accent">{item.brand}</span>
                <div style={{ fontWeight: 600, marginTop: '4px' }}>{item.name}</div>
                <div style={{ fontSize: '0.875rem', color: '#1d4ed8', fontWeight: 800 }}>
                  {formatCurrency(item.price)} • Stock: {item.stock}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                disabled={!isOnline}
                onClick={() => openEditModal(item)}
              >
                Edit / Photo
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={!isOnline}
                onClick={() => handleDeleteProduct(item)}
                aria-label={`Delete ${item.brand} ${item.name}`}
              >
                Delete
              </button>
            </div>
          </article>
        ))
      )}

      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'Edit Hardware Product' : 'Add Hardware Product'}
        onClose={() => setSheetOpen(false)}
      >
        <form className="admin-product-form" onSubmit={handleSaveProduct}>
          <p className="admin-form-intro">
            {editingId
              ? 'Update the product details and save your changes.'
              : 'Add a product to your catalog. Fields marked required must be filled in.'}
          </p>

          <section className="admin-form-section" aria-labelledby="admin-image-heading">
            <h3 id="admin-image-heading" className="admin-form-section-title">Product image</h3>
            <div className="admin-image-card">
              <div className="admin-image-preview">
                {form.imageUrl ? (
                  <img
                    src={form.imageUrl}
                    alt="Product preview"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/icons/icon-192x192.png';
                    }}
                  />
                ) : (
                  <span className="admin-image-placeholder">No image</span>
                )}
              </div>
              <div className="admin-image-controls">
                <p className="admin-image-title">Show customers what they are buying</p>
                <p className="admin-field-hint">JPG, PNG or WebP. A square image works best.</p>
                <label htmlFor="prod-photo" className="btn btn-secondary admin-upload-button">
                  {uploadingPhoto ? 'Uploading photo...' : form.imageUrl ? 'Replace photo' : 'Choose photo'}
                </label>
              </div>
            </div>
            <input
              id="prod-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={handlePhotoUpload}
              disabled={uploadingPhoto}
            />
            <label className="admin-form-field" htmlFor="prod-img">
              <span>Or use an image URL</span>
              <input
                id="prod-img"
                type="url"
                placeholder="https://example.com/product-image.jpg"
                value={form.imageUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
              />
            </label>
          </section>

          <section className="admin-form-section" aria-labelledby="admin-details-heading">
            <h3 id="admin-details-heading" className="admin-form-section-title">Product details</h3>
            <div className="admin-form-grid">
              <label className="admin-form-field" htmlFor="prod-brand">
                <span>Brand <span className="admin-required">*</span></span>
                <input
                  id="prod-brand"
                  value={form.brand}
                  onChange={(e) => setForm((prev) => ({ ...prev, brand: e.target.value }))}
                  autoComplete="organization"
                  required
                />
              </label>

              <label className="admin-form-field" htmlFor="prod-name">
                <span>Model / product name <span className="admin-required">*</span></span>
                <input
                  id="prod-name"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </label>

              <label className="admin-form-field" htmlFor="prod-cat">
                <span>Category <span className="admin-required">*</span></span>
                <select
                  id="prod-cat"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                >
                  <option value="components">PC Parts &amp; Components</option>
                  <option value="laptops">Laptops</option>
                  <option value="monitors">Monitors</option>
                </select>
              </label>

              <label className="admin-form-field" htmlFor="prod-price">
                <span>Price (PHP) <span className="admin-required">*</span></span>
                <input
                  id="prod-price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  required
                />
              </label>

              <label className="admin-form-field" htmlFor="prod-stock">
                <span>Stock quantity <span className="admin-required">*</span></span>
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={form.stock}
                  onChange={(e) => setForm((prev) => ({ ...prev, stock: e.target.value }))}
                  required
                />
              </label>
            </div>
          </section>

          <section className="admin-form-section" aria-labelledby="admin-description-heading">
            <h3 id="admin-description-heading" className="admin-form-section-title">Specifications</h3>
            <label className="admin-form-field" htmlFor="prod-desc">
              <span>Description <span className="admin-field-optional">Optional</span></span>
              <textarea
                id="prod-desc"
                rows={4}
                placeholder="Add key specs, compatibility details, or other useful information."
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </label>
          </section>

          {feedback && sheetOpen && (
            <div
              className={`admin-form-feedback ${feedback.type === 'error' ? 'is-error' : 'is-success'}`}
              role={feedback.type === 'error' ? 'alert' : 'status'}
            >
              {feedback.text}
            </div>
          )}

          <div className="admin-form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSheetOpen(false)}
              disabled={saving || uploadingPhoto}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || uploadingPhoto}>
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </BottomSheet>
    </section>
  );
}