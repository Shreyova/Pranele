import { useLayoutEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import { PAGE_ACTION_SLOT } from "./row-selection"

/** Where the app shell puts the page's title: in the top bar, beside New
 *  booking. A page that puts its title here needs no breadcrumb. */
export const PAGE_TITLE_SLOT = "kamra-page-title"

function InSlot({ id, children }: { id: string; children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setSlot(document.getElementById(id)), [id])
  return slot ? createPortal(children, slot) : null
}

/** The page's title, in the shell's top bar instead of a row of its own.
 *  `over` is a small line above it: Today's date over the greeting. */
export function PageTitle({ children, over }: { children: ReactNode; over?: ReactNode }) {
  return (
    <InSlot id={PAGE_TITLE_SLOT}>
      {over ? <p className="truncate text-[13px] font-medium text-zinc-500">{over}</p> : null}
      <h1 className="text-xl font-semibold text-zinc-900 max-sm:line-clamp-2 max-sm:text-base max-sm:leading-tight sm:truncate">{children}</h1>
    </InSlot>
  )
}

/** The way back to the list, in the title's place, on the page of one record. */
export function PageBack({ to, children }: { to: string; children: ReactNode }) {
  return (
    <InSlot id={PAGE_TITLE_SLOT}>
      <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900">
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
        {children}
      </Link>
    </InSlot>
  )
}

/** The page's own controls in the top bar, before New booking. */
export function PageActions({ children }: { children: ReactNode }) {
  return <InSlot id={PAGE_ACTION_SLOT}>{children}</InSlot>
}
