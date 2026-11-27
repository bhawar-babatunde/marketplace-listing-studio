ALTER TABLE `ai_logs` ADD `used_fallback` integer DEFAULT false;--> statement-breakpoint
ALTER TABLE `assets` ADD `source` text DEFAULT 'manual';