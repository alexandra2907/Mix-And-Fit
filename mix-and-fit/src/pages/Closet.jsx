import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../AuthContext";
import { uploadImage, thumbnail, lensUrl } from "../cloudinary";
import { SOURCES, formatPrice } from "../config";
import PhotoPicker from "../components/PhotoPicker";
import PriceEditor from "../components/PriceEditor";

const CATEGORIES = ["Tops", "Bottoms", "Dresses", "Outerwear", "Shoes", "Accessories"];

function Closet() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState("");
  const [priceUnknown, setPriceUnknown] = useState(false);
  const [source, setSource] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editSource, setEditSource] = useState("");
  const [editFile, setEditFile] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterSource, setFilterSource] = useState("");
  const [filterPrice, setFilterPrice] = useState("all");

  useEffect(() => {
    const q = query(collection(db, "clothes"), where("ownerId", "==", user.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setItems(list);
      },
      () => setError("Could not load your closet.")
    );
    return unsubscribe;
  }, [user.uid]);

  const knownPrices = items.filter((i) => i.price !== null && i.price !== undefined);
  const total = knownPrices.reduce((sum, i) => sum + i.price, 0);
  const unknownCount = items.length - knownPrices.length;
  const visibleItems = items.filter((item) => {
  const matchesName = (item.name || "")
    .toLowerCase()
    .includes(search.trim().toLowerCase());
  const matchesCategory = filterCategory === "" || item.category === filterCategory;
  const matchesSource = filterSource === "" || item.source === filterSource;
  const hasPrice = item.price !== null && item.price !== undefined;
  const matchesPrice =
    filterPrice === "all" ||
    (filterPrice === "with" && hasPrice) ||
    (filterPrice === "without" && !hasPrice);
  return matchesName && matchesCategory && matchesSource && matchesPrice;
});

  const filtersActive =
    search !== "" || filterCategory !== "" || filterSource !== "" || filterPrice !== "all";

  function clearFilters() {
    setSearch("");
    setFilterCategory("");
    setFilterSource("");
    setFilterPrice("all");
  }

  async function handleAdd(event) {
    event.preventDefault();
    setError("");
    setUploading(true);
    try {
      let imageURL = null;
      if (file) {
        imageURL = await uploadImage(file);
      }
      await addDoc(collection(db, "clothes"), {
        ownerId: user.uid,
        name: name,
        category: category,
        price: priceUnknown || price === "" ? null : Number(price),
        source: source === "" ? null : source,
        imageURL: imageURL,
        createdAt: serverTimestamp(),
      });
      setName("");
      setPrice("");
      setPriceUnknown(false);
      setSource("");
      setFile(null);
    } catch (err) {
      setError("Could not save the item: " + (err.message || err.code));
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteDoc(doc(db, "clothes", id));
    } catch (err) {
      setError("Could not delete the item (" + err.code + ").");
    }
  }

    function startEdit(item) {
    setEditingId(item.id);
    setEditName(item.name || "");
    setEditCategory(item.category || CATEGORIES[0]);
    setEditSource(item.source || "");
    setEditFile(null);
    setError("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditFile(null);
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    setError("");
    setSavingEdit(true);
    try {
      const changes = {
        name: editName.trim(),
        category: editCategory,
        source: editSource === "" ? null : editSource,
      };
      if (editFile) {
        changes.imageURL = await uploadImage(editFile);
      }
      await updateDoc(doc(db, "clothes", editingId), changes);
      cancelEdit();
    } catch (err) {
      setError("Could not save the changes: " + (err.message || err.code));
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div>
      <h1>My closet</h1>

      <div className="card">
        <form onSubmit={handleAdd}>
          <div className="form-row">
            <input
              type="text"
              placeholder="Item name (e.g. Pink blazer)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Price paid (optional)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={priceUnknown}
            />
            <button type="submit" disabled={uploading}>
              {uploading ? "Saving..." : "Add item"}
            </button>
          </div>

          <div className="form-row2 spaced">
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">Where did you get it? (optional)</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={priceUnknown}
                onChange={(e) => {
                  setPriceUnknown(e.target.checked);
                  if (e.target.checked) setPrice("");
                }}
              />
              I don't remember the price
            </label>
          </div>
          {priceUnknown && (
            <p className="muted">
              No problem. Save the item with a photo, then use Find online on its
              card and add the price once you find it.
            </p>
          )}

          <div className="spaced">
            <PhotoPicker file={file} onChange={setFile} onError={setError} />
          </div>
        </form>
      </div>

      {error && <p className="error">{error}</p>}

      {items.length > 0 && (
        <div className="card summary">
          <div>
            <span className="muted">Items</span>
            <strong>{items.length}</strong>
          </div>
          <div>
            <span className="muted">Total value</span>
            <strong>{formatPrice(total)}</strong>
          </div>
          <div>
            <span className="muted">Without price</span>
            <strong>{unknownCount}</strong>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="card">
          <div className="form-row">
            <input
              type="text"
              placeholder="Search by name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value)}
            >
              <option value="">All sources</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={filterPrice}
              onChange={(e) => setFilterPrice(e.target.value)}
            >
              <option value="all">With or without price</option>
              <option value="with">Only with price</option>
              <option value="without">Only without price</option>
            </select>
          </div>
          {filtersActive && (
            <div className="spaced">
              <span className="muted">
                Showing {visibleItems.length} of {items.length}{" "}
              </span>
              <button type="button" className="btn-ghost btn-small" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <p className="empty">Your closet is empty. Add your first item above.</p>
      ) : visibleItems.length === 0 ? (
        <p className="empty">No items match your filters.</p>
      ) : (
        <div className="grid">
          {visibleItems.map((item) => (
            <div className="card item-card" key={item.id}>
              {item.imageURL ? (
                <img
                  className="item-photo-img"
                  src={thumbnail(item.imageURL)}
                  alt={item.name}
                />
              ) : (
                <div className="item-photo">{item.name.charAt(0).toUpperCase()}</div>
              )}

              {item.id === editingId ? (
                <form className="item-body" onSubmit={handleSaveEdit}>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={editSource}
                    onChange={(e) => setEditSource(e.target.value)}
                  >
                    <option value="">No source</option>
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <p className="muted">New photo (optional):</p>
                  <PhotoPicker file={editFile} onChange={setEditFile} onError={setError} />
                  <div className="item-actions">
                    <button type="submit" className="btn-small" disabled={savingEdit}>
                      {savingEdit ? "Saving..." : "Save"}
                    </button>
                    <button type="button" className="btn-ghost btn-small" onClick={cancelEdit}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="item-body">
                  <h3>{item.name}</h3>
                  <span className="tag">{item.category}</span>
                  {item.source && <p className="muted source">{item.source}</p>}
                  <PriceEditor item={item} onError={setError} />
                  <div className="item-actions">
                    {item.imageURL && (
                      <button
                        className="btn-ghost btn-small"
                        onClick={() =>
                          window.open(lensUrl(item.imageURL), "_blank", "noopener")
                        }
                      >
                        Find online
                      </button>
                    )}
                    <button className="btn-ghost btn-small" onClick={() => startEdit(item)}>
                      Edit
                    </button>
                    <button
                      className="btn-ghost btn-small"
                      onClick={() => handleDelete(item.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Closet;