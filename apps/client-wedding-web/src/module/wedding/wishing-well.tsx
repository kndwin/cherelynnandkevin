import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { SectionHeading } from "./presentation";
import { copyGiftDetail, wishingWellDetails, type WishingWellDetails } from "./wishing-well.config";

const controlClass = "min-h-11 rounded-full border border-olive/40 px-5 py-2 font-sans text-sm text-olive transition hover:bg-paper-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-olive disabled:cursor-not-allowed disabled:opacity-50";

export function WishingWell({ details = wishingWellDetails }: { readonly details?: WishingWellDetails }) {
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyRequest = useRef(0);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    copyRequest.current += 1;
    clearTimeout(resetTimer.current);
  }, []);
  const id = useId();
  const fields = [
    ...(details.payId?.trim() ? [{ label: "PayID", value: details.payId.trim(), placeholder: "" }] : []),
    { label: "Account name", value: details.accountName?.trim(), placeholder: "Account name to come" },
    { label: "BSB", value: details.bsb?.trim(), placeholder: "BSB to come" },
    { label: "Account number", value: details.accountNumber?.trim(), placeholder: "Account number to come" },
  ];
  const isPreview = fields.some((field) => !field.value);
  const methods = [
    ...(details.payId?.trim() ? [{ heading: "PayID mobile", fields: fields.slice(0, 1) }] : []),
    { heading: "Bank transfer", fields: fields.filter((field) => field.label !== "PayID") },
  ];

  return (
    <section id="wishing-well" aria-labelledby={`${id}-heading`} className="mx-auto max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16">
      <SectionHeading id={`${id}-heading`}>Wishing well</SectionHeading>
      <p className="mx-auto mt-5 max-w-lg font-sans text-sm leading-relaxed text-olive-soft">
        Having you celebrate with us is the greatest gift of all. Should you prefer to give a monetary gift, a contribution towards our future together would be deeply appreciated. A wishing well will be available on the day and online below.
      </p>
      {isPreview ? <p className="mt-4 font-sans text-sm text-olive">Preview — bank details are still to come. Please don’t use these placeholders for a transfer.</p> : null}
      <button type="button" aria-expanded={expanded} aria-controls={`${id}-details`} onClick={() => setExpanded(!expanded)} className={`${controlClass} mt-6 inline-flex items-center gap-2`}>
        {expanded ? "Hide gift details" : "View gift details"}
        <ChevronDown aria-hidden="true" className={`size-4 ${expanded ? "rotate-180" : ""}`} />
      </button>
      <div id={`${id}-details`} hidden={!expanded} className="mt-6 text-left">
        {methods.map(({ heading, fields: methodFields }, index) => (
          <div key={heading}>
            {index > 0 ? (
              <div className="flex items-center justify-center py-5 font-sans text-xs font-bold uppercase tracking-wider text-olive-soft">
                <span>OR</span>
              </div>
            ) : null}
            <section aria-labelledby={`${id}-method-${index}`} className="border border-paper-edge bg-paper p-5 sm:p-8">
              <h3 id={`${id}-method-${index}`} className={`${heading === "PayID mobile" ? "mb-2" : "mb-5"} font-sans text-xs font-bold uppercase tracking-wider text-olive`}>{heading}</h3>
              <dl>
                {methodFields.map(({ label, value, placeholder }) => (
                  <div key={label} className="flex items-center justify-between gap-3 border-t border-paper-edge py-4 first:border-t-0 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <dt className={label === "PayID" ? "sr-only" : "font-sans text-xs font-bold uppercase tracking-wider text-olive-soft"}>
                        {label}
                      </dt>
                      <dd className={`${label === "PayID" ? "" : "mt-2 "}break-words font-sans text-base text-olive select-text`}>{value || placeholder}</dd>
                    </div>
                    <button type="button" disabled={!value} aria-label={copiedField === label ? `${label} copied` : `Copy ${label.toLowerCase()}`} className={`${controlClass} inline-flex h-11 w-20 shrink-0 items-center justify-center px-4`} onClick={async () => {
                      if (!value) return;
                      const request = ++copyRequest.current;
                      clearTimeout(resetTimer.current);
                      setCopiedField(null);
                      setFeedback("");
                      const message = await copyGiftDetail(label, value, navigator.clipboard);
                      if (request !== copyRequest.current) return;
                      setFeedback(message);
                      if (message === `${label} copied.`) {
                        setCopiedField(label);
                        resetTimer.current = setTimeout(() => setCopiedField(null), 2000);
                      }
                    }}>{copiedField === label ? <Check aria-hidden="true" className="size-4" /> : "Copy"}</button>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        ))}
        <p className="mt-4 font-sans text-sm leading-relaxed text-olive-soft text-center">Please include your name in the reference. We want to thank you!</p>
        <p role="status" aria-live="polite" aria-atomic="true" className="mt-3 min-h-6 font-sans text-sm leading-relaxed text-olive">{feedback}</p>
      </div>
    </section>
  );
}
