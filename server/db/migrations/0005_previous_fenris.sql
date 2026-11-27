ALTER TABLE `assets` ADD `variant_index` integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE `assets` ADD `is_selected` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `assets` ADD `qa_json` text;--> statement-breakpoint
ALTER TABLE `listings` ADD `text_mode` text DEFAULT 'textless_for_overlay';