CREATE TABLE `aplus_modules` (
	`id` text PRIMARY KEY NOT NULL,
	`listing_id` text,
	`position` integer NOT NULL,
	`module_type` text NOT NULL,
	`copy_json` text,
	`image_asset_id` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`image_asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`listing_id` text,
	`slot` integer NOT NULL,
	`role` text,
	`prompt` text,
	`image_path` text,
	`layers_json` text,
	`version` integer DEFAULT 1,
	`parent_asset_id` text,
	`model` text,
	`cost` real DEFAULT 0,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `brands` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`logo_path` text,
	`colors_json` text,
	`fonts_json` text,
	`voice_notes` text,
	`do_not_say_json` text,
	`certifications_json` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP)
);
--> statement-breakpoint
CREATE TABLE `grades` (
	`id` text PRIMARY KEY NOT NULL,
	`input_json` text,
	`scores_json` text,
	`findings_json` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP)
);
--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`payload_json` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`error` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	`finished_at` text
);
--> statement-breakpoint
CREATE TABLE `listings` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text,
	`platform` text DEFAULT 'amazon' NOT NULL,
	`marketplace` text DEFAULT 'US',
	`language` text DEFAULT 'en',
	`status` text DEFAULT 'draft' NOT NULL,
	`strategy_json` text,
	`copy_json` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `playbooks` (
	`id` text PRIMARY KEY NOT NULL,
	`listing_id` text,
	`hypothesis` text,
	`variant_a_asset` text,
	`variant_b_asset` text,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`listing_id`) REFERENCES `listings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text,
	`asin` text,
	`marketplace` text DEFAULT 'US',
	`country` text DEFAULT 'IN',
	`source_type` text DEFAULT 'manual',
	`platform_ids_json` text,
	`title` text NOT NULL,
	`bullets_json` text,
	`description` text,
	`category` text,
	`attributes_json` text,
	`price` text,
	`reviews_text` text,
	`competitors_json` text,
	`source_images_json` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `runs` (
	`id` text PRIMARY KEY NOT NULL,
	`tool` text NOT NULL,
	`master_listing_id` text,
	`target_json` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP),
	FOREIGN KEY (`master_listing_id`) REFERENCES `listings`(`id`) ON UPDATE no action ON DELETE no action
);
