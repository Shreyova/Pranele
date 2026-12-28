// Modified by Shreyova and contributors for Pranele PMS. See NOTICE.
import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { Button } from "./button"
import { cn } from "../../lib/utils"
import { t as translate, useUILanguage } from "../../lib/i18n"

/**
 * Right-side drawer for create/edit forms - Kamra's standard form surface.
 * Content scrolls; header and footer stay pinned. It is drawn on the page itself:
 * inside the side panel it would open under the page header.
 */
export function Sheet(props: {
  title: string
  description?: string
  onClose: () => void
  footer?: React.ReactNode
  children: React.ReactNode
  /** Wide surface (~2/3 screen) for rich detail panels. */
  wide?: boolean
  /** One readable column (~768px): a form with a few sections. */
  medium?: boolean
  /** A popup in the middle of the screen (~720px) instead of a drawer, over a light grey body
   *  so white cards stand out. */
  centered?: boolean
  /** Beside the title, e.g. the guest's avatar. With it a centred sheet is a compact task
   *  popup: 680px wide, with a small title and a white body. */
  lead?: React.ReactNode
  /** The compact task popup without anything beside its title. */
  compact?: boolean
  /** Changing it scrolls the body back to the top (a form that was cleared for the next record). */
  scrollKey?: number
}) {
  useUILanguage()
  const compact = props.compact || !!props.lead
  // Escape does what the X does now, not what it did when the sheet opened
  const close = useRef(props.onClose)
  close.current = props.onClose
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    body.current?.scrollTo(0, 0)
  }, [props.scrollKey])
  // the keyboard starts in the sheet, and goes back to what opened it
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef(document.activeElement)
  useEffect(() => {
    const el = panel.current
    const from = opener.current
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
    return () => {
      const now = document.activeElement
      if (from instanceof HTMLElement && from.isConnected && (!now || now === document.body || el?.contains(now)))
        from.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current()
    }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-black/40 animate-fade-in"
        onClick={props.onClose}
        aria-hidden
      />
      <div
        ref={panel}
        tabIndex={-1}
        className={"outline-none " + (
          props.centered
            // centred with margins, not a transform: a transform would trap the
            // dialogs and cameras opened from inside it within its own box
            ? "absolute inset-0 m-auto flex h-fit max-h-[90vh] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-fade-in " +
              (compact ? (props.wide ? "w-[min(880px,94%)]" : "w-[min(680px,94%)]") : "w-[min(720px,94%)]")
            : props.wide
            ? "absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl animate-sheet-in md:w-2/3"
            : props.medium
              ? "absolute inset-y-0 right-0 flex w-full max-w-3xl flex-col bg-white shadow-2xl animate-sheet-in"
              : "absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl animate-sheet-in"
        )}
      >
        <div className={compact
          ? "flex items-center gap-3 border-b border-zinc-100 px-5 py-3"
          : "flex items-start justify-between border-b border-zinc-100 px-6 py-4"}>
          {props.lead}
          <div className={compact ? "min-w-0 flex-1" : undefined}>
            <h2 className={compact ? "truncate text-[15px] font-semibold" : "text-lg font-semibold"}>{props.title}</h2>
            {props.description && (
              <p className={compact ? "text-xs text-zinc-500" : "mt-0.5 text-sm text-zinc-500"}>
                {props.description}
              </p>
            )}
          </div>
          <Button variant="ghost" onClick={props.onClose} aria-label={translate("Close")}>
            <X className="size-5" />
          </Button>
        </div>

        <div
          ref={body}
          className={
            props.centered
              ? cn("flex-1 overflow-y-auto px-5 py-4", !compact && "bg-zinc-50")
              : "flex-1 overflow-y-auto px-6 py-5"
          }
        >
          {props.children}
        </div>

        {props.footer && (
          <div className={compact ? "border-t border-zinc-100 bg-zinc-50 px-5 py-3" : "border-t border-zinc-100 bg-zinc-50 px-6 py-4"}>
            {props.footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
