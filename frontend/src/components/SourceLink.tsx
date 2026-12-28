import { SOURCE_URL } from "../lib/brand"
import { useT } from "../lib/i18n"

/** The offer of the source code that AGPL 3.0 asks for, at the foot of the
 *  sign-in page and of every page guests use. */
export default function SourceLink({ className = "" }: { className?: string }) {
  const { t } = useT()
  return (
    <a href={SOURCE_URL} target="_blank" rel="noreferrer" className={`hover:underline ${className}`}>
      {t("Source code")}
    </a>
  )
}
