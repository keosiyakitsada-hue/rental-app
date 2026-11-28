import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Field } from "../pages/auth";
import { Button } from "./ui/button";
import { ErrorBox } from "./common";
export type FormField = {
  name: string;
  label: string;
  type?:
    | "text"
    | "number"
    | "date"
    | "month"
    | "email"
    | "tel"
    | "textarea"
    | "select";
  required?: boolean;
  min?: number;
  options?: { value: string; label: string }[];
  defaultValue?: string;
};
export function DataForm({
  fields,
  onSubmit,
  submitLabel = "Save",
  initial = {},
}: {
  fields: FormField[];
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  submitLabel?: string;
  initial?: Record<string, string>;
}) {
  const { t } = useTranslation();
  const [error, setError] = useState<unknown>(null);
  const shape = Object.fromEntries(
    fields.map((f) => {
      let s = z.string().trim();
      if (f.required !== false) s = z.string().trim().min(1, "Required");
      if (f.type === "number")
        s = s.refine(
          (v) =>
            (f.required === false && v === "") ||
            (Number.isSafeInteger(Number(v)) && Number(v) >= (f.min ?? 0)),
          "Invalid value",
        );
      if (f.type === "select")
        s = s.refine(
          (v) =>
            (f.required === false && v === "") ||
            !!f.options?.some((o) => o.value === v),
          "Invalid value",
        );
      return [f.name, s];
    }),
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(z.object(shape)),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.name, initial[f.name] ?? f.defaultValue ?? ""]),
    ),
  });
  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        setError(null);
        try {
          await onSubmit(values);
        } catch (e) {
          setError(e);
        }
      })}
    >
      {error != null && <ErrorBox error={error} />}
      <div className="form-grid">
        {fields.map((f) => (
          <Field key={f.name} label={f.label} error={errors[f.name]?.message}>
            {f.type === "select" ? (
              <select {...register(f.name)}>
                <option value="">—</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {[
                      "role",
                      "status",
                      "method",
                      "property_type",
                      "property_status",
                    ].includes(f.name)
                      ? t(o.label)
                      : o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea rows={3} {...register(f.name)} />
            ) : (
              <input
                type={f.type || "text"}
                min={f.type === "number" ? (f.min ?? 0) : undefined}
                step={f.type === "number" ? "1" : undefined}
                {...register(f.name)}
              />
            )}
          </Field>
        ))}
      </div>
      <div className="actions">
        <Button disabled={isSubmitting}>{t(submitLabel)}</Button>
      </div>
    </form>
  );
}
