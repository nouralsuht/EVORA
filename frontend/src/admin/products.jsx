import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, Plus, Pencil, Trash2, RotateCcw, X } from "lucide-react";
import { adminRequest } from "../Api.js";
import "./products.css";
const categories = {
  cleanser: "Face cleanser",
  moisturizer: "Face moisturizer",
  sunscreen: "Sunscreen",
  remover: "Makeup remover",
  lip: "Lip balm",
  eye: "Eye cream",
  serum: "Hydrating serum",
  toner: "Toner",
};
const skins = { neutral: "All skin types", dry: "Dry", oily: "Oily", combination: "Combination" };
const tags = {
  sensitive: "Sensitivity",
  dryness: "Dryness",
  shine: "Shine",
  blemish: "Blemishes",
  marks: "Dark marks",
  pores: "Visible pores",
};
const options = (labels) =>
  Object.entries(labels).map(([key, label]) => (
    <option key={key} value={key}>
      {label}
    </option>
  ));
function Photo({ src }) {
  const [broken, fail] = useState(false);
  return (
    <div className="cp-photo">
      {src && !broken ? (
        <img src={src} loading="lazy" referrerPolicy="no-referrer" alt="" onError={() => fail(true)} />
      ) : (
        <ImageIcon size={20} />
      )}
    </div>
  );
}
function Editor({ item, close, save, pending, error }) {
  const modal = useRef(null);
  const file = useRef(null);
  const [url, setUrl] = useState(item?.imageUrl?.startsWith("https://") ? item.imageUrl : "");
  const [preview, setPreview] = useState();
  const [remove, setRemove] = useState(false);
  useEffect(() => {
    modal.current?.showModal();
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const src = remove ? null : preview || url || item?.imageUrl;
  return (
    <dialog
      className="cp-dialog"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) close();
      }}
      aria-labelledby="editor-title"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          if (!preview) data.delete("image");
          if (remove || (item?.imageUrl?.startsWith("https://") && !url && !preview))
            data.set("removeImage", "1");
          save(data);
        }}
      >
        <header>
          <h2 id="editor-title">{item ? "Edit product" : "Add product"}</h2>
          <button type="button" aria-label="Close" disabled={pending} onClick={close}>
            <X size={18} />
          </button>
        </header>
        <fieldset disabled={pending}>
          <label className="wide">
            Product name *
            <input name="name" required pattern=".*\S.*" maxLength={200} defaultValue={item?.name} dir="auto" />
          </label>
          <label>
            Brand *
            <input name="brand" required pattern=".*\S.*" maxLength={150} defaultValue={item?.brand} />
          </label>
          <label>
            Price (JOD) (optional)
            <input
              name="priceJod"
              type="number"
              min="0.001"
              max="9999999.999"
              step="0.001"
              placeholder="Not priced"
              defaultValue={item?.priceJod ?? ""}
            />
          </label>
          <label>
            Category *
            <select required name="category" defaultValue={item?.category}>
              {options(categories)}
            </select>
          </label>
          <label>
            Skin type *
            <select required name="skin" defaultValue={item?.skin}>
              {options(skins)}
            </select>
          </label>
          <div className="wide">
            Match concerns (optional)
            <div className="cp-tags">
              {Object.entries(tags).map(([value, label]) => (
                <label key={value}>
                  <input
                    type="checkbox"
                    name="tags[]"
                    value={value}
                    defaultChecked={item?.tags.includes(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <label className="wide">
            Store link (optional)
            <input
              name="sourceUrl"
              type="url" maxLength={2048}
              pattern="https://.+"
              placeholder="https://"
              defaultValue={item?.sourceUrl}
            />
          </label>
          <div className="wide cp-upload">
            <Photo key={src} src={src} />
            <div>
              <label>
                Product image · JPG, PNG or WebP up to 2 MB (optional)
                <input
                  ref={file}
                  type="file"
                  name="image"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const upload = e.target.files?.[0];
                    e.target.setCustomValidity(upload && (upload.size > 2097152 || !["image/jpeg", "image/png", "image/webp"].includes(upload.type)) ? "Choose a JPG, PNG or WebP up to 2 MB." : "");
                    setPreview(upload ? URL.createObjectURL(upload) : undefined);
                    setRemove(false);
                  }}
                />
              </label>
              <input
                type="url" maxLength={2048}
                name="imageUrl"
                aria-label="Image link"
                placeholder="Image link (optional, https://)"
                pattern="https://.+"
                disabled={!!preview}
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setRemove(false);
                }}
              />
              {src && (
                <button
                  type="button"
                  className="cp-remove"
                  onClick={() => {
                    setRemove(true);
                    setUrl("");
                    setPreview(undefined);
                    if (file.current) { file.current.value = ""; file.current.setCustomValidity(""); }
                  }}
                >
                  Remove image
                </button>
              )}
            </div>
          </div>
        </fieldset>
        <small>Products without prices are excluded from routine suggestions.</small>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={pending} onClick={close}>
            Cancel
          </button>
          <button className="cp-primary" disabled={pending}>
            {pending ? "Saving…" : "Save product"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
export function ProductsManagement({ token }) {
  const qc = useQueryClient();
  const [editor, edit] = useState();
  const [search, find] = useState("");
  const [category, filter] = useState("");
  const [view, setView] = useState("active");
  const [notice, setNotice] = useState("");
  const key = ["admin-products"];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => adminRequest("products", { token, signal }),
  });
  const mutation = useMutation({
    mutationFn: ({ path, body, method }) => adminRequest(path, { token, method, body }),
    onSuccess: async (_, args) => {
      await qc.invalidateQueries({ queryKey: key });
      edit(undefined);
      setNotice(args.message);
      if (args.body) {
        find("");
        filter("");
        setView("active");
      }
    },
  });
  const all = query.data ?? [];
  const active = all.filter((p) => !p.deleted_at);
  const rows = all.filter(
    (p) =>
      (view === "deleted" ? p.deleted_at : !p.deleted_at && (view !== "missing" || p.priceJod == null)) &&
      (!category || p.category === category) &&
      [p.brand, p.name, p.id].join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  function open(p) {
    mutation.reset();
    setNotice("");
    edit(p);
  }
  return (
    <section className="cp">
      <header>
        <div>
          <h1>Products Management</h1>
          <span>
            {active.length} products · {new Set(active.map((p) => p.brand)).size} brands · {active.filter((p) => p.priceJod == null).length} missing prices
          </span>
        </div>
        <button className="cp-primary" onClick={() => open(null)} disabled={mutation.isPending}>
          <Plus size={17} /> Add product
        </button>
      </header>
      <div className="panel">
        <div className="cp-tools">
          <input
            type="search"
            placeholder="Search name or brand"
            aria-label="Search products"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <select aria-label="Category filter" value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">All categories</option>
            {options(categories)}
          </select>
          <select aria-label="Status filter" value={view} onChange={(e) => setView(e.target.value)}>
            <option value="active">Active</option>
            <option value="missing">Missing prices</option>
            <option value="deleted">Deleted</option>
          </select>
        </div>
        {query.error && <p role="alert">{query.error.message}</p>}
        {editor === undefined && mutation.error && <p role="alert">{mutation.error.message}</p>}
        <p role="status">
          {query.isPending
            ? "Loading products…"
            : notice || (rows.length ? rows.length + " results" : "No products match these filters.")}
        </p>
        {rows.map((p) => (
          <article className="cp-row" key={p.id}>
            <Photo key={p.imageUrl} src={p.imageUrl} />
            <div>
              <small>{p.brand}</small>
              <strong dir="auto">{p.name}</strong>
              <span>
                {categories[p.category]} · {skins[p.skin]}
              </span>
            </div>
            <b>{p.priceJod == null ? "No price" : p.priceJod.toFixed(3) + " JOD"}</b>
            <div className="cp-actions">
              {p.deleted_at ? (
                <button
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      path: "products/" + p.id + "/restore",
                      method: "POST",
                      message: "Product restored.",
                    })
                  }
                >
                  <RotateCcw size={16} /> Restore
                </button>
              ) : (
                <>
                  <button disabled={mutation.isPending} onClick={() => open(p)} aria-label={"Edit " + p.name}>
                    <Pencil size={16} /> Edit
                  </button>
                  <button
                    disabled={mutation.isPending}
                    className="cp-danger"
                    aria-label={"Delete " + p.name}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Delete " +
                            p.brand +
                            " " +
                            p.name +
                            " from recommendations? Saved shelf entries will remain. You can restore this product under Deleted.",
                        )
                      )
                        mutation.mutate({
                          path: "products/" + p.id,
                          method: "DELETE",
                          message: "Product deleted. Restore it from Deleted.",
                        });
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>
      {editor !== undefined && (
        <Editor
          item={editor}
          pending={mutation.isPending}
          error={mutation.error?.message}
          close={() => {
            mutation.reset();
            edit(undefined);
          }}
          save={(body) =>
            mutation.mutate({
              path: editor ? "products/" + editor.id : "products",
              method: "POST",
              body,
              message: "Product saved.",
            })
          }
        />
      )}
    </section>
  );
}
