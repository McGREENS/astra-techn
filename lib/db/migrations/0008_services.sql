CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`seller_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`description` text,
	`image_data_url` text,
	`pricing_model` text DEFAULT 'fixed' NOT NULL,
	`price` integer DEFAULT 0 NOT NULL,
	`delivery_type` text DEFAULT 'to_customer' NOT NULL,
	`service_area` text,
	`estimated_duration` text,
	`inclusions` text,
	`available` integer DEFAULT true NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`seller_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
