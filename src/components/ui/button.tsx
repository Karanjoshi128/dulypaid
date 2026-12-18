import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center rounded-[14px] border-[1.5px] border-transparent bg-clip-padding text-sm font-bold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Ink: the everyday primary action.
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        // Hot pink with ink text: the one action that matters on a screen.
        brand:
          "border-foreground bg-brand text-brand-foreground hover:bg-[color-mix(in_oklch,var(--brand),white_12%)] dark:border-transparent dark:hover:bg-[color-mix(in_oklch,var(--brand),white_10%)]",
        ink: "bg-foreground text-background hover:bg-foreground/85",
        // WhatsApp green with ink text, for nudges that open WhatsApp.
        whatsapp:
          "border-[#1aa74f] bg-whatsapp text-[#06290f] hover:bg-[color-mix(in_oklch,var(--whatsapp),white_14%)] dark:border-transparent",
        outline:
          "border-foreground bg-card text-foreground hover:bg-accent aria-expanded:bg-accent dark:border-foreground/70 dark:hover:border-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_7%)] aria-expanded:bg-secondary",
        ghost:
          "font-semibold text-foreground/80 hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/18 focus-visible:ring-destructive/25 dark:bg-destructive/14 dark:hover:bg-destructive/22 dark:focus-visible:ring-destructive/40",
        link: "font-semibold text-foreground underline underline-offset-4 decoration-brand decoration-2 hover:decoration-foreground",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        xs: "h-7 gap-1 rounded-[9px] px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-[34px] gap-1.5 rounded-[11px] px-3 text-[0.8125rem] [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-[46px] gap-2 px-5 text-[0.9375rem]",
        xl: "h-14 gap-2.5 rounded-2xl px-7 text-base",
        icon: "size-10",
        "icon-xs": "size-7 rounded-[9px]",
        "icon-sm": "size-[34px] rounded-[11px]",
        "icon-lg": "size-[46px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>

/**
 * A link dressed as a button (`<Button render={<Link … />}>`). Rendered without
 * Base UI's Button so it keeps its link role: Base UI would add role="button".
 */
function LinkButton({
  className,
  render,
  ...props
}: Omit<ButtonProps, "variant" | "size" | "nativeButton" | "className"> & { className: string }) {
  return useRender({
    defaultTagName: "a",
    render: render as useRender.ComponentProps<"a">["render"],
    props: mergeProps<"a">(
      { className, "data-slot": "button" } as React.ComponentProps<"a">,
      props as React.ComponentProps<"a">,
    ),
  })
}

function Button({
  className,
  variant = "default",
  size = "default",
  nativeButton,
  render,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), typeof className === "string" ? className : undefined)
  if (render && !nativeButton) {
    return <LinkButton render={render} className={classes} {...props} />
  }
  return (
    <ButtonPrimitive
      data-slot="button"
      render={render}
      nativeButton={nativeButton}
      className={classes}
      {...props}
    />
  )
}

export { Button, buttonVariants }
