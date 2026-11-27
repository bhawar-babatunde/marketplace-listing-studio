CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`source` text DEFAULT 'scraped' NOT NULL,
	`is_competitor` integer DEFAULT false NOT NULL,
	`rating` real,
	`title` text,
	`body` text NOT NULL,
	`review_date` text,
	`verified_purchase` integer DEFAULT false NOT NULL,
	`helpful_votes` integer DEFAULT 0 NOT NULL,
	`country` text,
	`content_hash` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `products` ADD `rating` real;--> statement-breakpoint
ALTER TABLE `products` ADD `review_count` integer;--> statement-breakpoint
ALTER TABLE `products` ADD `rating_breakdown_json` text;--> statement-breakpoint
ALTER TABLE `products` ADD `customers_say` text;--> statement-breakpoint
ALTER TABLE `products` ADD `qa_json` text;