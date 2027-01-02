import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/typescript/lib/utils";

const buttonVariants = cva(
	"btn",
	{
		variants: {
			variant: {
				default:
					"btn--primary",
				secondary:
					"btn--secondary",
				outline: "btn--outline",
				ghost: "btn--ghost",
				accent:
					"btn--accent",
				destructive: "btn--destructive",
				link: "btn--link",
			},
			size: {
				default: "btn--md",
				sm: "btn--sm",
				lg: "btn--lg",
				icon: "btn--icon",
			},
		},
		defaultVariants: { variant: "default", size: "default" },
	},
);

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	({ className, variant, size, type = "button", ...props }, ref) => (
		<button
			ref={ref}
			type={type}
			className={cn(buttonVariants({ variant, size }), className)}
			{...props}
		/>
	),
);
Button.displayName = "Button";

export { Button, buttonVariants };
