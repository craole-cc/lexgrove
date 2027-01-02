import type * as React from "react";
import { cn } from "@/typescript/lib/utils";

export function Card({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"card",
				className,
			)}
			{...props}
		/>
	);
}
export function CardHeader({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn("card-header", className)}
			{...props}
		/>
	);
}
export function CardTitle({
	className,
	...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
	return (
		<h3
			className={cn("card-title", className)}
			{...props}
		/>
	);
}
export function CardDescription({
	className,
	...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
	return (
		<p className={cn("card-description", className)} {...props} />
	);
}
export function CardContent({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("card-content", className)} {...props} />;
}
export function CardFooter({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div className={cn("card-footer", className)} {...props} />
	);
}

export function Badge({
	className,
	...props
}: React.HTMLAttributes<HTMLSpanElement>) {
	return (
		<span
			className={cn(
				"badge",
				className,
			)}
			{...props}
		/>
	);
}
