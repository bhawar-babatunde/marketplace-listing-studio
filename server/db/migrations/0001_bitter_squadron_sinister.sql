CREATE TABLE `ai_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text,
	`job_id` text,
	`call_type` text NOT NULL,
	`model` text NOT NULL,
	`prompt_tokens` integer DEFAULT 0,
	`completion_tokens` integer DEFAULT 0,
	`total_tokens` integer DEFAULT 0,
	`cost` real DEFAULT 0,
	`success` integer DEFAULT true,
	`error` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP)
);
