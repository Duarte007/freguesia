"use client";
import { useTranslations } from "next-intl";
import type { Product, ProductCategory } from "@freguesia/core";
import { useEffect, useRef, useState, useTransition } from "react";
import { ProductThumb } from "@/components/catalog/product-thumb";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { centsToInput } from "@/lib/format";
import { resizeImage } from "@/lib/resize-image";
import type { ActionState } from "@/lib/action-result";
import { deleteProductAction, saveProductAction } from "../actions";

interface VariantDraft {
  key: string;
  id?: string;
  name: string;
  price: string;
  isActive: boolean;
  isDefault: boolean;
}

/** Stored name of a product's only size; shown as an empty field and saved back when left empty. */
const SINGLE = "Único";
/** What happens to the photo on save. */
type PhotoDraft = { kind: "keep" } | { kind: "new"; blob: Blob; preview: string } | { kind: "remove" };

let seq = 0;
const newVariant = (name = "", isDefault = false): VariantDraft => ({ key: `n${seq++}`, name, price: "", isActive: true, isDefault });

export function ProductForm({ storeId, product, categories }: { storeId: string; product?: Product; categories: ProductCategory[] }) {
  const t = useTranslations("menu");
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [categoryId, setCategoryId] = useState<string>(product?.categoryId ?? "");
  const [newCategory, setNewCategory] = useState("");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [variants, setVariants] = useState<VariantDraft[]>(
    product?.variants.length
      ? product.variants.map((v) => ({ key: v.id, id: v.id, name: v.name === SINGLE ? "" : v.name, price: centsToInput(v.priceCents), isActive: v.isActive, isDefault: v.isDefault }))
      : [newVariant("", true)],
  );
  const [state, setState] = useState<ActionState>();
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState<PhotoDraft>({ kind: "keep" });
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewUrl = photo.kind === "new" ? photo.preview : photo.kind === "remove" ? null : (product?.imageUrl ?? null);

  // free the local preview when it is replaced or the form goes away
  useEffect(() => {
    if (photo.kind !== "new") return;
    return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      const blob = await resizeImage(file);
      setPhoto({ kind: "new", blob, preview: URL.createObjectURL(blob) });
    } catch {
      setPhotoError(t("photoUnreadable"));
    } finally {
      setPhotoBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const update = (key: string, patch: Partial<VariantDraft>) =>
    setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : patch.isDefault ? { ...v, isDefault: false } : v)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let photoForm: FormData | undefined;
    if (photo.kind === "new") {
      photoForm = new FormData();
      photoForm.set("image", photo.blob, photo.blob.type === "image/webp" ? "photo.webp" : "photo.jpg");
    } else if (photo.kind === "remove") {
      photoForm = new FormData();
      photoForm.set("removeImage", "1");
    }
    start(async () => {
      const res = await saveProductAction(storeId, {
        id: product?.id,
        name,
        description,
        categoryId: categoryId === "__new" || !categoryId ? null : categoryId,
        newCategory: categoryId === "__new" ? newCategory : "",
        isActive,
        variants: variants.map(({ id, name, price, isActive, isDefault }) => ({ id: id ?? "", name, price, isActive, isDefault })),
      }, photoForm);
      setState(res);
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t("photo")}</legend>
        <div className="flex items-center gap-4">
          <ProductThumb url={previewUrl} name={t("photoPreview")} size="md" />
          <div className="grid gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              // opened by the button below; hidden so screen readers see a single control
              className="hidden"
              tabIndex={-1}
              data-testid="product-photo-input"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={photoBusy || pending} onClick={() => fileInput.current?.click()}>
                {photoBusy ? t("preparingPhoto") : previewUrl ? t("changePhoto") : t("addPhoto")}
              </Button>
              {previewUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={photoBusy || pending}
                  onClick={() => setPhoto(product?.imageUrl ? { kind: "remove" } : { kind: "keep" })}
                >
                  {t("removePhoto")}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted">{t("photoHint")}</p>
          </div>
        </div>
        {photoError ? (
          <p role="alert" className="text-sm text-danger">
            {photoError}
          </p>
        ) : null}
      </fieldset>
      <Field label={t("productName")}>
        <Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus={!product} placeholder={t("productNamePlaceholder")} />
      </Field>
      <Field label={t("description")} hint={t("descriptionHint")}>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </Field>
      <Field label={t("category")}>
        <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">{t("noCategory")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__new">+ {t("newCategory")}</option>
        </Select>
      </Field>
      {categoryId === "__new" ? (
        <Field label={t("newCategoryName")}>
          <Input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder={t("newCategoryPlaceholder")} required />
        </Field>
      ) : null}

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">{t("sizesAndPrices")}</legend>
        <p className="text-xs text-muted">{t("sizesHint")}</p>
        {variants.map((v) => (
          <div key={v.key} className="grid grid-cols-[1fr_7rem_auto] items-center gap-2 rounded-xl border border-border p-2">
            <Input aria-label={t("size")} value={v.name} onChange={(e) => update(v.key, { name: e.target.value })} placeholder={variants.length === 1 ? t("singleSizePlaceholder") : t("sizePlaceholder")} />
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">R$</span>
              <Input aria-label={t("price")} inputMode="decimal" className="pl-9" value={v.price} onChange={(e) => update(v.key, { price: e.target.value })} placeholder="0,00" required />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t("removeSize")}
              disabled={variants.length === 1}
              onClick={() => setVariants((vs) => vs.filter((x) => x.key !== v.key))}
            >
              ✕
            </Button>
            <div className="col-span-3 flex gap-4 px-1 text-sm">
              <label className="flex items-center gap-1.5">
                <input type="radio" name="default" checked={v.isDefault} onChange={() => update(v.key, { isDefault: true })} /> {t("default")}
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={v.isActive} onChange={(e) => update(v.key, { isActive: e.target.checked })} /> {t("available")}
              </label>
            </div>
          </div>
        ))}
        <Button type="button" variant="secondary" size="sm" onClick={() => setVariants((vs) => [...vs, newVariant()])}>
          + {t("addSize")}
        </Button>
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        {t("availableForSale")}
      </label>

      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending || photoBusy}>
        {pending ? t("saving") : t("save")}
      </Button>
      {product ? (
        <Button
          type="button"
          variant="danger"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("removeConfirm", { name: product.name })))
              start(async () => {
                const res = await deleteProductAction(storeId, product.id);
                if (res?.error) setState(res);
              });
          }}
        >
          {t("remove")}
        </Button>
      ) : null}
    </form>
  );
}
