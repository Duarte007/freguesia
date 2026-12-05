"use client";
import { buildPixPayload, isPixKeyType, pixKeyProblem, type PixKeyType } from "@freguesia/core";
import { useLocale, useTranslations } from "next-intl";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { Field, Input, Select } from "@/components/ui/field";
import { translateError } from "@/lib/error-messages";

export interface PixFieldsValue {
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
}

const PLACEHOLDER: Record<PixKeyType, string> = {
  cpf: "000.000.000-00",
  cnpj: "00.000.000/0000-00",
  phone: "(31) 99999-0000",
  email: "voce@email.com",
  random: "123e4567-e89b-12d3-a456-426614174000",
};

/**
 * Pix key type, key, receiver name and city, with live validation and a preview of the QR code and of
 * what the customer's bank will show. Used in the store settings and in the "how you get paid" step.
 */
export function PixFields({ initial, defaultCity, allowNone = true }: { initial?: Partial<PixFieldsValue>; defaultCity?: string | null; allowNone?: boolean }) {
  const t = useTranslations("pix");
  const locale = useLocale();
  const [type, setType] = useState<PixKeyType | "">(initial?.pixKeyType ?? "");
  const [key, setKey] = useState(initial?.pixKey ?? "");
  const [name, setName] = useState(initial?.pixReceiverName ?? "");
  const [city, setCity] = useState(initial?.pixReceiverCity ?? defaultCity?.slice(0, 15) ?? "");
  const [keyTouched, setKeyTouched] = useState(Boolean(initial?.pixKey));
  const [qr, setQr] = useState<{ payload: string; svg: string } | null>(null);

  const keyError = type && key.trim() && keyTouched ? pixKeyProblem(type, key) : null;
  const payload = useMemo(() => {
    if (!type || !key.trim() || !name.trim() || !city.trim()) return null;
    try {
      return buildPixPayload({ keyType: type, key, receiverName: name, receiverCity: city });
    } catch {
      return null;
    }
  }, [type, key, name, city]);

  useEffect(() => {
    if (!payload) return;
    let alive = true;
    QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" })
      .then((svg) => {
        if (alive) setQr({ payload, svg });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [payload]);
  // only the QR of the current payload: a stale one would show the wrong key
  const svg = payload && qr?.payload === payload ? qr.svg : null;

  const missing = type && key.trim() && !keyError && (!name.trim() || !city.trim());

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-[auto_1fr] items-start gap-3">
        <Field label={t("type")}>
          <Select
            name="pixKeyType"
            value={type}
            onChange={(e) => {
              const v = e.target.value;
              setType(isPixKeyType(v) ? v : "");
              if (!v) setKey("");
            }}
          >
            {allowNone ? <option value="">{t("none")}</option> : <option value="" disabled>{t("choose")}</option>}
            <option value="cpf">CPF</option>
            <option value="cnpj">CNPJ</option>
            <option value="phone">{t("phone")}</option>
            <option value="email">Email</option>
            <option value="random">{t("random")}</option>
          </Select>
        </Field>
        <Field label={t("key")}>
          <Input
            name="pixKey"
            value={key}
            disabled={!type}
            onChange={(e) => setKey(e.target.value)}
            onBlur={() => setKeyTouched(true)}
            placeholder={type ? PLACEHOLDER[type] : t("chooseTypeFirst")}
            inputMode={type === "cpf" || type === "cnpj" ? "text" : type === "phone" ? "tel" : type === "email" ? "email" : "text"}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={keyError ? true : undefined}
          />
        </Field>
      </div>
      {keyError ? (
        <p role="alert" className="-mt-2 text-sm text-danger">
          {translateError(keyError, locale)}
        </p>
      ) : null}
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label={t("receiverName")} hint={t("receiverNameHint")}>
          <Input name="pixReceiverName" maxLength={25} value={name} onChange={(e) => setName(e.target.value)} disabled={!type} />
        </Field>
        <Field label={t("receiverCity")} hint={t("upTo", { count: 15 })}>
          <Input name="pixReceiverCity" maxLength={15} value={city} onChange={(e) => setCity(e.target.value)} disabled={!type} />
        </Field>
      </div>
      {missing ? <p className="-mt-2 text-sm text-muted">{t("missingReceiver")}</p> : null}
      {svg && payload ? (
        <div className="grid grid-cols-[96px_1fr] items-center gap-3 rounded-xl border border-border p-3" data-testid="pix-preview">
          <div className="rounded-lg bg-white p-1" aria-label={t("previewQr")} role="img" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="grid gap-1 text-sm">
            <p className="font-medium">{t("previewTitle")}</p>
            <p>
              {t("previewBank")} <strong>{name.trim()}</strong> · {city.trim()}
            </p>
            <p className="text-xs text-muted">{t("previewHint")}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
