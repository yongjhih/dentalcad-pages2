import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "@/lib/utils"

interface ClinicalSliderProps extends SliderPrimitive.Root.Props {
  /** Render bipolar track starting from midpoint 0 instead of left edge */
  centered?: boolean
}

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  centered = false,
  ...props
}: ClinicalSliderProps) {
  const numericValue =
    typeof value === "number"
      ? value
      : Array.isArray(value)
        ? value[0]
        : typeof defaultValue === "number"
          ? defaultValue
          : Array.isArray(defaultValue)
            ? defaultValue[0]
            : min

  const _values = Array.isArray(value)
    ? value
    : Array.isArray(defaultValue)
      ? defaultValue
      : [numericValue]

  const span = Math.max(1e-6, max - min)
  const zeroPct = Math.max(0, Math.min(100, ((0 - min) / span) * 100))
  const valPct = Math.max(0, Math.min(100, ((numericValue - min) / span) * 100))
  const fillLeft = Math.min(zeroPct, valPct)
  const fillWidth = Math.abs(valPct - zeroPct)

  return (
    <SliderPrimitive.Root
      className={cn(
        "relative flex w-full touch-none items-center py-1 select-none data-[orientation=vertical]:h-full data-[orientation=vertical]:w-auto",
        className
      )}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full items-center data-disabled:opacity-40 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-32 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1.5 w-full grow overflow-hidden rounded-xs bg-input select-none data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5"
        >
          {centered ? (
            <>
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-foreground/35"
                style={{ left: `${zeroPct}%` }}
              />
              <div
                className="pointer-events-none absolute top-0 bottom-0 bg-foreground/80"
                style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
              />
            </>
          ) : (
            <SliderPrimitive.Indicator
              data-slot="slider-range"
              className="h-full bg-foreground/80 select-none data-[orientation=vertical]:w-full"
            />
          )}
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            className="relative block size-3 shrink-0 rounded-full border-2 border-foreground bg-card shadow-xs transition-shadow select-none hover:border-primary hover:ring-2 hover:ring-ring/35 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-hidden active:ring-2 disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
