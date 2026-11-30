"use client";

/* "How it works": four steps on the left, one animated diagram on the right.
   It plays on its own while on screen (works the same on a phone), click a step to jump, Pause to hold it. */
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";
import { Frame, useAutoplay } from "./Diagram";
import { HubDiagram, type Step } from "./HubDiagram";

const STEPS = [
  { n: "1", title: "Describe the shipment", text: "Product in plain words, destination, mode, FOB value and quantity. Hindi or English both work. Add the invoice and packing list if you have them." },
  { n: "2", title: "The AI reads it", text: "Your text is screened, then matched against real tariff lines. The AI may only choose among those lines, and has to say why." },
  { n: "3", title: "The rules decide", text: "The tariff code, destination and value run through 20 versioned rules: documents, licences, carbon-tax flags, incentives and trade-deal duty." },
  { n: "4", title: "Your pack goes out", text: "Every line is stamped and cited: what to file on ICEGATE, what to claim from DGFT, what your UK buyer needs. Hand it to your forwarder in one click." },
] as const;

export function HowItWorks() {
  const [ap, rootRef] = useAutoplay(4, 4600);
  return (
    <div>
      <Eyebrow>How it works</Eyebrow>
      <h2 className="font-display max-w-[16ch] text-[42px] leading-[0.98] text-balance md:text-[64px]">From one sentence to a filing-ready pack.</h2>
      <p className="mt-5 max-w-[52ch] text-[16px] leading-7 text-muted-foreground md:text-[17px]">What happens when you describe a shipment, where the rules apply, and who gets the pack. It plays on its own; tap a step to jump to it.</p>

      <div ref={rootRef} className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[minmax(300px,0.6fr)_minmax(0,1.4fr)] lg:gap-12">
        <ol className="relative order-2 lg:order-1">
          {STEPS.map((s, i) => {
            const on = i === ap.step;
            return (
              <li key={s.n} className="relative">
                <button type="button" onClick={() => ap.goto(i)} aria-current={on ? "step" : undefined} className="group relative block w-full pb-7 pl-8 text-left md:pl-9">
                  <span className="absolute bottom-0 left-[5px] top-2 w-px bg-hairline-strong" aria-hidden>
                    {i < ap.step && <span className="absolute inset-0 bg-signal" />}
                    {on && (
                      <span
                        key={ap.cycle}
                        className="dg-fill-y absolute inset-x-0 top-0 bg-signal"
                        style={{ animationDuration: `${ap.ms}ms`, animationPlayState: ap.running ? "running" : "paused" }}
                        onAnimationEnd={() => ap.goto((i + 1) % STEPS.length)}
                      />
                    )}
                  </span>
                  <span className={cn("absolute left-0 top-[7px] size-[11px] border bg-background transition-colors duration-300", i <= ap.step ? "border-signal" : "border-hairline-strong", on && "bg-signal")} aria-hidden />
                  <span className={cn("flex items-baseline gap-3 text-[21px] tracking-[-0.01em] transition-colors duration-300 md:text-[24px]", on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
                    <span className={cn("font-mono text-[14px]", on && "text-signal")}>{s.n}</span>
                    {s.title}
                  </span>
                  <span className={cn("grid transition-[grid-template-rows,opacity] duration-500", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 md:opacity-60")}>
                    <span className="overflow-hidden">
                      <span className="mt-2 block max-w-[44ch] text-[15px] leading-7 text-muted-foreground md:pl-7">{s.text}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="order-1 lg:order-2">
          <p className="sr-only" data-step-label>Step {STEPS[ap.step].n} of 4: {STEPS[ap.step].title}</p>
          <Frame ap={ap}>
            <HubDiagram step={ap.step as Step} />
          </Frame>
        </div>
      </div>
    </div>
  );
}
