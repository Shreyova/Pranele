import type { ReactNode } from "react"

import { Badge } from "./ui/badge"
import { Button } from "./ui/button"
import { Sheet } from "./ui/sheet"
import { useT } from "../lib/i18n"

export const fieldCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm " +
  "focus:outline-2 focus:outline-offset-1 focus:outline-brand-600"

/** One field of the form: its name, what it is for, and whether it must be filled. */
export function Labelled({ label, required, optional, hint, children }: {
  label: string
  required?: boolean
  optional?: boolean
  hint?: string
  children: ReactNode
}) {
  const { t } = useT()
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-zinc-800">
        {t(label)}
        {required && <span className="ms-0.5 text-rose-600" aria-hidden>*</span>}
        {optional && <span className="ms-1 font-normal text-zinc-500">{t("(optional)")}</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{t(hint)}</span>}
    </label>
  )
}

/** Adding several records at once: the form on the left, and what it will
 *  create on the right, as it is typed. */
export function AddPreview({ title, description, form, badges, preview, note, error, summary, create, busy, onCreate, onClose }: {
  title: string
  description: string
  form: ReactNode
  /** how many are new, and how many are left alone */
  badges: { text: string; tone: "green" | "amber" }[]
  preview: ReactNode
  note: string
  error: string | null
  /** beside the buttons: what Create will do */
  summary: string
  create: { label: string; ready: boolean }
  busy: boolean
  onCreate: () => void
  onClose: () => void
}) {
  const { t } = useT()
  return (
    <Sheet centered compact wide title={title} description={description} onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="me-auto text-xs text-zinc-500" aria-live="polite">{summary}</span>
          <Button variant="outline" onClick={onClose}>{t("Cancel")}</Button>
          <Button disabled={!create.ready || busy} onClick={onCreate}>{busy ? t("Saving…") : create.label}</Button>
        </div>
      }>
      <div className="-mx-5 -my-4 grid md:min-h-[24rem] md:grid-cols-2">
        <div className="min-w-0 space-y-4 p-5">
          {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
          {form}
        </div>
        <section aria-label={t("Preview")} className="min-w-0 space-y-3 border-t border-zinc-100 p-5 md:border-s md:border-t-0">
          <div className="flex min-h-6 flex-wrap items-center gap-2">
            <h3 className="me-auto text-sm font-semibold text-zinc-900">{t("Preview")}</h3>
            {badges.map((b) => <Badge key={b.text} tone={b.tone}>{b.text}</Badge>)}
          </div>
          {preview}
          <p className="text-xs text-zinc-500">{note}</p>
        </section>
      </div>
    </Sheet>
  )
}
