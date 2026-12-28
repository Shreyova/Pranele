// Modified by Shreyova and contributors for Pranele PMS. See NOTICE.
/*  The footer of the desk sheets (check-in, check-out): a Cancel slot, the
    last refusal, why the main button is off, and the button itself. Pass it
    in the Sheet's `footer` prop so it stays pinned. Strings are the
    caller's, already translated, plus the footer labels, which go through
    t(). */

import { type ReactNode } from "react"
import { ArrowLeft } from "lucide-react"
import { useT, t as translate } from "../lib/i18n"
import { Button } from "./ui/button"

/** These buttons are pressed many times a shift, often on a tablet:
 *  bigger than the app's default. */
const BIG = "h-11 min-w-24 px-5 text-base"

export function StepFlowFooter(props: {
  /** Left-hand slot, e.g. a Cancel button. */
  start?: ReactNode
  /** Shown above the buttons, in red: the last server refusal. */
  error?: string | null
  onBack?: () => void
  /** Only shown when given: pass it for optional steps. */
  onSkip?: () => void
  onContinue?: () => void
  continueLabel?: string
  continueDisabled?: boolean
  /** A second way on beside Continue, for when Continue has to wait. */
  onSecondary?: () => void
  secondaryLabel?: string
  secondaryDisabled?: boolean
  /** Why Continue is disabled, shown next to it, so a greyed-out button
   *  never leaves the desk guessing. */
  disabledReason?: string
  busy?: boolean
  /** Normal-size buttons, for a popup; `start` moves up beside the reason, when there is one. */
  compact?: boolean
  /** Cancel beside the main button; `start` is then free for a note. */
  onCancel?: () => void
  cancelLabel?: string
  continueIcon?: ReactNode
}) {
  const { t } = useT()
  const reason = props.continueDisabled && !props.busy ? props.disabledReason : undefined
  const size = props.compact ? undefined : BIG
  return (
    <div className="flex w-full flex-col gap-2">
      {props.error ? (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {translate(props.error)}
        </p>
      ) : null}
      {reason ? (
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
          {props.compact && props.start}
          <p className="ms-auto text-end text-xs text-zinc-500" data-testid="disabled-reason">
            {translate(reason)}
          </p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {!(props.compact && reason) && props.start}
        <div className="ms-auto flex flex-wrap items-center justify-end gap-2">
          {props.onCancel && (
            <Button variant="ghost" className={size} disabled={props.busy} onClick={props.onCancel}>
              {props.cancelLabel}
            </Button>
          )}
          {props.onBack && (
            <Button variant="outline" className={size} disabled={props.busy} onClick={props.onBack}>
              <ArrowLeft className="size-4" aria-hidden />{t("Back")}
            </Button>
          )}
          {props.onSkip && (
            <Button variant="ghost" className={size} disabled={props.busy} onClick={props.onSkip}>
              {t("Skip")}
            </Button>
          )}
          {props.onSecondary && (
            <Button variant="soft" className={size} disabled={props.busy || props.secondaryDisabled} onClick={props.onSecondary}>
              {props.secondaryLabel}
            </Button>
          )}
          {props.onContinue && (
            <Button className={size} disabled={props.busy || props.continueDisabled} onClick={props.onContinue}>
              {props.continueIcon}{props.continueLabel ?? t("Continue")}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
