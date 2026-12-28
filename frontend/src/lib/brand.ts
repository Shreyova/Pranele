/** The product's name on screen, kept in this one file of our own (like
 *  forkFlags.ts) so upstream syncs never conflict here. Upstream's texts and
 *  their translations say "Kamra"; t() passes what it shows through brand().
 *
 *  Left alone: Kamra's own paid services (Kamra Verify, Connect, Enterprise),
 *  its releases ("Kamra 2.8.12 is available"), and technical names that must
 *  match what is sent (X-Kamra-Signature, 1-Kamra|2-PMS). */
export const PRODUCT = "Pranele"

const KAMRA = /(?<![\w/-])Kamra(?!\w|-PMS|[ -](?:Verify|Connect|Enterprise)\b| \{)/g
/** the Arabic texts sometimes spell it out */
const KAMRA_AR = /(?<!\p{L})كامرا(?!\p{L})/gu

export function brand(text: string): string {
  return text.replace(KAMRA, PRODUCT).replace(KAMRA_AR, PRODUCT)
}

/** Where this app's source code is. AGPL 3.0 section 13: everyone who uses
 *  the app over a network must be offered it, so a changed copy of Pranele
 *  points this at its own source. */
export const SOURCE_URL = "https://github.com/Shreyova/Pranele"
