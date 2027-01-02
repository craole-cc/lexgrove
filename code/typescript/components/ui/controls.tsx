"use client";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { ChevronDown, X } from "lucide-react";
import * as React from "react";
import { cn } from "@/typescript/lib/utils";
import { COPY } from "@/typescript/lib/content/copy";

export const Input = React.forwardRef<
	HTMLInputElement,
	React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
	<input
		ref={ref}
		className={cn(
			"control-input",
			className,
		)}
		{...props}
	/>
));
Input.displayName = "Input";
export function Textarea({
	className,
	...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
	return (
		<textarea
			className={cn(
				"control-textarea",
				className,
			)}
			{...props}
		/>
	);
}
export function Label({
	className,
	...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
	// biome-ignore lint/a11y/noLabelWithoutControl: Reusable label component; association handled by consumers via htmlFor or nesting
	return <label className={cn("control-label", className)} {...props} />;
}
export function Select({
	className,
	...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
	return (
		<select
			className={cn(
				"control-select",
				className,
			)}
			{...props}
		/>
	);
}

export function Skeleton({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			aria-hidden
			className={cn("skeleton", className)}
			{...props}
		/>
	);
}

export function Progress({
	value,
	className,
	indicatorClassName,
}: {
	value: number;
	className?: string;
	indicatorClassName?: string;
}) {
	return (
		<ProgressPrimitive.Root
			className={cn(
				"progress-track",
				className,
			)}
			value={Math.min(100, Math.max(0, value))}
		>
			<ProgressPrimitive.Indicator
				className={cn(
					"progress-indicator",
					indicatorClassName,
				)}
				style={{
					transform: `translateX(-${100 - Math.min(100, Math.max(0, value))}%)`,
				}}
			/>
		</ProgressPrimitive.Root>
	);
}

// Accordion
export const Accordion = AccordionPrimitive.Root;
export function AccordionItem({
	className,
	...props
}: React.ComponentProps<typeof AccordionPrimitive.Item>) {
	return (
		<AccordionPrimitive.Item
			className={cn("accordion-item", className)}
			{...props}
		/>
	);
}
export function AccordionTrigger({
	className,
	children,
	...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger>) {
	return (
		<AccordionPrimitive.Header className="flex">
			<AccordionPrimitive.Trigger
				className={cn(
					"accordion-trigger",
					className,
				)}
				{...props}
			>
				{children}
				<ChevronDown
					
					aria-hidden
				/>
			</AccordionPrimitive.Trigger>
		</AccordionPrimitive.Header>
	);
}
export function AccordionContent({
	className,
	children,
	...props
}: React.ComponentProps<typeof AccordionPrimitive.Content>) {
	return (
		<AccordionPrimitive.Content
			className={cn(
				"accordion-content data-[state=open]:animate-in data-[state=closed]:animate-none",
				className,
			)}
			{...props}
		>
			<div className="pb-4">{children}</div>
		</AccordionPrimitive.Content>
	);
}

// Dialog
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export function DialogContent({
	className,
	children,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
	return (
		<DialogPrimitive.Portal>
			<DialogPrimitive.Overlay className="dialog-overlay" />
			<DialogPrimitive.Content
				className={cn(
					"dialog-content",
					className,
				)}
				{...props}
			>
				{children}
				<DialogPrimitive.Close
					aria-label={COPY.controls.close_dialog}
					className="dialog-close"
				>
					<X className="size-5" />
				</DialogPrimitive.Close>
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	);
}
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;
